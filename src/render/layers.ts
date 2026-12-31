import type { Building, Round } from '../core';
import {
  CRATER_RADIUS,
  createRng,
  deriveSeed,
  isSolid,
  SUN,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../core';
import type { Extent } from './camera';
import type { Bitmap, Color } from './pixels';
import { createBitmap, dither, fillRect, getPixel, mix, setPixel } from './pixels';
import type { RoofDetail, Silhouette } from './skyline';
import { buildingWindows, createBackdrop, MATERIALS, roofDetails } from './skyline';

const SKY: readonly { readonly y: number; readonly color: Color }[] = [
  { y: -40, color: 0x070920 },
  { y: 50, color: 0x0d1340 },
  { y: 120, color: 0x1b2369 },
  { y: 185, color: 0x3a3f95 },
  { y: 250, color: 0x7a5fae },
  { y: 310, color: 0xc987a4 },
];
export const NIGHT = SKY[0]!.color;
/** Height of each color band. Dithering blends a band with the next one. */
const BAND = 18;
const GLOW = { color: 0xffb35c, radius: 64 } as const;
const STAR_CELL = 15;
const HAZE: Color = 0x8a8fd0;
const SCENERY = { far: 0x2a3079, near: 0x181d52, side: 0x0e1233 } as const;
const STREET = { curb: 0x3a3f63, road: 0x0c0e20, line: 0x4a4f74 } as const;
const SHADE = { color: 0x0c1036, reach: 230, steps: 7, strength: 0.62 } as const;
const PROP_ALPHA = 130;

function skyColor(y: number): Color {
  const next = SKY.findIndex((stop) => stop.y > y);
  if (next === 0) return SKY[0]!.color;
  if (next === -1) return SKY.at(-1)!.color;
  const from = SKY[next - 1]!;
  const to = SKY[next]!;
  return mix(from.color, to.color, (y - from.y) / (to.y - from.y));
}

/** Scenery behind the city: sky, stars, distant buildings and the street. */
export function paintBackdrop(extent: Extent, seed: number): Bitmap {
  const bitmap = createBitmap(extent.right - extent.left, extent.bottom - extent.top);
  const { left, top } = extent;

  for (let py = 0; py < bitmap.height; py++) {
    const y = py + top;
    const band = Math.floor(y / BAND);
    const colors = [skyColor(band * BAND), skyColor((band + 1) * BAND)] as const;
    const progress = y / BAND - band;
    for (let px = 0; px < bitmap.width; px++) {
      const x = px + left;
      const threshold = dither(x, y);
      const color = colors[progress > threshold ? 1 : 0];
      const distance = Math.hypot(x - SUN.x, y - SUN.y) / GLOW.radius;
      const glow = distance < 1 ? Math.floor((1 - distance) * 5 + threshold) : 0;
      setPixel(bitmap, px, py, glow > 0 ? mix(color, GLOW.color, glow * 0.07) : color);
    }
  }

  paintStars(bitmap, extent, seed);
  const scenery = createBackdrop(seed);
  paintSilhouettes(bitmap, extent, scenery.far, SCENERY.far, 0);
  paintSilhouettes(bitmap, extent, scenery.near, SCENERY.near, 6);
  paintSilhouettes(bitmap, extent, scenery.sides, SCENERY.side, 4);

  const street = WORLD_HEIGHT - top;
  fillRect(bitmap, 0, street, bitmap.width, extent.bottom, STREET.road);
  fillRect(bitmap, 0, street, bitmap.width, 2, STREET.curb);
  for (let x = -(left % 24) - 24; x < bitmap.width; x += 24) {
    fillRect(bitmap, x, street + 13, 12, 1, STREET.line);
  }
  return bitmap;
}

function paintStars(bitmap: Bitmap, { left, top, right }: Extent, seed: number): void {
  for (let cellY = Math.floor(top / STAR_CELL); cellY * STAR_CELL < 210; cellY++) {
    for (let cellX = Math.floor(left / STAR_CELL); cellX * STAR_CELL < right; cellX++) {
      const rng = createRng(deriveSeed(deriveSeed(seed, cellX), cellY));
      if (!rng.oneIn(cellY * STAR_CELL < 110 ? 3 : 6)) continue;
      const x = cellX * STAR_CELL + rng.int(0, STAR_CELL - 1);
      const y = cellY * STAR_CELL + rng.int(0, STAR_CELL - 1);
      if (Math.hypot(x - SUN.x, y - SUN.y) < GLOW.radius * 0.7) continue;
      const bright = rng.oneIn(7);
      setPixel(bitmap, x - left, y - top, bright ? 0xf4f6ff : rng.oneIn(2) ? 0x8f9be0 : 0x5662ab);
      if (!bright) continue;
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const) {
        setPixel(bitmap, x - left + dx, y - top + dy, 0x5662ab);
      }
    }
  }
}

