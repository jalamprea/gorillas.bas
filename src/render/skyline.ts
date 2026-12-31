import type { Building, Round } from '../core';
import { createRng, WORLD_HEIGHT, WORLD_WIDTH } from '../core';
import { type Color, mix } from './pixels';

export interface Material {
  readonly base: Color;
  readonly light: Color;
  readonly dark: Color;
  readonly unlit: Color;
  readonly window: { readonly width: number; readonly height: number };
  /** Distance between the start of two windows. */
  readonly pitch: { readonly x: number; readonly y: number };
}

/** Indexed by `Building.color`: brick, concrete and glass. */
export const MATERIALS: Readonly<Record<Building['color'], Material>> = {
  0: {
    base: 0x9a4242,
    light: 0xb95a4e,
    dark: 0x74303a,
    unlit: 0x47202f,
    window: { width: 3, height: 5 },
    pitch: { x: 8, y: 11 },
  },
  1: {
    base: 0x8d92a8,
    light: 0xb4b8c8,
    dark: 0x6b7089,
    unlit: 0x474c68,
    window: { width: 4, height: 4 },
    pitch: { x: 9, y: 10 },
  },
  2: {
    base: 0x23808a,
    light: 0x46aaa9,
    dark: 0x18626f,
    unlit: 0x104653,
    window: { width: 5, height: 6 },
    pitch: { x: 7, y: 9 },
  },
};

const LIT: readonly Color[] = [
  0xffd97a, 0xffd97a, 0xffd97a, 0xffbe55, 0xffbe55, 0xfff0b8, 0xa9e4f5,
];
const SIDE_MARGIN = 4;
const ROOF_MARGIN = 7;

export interface Window {
  readonly x: number;
  readonly y: number;
  readonly lit: boolean;
  /** Color when the light is on. */
  readonly light: Color;
}

export function buildingWindows(building: Building): Window[] {
  const { window, pitch } = MATERIALS[building.color];
  const rng = createRng(building.detailSeed);
  /** Some buildings are busier than others. */
  const darkness = rng.int(2, 4);
  const columns = Math.floor((building.width - 2 * SIDE_MARGIN + pitch.x - window.width) / pitch.x);
  const used = columns * pitch.x - (pitch.x - window.width);
  const left = building.x + Math.floor((building.width - used) / 2);
  const windows: Window[] = [];
  for (let y = building.top + ROOF_MARGIN; y + window.height <= WORLD_HEIGHT; y += pitch.y) {
    for (let column = 0; column < columns; column++) {
      const x = left + column * pitch.x;
      const lit = rng.oneIn(darkness);
      const tone = lit ? rng.int(0, LIT.length - 1) : (x * 5 + y * 3) % LIT.length;
      windows.push({ x, y, lit, light: LIT[tone]! });
    }
  }
  return windows;
}

export interface RoofDetail {
  readonly kind: 'antenna' | 'tank' | 'vent';
  /** Horizontal center. */
  readonly x: number;
  readonly height: number;
}

/** Things on the roof that bananas fly through. Never where a gorilla stands. */
export function roofDetails(building: Building, { city }: Pick<Round, 'city'>): RoofDetail[] {
  const occupied = city.gorillas.some(
    ({ x }) => x >= building.x && x < building.x + building.width,
  );
  if (occupied) return [];
  const rng = createRng(building.detailSeed ^ 0x5eed);
  const kind = (['antenna', 'tank', 'vent', null] as const)[rng.int(0, 3)]!;
  if (kind === null) return [];
  const x = building.x + rng.int(8, building.width - 9);
  return [{ kind, x, height: kind === 'antenna' ? rng.int(12, 22) : kind === 'tank' ? 12 : 5 }];
}

export interface Silhouette {
  readonly x: number;
  readonly width: number;
  readonly top: number;
  readonly seed: number;
}

export interface Backdrop {
  /** From the farthest to the closest. */
  readonly far: readonly Silhouette[];
  readonly near: readonly Silhouette[];
  /** Neighbors of the city, only visible on canvases wider than the world. */
  readonly sides: readonly Silhouette[];
}

function backdropRow(wall: Color, litOneIn: number) {
  return { wall, light: mix(wall, 0xffd97a, 0.3), litOneIn };
}

/** Look of the rows with windows. The far one is too distant to show them. */
export const BACKDROP_ROWS = {
  near: backdropRow(0x181d52, 6),
  sides: backdropRow(0x0e1233, 4),
} as const;

export function hasAntenna({ seed }: Silhouette): boolean {
  return createRng(seed).oneIn(4);
}

/** One of every `litOneIn` windows starts with the light on. */
export function silhouetteWindows(
  { x, width, top, seed }: Silhouette,
  litOneIn: number,
): { readonly x: number; readonly y: number; readonly lit: boolean }[] {
  const rng = createRng(seed);
  // The first number decides the antenna.
  rng.oneIn(4);
  const windows = [];
  for (let y = top + 5; y < WORLD_HEIGHT - 4; y += 7) {
    for (let wx = x + 4; wx < x + width - 4; wx += 5) {
      windows.push({ x: wx, y, lit: rng.oneIn(litOneIn) });
    }
  }
  return windows;
}

/** The scenery reaches this far to both sides of the world. */
export const SCENERY_MARGIN = 960;

export function createBackdrop(seed: number): Backdrop {
  const rng = createRng(seed);
  const row = (minWidth: number, maxWidth: number, minHeight: number, maxHeight: number) => {
    const silhouettes: Silhouette[] = [];
    let x = -SCENERY_MARGIN;
    while (x < WORLD_WIDTH + SCENERY_MARGIN) {
      const width = rng.int(minWidth, maxWidth);
      const top = WORLD_HEIGHT - rng.int(minHeight, maxHeight);
      silhouettes.push({ x, width, top, seed: rng.int(0, 0xffff) });
      x += width + (rng.oneIn(3) ? rng.int(2, 10) : 0);
    }
    return silhouettes;
  };
  return {
    far: row(16, 40, 120, 250),
    near: row(24, 56, 60, 185),
    sides: row(38, 74, 60, 210).filter(({ x, width }) => x + width < 0 || x > WORLD_WIDTH),
  };
}
