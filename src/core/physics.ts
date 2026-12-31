import { isSolid } from './terrain';
import { cosDeg, sinDeg } from './trig';
import type { Flight, Impact, PlayerIndex, Point, Round, Throw } from './types';
import { GORILLA_HIT_BOXES, GORILLA_SIZE, SUN, WORLD_HEIGHT, WORLD_WIDTH } from './world';

export const GRAVITY = 9.8;
/** Time units per simulation step, as in the original. */
export const TIME_STEP = 0.1;

/** Points of the banana that can touch something, relative to its center. */
const BANANA_PROBES: readonly Point[] = [
  { x: 0, y: 0 },
  { x: -3, y: 0 },
  { x: 3, y: 0 },
  { x: 0, y: -3 },
  { x: 0, y: 3 },
];

/** Where the banana leaves the hand: above the outer shoulder. */
export function launchPoint(gorilla: Point, player: PlayerIndex): Point {
  return { x: gorilla.x + (player === 0 ? 4 : GORILLA_SIZE - 4), y: gorilla.y - 7 };
}

function touchesGorilla(gorilla: Point, x: number, y: number): boolean {
  return GORILLA_HIT_BOXES.some(
    (box) =>
      x >= gorilla.x + box.x &&
      x < gorilla.x + box.x + box.width &&
      y >= gorilla.y + box.y &&
      y < gorilla.y + box.y + box.height,
  );
}

function findImpact(round: Round, x: number, y: number): Impact | null {
  const at = { x: Math.floor(x), y: Math.floor(y) };
  for (const probe of BANANA_PROBES) {
    for (const victim of [0, 1] as const) {
      if (touchesGorilla(round.city.gorillas[victim], x + probe.x, y + probe.y)) {
        return { kind: 'gorilla', victim, at };
      }
    }
  }
  if (BANANA_PROBES.some((probe) => isSolid(round.solid, x + probe.x, y + probe.y))) {
    return { kind: 'building', at };
  }
  // There is no ceiling: a banana above the screen can still come back.
  if (x < 0 || x >= WORLD_WIDTH || y >= WORLD_HEIGHT) return { kind: 'out', at };
  return null;
}

function touchesSun(x: number, y: number): boolean {
  const dx = x - SUN.x;
  const dy = y - SUN.y;
  return dx * dx + dy * dy <= SUN.radius * SUN.radius;
}

/** Simulate a throw until it hits something. Always ends, because gravity always wins. */
export function simulateFlight(round: Round, thrower: PlayerIndex, shot: Throw): Flight {
  const start = launchPoint(round.city.gorillas[thrower], thrower);
  const vx = cosDeg(shot.angle) * shot.velocity * (thrower === 0 ? 1 : -1);
  const vy = sinDeg(shot.angle) * shot.velocity;
  const ax = round.wind / 5;

  const path: Point[] = [start];
  let sunHitStep: number | null = null;
  let previous = start;

  for (let step = 1; ; step++) {
    const t = step * TIME_STEP;
    const next = {
      x: start.x + vx * t + 0.5 * ax * t * t,
      y: start.y - vy * t + 0.5 * GRAVITY * t * t,
    };
    // Check every world pixel in between, so a fast banana cannot jump over anything.
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const checks = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let i = 1; i <= checks; i++) {
      const x = previous.x + (dx * i) / checks;
      const y = previous.y + (dy * i) / checks;
      if (sunHitStep === null && touchesSun(x, y)) sunHitStep = step;
      const impact = findImpact(round, x, y);
      if (impact) {
        path.push({ x, y });
        return { thrower, path, sunHitStep, impact };
      }
    }
    path.push(next);
    previous = next;
  }
}
