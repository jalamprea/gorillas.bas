import type { Rng } from './rng';
import type { Building, City, Point } from './types';
import { GORILLA_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from './world';

const MIN_WIDTH = 38;
const MAX_WIDTH = 74;
/** A narrower leftover at the right edge is merged into the previous building. */
const MIN_LAST_WIDTH = 20;
const GAP = 1;
const MIN_HEIGHT = 10;
/** Leaves room for a gorilla below the sun. */
const MAX_HEIGHT = WORLD_HEIGHT - 75;
const STEP = 10;

type Slope = 'up' | 'down' | 'hill' | 'valley' | 'flat';

/** Hills are the most common shape, as in the original. */
const SLOPES: readonly Slope[] = ['up', 'down', 'hill', 'hill', 'valley', 'flat'];

function nextTrend(slope: Slope, trend: number, x: number): number {
  const firstHalf = x <= WORLD_WIDTH / 2;
  switch (slope) {
    case 'up':
      return trend + STEP;
    case 'down':
      return trend - STEP;
    case 'hill':
      return trend + (firstHalf ? 2 * STEP : -2 * STEP);
    case 'valley':
      return trend + (firstHalf ? -2 * STEP : 2 * STEP);
    case 'flat':
      return trend;
  }
}

function createBuildings(rng: Rng): Building[] {
  const slope = SLOPES[rng.int(0, SLOPES.length - 1)]!;
  let trend = slope === 'up' || slope === 'hill' ? 15 : 130;
  const buildings: Building[] = [];
  let x = 0;
  while (x < WORLD_WIDTH) {
    trend = nextTrend(slope, trend, x);
    let width = rng.int(MIN_WIDTH, MAX_WIDTH);
    if (WORLD_WIDTH - (x + width + GAP) < MIN_LAST_WIDTH) width = WORLD_WIDTH - x;
    const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, trend + rng.int(1, 120)));
    buildings.push({
      x,
      width,
      top: WORLD_HEIGHT - height,
      color: rng.int(0, 2) as Building['color'],
      detailSeed: rng.int(0, 0xffff),
    });
    x += width + GAP;
  }
  return buildings;
}

function standOn(building: Building): Point {
  return {
    x: building.x + Math.floor((building.width - GORILLA_SIZE) / 2),
    y: building.top - GORILLA_SIZE,
  };
}

/** Build a skyline with each gorilla on the second or third building from its edge. */
export function createCity(rng: Rng): City {
  const buildings = createBuildings(rng);
  return {
    buildings,
    gorillas: [
      standOn(buildings[rng.int(1, 2)]!),
      standOn(buildings[buildings.length - 1 - rng.int(1, 2)]!),
    ],
  };
}

/** Whole number from -14 to 15. Gusts are rare and always strengthen the base wind. */
export function createWind(rng: Rng): number {
  const base = rng.int(1, 10) - 5;
  if (!rng.oneIn(3)) return base;
  const gust = rng.int(1, 10);
  return base > 0 ? base + gust : base - gust;
}