function paintSilhouettes(
  bitmap: Bitmap,
  { left, top }: Extent,
  row: readonly Silhouette[],
  color: Color,
  /** One of every `litOneIn` windows is on. 0 paints no windows. */
  litOneIn: number,
): void {
  for (const { x, width, top: roof, seed } of row) {
    if (x + width < left || x - left > bitmap.width) continue;
    for (let y = roof; y < WORLD_HEIGHT; y++) {
      for (let px = x; px < x + width; px++) {
        // City haze swallows the base of the distant buildings.
        const haze = Math.floor(((y - roof) / 200) * 6 + dither(px, y)) * 0.05;
        setPixel(bitmap, px - left, y - top, mix(color, HAZE, haze));
      }
    }
    const rng = createRng(seed);
    if (rng.oneIn(4)) fillRect(bitmap, x + (width >> 1) - left, roof - 9 - top, 1, 9, color);
    if (litOneIn === 0) continue;
    for (let y = roof + 5; y < WORLD_HEIGHT - 4; y += 7) {
      for (let wx = x + 4; wx < x + width - 4; wx += 5) {
        if (rng.oneIn(litOneIn))
          fillRect(bitmap, wx - left, y - top, 2, 2, mix(color, 0xffd97a, 0.3));
      }
    }
  }
}

/**
 * The playable city, with its craters. A pixel is opaque only where the core says it is
 * solid. Anything a banana can fly through is translucent.
 */
export function paintCity(round: Round): Bitmap {
  const bitmap = createBitmap(WORLD_WIDTH, WORLD_HEIGHT);
  for (const building of round.city.buildings) {
    for (const detail of roofDetails(building, round)) {
      if (isSolid(round.solid, detail.x, building.top)) paintRoofDetail(bitmap, building, detail);
    }
    paintBuilding(bitmap, building);
  }
  for (const crater of round.craters) carve(bitmap, round, crater.x, crater.y);
  return bitmap;
}

function paintRoofDetail(bitmap: Bitmap, { top }: Building, { kind, x, height }: RoofDetail): void {
  const fill = (dx: number, dy: number, width: number, h: number, color = HAZE): void =>
    fillRect(bitmap, x + dx, top - dy, width, h, color, PROP_ALPHA);
  if (kind === 'antenna') {
    fill(0, height, 1, height);
    fill(-3, height - 3, 7, 1);
    fill(-2, height - 6, 5, 1);
    fill(0, height + 1, 1, 1, 0xff5a5a);
  } else if (kind === 'tank') {
    fill(-4, height, 9, 8);
    fill(-3, height + 1, 7, 1);
    fill(-4, 4, 1, 4);
    fill(4, 4, 1, 4);
  } else {
    fill(-5, height, 11, height);
  }
}

