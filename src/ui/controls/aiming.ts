import { LIMITS, type PlayerIndex, type Point } from '../../core';

/** What can be set by dragging. The fields accept everything in `LIMITS`. */
export const DRAG_RANGE = {
  angle: { min: LIMITS.angle.min, max: 180 },
  // In 60 simulated cities no throw under 49 hit the rival, and 83 was always enough to do it.
  velocity: { min: 30, max: 150 },
} as const;

/** Reads a value, still with decimals, from each position of the pointer. */
export type Reader = (at: Point) => number | null;

/** A press this close to the arrow or the handle holds it where it is. */
const GRAB_DEGREES = 12;
const GRAB_PX = 24;
/** The direction is meaningless this close to the center. */
const CENTER_PX = 16;

const clamp = (value: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, value));

/** -90 to 270, so both ends of the protractor continue below the horizon. */
function directionOf(center: Point, at: Point, player: PlayerIndex): number {
  const forward = (at.x - center.x) * (player === 0 ? 1 : -1);
  const degrees = (Math.atan2(center.y - at.y, forward) * 180) / Math.PI;
  return degrees < -90 ? degrees + 360 : degrees;
}

/** The arrow points at the pointer, so moving away from the center gives finer control. */
export function readAngle(
  center: Point,
  player: PlayerIndex,
  current: number,
  start: Point,
): Reader {
  const gap = current - directionOf(center, start, player);
  const held = Math.abs(gap) <= GRAB_DEGREES ? gap : 0;
  return (at) => {
    if (Math.hypot(at.x - center.x, at.y - center.y) < CENTER_PX) return null;
    return clamp(directionOf(center, at, player) + held, DRAG_RANGE.angle);
  };
}

/** The arrow stays still until the pointer enters the protractor from the controls below. */
export function readAngleFromBelow(center: Point, player: PlayerIndex): Reader {
  let entered = false;
  const read = readAngle(center, player, Number.NaN, center);
  return (at) => {
    entered ||= at.y < center.y - CENTER_PX;
    return entered ? read(at) : null;
  };
}

/** Horizontal track. `low` and `high` are where its range starts and ends on screen. */
export interface Track {
  readonly low: number;
  readonly high: number;
  readonly y: number;
}

/** From 1 on the track to 4 when the pointer is far above or below it. */
export function slowdown(distance: number): number {
  return clamp(1 + (distance - 40) / 40, { min: 1, max: 4 });
}

export function readVelocity(track: Track, current: number, start: Point): Reader {
  const { min, max } = DRAG_RANGE.velocity;
  const unitsPerPx = (max - min) / (track.high - track.low);
  const pressed = min + (start.x - track.low) * unitsPerPx;
  const handle = clamp(current, DRAG_RANGE.velocity);
  const holds = Math.abs(pressed - handle) <= Math.abs(GRAB_PX * unitsPerPx);
  let value = holds ? handle : pressed;
  let x = start.x;
  return (at) => {
    value += ((at.x - x) * unitsPerPx) / slowdown(Math.abs(at.y - track.y));
    x = at.x;
    return clamp(value, DRAG_RANGE.velocity);
  };
}

/** Whole number for `raw`. The current one resists a little, so it never flickers. */
export function snap(raw: number, current: number): number {
  return Math.abs(raw - current) < 0.65 ? current : Math.round(raw);
}

export interface Sample {
  readonly time: number;
  readonly at: Point;
  readonly value: number;
}

/** Nobody can react to a value that appeared more recently than this. */
const REACTION_MS = 120;
/** Before that, the value shown the longest in this time is the one being held. */
const HOLD_MS = 160;
/** A finger rolls a few pixels when it lifts. A longer way is a deliberate move. */
const ROLL_PX = 12;

/** The value meant by the player, without the small movement made when lifting the finger. */
export function settledValue(samples: readonly Sample[], releasedAt: number): number | null {
  const last = samples.at(-1);
  if (!last) return null;
  const until = releasedAt - REACTION_MS;
  const since = until - HOLD_MS;
  const seen = samples.filter(({ time }) => time <= until);
  const held = seen.at(-1);
  if (!held || Math.hypot(last.at.x - held.at.x, last.at.y - held.at.y) > ROLL_PX) {
    return last.value;
  }

  const shownMs = new Map<number, number>();
  seen.forEach(({ time, value }, i) => {
    const ms = (seen[i + 1]?.time ?? until) - Math.max(time, since);
    if (ms > 0) shownMs.set(value, (shownMs.get(value) ?? 0) + ms);
  });
  let longest = held.value;
  for (const [value, ms] of shownMs) {
    if (ms > (shownMs.get(longest) ?? 0)) longest = value;
  }
  return longest;
}
