import { DurableObject } from 'cloudflare:workers';
import {
  createMatch,
  DEFAULT_POINTS_TO_WIN,
  isValidThrow,
  type MatchRecord,
  type MatchState,
  otherPlayer,
  type PlayerIndex,
  playThrow,
  type Round,
  replayMatch,
  type Throw,
  toRecord,
} from '../../src/core';
import type { Env } from './env';
import {
  type EndReason,
  type MatchServerMessage,
  type PlayerProfile,
  PROTOCOL_VERSION,
  type RejectReason,
  type RoundView,
  type ThrowMessage,
} from './protocol';
import { acceptSocket, close, openSockets, readMessage, send } from './sockets';

export const JOIN_MS = 15_000;
/** Includes the time the browser needs to animate the previous throw. */
export const TURN_MS = 45_000;
/** How long a player who was away can still read the result. */
export const RESULT_MS = 5 * 60_000;
export const MAX_TIMEOUTS_IN_A_ROW = 2;
/** Two players who never hit each other cannot keep a match alive forever. */
export const MAX_THROWS = 200;
const MAX_REJECTIONS = 20;
/** Two players, plus connections that are being replaced. */
const MAX_CONNECTIONS = 6;

/**
 * What the server throws for a player who ran out of time: backwards and as fast as possible.
 * Records can only pass the turn with a throw, and this one never reaches a gorilla.
 */
export const TIMEOUT_THROW: Throw = { angle: 180, velocity: 360 };

export interface Seat extends PlayerProfile {
  readonly token: string;
}

interface StoredMatch {
  /** Matches saved by an incompatible version are discarded. */
  readonly v: number;
  readonly seats: readonly [Seat, Seat];
  readonly status: 'waiting' | 'playing' | 'ended';
  readonly record: MatchRecord;
  /** When the current status or turn expires, in Unix milliseconds. */
  readonly deadline: number;
  readonly timeoutsInARow: readonly [number, number];
  readonly result: { readonly reason: EndReason; readonly winner: PlayerIndex | null } | null;
}

interface Connection {
  /** Null until the player proves who they are. */
  readonly player: PlayerIndex | null;
  readonly rejections: number;
}

const connectionOf = (ws: WebSocket): Connection => ws.deserializeAttachment();

function viewRound({ index, city, wind, craters }: Round): RoundView {
  return { index, city, wind, craters };
}

function leader([a, b]: readonly [number, number]): PlayerIndex | null {
  if (a === b) return null;
  return a > b ? 0 : 1;
}

