import { describe, expect, it } from 'vitest';
import type { Round, Throw } from '../core';
import { createMatch, playThrow } from '../core';
import { paintBackdrop, paintCity, paintWindow } from './layers';
import { createWindowLights, FADE_MS, type LivingWindow, livingWindows } from './living-windows';
import type { Bitmap } from './pixels';

const EXTENT = { left: -120, top: -4, right: 760, bottom: 364 };
const SEED = 5;

const fresh = createMatch({ seed: 21, pointsToWin: 99 }).round;
const windows = livingWindows(fresh, EXTENT, SEED);

function roundWithCraters(): Round {
  let state = createMatch({ seed: 21, pointsToWin: 99 });
  const shots: Throw[] = [30, 45, 60, 0].map((angle) => ({ angle, velocity: 50 }));
  for (const shot of [...shots, ...shots]) {
    const next = playThrow(state, shot).state;
    if (next.round.index > 0) break;
    state = next;
  }
  return state.round;
}

const key = ({ layer, x, y }: LivingWindow) => `${layer} ${x} ${y}`;

const differences = (a: Bitmap, b: Bitmap) =>
  a.data.reduce((count, value, i) => count + (value === b.data[i] ? 0 : 1), 0);

/** Advance in small steps and call `each` after every one. */
function run(lights: ReturnType<typeof createWindowLights>, ms: number, each: () => void) {
  for (let t = 0; t < ms; t += 50) {
    lights.advance(50);
    each();
  }
}

describe('livingWindows', () => {
  it('includes the front buildings and the skyline behind', () => {
    expect(windows.filter(({ layer }) => layer === 'city').length).toBeGreaterThan(300);
    expect(windows.filter(({ layer }) => layer === 'backdrop').length).toBeGreaterThan(50);
  });

  it('leaves out the skyline windows hidden behind the city', () => {
    const hidden = windows.filter(
      ({ layer, x, y }) =>
        layer === 'backdrop' &&
        fresh.city.buildings.some((b) => x >= b.x && x < b.x + b.width && y >= b.top),
    );
    expect(hidden).toEqual([]);
  });

  it('leaves out every window touched by a crater', () => {
    const round = roundWithCraters();
    expect(round.craters.length).toBeGreaterThan(0);
    const alive = livingWindows(round, EXTENT, SEED).filter(({ layer }) => layer === 'city');
    expect(alive.length).toBeLessThan(windows.filter(({ layer }) => layer === 'city').length);
    for (const { x, y, width, height } of alive) {
      for (let py = y; py < y + height; py++) {
        for (let px = x; px < x + width; px++) expect(round.solid[py * 640 + px]).toBe(1);
      }
    }
  });
});

describe('paintWindow', () => {
  it.each([true, false])('leaves the layers as if painted that way from the start (%s)', (on) => {
    const city = paintCity(fresh);
    const backdrop = paintBackdrop(EXTENT, SEED);
    for (const window of windows) {
      paintWindow(window.layer === 'city' ? city : backdrop, EXTENT, window, on);
    }
    const alive = new Set(windows.map(key));
    const isLit = (window: LivingWindow) => (alive.has(key(window)) ? on : window.lit);
    expect(differences(city, paintCity(fresh, isLit))).toBe(0);
    expect(differences(backdrop, paintBackdrop(EXTENT, SEED, isLit))).toBe(0);
  });
});

describe('createWindowLights', () => {
  function start(seed = 1) {
    const lights = createWindowLights(seed);
    lights.use(windows);
    return lights;
  }

  it('changes a few windows at a time, now and then', () => {
    const lights = start();
    const changed = new Set<string>();
    let most = 0;
    let still = 0;
    run(lights, 60_000, () => {
      most = Math.max(most, lights.fades.length);
      if (lights.fades.length === 0) still += 50;
      for (const { window } of lights.fades) changed.add(key(window));
    });
    expect(most).toBeLessThanOrEqual(3);
    expect(changed.size).toBeGreaterThan(15);
    expect(changed.size).toBeLessThan(60);
    expect(still).toBeGreaterThan(5_000);
  });

  it('fades softly in one direction, without jumps', () => {
    const lights = start();
    const running = new Map<string, number[]>();
    const complete: number[][] = [];
    run(lights, 30_000, () => {
      const now = new Map(lights.fades.map((fade) => [key(fade.window), fade.brightness]));
      for (const [window, values] of running) {
        if (now.has(window)) continue;
        complete.push(values);
        running.delete(window);
      }
      for (const [window, brightness] of now) {
        const values = running.get(window) ?? [];
        if (values.at(-1) !== brightness) values.push(brightness);
        running.set(window, values);
      }
    });
    expect(complete.length).toBeGreaterThan(5);
    for (const values of complete) {
      const steps = values.slice(1).map((value, i) => value - values[i]!);
      expect(Math.max(...steps.map(Math.abs))).toBeLessThanOrEqual(0.2);
      expect(new Set(steps.map(Math.sign)).size).toBe(1);
    }
  });

  it('keeps about the same number of lights on', () => {
    const lights = start();
    const count = () => windows.filter((window) => lights.isLit(window)).length;
    const before = count();
    run(lights, 600_000, () => {});
    expect(Math.abs(count() - before)).toBeLessThan(before * 0.15);
  });

  it('reports each window whose layer has to be painted again', () => {
    const lights = start();
    const painted = new Map(windows.map((window) => [key(window), window.lit]));
    for (let t = 0; t < 60_000; t += 50) {
      for (const window of lights.advance(50)) painted.set(key(window), lights.isLit(window));
    }
    for (const window of windows) expect(painted.get(key(window))).toBe(lights.isLit(window));
  });

  it('never lights a window again after it is destroyed', () => {
    const lights = start();
    run(lights, 60_000, () => {});
    while (lights.fades.length === 0) lights.advance(50);
    const lost = lights.fades[0]!.window;
    lights.use(windows.filter((window) => window !== lost));
    expect(lights.fades.some(({ window }) => window === lost)).toBe(false);
    expect(lights.isLit(lost)).toBe(false);
    run(lights, 120_000, () => {
      expect(lights.fades.some(({ window }) => window === lost)).toBe(false);
    });
    expect(lights.isLit(lost)).toBe(false);
  });

  it('keeps one beat, however many windows change at once', () => {
    const lights = start();
    let elapsed = 0;
    const moments = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const wait = lights.msToNextChange();
      lights.advance(wait);
      elapsed += wait;
      moments.add(elapsed % 250);
    }
    expect([...moments]).toEqual([0]);
  });

  it('says how long nothing will change', () => {
    const lights = start();
    for (let i = 0; i < 200; i++) {
      const picture = () => JSON.stringify(lights.fades.map(({ brightness }) => brightness));
      const before = picture();
      const wait = lights.msToNextChange();
      expect(wait).toBeGreaterThan(0);
      if (wait > 1) lights.advance(wait - 1);
      expect(picture()).toBe(before);
      lights.advance(1);
    }
  });

  it('continues calmly after a long pause', () => {
    const lights = start();
    lights.advance(3_600_000);
    expect(lights.fades.length).toBeLessThanOrEqual(1);
    lights.advance(FADE_MS);
    expect(lights.fades.length).toBeLessThanOrEqual(2);
  });

  it('works without any window', () => {
    const lights = createWindowLights(1);
    lights.use([]);
    expect(lights.advance(60_000)).toEqual([]);
    expect(lights.msToNextChange()).toBeGreaterThan(0);
  });
});
