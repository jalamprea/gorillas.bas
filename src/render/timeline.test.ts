import { describe, expect, it } from 'vitest';
import type { Throw, TurnResult } from '../core';
import { createMatch, playThrow } from '../core';
import { bananaAt, createTimeline, dotsAlong, flightDuration, gorillaAt } from './timeline';

const match = createMatch({ seed: 7, pointsToWin: 3 });

function findThrow(accept: (result: TurnResult) => boolean): TurnResult {
  for (let angle = 20; angle < 90; angle++) {
    for (let velocity = 20; velocity < 200; velocity++) {
      const result = playThrow(match, { angle, velocity } satisfies Throw);
      if (accept(result)) return result;
    }
  }
  throw new Error('No throw found');
}

const hit = findThrow(({ scorer }) => scorer === 0);
const miss = findThrow(({ flight }) => flight.impact.kind === 'building');
const out = findThrow(({ flight }) => flight.impact.kind === 'out');

describe('flight duration', () => {
  it('plays a typical throw in 2 to 2.5 seconds', () => {
    // 45 degrees at 65 comes back to the launch height after 94 steps.
    expect(flightDuration(94)).toBeGreaterThan(2000);
    expect(flightDuration(94)).toBeLessThan(2500);
  });

  it('never bores and still makes longer flights last longer', () => {
    const longest = playThrow(match, { angle: 90, velocity: 360 }).flight.path.length;
    expect(flightDuration(longest)).toBeLessThan(4000);
    expect(flightDuration(300)).toBeGreaterThan(flightDuration(150));
  });
});

describe('banana', () => {
  const { flight } = miss;
  const timeline = createTimeline(miss, false);

  it('waits in the hand, follows the path and ends in the impact', () => {
    expect(bananaAt(flight, timeline, 0)).toEqual(flight.path[0]);
    const middle = bananaAt(flight, timeline, (timeline.releaseAt + timeline.impactAt) / 2)!;
    expect(middle.x).toBeCloseTo(
      flight.path[0]!.x + (flight.path.at(-1)!.x - flight.path[0]!.x) / 2,
      -1,
    );
    const end = bananaAt(flight, timeline, timeline.impactAt - 0.001)!;
    expect(end.x).toBeCloseTo(flight.path.at(-1)!.x, 1);
    expect(bananaAt(flight, timeline, timeline.impactAt)).toBeNull();
  });

  it('keeps going after leaving the world', () => {
    const outTimeline = createTimeline(out, false);
    const later = bananaAt(out.flight, outTimeline, outTimeline.impactAt + 200)!;
    expect(later.x).toBeGreaterThan(out.flight.path.at(-1)!.x);
  });
});

describe('gorillas', () => {
  const timeline = createTimeline(hit, true);
  const at = (player: 0 | 1, ms: number, reduced = false) =>
    gorillaAt(player, hit, timeline, ms, reduced);

  it('raises the throwing arm only for the throw', () => {
    expect(at(0, 0)?.pose).toBe('leftArmUp');
    expect(at(0, timeline.releaseAt + 600)?.pose).toBe('idle');
    expect(at(1, 0)?.pose).toBe('idle');
  });

  it('removes the victim with the explosion', () => {
    expect(at(1, timeline.impactAt - 1)).not.toBeNull();
    expect(at(1, timeline.impactAt)).toBeNull();
    expect(at(1, timeline.endAt)).toBeNull();
  });

  it('makes the winner dance with alternating arms, without hops if motion is reduced', () => {
    const looks = (reduced: boolean) =>
      Array.from({ length: 40 }, (_, i) => at(0, timeline.danceAt! + i * 50, reduced)!);
    const poses = looks(false).map(({ pose }) => pose);
    expect(new Set(poses)).toEqual(new Set(['leftArmUp', 'rightArmUp']));
    expect(looks(false).some(({ hop }) => hop > 0)).toBe(true);
    expect(looks(true).some(({ hop }) => hop > 0)).toBe(false);
  });
});

it('spaces the dots of a trajectory evenly, whatever the length of its segments', () => {
  const dots = dotsAlong(
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 25, y: 0 },
    ],
    8,
  );
  expect(dots.map(({ x }) => x)).toEqual([8, 16, 24]);
});
