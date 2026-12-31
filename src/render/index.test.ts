// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GorillaArt, PixelSprite, SceneArt } from '../art/types';
import type { MatchState, TurnResult } from '../core';
import { createMatch, playThrow } from '../core';
import type { SceneEvent, SceneRenderer } from './index';
import { createSceneRenderer } from './index';

const dot: PixelSprite = { width: 1, height: 1, rows: ['x'], palette: { x: '#fff' } };
const gorilla: GorillaArt = {
  id: 'test',
  nameKey: 'test',
  poses: { idle: dot, leftArmUp: dot, rightArmUp: dot, bothArmsUp: dot },
  portrait: dot,
};
const art: SceneArt = {
  gorilla: () => gorilla,
  banana: [dot],
  sun: { happy: dot, shocked: dot },
};

const FRAME_MS = 16;
let notifyResize: () => void = () => {};
let renderer: SceneRenderer | null = null;

function createContext(): CanvasRenderingContext2D {
  const methods: Record<string, unknown> = {
    createImageData: (width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4),
    }),
  };
  return new Proxy(methods, {
    get: (target, key: string) => (target[key] ??= () => {}),
  }) as unknown as CanvasRenderingContext2D;
}

function createSizedCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  const size = { width, height };
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, size.width, size.height);
  return { canvas, size };
}

function setup(reducedMotion = false) {
  const events: SceneEvent[] = [];
  const created = createSceneRenderer(
    { gorillaIds: ['a', 'b'], reducedMotion, onEvent: (event) => events.push(event) },
    art,
  );
  renderer = created;
  created.addView(createSizedCanvas(64, 36).canvas, 'scene');
  created.addView(createSizedCanvas(64, 36).canvas, 'active');
  return { renderer: created, events };
}

function findTurn(state: MatchState, accept: (result: TurnResult) => boolean): TurnResult {
  for (let angle = 20; angle < 90; angle++) {
    for (let velocity = 20; velocity < 200; velocity++) {
      const result = playThrow(state, { angle, velocity });
      if (accept(result)) return result;
    }
  }
  throw new Error('No throw found');
}

function track(promise: Promise<void>) {
  const status = { done: false };
  void promise.then(() => {
    status.done = true;
  });
  return status;
}

const match = createMatch({ seed: 21, pointsToWin: 3 });
const sunnyHit = findTurn(match, (r) => r.scorer === 0 && r.flight.sunHitStep !== null);
const miss = findTurn(match, (r) => r.flight.impact.kind === 'building');

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'setTimeout',
      'clearTimeout',
    ],
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    createContext as unknown as HTMLCanvasElement['getContext'],
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        notifyResize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  renderer?.destroy();
  renderer = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('animateTurn', () => {
  it.each([false, true])('tells what happens in order (reduced motion: %s)', async (reduced) => {
    const { renderer, events } = setup(reduced);
    renderer.show(match);
    const status = track(renderer.animateTurn(match, sunnyHit));

    await vi.advanceTimersByTimeAsync(100);
    expect(events).toEqual([]);
    await vi.advanceTimersByTimeAsync(300);
    expect(events).toEqual(['throw']);
    await vi.advanceTimersByTimeAsync(3500);
    expect(events.slice(0, 3)).toEqual(['throw', 'sunHit', 'gorillaHit']);
    await vi.advanceTimersByTimeAsync(6000);
    expect(events).toEqual(['throw', 'sunHit', 'gorillaHit', 'victory']);
    expect(status.done).toBe(true);
  });

  it('does not celebrate a miss', async () => {
    const { renderer, events } = setup();
    const status = track(renderer.animateTurn(match, miss));
    await vi.advanceTimersByTimeAsync(6000);
    expect(events).toEqual(['throw', 'buildingHit']);
    expect(status.done).toBe(true);
  });

  it('resolves without more events when destroyed halfway', async () => {
    const { renderer, events } = setup();
    const status = track(renderer.animateTurn(match, sunnyHit));
    await vi.advanceTimersByTimeAsync(400);
    renderer.destroy();
    await vi.advanceTimersByTimeAsync(0);
    expect(status.done).toBe(true);
    await vi.advanceTimersByTimeAsync(9000);
    expect(events).toEqual(['throw']);
    await expect(renderer.animateTurn(match, miss)).resolves.toBeUndefined();
  });

  it('can be destroyed from one of its events', async () => {
    const events: SceneEvent[] = [];
    const created = createSceneRenderer(
      {
        gorillaIds: ['a', 'b'],
        onEvent: (event) => {
          events.push(event);
          created.destroy();
        },
      },
      art,
    );
    const status = track(created.animateTurn(match, sunnyHit));
    await vi.advanceTimersByTimeAsync(9000);
    expect(events).toEqual(['throw']);
    expect(status.done).toBe(true);
  });

  it('resolves when another state is shown', async () => {
    const { renderer } = setup();
    const status = track(renderer.animateTurn(match, sunnyHit));
    await vi.advanceTimersByTimeAsync(400);
    renderer.show(match);
    await vi.advanceTimersByTimeAsync(0);
    expect(status.done).toBe(true);
  });

  it('continues where it was after the tab was hidden', async () => {
    let pending: FrameRequestCallback | null = null;
    let time = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      pending = callback;
      return 1;
    });
    const frames = (count: number) => {
      for (let i = 0; i < count; i++) {
        const callback = pending;
        pending = null;
        time += FRAME_MS;
        callback?.(time);
      }
    };
    const { renderer, events } = setup();
    const status = track(renderer.animateTurn(match, sunnyHit));
    frames(30);
    // A hidden tab gets no frames for a minute.
    time += 60_000;
    frames(10);
    expect(events).toEqual(['throw']);
    frames(600);
    await Promise.resolve();
    expect(events.at(-1)).toBe('victory');
    expect(status.done).toBe(true);
  });
});