function paintBuilding(bitmap: Bitmap, building: Building): void {
  const { x, width, top, color } = building;
  const material = MATERIALS[color];
  const { width: windowWidth, height: windowHeight } = material.window;
  const windows = buildingWindows(building);
  const height = WORLD_HEIGHT - top;

  fillRect(bitmap, x, top, width, height, material.base);
  paintTexture(bitmap, building);
  for (const window of windows) {
    fillRect(bitmap, window.x, window.y, windowWidth, windowHeight, material.unlit);
    fillRect(bitmap, window.x, window.y, windowWidth, 1, mix(material.unlit, 0x000000, 0.35));
  }
  fillRect(bitmap, x, top, 1, height, material.light);
  fillRect(bitmap, x + width - 3, top, 3, height, material.dark);
  shade(bitmap, building);

  for (const { x: wx, y: wy, light } of windows) {
    if (light === null) continue;
    fillRect(bitmap, wx, wy, windowWidth, windowHeight, light);
    fillRect(bitmap, wx, wy + windowHeight - 1, windowWidth, 1, mix(light, 0xc06030, 0.45));
  }
  // The bright ledge marks exactly where the solid part begins.
  fillRect(bitmap, x, top, width, 1, mix(material.light, 0xffffff, 0.45));
  fillRect(bitmap, x, top + 1, width, 2, material.light);
  fillRect(bitmap, x, top + 3, width, 1, material.dark);
}

/** Walls sink into the night towards the street, in dithered steps. */
function shade(bitmap: Bitmap, { x, width, top }: Building): void {
  for (let y = top; y < WORLD_HEIGHT; y++) {
    const depth = Math.min(1, (y - top) / SHADE.reach) * SHADE.steps;
    for (let px = x; px < x + width; px++) {
      const amount = (Math.floor(depth + dither(px, y)) / SHADE.steps) * SHADE.strength;
      setPixel(bitmap, px, y, mix(getPixel(bitmap, px, y), SHADE.color, amount));
    }
  }
}

function paintTexture(bitmap: Bitmap, { x, width, top, color, detailSeed }: Building): void {
  const { base, dark, light, pitch } = MATERIALS[color];
  if (color === 0) {
    const rng = createRng(detailSeed);
    for (let i = (width * (WORLD_HEIGHT - top)) / 40; i > 0; i--) {
      const tone = mix(base, rng.oneIn(2) ? dark : light, 0.45);
      fillRect(bitmap, x + rng.int(1, width - 4), rng.int(top, WORLD_HEIGHT), 2, 1, tone);
    }
  } else if (color === 1) {
    for (let y = top + 14; y < WORLD_HEIGHT; y += pitch.y) {
      fillRect(bitmap, x, y - 1, width, 1, mix(base, dark, 0.5));
    }
  } else {
    for (let y = top + 6; y < WORLD_HEIGHT; y += pitch.y) {
      fillRect(bitmap, x, y - 1, width, 1, mix(base, light, 0.35));
    }
  }
}

/** Remove what the core removed and burn the edge that is left. */
function carve(bitmap: Bitmap, { solid }: Round, centerX: number, centerY: number): void {
  const reach = CRATER_RADIUS + 3;
  for (
    let y = Math.max(0, centerY - reach);
    y <= Math.min(WORLD_HEIGHT - 1, centerY + reach);
    y++
  ) {
    for (
      let x = Math.max(0, centerX - reach);
      x <= Math.min(WORLD_WIDTH - 1, centerX + reach);
      x++
    ) {
      const i = (y * WORLD_WIDTH + x) * 4;
      const distance = Math.hypot(x - centerX, y - centerY);
      if (!isSolid(solid, x, y)) {
        if (distance <= CRATER_RADIUS) bitmap.data[i + 3] = 0;
        continue;
      }
      const burn = 1 - (distance - CRATER_RADIUS) / 3.5;
      if (burn > dither(x, y) * 0.8)
        setPixel(bitmap, x, y, mix(getPixel(bitmap, x, y), 0x120c18, 0.65));
    }
  }
}