/** One match. The only one who decides what happened in it. */
export class MatchRoom extends DurableObject<Env> {
  private stored: StoredMatch | null = null;
  private state!: MatchState;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const stored = ctx.storage.kv.get<StoredMatch>('match');
    if (stored?.v === PROTOCOL_VERSION) {
      this.stored = stored;
      this.state = replayMatch(stored.record);
    }
  }

  async create(seats: readonly [Seat, Seat]): Promise<void> {
    if (this.stored) throw new Error('The match already exists');
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    this.state = createMatch({ seed, pointsToWin: DEFAULT_POINTS_TO_WIN });
    await this.save({
      v: PROTOCOL_VERSION,
      seats,
      status: 'waiting',
      record: toRecord(this.state),
      deadline: Date.now() + JOIN_MS,
      timeoutsInARow: [0, 0],
      result: null,
    });
  }

  override fetch(): Response {
    if (this.ctx.getWebSockets().length >= MAX_CONNECTIONS) {
      return new Response('Too many connections', { status: 429 });
    }
    return acceptSocket(this.ctx, { player: null, rejections: 0 } satisfies Connection);
  }

  override async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const message = readMessage(ws, data);
    if (!message) return;
    const { stored } = this;
    if (!stored) return close(ws, 'matchNotFound');

    const { player } = connectionOf(ws);
    if (message.type === 'hello' && player === null) return this.enter(ws, stored, message.token);
    if (message.type === 'throw' && player !== null) {
      const reason = this.checkThrow(stored, player, message);
      if (reason) return this.reject(ws, reason);
      const { angle, velocity } = message;
      return this.applyThrow(stored, { angle, velocity }, false);
    }
    if (message.type === 'leave' && player !== null) {
      if (stored.status === 'ended') return;
      const winner = stored.status === 'playing' ? otherPlayer(player) : null;
      return this.finish(stored, 'left', winner);
    }
    close(ws, 'malformed');
  }

  override webSocketClose(ws: WebSocket): void {
    // Answer at once. Otherwise the browser only sees the connection close seconds later.
    ws.close();
    this.announceAbsence(ws);
  }

  override webSocketError(ws: WebSocket): void {
    this.announceAbsence(ws);
  }

  private announceAbsence(ws: WebSocket): void {
    const { player } = connectionOf(ws);
    if (player === null || this.stored?.status !== 'playing' || this.isConnected(player)) return;
    this.broadcast({ type: 'presence', player, connected: false });
  }

  /** Every status has a deadline, so a match always ends and its data is always deleted. */
  override async alarm(): Promise<void> {
    const { stored } = this;
    if (!stored) {
      for (const ws of openSockets(this.ctx)) close(ws, 'matchNotFound');
      return this.ctx.storage.deleteAll();
    }
    // Alarms can run more than once.
    if (Date.now() < stored.deadline) return this.ctx.storage.setAlarm(stored.deadline);

    if (stored.status === 'waiting') return this.finish(stored, 'no_show', null);
    if (stored.status === 'ended') {
      this.stored = null;
      return this.ctx.storage.deleteAll();
    }

    const player = this.state.turn;
    const timeoutsInARow: [number, number] = [...stored.timeoutsInARow];
    timeoutsInARow[player] += 1;
    if (timeoutsInARow[player] < MAX_TIMEOUTS_IN_A_ROW) {
      return this.applyThrow({ ...stored, timeoutsInARow }, TIMEOUT_THROW, true);
    }
    // Nobody wins if the opponent stopped playing too.
    const rival = otherPlayer(player);
    return this.finish(stored, 'abandoned', timeoutsInARow[rival] === 0 ? rival : null);
  }

  private async enter(ws: WebSocket, stored: StoredMatch, token: string): Promise<void> {
    const player = ([0, 1] as const).find((index) => stored.seats[index].token === token);
    if (player === undefined) return close(ws, 'wrongToken');
    if (stored.result) {
      send(ws, this.endMessage(stored.result));
      return close(ws, 'done');
    }

    const wasConnected = this.isConnected(player);
    for (const other of this.socketsOf(player)) close(other, 'replaced');
    ws.serializeAttachment({ player, rejections: 0 } satisfies Connection);

    if (stored.status === 'waiting' && this.isConnected(otherPlayer(player))) {
      const started = { ...stored, status: 'playing', deadline: Date.now() + TURN_MS } as const;
      await this.save(started);
      for (const index of [0, 1] as const) this.sync(started, index);
      return;
    }
    this.sync(stored, player);
    if (stored.status === 'playing' && !wasConnected) {
      this.broadcast({ type: 'presence', player, connected: true }, otherPlayer(player));
    }
  }

  private checkThrow(
    stored: StoredMatch,
    player: PlayerIndex,
    message: ThrowMessage,
  ): RejectReason | null {
    if (stored.status !== 'playing') return 'not_playing';
    if (message.turnNumber !== this.state.throws.length) return 'stale_turn';
    if (player !== this.state.turn) return 'not_your_turn';
    return isValidThrow(message) ? null : 'invalid_throw';
  }

  private reject(ws: WebSocket, reason: RejectReason): void {
    const connection = connectionOf(ws);
    const rejections = connection.rejections + 1;
    if (rejections > MAX_REJECTIONS) {
      close(ws, 'tooManyRejections');
      return;
    }
    ws.serializeAttachment({ ...connection, rejections } satisfies Connection);
    send(ws, { type: 'rejected', reason });
  }

  private async applyThrow(stored: StoredMatch, shot: Throw, auto: boolean): Promise<void> {
    const before = this.state;
    const { state } = playThrow(before, shot);
    this.state = state;
    const timeoutsInARow: [number, number] = [...stored.timeoutsInARow];
    if (!auto) timeoutsInARow[before.turn] = 0;
    const next = { ...stored, record: toRecord(state), timeoutsInARow };
    const thrown: MatchServerMessage = {
      type: 'thrown',
      turnNumber: before.throws.length,
      player: before.turn,
      throw: shot,
      auto,
      scores: state.scores,
      newRound: state.round.index === before.round.index ? null : viewRound(state.round),
      msLeft: TURN_MS,
    };

    if (state.winner !== null) return this.finish(next, 'points', state.winner, thrown);
    if (state.throws.length >= MAX_THROWS) {
      return this.finish(next, 'throw_limit', leader(state.scores), thrown);
    }
    await this.save({ ...next, deadline: Date.now() + TURN_MS });
    this.broadcast(thrown);
  }

  private async finish(
    stored: StoredMatch,
    reason: EndReason,
    winner: PlayerIndex | null,
    lastThrow?: MatchServerMessage,
  ): Promise<void> {
    const result = { reason, winner };
    await this.save({ ...stored, status: 'ended', result, deadline: Date.now() + RESULT_MS });
    if (lastThrow) this.broadcast(lastThrow);
    this.broadcast(this.endMessage(result));
    for (const ws of openSockets(this.ctx)) close(ws, 'done');
  }

  /** Memory changes first and in one step, so no other event can see a half-applied change. */
  private async save(stored: StoredMatch): Promise<void> {
    this.stored = stored;
    this.ctx.storage.kv.put('match', stored);
    await this.ctx.storage.setAlarm(stored.deadline);
  }

  private endMessage(result: NonNullable<StoredMatch['result']>): MatchServerMessage {
    const { scores } = this.state;
    return { type: 'end', ...result, scores, record: toRecord(this.state) };
  }

  /** Never includes the seed: it would reveal every future round. */
  private sync(stored: StoredMatch, you: PlayerIndex): void {
    const { round, scores, turn, throws, config } = this.state;
    const profile = ({ name, gorillaId }: Seat): PlayerProfile => ({ name, gorillaId });
    const message: MatchServerMessage = {
      type: 'sync',
      you,
      status: stored.status === 'waiting' ? 'waiting' : 'playing',
      players: [profile(stored.seats[0]), profile(stored.seats[1])],
      connected: [this.isConnected(0), this.isConnected(1)],
      match: { pointsToWin: config.pointsToWin, round: viewRound(round), scores, turn, throws },
      msLeft: Math.max(0, stored.deadline - Date.now()),
    };
    for (const ws of this.socketsOf(you)) send(ws, message);
  }

  private broadcast(message: MatchServerMessage, only?: PlayerIndex): void {
    const players = only === undefined ? ([0, 1] as const) : [only];
    for (const player of players) for (const ws of this.socketsOf(player)) send(ws, message);
  }

  private socketsOf(player: PlayerIndex): WebSocket[] {
    return openSockets(this.ctx).filter((ws) => connectionOf(ws).player === player);
  }

  private isConnected(player: PlayerIndex): boolean {
    return this.socketsOf(player).length > 0;
  }
}
