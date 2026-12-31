import { env, exports } from 'cloudflare:workers';
import { expect } from 'vitest';
import {
  carveCrater,
  createSolid,
  type MatchState,
  otherPlayer,
  type PlayerIndex,
  playThrow,
  type Round,
  simulateFlight,
  type Throw,
} from '../../src/core';
import type { MatchRoom } from '../src/match-room';
import {
  type ClientMessage,
  type MatchServerMessage,
  matchPath,
  PONG,
  PROTOCOL_VERSION,
  QUEUE_PATH,
  type QueueServerMessage,
  type RoundView,
} from '../src/protocol';

type ServerMessage = QueueServerMessage | MatchServerMessage;
type MessageOf<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;

export function request(path: string, headers: Record<string, string> = {}): Promise<Response> {
  return exports.default.fetch(`https://game.test${path}`, {
    headers: { Upgrade: 'websocket', ...headers },
  });
}

/** A connection that keeps every message until the test asks for it. */
export class Connection {
  readonly closed: Promise<number>;
  readonly raw: string[] = [];
  private readonly inbox: ServerMessage[] = [];
  private wake: () => void = () => {};

  private constructor(private readonly ws: WebSocket) {
    this.closed = new Promise((resolve) => {
      ws.addEventListener('close', (event) => resolve(event.code));
    });
    ws.addEventListener('message', (event) => {
      this.raw.push(event.data as string);
      if (event.data !== PONG) this.inbox.push(JSON.parse(event.data as string));
      this.wake();
    });
    ws.accept();
  }

  static async open(path: string): Promise<Connection> {
    const { webSocket, status } = await request(path);
    if (!webSocket) throw new Error(`Connection refused with status ${status}`);
    return new Connection(webSocket);
  }

  sendRaw(data: string | ArrayBuffer): void {
    this.ws.send(data);
  }

  send(message: ClientMessage): void {
    this.sendRaw(JSON.stringify(message));
  }

  drop(): void {
    this.ws.close(1000);
  }

  /** The next message, which must be of the given type. */
  async next<T extends ServerMessage['type']>(type: T): Promise<MessageOf<T>> {
    while (this.inbox.length === 0) {
      await new Promise<void>((resolve) => {
        this.wake = resolve;
      });
    }
    const message = this.inbox.shift()!;
    expect(message).toMatchObject({ type });
    return message as MessageOf<T>;
  }
}

export interface Ticket {
  readonly matchId: string;
  readonly token: string;
}

export async function joinQueue(name: string): Promise<Connection> {
  const connection = await Connection.open(QUEUE_PATH);
  connection.send({ type: 'join', v: PROTOCOL_VERSION, name, gorillaId: 'classic' });
  return connection;
}

export async function pair(): Promise<[Ticket, Ticket]> {
  const ana = await joinQueue('Ana');
  await ana.next('waiting');
  const leo = await joinQueue('Leo');
  return [await ana.next('matched'), await leo.next('matched')];
}

export async function enter({ matchId, token }: Ticket): Promise<Connection> {
  const connection = await Connection.open(matchPath(matchId));
  connection.send({ type: 'hello', v: PROTOCOL_VERSION, token });
  return connection;
}

export function roomOf({ matchId }: Ticket): DurableObjectStub<MatchRoom> {
  return env.MATCH_ROOM.get(env.MATCH_ROOM.idFromString(matchId));
}

function buildRound(view: RoundView): Round {
  return { ...view, solid: view.craters.reduce(carveCrater, createSolid(view.city.buildings)) };
}

/** What a browser would do: follow the match with the core and only the public messages. */
export class Player {
  readonly you: PlayerIndex;
  state: MatchState;

  private constructor(
    readonly ticket: Ticket,
    readonly connection: Connection,
    readonly sync: MessageOf<'sync'>,
  ) {
    const { pointsToWin, round, ...match } = sync.match;
    this.you = sync.you;
    // The seed is unknown, so rounds always come from the server.
    this.state = {
      ...match,
      config: { seed: 0, pointsToWin },
      round: buildRound(round),
      winner: null,
    };
  }

  static async fromSync(ticket: Ticket, connection: Connection): Promise<Player> {
    return new Player(ticket, connection, await connection.next('sync'));
  }

  throw({ angle, velocity }: Throw, turnNumber = this.state.throws.length): void {
    this.connection.send({ type: 'throw', turnNumber, angle, velocity });
  }

  async follow(): Promise<MessageOf<'thrown'>> {
    const message = await this.connection.next('thrown');
    expect(message).toMatchObject({
      turnNumber: this.state.throws.length,
      player: this.state.turn,
    });
    const { state } = playThrow(this.state, message.throw);
    expect(state.scores).toEqual(message.scores);
    this.state = message.newRound ? { ...state, round: buildRound(message.newRound) } : state;
    return message;
  }
}

/** Two players in a match that has just started, in turn order. */
export async function startMatch(): Promise<[Player, Player]> {
  const tickets = await pair();
  const first = await enter(tickets[0]);
  expect(await first.next('sync')).toMatchObject({ status: 'waiting' });
  const second = await enter(tickets[1]);
  const players = [
    await Player.fromSync(tickets[0], first),
    await Player.fromSync(tickets[1], second),
  ] as const;
  return players[0].you === 0 ? [players[0], players[1]] : [players[1], players[0]];
}

export function findThrow(state: MatchState, wanted: 'hit' | 'miss'): Throw {
  for (let angle = 20; angle <= 160; angle += 1) {
    for (let velocity = 20; velocity <= 200; velocity += 2) {
      const { impact } = simulateFlight(state.round, state.turn, { angle, velocity });
      const found =
        wanted === 'hit'
          ? impact.kind === 'gorilla' && impact.victim === otherPlayer(state.turn)
          : impact.kind !== 'gorilla';
      if (found) return { angle, velocity };
    }
  }
  throw new Error(`No throw found: ${wanted}`);
}

/** Make the player on turn throw, and let both follow it. */
export async function play(players: readonly [Player, Player], shot: Throw): Promise<void> {
  players[players[0].state.turn].throw(shot);
  for (const player of players) await player.follow();
}
