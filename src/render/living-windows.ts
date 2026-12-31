import type { Building, Point, Round } from '../core';
import { CRATER_RADIUS, createRng } from '../core';
import type { Extent } from './camera';
import type { Color } from './pixels';
import {
  BACKDROP_ROWS,
  buildingWindows,
  createBackdrop,
  MATERIALS,
  type Silhouette,
  silhouetteWindows,
} from './skyline';

/** A window whose light can change. */
export type LivingWindow = Point & {
  readonly width: number;
  readonly height: number;
  /** Whether it starts with the light on. */
  readonly lit: boolean;
  /** Color with the light on. */
  readonly light: Color;
} & (
    | { readonly layer: 'city'; readonly building: Building }
    | { readonly layer: 'backdrop'; readonly silhouette: Silhouette; readonly wall: Color }
  );

export type IsLit = (window: LivingWindow) => boolean;

export function cityWindows(building: Building): LivingWindow[] {
  const { width, height } = MATERIALS[building.color].window;
  return buildingWindows(building).map((window) => ({
    ...window,
    layer: 'city',
    width,
    height,
    building,
  }));
}

export function backdropWindows(
  silhouette: Silhouette,
  { wall, light, litOneIn }: (typeof BACKDROP_ROWS)['near'],
): LivingWindow[] {
  return silhouetteWindows(silhouette, litOneIn).map((window) => ({
    ...window,
    layer: 'backdrop',
    width: 2,
    height: 2,
    light,
    silhouette,
    wall,
  }));
}

/** The burnt edge of a crater reaches this far from its center. */
const CRATER_REACH = CRATER_RADIUS + 4;

function isBroken({ x, y, width, height }: LivingWindow, craters: readonly Point[]): boolean {
  return craters.some((crater) => {
    const dx = Math.max(x - crater.x, 0, crater.x - (x + width - 1));
    const dy = Math.max(y - crater.y, 0, crater.y - (y + height - 1));
    return Math.hypot(dx, dy) <= CRATER_REACH;
  });
}

/** Windows in sight whose light can change: whole, and not hidden behind something else. */
export function livingWindows(round: Round, extent: Extent, seed: number): LivingWindow[] {
  const { near, sides } = createBackdrop(seed);
  const covers = (left: number, width: number, top: number, window: LivingWindow): boolean =>
    window.x + window.width > left && window.x < left + width && window.y + window.height > top;
  const inFront = (window: LivingWindow): boolean =>
    round.city.buildings.some(({ x, width, top }) => covers(x, width, top, window));
  /** With room for the antenna. */
  const behindSides = (window: LivingWindow): boolean =>
    sides.some(({ x, width, top }) => covers(x, width, top - 10, window));

  return [
    ...round.city.buildings
      .flatMap(cityWindows)
      .filter((window) => !isBroken(window, round.craters)),
    ...near
      .flatMap((silhouette) => backdropWindows(silhouette, BACKDROP_ROWS.near))
      .filter((window) => !behindSides(window) && !inFront(window)),
    ...sides
      .flatMap((silhouette) => backdropWindows(silhouette, BACKDROP_ROWS.sides))
      .filter((window) => !inFront(window)),
  ].filter(
    ({ x, y, width, height }) =>
      x >= extent.left &&
      x + width <= extent.right &&
      y >= extent.top &&
      y + height <= extent.bottom,
  );
}

export const FADE_MS = 1500;
/** Few steps look soft on something this small, and every step costs a frame of battery. */
const FADE_STEPS = 6;
const STEP_MS = FADE_MS / FADE_STEPS;
const MAX_FADES = 3;
/**
 * Time between two changes, in steps of a fade: 0.5 to 2 seconds. Every fade keeps the same beat,
 * so several at once cost the same frames as one.
 */
const PAUSE_STEPS = { min: 2, max: 8 } as const;

export interface Fade {
  readonly window: LivingWindow;
  /** 0 is off and 1 is on. */
  readonly brightness: number;
}

export interface WindowLights {
  /** Choose which windows can change from now on. The others stay as they are, or go dark. */
  use(windows: readonly LivingWindow[]): void;
  /** Returns the windows whose painted state changed. */
  advance(ms: number): LivingWindow[];
  /**
   * How the window has to be painted in its layer. It is dark during a fade, because its light
   * is then drawn on top.
   */
  readonly isLit: IsLit;
  readonly fades: readonly Fade[];
  msToNextChange(): number;
}

/** Turn some windows on and off from time to time. Cosmetic: the match never depends on it. */
export function createWindowLights(seed: number): WindowLights {
  const rng = createRng(seed);
  const changed = new Map<string, boolean>();
  let windows: readonly LivingWindow[] = [];
  let running: { window: LivingWindow; on: boolean; ms: number }[] = [];
  const nextPause = (): number => rng.int(PAUSE_STEPS.min, PAUSE_STEPS.max) * STEP_MS;
  let pauseMs = nextPause();

  const keyOf = ({ layer, x, y }: LivingWindow): string => `${layer}:${x}:${y}`;
  const isLit: IsLit = (window) => changed.get(keyOf(window)) ?? window.lit;

  function pick(): LivingWindow | null {
    const layer = rng.oneIn(3) ? 'backdrop' : 'city';
    // As many go on as off, so the city never ends up dark or fully lit.
    const lit = rng.oneIn(2);
    const busy = new Set(running.map(({ window }) => keyOf(window)));
    const pool = windows.filter(
      (window) => window.layer === layer && isLit(window) === lit && !busy.has(keyOf(window)),
    );
    return pool.length > 0 ? pool[rng.int(0, pool.length - 1)]! : null;
  }

  return {
    isLit,
    use(next) {
      windows = next;
      const alive = new Set(next.map(keyOf));
      running = running
        .filter(({ window }) => alive.has(keyOf(window)))
        .map((fade) => ({ ...fade }));
    },
    advance(ms) {
      const repaint: LivingWindow[] = [];
      for (const fade of running) fade.ms += ms;
      for (const { window, on, ms: elapsed } of running) {
        if (elapsed < FADE_MS || !on) continue;
        changed.set(keyOf(window), true);
        repaint.push(window);
      }
      running = running.filter((fade) => fade.ms < FADE_MS);

      pauseMs -= ms;
      if (pauseMs > 0) return repaint;
      const late = -pauseMs % STEP_MS;
      pauseMs = nextPause() - late;
      const window = running.length < MAX_FADES ? pick() : null;
      if (window) {
        const on = !isLit(window);
        running.push({ window, on, ms: late });
        changed.set(keyOf(window), false);
        if (!on) repaint.push(window);
      }
      return repaint;
    },
    get fades() {
      return running.map(({ window, on, ms }) => {
        const progress = Math.floor(ms / STEP_MS) / FADE_STEPS;
        return { window, brightness: on ? progress : 1 - progress };
      });
    },
    msToNextChange() {
      return Math.min(pauseMs, ...running.map(({ ms }) => STEP_MS - (ms % STEP_MS)));
    },
  };
}
