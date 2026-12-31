import { type Building, createSolid, GORILLA_SIZE, type Round, WORLD_HEIGHT } from '../core';

const WIDTHS = [46, 58, 50, 66, 54, 62, 48, 64, 52, 60, 70] as const;

interface Scene {
  /** Height of each building, from left to right. */
  readonly heights: readonly number[];
  /** Buildings where the gorillas stand. */
  readonly gorillas: readonly [number, number];
  readonly wind: number;
}

/**
 * One scene per hit. In the first one only the distance matters. In the second, the rival is
 * closer but hides behind a tower, so the velocity that worked before works again with a higher
 * angle. The third keeps the distance and changes the tower for wind, so the same throw falls short.
 */
const SCENES: readonly Scene[] = [
  { heights: [92, 128, 84, 104, 70, 90, 76, 108, 82, 124, 96], gorillas: [1, 9], wind: 0 },
  { heights: [80, 98, 124, 96, 112, 285, 92, 106, 120, 88, 104], gorillas: [2, 8], wind: 0 },
  { heights: [104, 86, 124, 78, 98, 66, 88, 74, 120, 102, 84], gorillas: [2, 8], wind: -8 },
];

function createPracticeRound({ heights, gorillas, wind }: Scene, index: number): Round {
  let x = 0;
  const buildings = WIDTHS.map((width, position): Building => {
    const building: Building = {
      x,
      width,
      top: WORLD_HEIGHT - heights[position]!,
      color: ((position + index) % 3) as Building['color'],
      detailSeed: 100 * index + position,
    };
    x += width + 1;
    return building;
  });
  const standOn = (position: number) => {
    const roof = buildings[position]!;
    return {
      x: roof.x + Math.floor((roof.width - GORILLA_SIZE) / 2),
      y: roof.top - GORILLA_SIZE,
    };
  };
  return {
    index,
    city: { buildings, gorillas: [standOn(gorillas[0]), standOn(gorillas[1])] },
    wind,
    craters: [],
    solid: createSolid(buildings),
  };
}

export const PRACTICE_ROUNDS: readonly Round[] = SCENES.map(createPracticeRound);
