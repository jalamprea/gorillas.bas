import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CpuLevel } from '../app/types';
import {
  createMatch,
  createRng,
  createSolid,
  isValidThrow,
  type MatchState,
  type PlayerIndex,
  playThrow,
  type Round,
  simulateFlight,
  type Throw,
} from '../core';
import { chooseCpuThrow, createCpuSource } from './cpu';

const LEVELS: readonly CpuLevel[] = ['easy', 'normal', 'hard'];

/** Backwards at full speed: leaves the city between the gorillas untouched. */
const AWAY: Throw = { angle: 180, velocity: 360 };

type Chooser = (state: MatchState) => Throw;

const cpu =
  (level: CpuLevel): Chooser =>
  (state) =>
    chooseCpuThrow(state, state.turn, level);

/** Guesses 45 degrees and nudges the velocity after each miss, without knowing the physics. */
function createNovice(seed: number): Chooser {
  const rng = createRng(seed);
  let round = -1;
  let velocity = 0;
  let last: Throw | null = null;
  let before: Round | null = null;
  return (state) => {
    if (state.round.index !== round || !last || !before) {
      round = state.round.index;
      velocity = rng.int(45, 95);
    } else {
      const { impact } = simulateFlight(before, state.turn, last);
      const target = state.round.city.gorillas[state.turn === 0 ? 1 : 0].x;
      const short = state.turn === 0 ? impact.at.x < target : impact.at.x > target;
      velocity += (short ? 1 : -1) * rng.int(2, 10);
    }
    before = state.round;
    last = { angle: rng.int(45, 60), velocity: Math.max(1, velocity) };
    return last;
  };
}

/** Plays a whole match. Fails if it does not end within `limit` throws. */
function play(seed: number, players: readonly [Chooser, Chooser], limit = 200): MatchState {
  let state = createMatch({ seed, pointsToWin: 3 });
  while (state.winner === null) {
    if (state.throws.length >= limit) throw new Error(`Match ${seed} does not end`);
    const shot = players[state.turn](state);
    if (!isValidThrow(shot)) throw new Error(`Invalid throw in match ${seed}`);
    state = playThrow(state, shot).state;
  }
  return state;
}

/** How many throws each side needs to hit when only that side is trying. */
function throwsToHit(seed: number, player: PlayerIndex, level: CpuLevel): number {
  let state = createMatch({ seed, pointsToWin: 1 });
  let own = 0;
  while (own < 60) {
    const isCpu = state.turn === player;
    const shot = isCpu ? cpu(level)(state) : AWAY;
    if (isCpu) own++;
    const result = playThrow(state, shot);
    if (result.scorer !== null) return result.scorer === player ? own : Number.POSITIVE_INFINITY;
    state = result.state;
  }
  return Number.POSITIVE_INFINITY;
}

function findHit(state: MatchState): Throw {
  for (let angle = 30; angle <= 85; angle++) {
    for (let velocity = 30; velocity <= 200; velocity++) {
      const shot = { angle, velocity };
      if (playThrow(state, shot).scorer === state.turn) return shot;
    }
  }
  throw new Error('No throw found');
}

function median(values: readonly number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
}

/** A match whose first round has solid walls and any wind. */
function customMatch(walls: readonly { x: number; width: number; top: number }[], wind: number) {
  const state = createMatch({ seed: 5, pointsToWin: 1 });
  const buildings = [
    ...state.round.city.buildings,
    ...walls.map((wall) => ({ ...wall, color: 0 as const, detailSeed: 0 })),
  ];
  return { ...state, round: { ...state.round, wind, solid: createSolid(buildings) } };
}

