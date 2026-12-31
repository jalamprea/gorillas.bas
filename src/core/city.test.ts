import { describe, expect, it } from 'vitest';
import { createCity, createWind } from './city';
import { launchPoint } from './physics';
import { createRng } from './rng';
import { carveCrater, createSolid, isSolid } from './terrain';
import { CRATER_RADIUS, GORILLA_SIZE, SUN, WORLD_HEIGHT, WORLD_WIDTH } from './world';

const seeds = Array.from({ length: 500 }, (_, i) => i * 7919);
const cities = seeds.map((seed) => createCity(createRng(seed)));

describe('createCity', () => {
  it('builds the same city from the same seed', () => {
    expect(createCity(createRng(42))).toEqual(createCity(createRng(42)));
    expect(createCity(createRng(42))).not.toEqual(createCity(createRng(43)));
  });

  it('fills the width of the world', () => {
    for (const { buildings } of cities) {
      const last = buildings[buildings.length - 1]!;
      expect(buildings[0]!.x).toBe(0);
      expect(last.x + last.width).toBe(WORLD_WIDTH);
      expect(buildings.slice(0, -1).every(({ width }) => width >= 38 && width <= 74)).toBe(true);
      expect(last.width).toBeGreaterThanOrEqual(20);
    }
  });

  it('stands each gorilla on the second or third building from its edge', () => {
    for (const { buildings, gorillas } of cities) {
      const under = gorillas.map(({ x, y }) =>
        buildings.findIndex(
          (b) => x >= b.x && x + GORILLA_SIZE <= b.x + b.width && y + GORILLA_SIZE === b.top,
        ),
      );
      expect([1, 2]).toContain(under[0]);
      expect([1, 2]).toContain(buildings.length - 1 - under[1]!);
    }
  });

  it('keeps gorillas below the sun and inside the world', () => {
    for (const { gorillas } of cities) {
      for (const [player, gorilla] of gorillas.entries()) {
        expect(launchPoint(gorilla, player as 0 | 1).y).toBeGreaterThan(0);
        expect(gorilla.y).toBeGreaterThan(SUN.y + SUN.radius);
        expect(gorilla.y + GORILLA_SIZE).toBeLessThan(WORLD_HEIGHT);
      }
    }
  });
});

describe('createWind', () => {
  it('stays in the original range and reaches both directions', () => {
    const rng = createRng(1);
    const winds = Array.from({ length: 20000 }, () => createWind(rng));
    expect(Math.min(...winds)).toBe(-14);
    expect(Math.max(...winds)).toBe(15);
    expect(winds).toContain(0);
  });
});

describe('terrain', () => {
  const building = { x: 100, width: 50, top: 200, color: 0, detailSeed: 1 } as const;

  it('is solid only inside buildings', () => {
    const solid = createSolid([building]);
    expect(isSolid(solid, 100, 200)).toBe(true);
    expect(isSolid(solid, 149.9, 359.9)).toBe(true);
    expect(isSolid(solid, 150, 200)).toBe(false);
    expect(isSolid(solid, 100, 199.9)).toBe(false);
    expect(isSolid(solid, -1, 200)).toBe(false);
    expect(isSolid(solid, 100, 360)).toBe(false);
  });

  it('opens craters without changing the previous terrain', () => {
    const before = createSolid([building]);
    const after = carveCrater(before, { x: 120, y: 220 });
    expect(isSolid(before, 120, 220)).toBe(true);
    expect(isSolid(after, 120 + CRATER_RADIUS, 220)).toBe(false);
    expect(isSolid(after, 120 + CRATER_RADIUS + 1, 220)).toBe(true);
  });

  it('accepts craters across the edges of the world', () => {
    const solid = createSolid([{ ...building, x: 0, top: 350 }]);
    const after = carveCrater(solid, { x: 0, y: WORLD_HEIGHT - 1 });
    expect(isSolid(after, 0, WORLD_HEIGHT - 1)).toBe(false);
    expect(after.length).toBe(solid.length);
  });
});
