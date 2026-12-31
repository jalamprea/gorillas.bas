import { describe, expect, it } from 'vitest';
import { type Round, simulateFlight, type Throw } from '../core';
import { createPractice, type Practice, playPracticeThrow } from './practice';
import { PRACTICE_ROUNDS } from './scenes';

const [open, tower, windy] = PRACTICE_ROUNDS as [Round, Round, Round];
const START: Throw = { angle: 45, velocity: 50 };

function hits(round: Round, { angle, velocity }: Throw): boolean {
  const { impact } = simulateFlight(round, 0, { angle, velocity });
  return impact.kind === 'gorilla' && impact.victim === 1;
}

/** Velocities that hit with each angle that has any, one angle out of five. */
function solutions(round: Round, from = 20, to = 80): Map<number, number[]> {
  const found = new Map<number, number[]>();
  for (let angle = from; angle <= to; angle += 5) {
    const velocities: number[] = [];
    for (let velocity = 40; velocity <= 140; velocity++) {
      if (hits(round, { angle, velocity })) velocities.push(velocity);
    }
    if (velocities.length > 0) found.set(angle, velocities);
  }
  return found;
}

function solve({ state }: Practice): Throw {
  const [angle, velocities] = [...solutions(state.round, 60, 70)][0]!;
  return { angle, velocity: velocities[0]! };
}

const play = (practice: Practice, ...shots: Throw[]) =>
  shots.reduce((current, shot) => playPracticeThrow(current, shot).practice, practice);

describe('practice scenes', () => {
  it.each([
    ['open', open, 10, 30],
    ['tower', tower, 4, 12],
    ['windy', windy, 10, 30],
  ] as const)('the %s one has many solutions', (_, round, angles, throws) => {
    const found = solutions(round);
    expect(found.size).toBeGreaterThanOrEqual(angles);
    expect([...found.values()].flat().length).toBeGreaterThanOrEqual(throws);
  });

  it('starts with values that fall short and need only more velocity', () => {
    expect(hits(open, START)).toBe(false);
    expect(
      solutions(open, 45, 45)
        .get(45)!
        .every((velocity) => velocity > 50),
    ).toBe(true);
  });

  it('asks for a higher angle and nothing else after the first hit', () => {
    for (const velocity of solutions(open, 45, 45).get(45)!) {
      expect(hits(tower, { angle: 45, velocity })).toBe(false);
      const higher = [...solutions(tower, 50, 80)].filter(([, all]) => all.includes(velocity));
      expect(higher.length).toBeGreaterThan(0);
    }
  });

  it('has a wind that spoils every throw that cleared the tower', () => {
    for (const [angle, velocities] of solutions(tower)) {
      for (const velocity of velocities) expect(hits(windy, { angle, velocity })).toBe(false);
    }
  });
});

describe('playPracticeThrow', () => {
  it('goes from the first miss to the last hit', () => {
    let practice = createPractice();
    const steps = [practice.step];
    practice = play(practice, START);
    steps.push(practice.step);
    while (practice.step !== 'done') {
      practice = play(practice, solve(practice));
      steps.push(practice.step);
    }
    expect(steps).toEqual(['throw', 'velocity', 'angle', 'wind', 'done']);
    expect(practice.state).toMatchObject({ scores: [3, 0], winner: 0 });
  });

  it('keeps the scene, the crater and the turn after a miss', () => {
    const start = createPractice();
    const { practice, result } = playPracticeThrow(start, START);
    expect(practice).toMatchObject({ feedback: 'short', previousThrow: START });
    expect(practice.state).toMatchObject({ turn: 0, scores: [0, 0] });
    expect(practice.state.round.craters).toHaveLength(1);
    expect(result.state).toBe(practice.state);
    expect(start.state.round.craters).toHaveLength(0);
  });

  it('skips the correction when the first throw hits', () => {
    const practice = play(createPractice(), { angle: 45, velocity: 66 });
    expect(practice).toMatchObject({ step: 'angle', feedback: 'hit', previousThrow: null });
    expect(practice.state.round).toBe(tower);
  });

  it('gives no point to the rival when the player hits themselves', () => {
    const { practice, result } = playPracticeThrow(createPractice(), { angle: 90, velocity: 40 });
    expect(practice).toMatchObject({ step: 'velocity', feedback: 'self' });
    expect(practice.state.scores).toEqual([0, 0]);
    expect(practice.state.round).toBe(open);
    expect(result.scorer).toBeNull();
  });
});
