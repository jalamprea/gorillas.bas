import type { Point } from '../core';
import { createRng } from '../core';
import type { Color } from './pixels';

export interface Particle {
  /** World pixels per second. */
  readonly vx: number;
  readonly vy: number;
  readonly lifeMs: number;
  readonly size: number;
  readonly color: Color;
}

export interface Blast {
  readonly at: Point;
  readonly radius: number;
  readonly fireMs: number;
  /** Shock waves, for the hits that matter. */
  readonly rings: number;
  readonly particles: readonly Particle[];
}

const GRAVITY = 260;
const SPARKS: readonly Color[] = [0xfff3b0, 0xffd23f, 0xff8a3c];

const KINDS = {
  building: { radius: 13, fireMs: 380, rings: 0, count: 22, speed: 95, lifeMs: 800 },
  gorilla: { radius: 30, fireMs: 650, rings: 3, count: 60, speed: 190, lifeMs: 1200 },
} as const;

/** `debris` colors come from whatever was hit. */
export function createBlast(
  kind: keyof typeof KINDS,
  at: Point,
  debris: readonly Color[],
  seed: number,
): Blast {
  const { count, speed, lifeMs, ...blast } = KINDS[kind];
  const rng = createRng(seed);
  const colors = [...SPARKS, ...debris, ...debris];
  const particles = Array.from({ length: count }, (): Particle => {
    const angle = (rng.int(0, 359) * Math.PI) / 180;
    const force = (speed * rng.int(25, 100)) / 100;
    return {
      vx: Math.cos(angle) * force,
      vy: Math.sin(angle) * force - speed * 0.45,
      lifeMs: (lifeMs * rng.int(45, 100)) / 100,
      size: rng.int(1, 2),
      color: colors[rng.int(0, colors.length - 1)]!,
    };
  });
  return { ...blast, at, particles };
}

/** Null once it burned out. */
export function particleAt(blast: Blast, particle: Particle, ms: number): Point | null {
  if (ms < 0 || ms >= particle.lifeMs) return null;
  const s = ms / 1000;
  return {
    x: blast.at.x + particle.vx * s,
    y: blast.at.y + particle.vy * s + 0.5 * GRAVITY * s * s,
  };
}

/** Camera displacement in world pixels. Fades out and ends exactly at zero. */
export function shakeAt(ms: number, strength: number, durationMs = 320): Point {
  if (ms < 0 || ms >= durationMs) return { x: 0, y: 0 };
  const force = strength * (1 - ms / durationMs);
  return { x: Math.sin(ms / 17) * force, y: Math.cos(ms / 23) * force };
}