describe('at rest', () => {
  it('with reduced motion, stops drawing once the camera arrives', async () => {
    const { renderer } = setup(true);
    renderer.show(match);
    await vi.advanceTimersByTimeAsync(100);
    expect(vi.getTimerCount()).toBe(0);
    renderer.setActivePlayer(1);
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('only wakes up to change the lights of the windows', async () => {
    const { renderer } = setup();
    renderer.show(match);
    await vi.advanceTimersByTimeAsync(2000);
    const frames = vi.spyOn(globalThis, 'requestAnimationFrame');
    await vi.advanceTimersByTimeAsync(60_000);
    const perSecond = frames.mock.calls.length / 60;
    expect(perSecond).toBeGreaterThan(1);
    expect(perSecond).toBeLessThan(10);
    renderer.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('sleeps while the tab is hidden', async () => {
    const { renderer } = setup();
    renderer.show(match);
    await vi.advanceTimersByTimeAsync(2000);
    // A hidden tab accepts the request but does not draw.
    const frames = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', frames);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(frames.mock.calls.length).toBeLessThanOrEqual(1);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
  });
});

describe('addView', () => {
  it('keeps one canvas pixel per screen pixel', async () => {
    const { renderer } = setup();
    renderer.show(match);
    vi.stubGlobal('devicePixelRatio', 1.5);
    const { canvas, size } = createSizedCanvas(101, 50);
    renderer.addView(canvas, 'scene');
    await vi.advanceTimersByTimeAsync(100);
    expect([canvas.width, canvas.height]).toEqual([152, 75]);

    size.width = 200;
    notifyResize();
    await vi.advanceTimersByTimeAsync(100);
    expect([canvas.width, canvas.height]).toEqual([300, 75]);
  });

  it('follows a pixel ratio that changes while nothing moves', async () => {
    const queries: EventTarget[] = [];
    vi.stubGlobal('matchMedia', () => {
      const query = new EventTarget();
      queries.push(query);
      return query;
    });
    const { renderer } = setup();
    const { canvas } = createSizedCanvas(100, 50);
    renderer.addView(canvas, 'scene');
    renderer.show(match);
    await vi.advanceTimersByTimeAsync(100);
    expect(canvas.width).toBe(100);

    for (const ratio of [2, 3]) {
      vi.stubGlobal('devicePixelRatio', ratio);
      queries.at(-1)!.dispatchEvent(new Event('change'));
      await vi.advanceTimersByTimeAsync(100);
      expect(canvas.width).toBe(100 * ratio);
    }
  });

  it('stops drawing on a removed canvas', async () => {
    const { renderer } = setup();
    const { canvas } = createSizedCanvas(100, 50);
    const remove = renderer.addView(canvas, 'scene');
    renderer.show(match);
    remove();
    await vi.advanceTimersByTimeAsync(100);
    expect(canvas.width).not.toBe(100);
  });
});
