import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRound, replayMatch, simulateFlight } from '../../src/core';
import { JOIN_MS, MAX_THROWS, RESULT_MS, TIMEOUT_THROW, TURN_MS } from '../src/match-room';
import { CLOSE, matchPath, PING, PROTOCOL_VERSION, QUEUE_PATH } from '../src/protocol';
import {
  Connection,
  enter,
  findThrow,
  joinQueue,
  Player,
  pair,
  play,
  request,
  roomOf,
  startMatch,
  type Ticket,
} from './client';

/** Move the clock forward and run the alarm that is due. */
async function expire(ticket: Ticket, ms: number): Promise<void> {
  vi.setSystemTime(Date.now() + ms);
  expect(await runDurableObjectAlarm(roomOf(ticket))).toBe(true);
}

afterEach(() => {
  vi.useRealTimers();
});

describe('connections', () => {
  it('only accepts WebSockets from the same site on known paths', async () => {
    expect((await request('/api/online/other')).status).toBe(404);
    expect((await request(matchPath('0'.repeat(64)))).status).toBe(404);
    expect((await request(QUEUE_PATH, { Upgrade: '' })).status).toBe(426);
    expect((await request(QUEUE_PATH, { Origin: 'https://other.test' })).status).toBe(403);
    expect((await request(QUEUE_PATH, { Origin: 'https://game.test' })).status).toBe(101);
  });

  it.each([
    ['text that is not JSON', 'hi', CLOSE.malformed],
    ['an unknown type', '{"type":"win"}', CLOSE.malformed],
    ['binary data', new ArrayBuffer(8), CLOSE.malformed],
    ['a huge message', 'x'.repeat(100_000), CLOSE.tooLarge],
    ['another version', '{"type":"join","v":0}', CLOSE.wrongVersion],
    ['an empty name', '{"type":"join","v":1,"name":"\\u202e ","gorillaId":"a"}', CLOSE.malformed],
  ])('closes the queue after %s', async (_, data, code) => {
    const connection = await Connection.open(QUEUE_PATH);
    connection.sendRaw(data);
    expect(await connection.closed).toBe(code);
  });
});

describe('matchmaking', () => {
  it('pairs players in order of arrival, also after hibernating', async () => {
    const ana = await joinQueue('  Ana\u202e\n ');
    await ana.next('waiting');
    await evictDurableObject(env.MATCHMAKER.getByName('global'));
    const leo = await joinQueue('Leo');
    const tickets = [await ana.next('matched'), await leo.next('matched')] as const;
    expect(tickets[0].matchId).toBe(tickets[1].matchId);
    expect(tickets[0].token).not.toBe(tickets[1].token);
    expect(await ana.closed).toBe(CLOSE.done);

    const { players, you } = await (await enter(tickets[0])).next('sync');
    expect(players[you].name).toBe('Ana');
  });

  it('forgets players who leave the queue', async () => {
    const gone = await joinQueue('Gone');
    await gone.next('waiting');
    gone.drop();
    await gone.closed;
    const ana = await joinQueue('Ana');
    await ana.next('waiting');
    const leo = await joinQueue('Leo');
    await Promise.all([ana.next('matched'), leo.next('matched')]);
  });
});

