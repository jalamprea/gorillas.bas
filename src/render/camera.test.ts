import { describe, expect, it } from 'vitest';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../core';
import type { CameraState } from './camera';
import {
  clampCenter,
  gorillaFocus,
  isSettled,
  moveCamera,
  placeActive,
  placeScene,
  visibleExtent,
} from './camera';

const SIZES = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1170, height: 658 },
  { width: 1170, height: 2532 },
  { width: 390, height: 300 },
  { width: 3440, height: 1440 },
  { width: 300, height: 1000 },
];

describe('scene camera', () => {
  it.each(SIZES)('shows the whole world at $width x $height', (view) => {
    const placement = placeScene(view);
    const seen = visibleExtent(view, placement);
    // Placement is rounded to whole canvas pixels.
    const tolerance = 1 / placement.scale;
    expect(seen.left).toBeLessThanOrEqual(tolerance);
    expect(seen.top).toBeLessThanOrEqual(tolerance);
    expect(seen.right).toBeGreaterThanOrEqual(WORLD_WIDTH - tolerance);
    expect(seen.bottom).toBeGreaterThanOrEqual(WORLD_HEIGHT - tolerance);
  });

  it('uses whole scales when they almost fill the canvas', () => {
    expect(placeScene({ width: 1920, height: 1080 })).toEqual({ scale: 3, x: 0, y: 0 });
    expect(placeScene({ width: 1366, height: 768 }).scale).toBe(2);
    expect(placeScene({ width: 1170, height: 658 }).scale).toBeCloseTo(1.828);
  });

  it('gives most of the spare height to the sky', () => {
    const view = { width: 1280, height: 1600 };
    const seen = visibleExtent(view, placeScene(view));
    expect(-seen.top).toBeGreaterThan(4 * (seen.bottom - WORLD_HEIGHT));
  });
});

describe('active camera', () => {
  it.each(SIZES)('never leaves the world at $width x $height', (view) => {
    for (const focus of [
      { x: -500, y: -900 },
      { x: 320, y: 100 },
      { x: 900, y: 700 },
    ]) {
      const placement = placeActive(view, clampCenter(view, focus));
      const seen = visibleExtent(view, placement);
      const tolerance = 1 / placement.scale;
      expect(Number.isInteger(placement.scale)).toBe(true);
      expect(seen.left).toBeGreaterThanOrEqual(-tolerance);
      expect(seen.top).toBeGreaterThanOrEqual(-tolerance);
      expect(seen.right).toBeLessThanOrEqual(WORLD_WIDTH + tolerance);
      expect(seen.bottom).toBeLessThanOrEqual(WORLD_HEIGHT + tolerance);
    }
  });

  it('leaves more room towards the opponent', () => {
    const view = { width: 1280, height: 720 };
    const gorilla = { x: 300, y: 200 };
    expect(gorillaFocus(view, gorilla, 0).x).toBeGreaterThan(gorilla.x + 40);
    expect(gorillaFocus(view, gorilla, 1).x).toBeLessThan(gorilla.x - 10);
  });

  it('moves the same at any frame rate, without overshooting, and stops', () => {
    const target = { x: 400, y: 200 };
    const run = (frameMs: number, frames: number): CameraState => {
      let camera: CameraState = { x: 100, y: 100, vx: 0, vy: 0 };
      for (let i = 0; i < frames; i++) {
        camera = moveCamera(camera, target, frameMs, 400);
        expect(camera.x).toBeLessThanOrEqual(target.x + 1e-6);
      }
      return camera;
    };
    expect(run(8, 60).x).toBeCloseTo(run(32, 15).x, 6);
    expect(isSettled(run(16, 10), target)).toBe(false);
    expect(isSettled(run(16, 250), target)).toBe(true);
  });
});
