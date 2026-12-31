import type { GorillaPose } from '../art/types';
import type { Flight, PlayerIndex, Point, TurnResult } from '../core';
import type { SceneEvent } from './types';

/** Playback time of one simulation step. A 45 degree throw at 65 lasts about 2.2 seconds. */
const STEP_MS = 24;
const NORMAL_FLIGHT_MS = 2400;
const MAX_EXTRA_FLIGHT_MS = 1400;
const WINDUP_MS = 220;
const ARM_DOWN_MS = 260;
const AFTERMATH_MS = { building: 850, gorilla: 1300, out: 500 } as const;
const DANCE_MS = 2200;
const DANCE_STEP_MS = 260;
const HOP_MS = 130;
export const FADE_MS = 300;

/** Milliseconds since the start of the turn. */
export interface TurnTimeline {
  readonly releaseAt: number;
  readonly impactAt: number;
  readonly danceAt: number | null;
  /** When the scene starts to fade out towards the next round. */
  readonly fadeAt: number | null;
  readonly endAt: number;
  /** In the order they happen. */
  readonly events: readonly { readonly at: number; readonly event: SceneEvent }[];
}

/** Long flights speed up smoothly, so even the longest one stays under four seconds. */
export function flightDuration(steps: number): number {
  const natural = steps * STEP_MS;
  const extra = Math.max(0, natural - NORMAL_FLIGHT_MS);
  return (
    Math.min(natural, NORMAL_FLIGHT_MS) +
    MAX_EXTRA_FLIGHT_MS * (1 - Math.exp(-extra / (2 * MAX_EXTRA_FLIGHT_MS)))
  );
}

export function createTimeline(
  { flight, scorer }: Pick<TurnResult, 'flight' | 'scorer'>,
  changesRound: boolean,
): TurnTimeline {
  const steps = flight.path.length - 1;
  const duration = flightDuration(steps);
  const releaseAt = WINDUP_MS;
  const impactAt = releaseAt + duration;
  const aftermathEnd = impactAt + AFTERMATH_MS[flight.impact.kind];
  const danceAt = scorer === null ? null : aftermathEnd;
  const danceEnd = danceAt === null ? aftermathEnd : danceAt + DANCE_MS;

  const events: { at: number; event: SceneEvent }[] = [{ at: releaseAt, event: 'throw' }];
  if (flight.sunHitStep !== null) {
    events.push({ at: releaseAt + (flight.sunHitStep / steps) * duration, event: 'sunHit' });
  }
  if (flight.impact.kind === 'building') events.push({ at: impactAt, event: 'buildingHit' });
  if (flight.impact.kind === 'gorilla') events.push({ at: impactAt, event: 'gorillaHit' });
  if (danceAt !== null) events.push({ at: danceAt, event: 'victory' });

  return {
    releaseAt,
    impactAt,
    danceAt,
    fadeAt: changesRound ? danceEnd : null,
    endAt: changesRound ? danceEnd + FADE_MS : danceEnd,
    events,
  };
}

/**
 * Banana center at a moment of the turn: in the hand, flying, or leaving the world after
 * an `out`. Null once it exploded.
 */
export function bananaAt(flight: Flight, timeline: TurnTimeline, ms: number): Point | null {
  const { path, impact } = flight;
  const last = path.length - 1;
  if (ms >= timeline.impactAt && impact.kind !== 'out') return null;
  const progress = Math.max(0, ms - timeline.releaseAt) / (timeline.impactAt - timeline.releaseAt);
  const step = Math.min(last - 1, Math.floor(progress * last));
  const from = path[step]!;
  const to = path[step + 1]!;
  const rest = progress * last - step;
  return { x: from.x + (to.x - from.x) * rest, y: from.y + (to.y - from.y) * rest };
}

export interface GorillaLook {
  readonly pose: GorillaPose;
  /** World pixels above the roof. */
  readonly hop: number;
}

const ARM_UP = ['leftArmUp', 'rightArmUp'] as const satisfies readonly GorillaPose[];

/** Null when the gorilla is gone. */
export function gorillaAt(
  player: PlayerIndex,
  { flight, scorer }: Pick<TurnResult, 'flight' | 'scorer'>,
  timeline: TurnTimeline,
  ms: number,
  reducedMotion: boolean,
): GorillaLook | null {
  const { impact, thrower } = flight;
  if (impact.kind === 'gorilla' && impact.victim === player && ms >= timeline.impactAt) return null;
  if (player === scorer && timeline.danceAt !== null && ms >= timeline.danceAt) {
    const elapsed = ms - timeline.danceAt;
    const arm = Math.floor(elapsed / (reducedMotion ? 2 * DANCE_STEP_MS : DANCE_STEP_MS)) % 2;
    const hopping = !reducedMotion && elapsed % DANCE_STEP_MS < HOP_MS;
    return { pose: ARM_UP[arm]!, hop: hopping ? 2 : 0 };
  }
  // The launch point is above the outer shoulder of each player.
  if (player === thrower && ms < timeline.releaseAt + ARM_DOWN_MS) {
    return { pose: ARM_UP[player], hop: 0 };
  }
  return { pose: 'idle', hop: 0 };
}

/** Points every `spacing` world pixels along a flight, to show it as a dotted line. */
export function dotsAlong(path: readonly Point[], spacing: number): Point[] {
  const dots: Point[] = [];
  let untilNext = spacing;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1]!;
    const to = path[i]!;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    while (untilNext <= length) {
      const rest = untilNext / length;
      dots.push({ x: from.x + (to.x - from.x) * rest, y: from.y + (to.y - from.y) * rest });
      untilNext += spacing;
    }
    untilNext -= length;
  }
  return dots;
}
