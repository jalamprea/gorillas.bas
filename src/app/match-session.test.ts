import { describe, expect, it, vi } from 'vitest';
import {
  type MatchRecord,
  type MatchState,
  replayMatch,
  simulateFlight,
  type Throw,
  toRecord,
} from '../core';
import type { ThrowSource } from '../players/types';
import { createMatchSession } from './match-session';
import type { MatchSetup } from './types';

const setup: MatchSetup = {
  mode: 'solo',
  cpuLevel: 'normal',
  players: [
    { kind: 'human', name: 'Ana', gorillaId: 'a' },
    { kind: 'cpu', name: 'CPU', gorillaId: 'b' },
  ],
};

/** Finds a throw that hits the opponent, or anything else. */
function aim(state: MatchState, hit: boolean): Throw {
  for (let angle = 20; angle < 90; angle++) {
    for (let velocity = 20; velocity < 200; velocity += 2) {
      const { impact } = simulateFlight(state.round, state.turn, { angle, velocity });
      const opponent = impact.kind === 'gorilla' && impact.victim !== state.turn;
      if (hit ? opponent : impact.kind === 'building') return { angle, velocity };
    }
  }
  throw new Error('No throw found');
}

const player = (hit: boolean): ThrowSource => ({
  requestThrow: vi.fn(async (state: MatchState) => aim(state, hit)),
});

const recordOf = (pointsToWin: number, throws: readonly Throw[] = []): MatchRecord => ({
  version: 1,
  config: { seed: 7, pointsToWin },
  throws,
});

const fakeRenderer = () => ({
  show: vi.fn(),
  setActivePlayer: vi.fn(),
  animateTurn: vi.fn(async () => {}),
});

describe('createMatchSession', () => {
  it('plays until someone wins and returns a replayable match', async () => {
    const renderer = fakeRenderer();
    const session = createMatchSession({
      setup,
      record: recordOf(3),
      sources: [player(true), player(false)],
      renderer,
    });
    const final = await session.run(new AbortController().signal);
    expect(final.winner).toBe(0);
    expect(final.scores).toEqual([3, 0]);
    expect(renderer.animateTurn).toHaveBeenCalledTimes(final.throws.length);
    expect(replayMatch(toRecord(final))).toEqual(final);
  });

  it('reports who is acting and remembers throws within the round', async () => {
    const seen: unknown[] = [];
    const renderer = fakeRenderer();
    const session = createMatchSession({
      setup,
      record: recordOf(1),
      sources: [player(false), player(true)],
      renderer,
    });
    const stop = session.view.subscribe(({ status, player: who, previousThrows }) => {
      seen.push([status, who, previousThrows.map((shot) => shot !== null)]);
    });
    await session.run(new AbortController().signal);
    stop();
    expect(seen.slice(0, 4)).toEqual([
      ['aiming', 0, [false, false]],
      ['flying', 0, [false, false]],
      ['thinking', 1, [true, false]],
      ['flying', 1, [true, false]],
    ]);
    // A finished round forgets its throws.
    expect(session.view.value.previousThrows).toEqual([null, null]);
    expect(renderer.setActivePlayer.mock.calls).toEqual([[0], [1]]);
  });

  it('shows the new score at the moment of the hit', async () => {
    const shown: unknown[] = [];
    const renderer = {
      ...fakeRenderer(),
      animateTurn: vi.fn(async () => {
        shown.push(session.view.value.scores);
        session.onSceneEvent('gorillaHit');
        shown.push(session.view.value.scores);
      }),
    };
    const session = createMatchSession({
      setup,
      record: recordOf(1),
      sources: [player(true), player(false)],
      renderer,
    });
    await session.run(new AbortController().signal);
    expect(shown).toEqual([
      [0, 0],
      [1, 0],
    ]);
    expect(session.view.value.lastOutcome).toEqual({ thrower: 0, hit: 'opponent' });
  });

  it('stops when the player leaves during an animation', async () => {
    const abort = new AbortController();
    const second = player(true);
    const renderer = { ...fakeRenderer(), animateTurn: vi.fn(async () => abort.abort()) };
    const session = createMatchSession({
      setup,
      record: recordOf(3),
      sources: [player(false), second],
      renderer,
    });
    await expect(session.run(abort.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(second.requestThrow).not.toHaveBeenCalled();
  });

  it('saves every throw before showing it', async () => {
    const saved: MatchRecord[] = [];
    const renderer = {
      ...fakeRenderer(),
      animateTurn: vi.fn(async () =>
        expect(saved.length).toBe(renderer.animateTurn.mock.calls.length),
      ),
    };
    const session = createMatchSession({
      setup,
      record: recordOf(3),
      sources: [player(true), player(false)],
      renderer,
      onThrow: (record) => saved.push(record),
    });
    const final = await session.run(new AbortController().signal);
    expect(saved.at(-1)).toEqual(toRecord(final));
    expect(saved.map(({ throws }) => throws.length)).toEqual(final.throws.map((_, i) => i + 1));
  });

  it('continues from any throw and ends the same way', async () => {
    const play = async (record: MatchRecord) => {
      const renderer = fakeRenderer();
      const session = createMatchSession({
        setup,
        record,
        sources: [player(true), player(false)],
        renderer,
      });
      const start = session.view.value;
      return { start, session, renderer, final: await session.run(new AbortController().signal) };
    };
    const whole = await play(recordOf(3));
    for (let count = 1; count <= whole.final.throws.length; count++) {
      const throws = whole.final.throws.slice(0, count);
      const { start, final, session } = await play(recordOf(3, throws));
      expect(start.state).toEqual(replayMatch(recordOf(3, throws)));
      expect(final).toEqual(whole.final);
      expect(session.earlierThrows[(count - 1) % 2]).toEqual(throws.at(-1));
    }
  });

  it('remembers the throws and flights of the current round', () => {
    const renderer = fakeRenderer();
    const miss = aim(replayMatch(recordOf(3)), false);
    const session = createMatchSession({
      setup,
      record: recordOf(3, [miss]),
      sources: [player(true), player(false)],
      renderer,
    });
    expect(session.view.value).toMatchObject({ player: 1, previousThrows: [miss, null] });
    void session.run(AbortSignal.abort()).catch(() => {});
    const [, flights] = renderer.show.mock.calls[0]!;
    expect(flights[0].path.length).toBeGreaterThan(5);
    expect(flights[1]).toBeNull();
  });
});
