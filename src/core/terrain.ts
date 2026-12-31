import type { Building, Point } from './types';
import { CRATER_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from './world';

export function createSolid(buildings: readonly Building[]): Uint8Array {
  const solid = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
  for (const { x, width, top } of buildings) {
    for (let y = top; y < WORLD_HEIGHT; y++) {
      solid.fill(1, y * WORLD_WIDTH + x, y * WORLD_WIDTH + x + width);
    }
  }
  return solid;
}

export function isSolid(solid: Uint8Array, x: number, y: number): boolean {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || px >= WORLD_WIDTH || py < 0 || py >= WORLD_HEIGHT) return false;
  return solid[py * WORLD_WIDTH + px] === 1;
}

/** Copy of the terrain with a round hole. `center` must be a whole point. */
export function carveCrater(solid: Uint8Array, center: Point): Uint8Array {
  const next = solid.slice();
  for (let dy = -CRATER_RADIUS; dy <= CRATER_RADIUS; dy++) {
    for (let dx = -CRATER_RADIUS; dx <= CRATER_RADIUS; dx++) {
      const x = center.x + dx;
      const y = center.y + dy;
      const inside = dx * dx + dy * dy <= CRATER_RADIUS * CRATER_RADIUS;
      if (inside && x >= 0 && x < WORLD_WIDTH && y >= 0 && y < WORLD_HEIGHT) {
        next[y * WORLD_WIDTH + x] = 0;
      }
    }
  }
  return next;
}