describe('a match', () => {
  it('is played until the end by two clients that never see the seed', async () => {
    const players = await startMatch();
    while (players[0].state.winner === null) {
      const { state } = players[0];
      await play(players, findThrow(state, state.turn === 0 ? 'hit' : 'miss'));
    }
    const { type, ...result } = await players[0].connection.next('end');
    expect(await players[1].connection.next('end')).toEqual({ type, ...result });
    expect(result).toMatchObject({ reason: 'points', winner: 0, scores: [3, 0] });
    expect(await players[0].connection.closed).toBe(CLOSE.done);

    const replay = replayMatch(result.record);
    expect(replay).toMatchObject({ winner: 0, scores: [3, 0] });
    expect(replay.round).toEqual(players[1].state.round);
    const beforeEnd = players.flatMap(({ connection }) => connection.raw.slice(0, -1));
    expect(beforeEnd.join()).not.toContain(String(result.record.config.seed));
  });

  it('rejects illegal throws without changing anything', async () => {
    const players = await startMatch();
    const [first, second] = players;
    const good = findThrow(first.state, 'miss');
    const rejection = async (player: Player) => (await player.connection.next('rejected')).reason;

    second.throw(good);
    expect(await rejection(second)).toBe('not_your_turn');
    for (const shot of [
      { angle: 361, velocity: 50 },
      { angle: 45.5, velocity: 50 },
      { angle: 45, velocity: 0 },
    ]) {
      first.throw(shot);
      expect(await rejection(first)).toBe('invalid_throw');
    }
    first.throw(good, 2);
    expect(await rejection(first)).toBe('stale_turn');

    await play(players, good);
    first.throw(good, 0);
    expect(await rejection(first)).toBe('stale_turn');
  });

  it('disconnects a client that insists on illegal throws', async () => {
    const [, second] = await startMatch();
    for (let i = 0; i <= 20; i++) second.throw({ angle: 45, velocity: 50 });
    expect(await second.connection.closed).toBe(CLOSE.tooManyRejections);
  });

  it('only lets its players in', async () => {
    const [ticket] = await pair();
    const stranger = await enter({ ...ticket, token: 'guess' });
    expect(await stranger.closed).toBe(CLOSE.wrongToken);
    const silent = await Connection.open(matchPath(ticket.matchId));
    silent.send({ type: 'throw', turnNumber: 0, angle: 45, velocity: 50 });
    expect(await silent.closed).toBe(CLOSE.malformed);
  });

  it('answers pings', async () => {
    const [first] = await startMatch();
    first.connection.sendRaw(PING);
    await vi.waitFor(() => expect(first.connection.raw).toContain('pong'));
  });

  it('ends when a player leaves', async () => {
    const [first, second] = await startMatch();
    first.connection.send({ type: 'leave' });
    expect(await second.connection.next('end')).toMatchObject({ reason: 'left', winner: 1 });
  });
});

describe('reconnection', () => {
  it('gives the match back after a disconnection and an eviction', async () => {
    const players = await startMatch();
    const [first, second] = players;
    await play(players, findThrow(first.state, 'miss'));
    await play(players, findThrow(first.state, 'hit'));

    first.connection.drop();
    expect(await second.connection.next('presence')).toMatchObject({ player: 0, connected: false });
    await evictDurableObject(roomOf(first.ticket));

    const back = await Player.fromSync(first.ticket, await enter(first.ticket));
    expect(await second.connection.next('presence')).toMatchObject({ player: 0, connected: true });
    expect(back.you).toBe(0);
    expect(back.state).toEqual({ ...second.state, config: back.state.config });
    // The connection of the other player survived the eviction too.
    await play([back, second], findThrow(back.state, 'miss'));
  });

  it('rebuilds the craters', async () => {
    const players = await startMatch();
    const [first, second] = players;
    while (first.state.round.craters.length === 0) {
      const { round, turn } = first.state;
      const angles = Array.from({ length: 140 }, (_, i) => i + 20);
      const angle = angles.find(
        (a) => simulateFlight(round, turn, { angle: a, velocity: 40 }).impact.kind === 'building',
      );
      await play(players, { angle: angle!, velocity: 40 });
    }
    const back = await Player.fromSync(first.ticket, await enter(first.ticket));
    expect(back.state.round).toEqual(second.state.round);
  });

  it('replaces the previous connection of the same player', async () => {
    const [first, second] = await startMatch();
    const back = await Player.fromSync(first.ticket, await enter(first.ticket));
    expect(await first.connection.closed).toBe(CLOSE.replaced);
    // No presence message in between: the player never left.
    await play([back, second], findThrow(back.state, 'miss'));
  });
});