describe('chooseCpuThrow', () => {
  it.each(LEVELS)('finishes matches against itself with valid throws on %s', (level) => {
    for (let seed = 0; seed < 8; seed++) {
      const { throws } = play(seed, [cpu(level), cpu(level)]);
      expect(throws.length).toBeLessThan(120);
    }
  });

  it('gives the same throw for the same state, without changing it', () => {
    let state = createMatch({ seed: 77, pointsToWin: 3 });
    for (let i = 0; i < 12 && state.winner === null; i++) {
      const copy = structuredClone(state);
      const shot = chooseCpuThrow(state, state.turn, 'normal');
      expect(chooseCpuThrow(copy, state.turn, 'normal')).toEqual(shot);
      expect(state).toEqual(copy);
      state = playThrow(state, shot).state;
    }
  });

  it('needs fewer throws on harder levels and rarely hits first', () => {
    const results = LEVELS.map((level) =>
      Array.from({ length: 50 }, (_, seed) => throwsToHit(seed, (seed % 2) as PlayerIndex, level)),
    );
    const [easy, normal, hard] = results.map(median) as [number, number, number];
    expect(easy).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(1);
    const firstHits = results.map((list) => list.filter((count) => count === 1).length / 50);
    expect(firstHits[0]).toBeLessThan(0.08);
    expect(firstHits[1]).toBeLessThan(0.2);
    expect(firstHits[2]).toBeLessThan(0.4);
  });

  it('never hits itself in ordinary cities', () => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < 40; seed++) {
        const state = createMatch({ seed, pointsToWin: 3 });
        for (const player of [0, 1] as const) {
          const { impact } = simulateFlight(
            state.round,
            player,
            chooseCpuThrow(state, player, level),
          );
          expect(impact.kind === 'gorilla' && impact.victim === player).toBe(false);
        }
      }
    }
  });

  it('forgets the previous round', () => {
    const afterRound = (missByPlayer1: Throw) => {
      let state = createMatch({ seed: 9, pointsToWin: 3 });
      state = playThrow(state, AWAY).state;
      state = playThrow(state, missByPlayer1).state;
      state = playThrow(state, findHit(state)).state;
      expect(state).toMatchObject({ turn: 1, round: { index: 1 } });
      return chooseCpuThrow(state, 1, 'easy');
    };
    expect(afterRound({ angle: 120, velocity: 90 })).toEqual(
      afterRound({ angle: 60, velocity: 200 }),
    );
  });

  it('corrects its previous throw instead of guessing again', () => {
    const next = (seed: number, velocity: number) => {
      let state = createMatch({ seed, pointsToWin: 3 });
      const played = playThrow(state, { angle: 60, velocity });
      if (played.flight.impact.kind !== 'out') return null;
      state = playThrow(played.state, AWAY).state;
      return chooseCpuThrow(state, 0, 'easy');
    };
    let compared = 0;
    for (let seed = 0; seed < 60; seed++) {
      const long = next(seed, 110);
      const veryLong = next(seed, 130);
      // Another angle is chosen when a building is in the way.
      if (long?.angle !== 60 || veryLong?.angle !== 60) continue;
      compared++;
      expect(long.velocity).toBeLessThan(110);
      expect(veryLong.velocity).toBeLessThan(130);
      expect(veryLong.velocity).not.toBe(long.velocity);
    }
    expect(compared).toBeGreaterThan(20);
  });

  it('decides the same with or without having seen the match before', () => {
    const { config, throws } = play(31, [cpu('easy'), cpu('easy')]);
    const states = [createMatch(config)];
    for (const shot of throws.slice(0, -1)) states.push(playThrow(states.at(-1)!, shot).state);
    const decide = (state: MatchState) => chooseCpuThrow(state, state.turn, 'easy');
    // Backwards, no decision can build on the one before.
    const backwards = states.toReversed().map(decide).toReversed();
    expect(backwards).toEqual(throws);
  });

  it('beats a novice more often on harder levels, and loses some matches', () => {
    const wins = LEVELS.map((level) => {
      let count = 0;
      for (let seed = 0; seed < 10; seed++) {
        const novice = createNovice(seed);
        const cpuSide = (seed % 2) as PlayerIndex;
        const players: [Chooser, Chooser] =
          cpuSide === 0 ? [cpu(level), novice] : [novice, cpu(level)];
        if (play(seed, players).winner === cpuSide) count++;
      }
      return count;
    });
    expect(wins[0]).toBeLessThan(wins[2]!);
    expect(wins[0]).toBeLessThan(9);
    expect(wins[2]).toBeGreaterThan(7);
  });

  it.each([
    { name: 'a wall up to the sky', walls: [{ x: 300, width: 30, top: 0 }], wind: 0 },
    { name: 'a thick wall and headwind', walls: [{ x: 280, width: 80, top: 0 }], wind: -15 },
    { name: 'a wall that must be dug', walls: [{ x: 300, width: 8, top: 0 }], wind: -45 },
    { name: 'headwind', walls: [], wind: -60 },
    { name: 'tailwind', walls: [], wind: 60 },
    { name: 'impossible headwind', walls: [], wind: -1000 },
  ])('keeps throwing safely with $name', ({ walls, wind }) => {
    let state: MatchState = customMatch(walls, wind);
    let hit = false;
    for (let i = 0; i < 100 && !hit; i++) {
      // No history, because these rounds cannot be reproduced from a seed. Another seed each time
      // makes every throw a new first guess.
      state = { ...state, turn: 0, throws: [], config: { seed: i, pointsToWin: 1 } };
      const shot = chooseCpuThrow(state, 0, 'hard');
      expect(isValidThrow(shot)).toBe(true);
      const result = playThrow(state, shot);
      hit = result.scorer !== null;
      state = result.state;
    }
    // Over the wall or through it.
    if (walls.length > 0) expect(hit).toBe(true);
  });

  it('stays valid on a world with no buildings or full of them', () => {
    const state = createMatch({ seed: 3, pointsToWin: 3 });
    for (const fill of [0, 1]) {
      const solid = new Uint8Array(state.round.solid.length).fill(fill);
      for (const player of [0, 1] as const) {
        const shot = chooseCpuThrow({ ...state, round: { ...state.round, solid } }, player, 'hard');
        expect(isValidThrow(shot)).toBe(true);
      }
    }
  });
});

describe('createCpuSource', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const state = createMatch({ seed: 12, pointsToWin: 3 });

  it('waits before answering', async () => {
    const settled = vi.fn();
    const request = createCpuSource('normal').requestThrow(state, 0, new AbortController().signal);
    void request.then(settled);
    await vi.advanceTimersByTimeAsync(500);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(700);
    expect(settled).toHaveBeenCalledWith(chooseCpuThrow(state, 0, 'normal'));
  });

  it('accepts another pause', async () => {
    const source = createCpuSource('hard', { thinkingMs: 10 });
    const request = source.requestThrow(state, 0, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(10);
    await expect(request).resolves.toEqual(chooseCpuThrow(state, 0, 'hard'));
  });

  it('rejects and clears its timer when the match is left', async () => {
    const controller = new AbortController();
    const request = createCpuSource('easy').requestThrow(state, 0, controller.signal);
    const rejection = expect(request).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await rejection;
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects at once when it was already left', async () => {
    const request = createCpuSource('easy').requestThrow(state, 0, AbortSignal.abort('left'));
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
  });
});
