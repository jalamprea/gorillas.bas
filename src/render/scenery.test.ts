import { describe, expect, it } from 'vitest';
import type { Round, Throw } from '../core';
import { createMatch, playThrow, WORLD_WIDTH } from '../core';
import { paintCity } from './layers';
import type { Block } from './overlay';
import { windArrow } from './overlay';
import { createBlast, particleAt, shakeAt } from './particles';
import { buildingWindows } from './skyline';

const SEEDS = [1, 2, 3, 7, 21, 99];

function roundWithCraters(seed: number): Round {
  let state = createMatch({ seed, pointsToWin: 99 });
  const shots: Throw[] = [
    { angle: 30, velocity: 50 },
    { angle: 45, velocity: 60 },
    { angle: 60, velocity: 70 },
    { angle: 0, velocity: 40 },
  ];
  for (const shot of [...shots, ...shots]) {
    const next = playThrow(state, shot).state;
    if (next.round.index > 0) break;
    state = next;
  }
  return state.round;
}

describe('city', () => {
  it.each(SEEDS)('is opaque exactly where a banana would crash (seed %i)', (seed) => {
    const round = roundWithCraters(seed);
    expect(round.craters.length).toBeGreaterThan(0);
    const { data } = paintCity(round);
    const wrong = round.solid.findIndex((solid, i) => (data[i * 4 + 3] === 255) !== (solid === 1));
    expect(wrong).toBe(-1);
  });

  it.each(SEEDS)('keeps every window inside its building (seed %i)', (seed) => {
    for (const building of createMatch({ seed, pointsToWin: 1 }).round.city.buildings) {
      for (const { x } of buildingWindows(building)) {
        expect(x).toBeGreaterThan(building.x);
        expect(x + 5).toBeLessThan(building.x + building.width);
      }
    }
  });
});

describe('wind arrow', () => {
  const left = (blocks: Block[]) => Math.min(...blocks.map(([x]) => x));
  const right = (blocks: Block[]) => Math.max(...blocks.map(([x, , width]) => x + width));
  const length = (wind: number) => right(windArrow(wind)) - left(windArrow(wind));

  it('is as long as the wind is strong, in both directions', () => {
    for (let wind = 1; wind <= 15; wind++) {
      expect(length(wind)).toBe(wind * length(1));
      expect(length(-wind)).toBe(length(wind));
    }
  });

  it('points where the wind blows', () => {
    const tallest = (blocks: Block[]) => blocks.reduce((a, b) => (b[3] > a[3] ? b : a))[0];
    expect(tallest(windArrow(10))).toBeGreaterThan(WORLD_WIDTH / 2);
    expect(tallest(windArrow(-10))).toBeLessThan(WORLD_WIDTH / 2);
  });

  it('is a single calm mark without wind', () => {
    expect(windArrow(0)).toHaveLength(1);
  });
});

describe('explosions', () => {
  const at = { x: 100, y: 100 };

  it('repeats exactly for the same seed and burns out', () => {
    const blast = createBlast('gorilla', at, [0x112233], 5);
    expect(createBlast('gorilla', at, [0x112233], 5)).toEqual(blast);
    expect(particleAt(blast, blast.particles[0]!, 0)).toEqual(at);
    expect(blast.particles.every((particle) => particleAt(blast, particle, 1200) === null)).toBe(
      true,
    );
  });

  it('shakes within its strength and ends still', () => {
    expect(Math.abs(shakeAt(50, 3).x)).toBeLessThanOrEqual(3);
    expect(shakeAt(320, 3)).toEqual({ x: 0, y: 0 });
  });
});