describe('time limits', () => {
  it('uses a throw that never scores', () => {
    for (let seed = 0; seed < 500; seed++) {
      const round = createRound(seed, 0);
      for (const player of [0, 1] as const) {
        expect(simulateFlight(round, player, TIMEOUT_THROW).impact.kind).not.toBe('gorilla');
      }
    }
  });

  it('passes the turn once and then gives the match to the player who stayed', async () => {
    const [first, second] = await startMatch();
    first.connection.drop();
    await second.connection.next('presence');

    await expire(first.ticket, TURN_MS);
    expect(await second.follow()).toMatchObject({ player: 0, auto: true, scores: [0, 0] });
    second.throw(findThrow(second.state, 'miss'));
    await second.follow();
    await expire(first.ticket, TURN_MS);

    const { record, ...end } = await second.connection.next('end');
    expect(end).toMatchObject({ reason: 'abandoned', winner: 1 });
    expect(replayMatch(record)).toMatchObject({ scores: end.scores, winner: null });

    // The result waits for the player who was away, and then everything is deleted.
    const late = await enter(first.ticket);
    expect(await late.next('end')).toMatchObject(end);
    await expire(first.ticket, RESULT_MS);
    expect(await (await enter(first.ticket)).closed).toBe(CLOSE.matchNotFound);
  });

  it('forgives a timeout after the player throws again', async () => {
    const players = await startMatch();
    for (let i = 0; i < 2; i++) {
      await expire(players[0].ticket, TURN_MS);
      for (const player of players) expect(await player.follow()).toMatchObject({ auto: true });
      await play(players, findThrow(players[0].state, 'miss'));
      await play(players, findThrow(players[0].state, 'miss'));
      await play(players, findThrow(players[0].state, 'miss'));
    }
  });

  it('ends without a winner when both players are gone', async () => {
    const [first, second] = await startMatch();
    first.connection.drop();
    second.connection.drop();
    for (let i = 0; i < 3; i++) await expire(first.ticket, TURN_MS);
    const late = await enter(second.ticket);
    expect(await late.next('end')).toMatchObject({ reason: 'abandoned', winner: null });
  });

  it('ignores an alarm that runs too early', async () => {
    const players = await startMatch();
    await runDurableObjectAlarm(roomOf(players[0].ticket));
    await play(players, findThrow(players[0].state, 'miss'));
    // It is still scheduled for the current turn.
    await expire(players[0].ticket, TURN_MS);
    expect(await players[0].follow()).toMatchObject({ player: 1, auto: true });
  });

  it('ends when the opponent never arrives', async () => {
    const [ticket] = await pair();
    const alone = await enter(ticket);
    await alone.next('sync');
    await expire(ticket, JOIN_MS);
    expect(await alone.next('end')).toMatchObject({ reason: 'no_show', winner: null });
  });

  it('ends after too many throws', async () => {
    const players = await startMatch();
    for (let i = 0; i < MAX_THROWS; i++) await play(players, TIMEOUT_THROW);
    const end = await players[0].connection.next('end');
    expect(end).toMatchObject({ reason: 'throw_limit', winner: null });
    expect(end.record.throws).toHaveLength(MAX_THROWS);
  });

  it('discards matches saved by another version of the rules', async () => {
    const [first, second] = await startMatch();
    const room = roomOf(first.ticket);
    await runInDurableObject(room, (_, { storage }) => {
      storage.kv.put('match', { ...storage.kv.get<object>('match'), v: PROTOCOL_VERSION - 1 });
    });
    await evictDurableObject(room);
    second.throw({ angle: 45, velocity: 50 });
    expect(await second.connection.closed).toBe(CLOSE.matchNotFound);
    await expire(first.ticket, TURN_MS);
    expect(await first.connection.closed).toBe(CLOSE.matchNotFound);
    const left = await runInDurableObject(room, (_, { storage }) => [...storage.kv.list()]);
    expect(left).toEqual([]);
  });
});
