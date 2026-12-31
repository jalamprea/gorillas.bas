import type { Rng } from './rng';
import type { Building, City, Point, RulesVersion } from './types';
import { GORILLA_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from './world';

const MIN_WIDTH = 38;
const MAX_WIDTH = 74;
const GAP = 1;
const MIN_HEIGHT = 10;
/** Leaves room for a gorilla below the sun. */
const MAX_HEIGHT = WORLD_HEIGHT - 75;
const STEP = 10;

interface CityRules {
  /** A narrower leftover at the right edge is merged into the previous building. */
  readonly minLastWidth: number;
  /** Largest difference between a building and the slope of the city. */
  readonly roughness: number;
  /** How many buildings from the edge a gorilla can be, counting from 0. */
  readonly place: { readonly min: number; readonly max: number };
  /** One of every `towerOneIn` cities has a tower between the gorillas. 0 for none. */
  readonly towerOneIn: number;
  /** How much taller than its roof the building in front of a gorilla can be. */
  readonly maxStepUp: number;
}

const CITY_RULES: Readonly<Record<RulesVersion, CityRules>> = {
  // The original game: most rounds need a similar throw.
  1: {
    minLastWidth: 20,
    roughness: 120,
    place: { min: 1, max: 2 },
    towerOneIn: 0,
    maxStepUp: MAX_HEIGHT,
  },
  2: {
    minLastWidth: MIN_WIDTH,
    roughness: 150,
    place: { min: 0, max: 4 },
    towerOneIn: 3,
    maxStepUp: 75,
  },
};
/** Gorillas always have at least two buildings between them. */
const MIN_BUILDINGS_APART = 3;
const TOWER_HEIGHT = { min: 230, max: MAX_HEIGHT } as const;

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

function createBuildings(rng: Rng, { minLastWidth, roughness }: CityRules): Building[] {
  const slope = SLOPES[rng.int(0, SLOPES.length - 1)]!;
  let trend = slope === 'up' || slope === 'hill' ? 15 : 130;
  const buildings: Building[] = [];
  let x = 0;
  while (x < WORLD_WIDTH) {
    trend = nextTrend(slope, trend, x);
    let width = rng.int(MIN_WIDTH, MAX_WIDTH);
    if (WORLD_WIDTH - (x + width + GAP) < minLastWidth) width = WORLD_WIDTH - x;
    const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, trend + rng.int(1, roughness)));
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

/** Build a skyline with a gorilla near each edge. */
export function createCity(rng: Rng, version: RulesVersion = 1): City {
  const rules = CITY_RULES[version];
  const buildings = createBuildings(rng, rules);
  const left = rng.int(rules.place.min, rules.place.max);
  const right = Math.max(
    left + MIN_BUILDINGS_APART,
    buildings.length - 1 - rng.int(rules.place.min, rules.place.max),
  );
  // With a wall right in front of a gorilla, no throw could go over it.
  for (const [gorilla, neighbor] of [
    [left, left + 1],
    [right, right - 1],
  ] as const) {
    const highest = buildings[gorilla]!.top - rules.maxStepUp;
    const building = buildings[neighbor]!;
    if (building.top < highest) buildings[neighbor] = { ...building, top: highest };
  }
  const [first, last] = [left + 2, right - 2];
  if (rules.towerOneIn > 0 && first <= last && rng.oneIn(rules.towerOneIn)) {
    const middle = rng.int(first, last);
    const top = WORLD_HEIGHT - rng.int(TOWER_HEIGHT.min, TOWER_HEIGHT.max);
    buildings[middle] = { ...buildings[middle]!, top };
  }
  return { buildings, gorillas: [standOn(buildings[left]!), standOn(buildings[right]!)] };
}

/** Whole number from -15 to 15. Gusts are rare and always strengthen the base wind. */
export function createWind(rng: Rng, version: RulesVersion = 1): number {
  if (version === 2) {
    const wind = rng.int(-10, 10);
    if (!rng.oneIn(4)) return wind;
    return wind < 0 ? wind - rng.int(1, 5) : wind + rng.int(1, 5);
  }
  const base = rng.int(1, 10) - 5;
  if (!rng.oneIn(3)) return base;
  const gust = rng.int(1, 10);
  return base > 0 ? base + gust : base - gust;
}
