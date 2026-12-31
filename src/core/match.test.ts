import { describe, expect, it } from 'vitest';
import { createMatch, isValidThrow, playThrow, replayMatch, toRecord } from './match';
import { simulateFlight } from './physics';
import type { MatchState, Throw } from './types';

/** Search for a throw with the wanted result from the current state. */
function find(state: MatchState, wanted: 'opponent' | 'self' | 'building' | 'out'): Throw {
  for (let angle = 20; angle <= 180; angle += 1) {
    for (let velocity = 1; velocity <= 200; velocity += 3) {
      const { impact } = simulateFlight(state.round, state.turn, { angle, velocity });
      const result =
        impact.kind === 'gorilla'
          ? impact.victim === state.turn
            ? 'self'
            : 'opponent'
          : impact.kind;
      if (result === wanted) return { angle, velocity };
    }
  }
  throw new Error(`No throw found: ${wanted}`);
}

const start = () => createMatch({ seed: 2026, pointsToWin: 3 });

describe('match', () => {
  it('starts with player 1 and no points', () => {
    expect(start()).toMatchObject({ turn: 0, scores: [0, 0], winner: null, throws: [] });
  });

  it('changes the turn and leaves a crater after hitting a building', () => {
    const state = start();
    const shot = find(state, 'building');
    const { state: next, scorer, flight } = playThrow(state, shot);
    expect(scorer).toBeNull();
    expect(next).toMatchObject({ turn: 1, scores: [0, 0], throws: [shot] });
    expect(next.round.craters).toEqual([flight.impact.at]);
    expect(state.round.craters).toEqual([]);
  });

  it('lets a repeated throw go through the crater', () => {
    const state = start();
    const shot = find(state, 'building');
    const first = playThrow(state, shot);
    const second = simulateFlight(first.state.round, 0, shot);
    expect(second.path.length).toBeGreaterThanOrEqual(first.flight.path.length);
    expect(second.impact.at).not.toEqual(first.flight.impact.at);
  });

  it('changes the turn after leaving the screen', () => {
    const state = start();
    const { state: next } = playThrow(state, find(state, 'out'));
    expect(next).toMatchObject({ turn: 1, scores: [0, 0] });
    expect(next.round).toBe(state.round);
  });

  it('scores, starts a new round and still changes the turn', () => {
    const state = start();
    const { state: next, scorer } = playThrow(state, find(state, 'opponent'));
    expect(scorer).toBe(0);
    expect(next).toMatchObject({ turn: 1, scores: [1, 0] });
    expect(next.round.index).toBe(1);
    expect(next.round.craters).toEqual([]);
    expect(next.round.city).not.toEqual(state.round.city);
  });

  it('gives the point to the opponent after hitting yourself', () => {
    const state = start();
    const { state: next, scorer } = playThrow(state, find(state, 'self'));
    expect(scorer).toBe(1);
    expect(next.scores).toEqual([0, 1]);
  });

  it('ends at 3 points and can be replayed', () => {
    let state = start();
    while (state.winner === null) {
      state = playThrow(state, find(state, state.turn === 0 ? 'opponent' : 'building')).state;
    }
    expect(state.winner).toBe(0);
    expect(state.scores).toEqual([3, 0]);
    const finished = state;
    expect(() => playThrow(finished, { angle: 45, velocity: 50 })).toThrow('over');
    expect(replayMatch(JSON.parse(JSON.stringify(toRecord(finished))))).toEqual(finished);
  });

  it.each([
    { angle: -1, velocity: 50 },
    { angle: 361, velocity: 50 },
    { angle: 45.5, velocity: 50 },
    { angle: 45, velocity: 0 },
    { angle: 45, velocity: 361 },
    { angle: 45, velocity: 10.5 },
    { angle: Number.NaN, velocity: 50 },
  ])('rejects $angle° at $velocity', (shot) => {
    const state = start();
    expect(isValidThrow(shot)).toBe(false);
    expect(() => playThrow(state, shot)).toThrow(RangeError);
    expect(state).toEqual(start());
  });

  it('rejects an invalid configuration', () => {
    expect(() => createMatch({ seed: -1, pointsToWin: 3 })).toThrow(RangeError);
    expect(() => createMatch({ seed: 1, pointsToWin: 0 })).toThrow(RangeError);
  });

  it('keeps the known result of a reference match', () => {
    // Guards replays: this must not change without a new record version.
    const throws = [
      { angle: 45, velocity: 60 },
      { angle: 60, velocity: 70 },
      { angle: 50, velocity: 75 },
      { angle: 45, velocity: 65 },
    ];
    const state = replayMatch({ version: 1, config: { seed: 1991, pointsToWin: 3 }, throws });
    expect({
      scores: state.scores,
      round: state.round.index,
      wind: state.round.wind,
      craters: state.round.craters,
    }).toMatchInlineSnapshot(`
      {
        "craters": [
          {
            "x": 318,
            "y": 154,
          },
          {
            "x": 64,
            "y": 182,
          },
          {
            "x": 88,
            "y": 182,
          },
        ],
        "round": 0,
        "scores": [
          0,
          0,
        ],
        "wind": -4,
      }
    `);
  });
});
