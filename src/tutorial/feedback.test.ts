import { describe, expect, it } from 'vitest';
import { type Round, simulateFlight, type Throw } from '../core';
import { type Feedback, judgeThrow } from './feedback';
import { PRACTICE_ROUNDS } from './scenes';

const [open, tower, windy] = PRACTICE_ROUNDS as [Round, Round, Round];

const judge = (round: Round, angle: number, velocity: number): Feedback => {
  const shot: Throw = { angle, velocity };
  return judgeThrow(round, shot, simulateFlight(round, 0, shot));
};

describe('judgeThrow', () => {
  it.each<[string, Round, number, number, Feedback]>([
    ['a hit', open, 45, 66, 'hit'],
    ['the starting values', open, 45, 50, 'short'],
    ['a throw that lands next to the rival', open, 45, 63, 'almostShort'],
    ['a throw just past the rival', open, 45, 69, 'almostLong'],
    ['a throw that leaves the city', open, 45, 120, 'long'],
    ['the throw that worked before, against the tower', tower, 45, 66, 'blocked'],
    ['a flat and fast throw against the tower', tower, 10, 200, 'blocked'],
    ['a throw that would not reach the rival without the tower', tower, 45, 45, 'short'],
    ['a throw that spends its strength going up', tower, 82, 66, 'steep'],
    ['a throw held back by the wind', windy, 66, 66, 'headwind'],
    ['a throw almost there against the wind', windy, 60, 71, 'almostShort'],
    ['a throw to the wrong side', open, 135, 60, 'behind'],
    ['a vertical throw that the wind brings back', windy, 89, 80, 'behind'],
    ['a throw too weak to leave the roof', open, 45, 1, 'short'],
    ['a vertical throw', open, 90, 40, 'self'],
    ['a throw to the feet', open, 300, 50, 'self'],
  ])('explains %s', (_, round, angle, velocity, expected) => {
    expect(judge(round, angle, velocity)).toBe(expected);
  });

  it('leads to a hit by following only its advice about velocity', () => {
    for (const start of [1, 50, 360]) {
      let [low, high] = [1, 360];
      let velocity = start;
      let throws = 1;
      for (; judge(open, 45, velocity) !== 'hit'; throws++) {
        const feedback = judge(open, 45, velocity);
        if (feedback === 'short' || feedback === 'almostShort') low = velocity + 1;
        else if (feedback === 'long' || feedback === 'almostLong') high = velocity - 1;
        else throw new Error(`Unexpected ${feedback} at ${velocity}`);
        velocity = Math.floor((low + high) / 2);
      }
      expect(throws).toBeLessThanOrEqual(9);
    }
  });
});
