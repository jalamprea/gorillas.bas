import { describe, expect, it, vi } from 'vitest';
import { type MatchState, replayMatch, simulateFlight, type Throw, toRecord } from '../core';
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
      seed: 7,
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
      seed: 7,
      sources: [player(false), player(true)],
      renderer,
      pointsToWin: 1,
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
      seed: 7,
      sources: [player(true), player(false)],
      renderer,
      pointsToWin: 1,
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
      seed: 7,
      sources: [player(false), second],
      renderer,
    });
    await expect(session.run(abort.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(second.requestThrow).not.toHaveBeenCalled();
  });
});
