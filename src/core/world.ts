/** World size in world pixels. 16:9, so it scales by whole numbers to common screens. */
export const WORLD_WIDTH = 640;
export const WORLD_HEIGHT = 360;

export const GORILLA_SIZE = 30;
export const CRATER_RADIUS = 7;

export const SUN = { x: 320, y: 26, radius: 13 } as const;

export const LIMITS = {
  angle: { min: 0, max: 360 },
  velocity: { min: 1, max: 360 },
} as const;

/** Parts of the gorilla box that a banana can hit, relative to its top left corner. */
export const GORILLA_HIT_BOXES = [
  { x: 9, y: 0, width: 12, height: 9 },
  { x: 2, y: 9, width: 26, height: 21 },
] as const;
