import type { PlayerIndex, Point } from '../core';
import { GORILLA_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from '../core';

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Where the world lands on a canvas, in canvas pixels. */
export interface Placement {
  /** Canvas pixels per world pixel. */
  readonly scale: number;
  /** Position of the top left corner of the world. */
  readonly x: number;
  readonly y: number;
}

/** Part of the world plane, in world pixels. May be larger than the world. */
export interface Extent {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface CameraState extends Point {
  readonly vx: number;
  readonly vy: number;
}

/** A whole scale is sharper, so it wins while it fills at least this much of the best fit. */
const WHOLE_SCALE_MIN_FILL = 0.85;
/** Street visible below the city when the canvas is taller than the world. */
const MAX_STREET = 28;
/** World area that the active camera tries to show. */
const ACTIVE_AREA = { width: 240, height: 160 } as const;
const MAX_LOOK_AHEAD = 60;

/** Place the whole world. The spare space goes to the sides, the sky and a bit of street. */
export function placeScene(view: Size): Placement {
  const best = Math.min(view.width / WORLD_WIDTH, view.height / WORLD_HEIGHT);
  const whole = Math.floor(best);
  const scale = whole / best >= WHOLE_SCALE_MIN_FILL ? whole : best;
  const spare = view.height - WORLD_HEIGHT * scale;
  const street = Math.min(spare * 0.3, MAX_STREET * scale);
  return {
    scale,
    x: Math.round((view.width - WORLD_WIDTH * scale) / 2),
    y: Math.round(spare - street),
  };
}

/** Always whole, and large enough to never show anything outside the world. */
export function activeScale(view: Size): number {
  const best = Math.min(view.width / ACTIVE_AREA.width, view.height / ACTIVE_AREA.height);
  return Math.max(
    Math.round(best),
    Math.ceil(view.width / WORLD_WIDTH),
    Math.ceil(view.height / WORLD_HEIGHT),
  );
}

export function placeActive(view: Size, center: Point): Placement {
  const scale = activeScale(view);
  return {
    scale,
    x: Math.round(view.width / 2 - center.x * scale),
    y: Math.round(view.height / 2 - center.y * scale),
  };
}

/** Closest center to `focus` that keeps the active camera inside the world. */
export function clampCenter(view: Size, focus: Point): Point {
  const scale = activeScale(view);
  const halfWidth = view.width / scale / 2;
  const halfHeight = view.height / scale / 2;
  return {
    x: Math.min(WORLD_WIDTH - halfWidth, Math.max(halfWidth, focus.x)),
    y: Math.min(WORLD_HEIGHT - halfHeight, Math.max(halfHeight, focus.y)),
  };
}

/** Look at a gorilla, leaving more room on the side of the opponent. */
export function gorillaFocus(view: Size, gorilla: Point, player: PlayerIndex): Point {
  const ahead = Math.min(MAX_LOOK_AHEAD, (view.width / activeScale(view)) * 0.2);
  return {
    x: gorilla.x + GORILLA_SIZE / 2 + (player === 0 ? ahead : -ahead),
    y: gorilla.y + GORILLA_SIZE / 2,
  };
}

export function visibleExtent(view: Size, { scale, x, y }: Placement): Extent {
  return {
    left: -x / scale,
    top: -y / scale,
    right: (view.width - x) / scale,
    bottom: (view.height - y) / scale,
  };
}

function spring(from: number, speed: number, to: number, ms: number, smoothMs: number) {
  const omega = 2 / smoothMs;
  const decay = Math.exp(-omega * ms);
  const offset = from - to;
  const pull = (speed + omega * offset) * ms;
  return {
    value: to + (offset + pull) * decay,
    speed: (speed - omega * pull) * decay,
  };
}

/** Critically damped, so it starts and stops softly, never overshoots and ignores frame rate. */
export function moveCamera(
  camera: CameraState,
  target: Point,
  ms: number,
  smoothMs: number,
): CameraState {
  const x = spring(camera.x, camera.vx, target.x, ms, smoothMs);
  const y = spring(camera.y, camera.vy, target.y, ms, smoothMs);
  return { x: x.value, y: y.value, vx: x.speed, vy: y.speed };
}

export function isSettled(camera: CameraState, target: Point): boolean {
  return (
    Math.abs(camera.x - target.x) < 0.05 &&
    Math.abs(camera.y - target.y) < 0.05 &&
    Math.abs(camera.vx) < 0.001 &&
    Math.abs(camera.vy) < 0.001
  );
}
