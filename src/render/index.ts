import type { SceneArt } from '../art/types';
import type { MatchState, PlayerIndex, Point, Round, TurnResult } from '../core';
import { deriveSeed, WORLD_HEIGHT, WORLD_WIDTH } from '../core';
import type { Extent } from './camera';
import { gorillaFocus, placeScene, visibleExtent } from './camera';
import { NIGHT, paintBackdrop, paintCity, paintWindow } from './layers';
import { createWindowLights, livingWindows, type WindowLights } from './living-windows';
import { paintMarker, paintWind } from './overlay';
import type { SceneFrame } from './painter';
import { paintFrame } from './painter';
import type { Blast } from './particles';
import { createBlast, shakeAt } from './particles';
import { context2d, createCanvas, Layer } from './pixels';
import { MATERIALS, SCENERY_MARGIN } from './skyline';
import type { GorillaLook, TurnTimeline } from './timeline';
import { bananaAt, createTimeline, dotsAlong, FADE_MS, gorillaAt } from './timeline';
import type { SceneRenderer, SceneRendererOptions } from './types';
import { View } from './view';

export type * from './types';

/** A hidden tab stops the clock. This is the most that one frame can advance it. */
const MAX_FRAME_MS = 100;
/** The same for the lights of the windows, which rest between changes. */
const MAX_LIGHTS_MS = 5000;
/** The clock of a frame can be this much behind a timer. Waking early would draw twice. */
const WAKE_MARGIN_MS = 17;
/** Extra border around the world, so shaking never shows an edge. */
const SHAKE_MARGIN = 4;
const REST_SMOOTH_MS = 420;
const FLIGHT_SMOOTH_MS = 300;
const GUIDE_SPACING = 8;
const TRAIL_STEPS = 7;
const TRAIL_STEP_MS = 16;
const FUR = [0x6b4a35, 0x4a3226] as const;
const NIGHT_CSS = `#${NIGHT.toString(16).padStart(6, '0')}`;
const STILL: Point = { x: 0, y: 0 };

interface Turn {
  readonly before: MatchState;
  readonly result: TurnResult;
  readonly timeline: TurnTimeline;
  readonly blast: Blast | null;
  readonly finish: () => void;
  ms: number;
  emitted: number;
}

type Guides = [readonly Point[], readonly Point[]];

function isSameRound(a: MatchState, b: MatchState): boolean {
  return a.config.seed === b.config.seed && a.round.index === b.round.index;
}

function createTurnBlast({ round }: MatchState, { flight }: TurnResult): Blast | null {
  const { impact, path } = flight;
  if (impact.kind === 'out') return null;
  const hit = round.city.buildings.find(({ x, width }) => impact.at.x <= x + width);
  const material = MATERIALS[hit?.color ?? 1];
  const debris = impact.kind === 'gorilla' ? FUR : [material.base, material.light, material.dark];
  return createBlast(impact.kind, impact.at, debris, deriveSeed(path.length, impact.at.x));
}

export function createSceneRenderer(options: SceneRendererOptions, art: SceneArt): SceneRenderer {
  const reducedMotion = options.reducedMotion ?? false;
  const views = new Set<View>();

  let state: MatchState | null = null;
  let turn: Turn | null = null;
  let guides: Guides = [[], []];
  let activePlayer: PlayerIndex = 0;
  /** Time left of the fade that opens a round. */
  let fadeInMs = 0;
  let destroyed = false;
  let request: number | null = null;
  let lastTime: number | null = null;

  let extent: Extent = { left: 0, top: 0, right: WORLD_WIDTH, bottom: WORLD_HEIGHT };
  let frameCanvas: HTMLCanvasElement | null = null;
  let backdrop: { layer: Layer; extent: Extent; seed: number } | null = null;
  let city: { layer: Layer; round: Round } | null = null;
  /** Null with reduced motion: the lights never change. */
  let lights: { control: WindowLights; seed: number } | null = null;
  let lastLightsTime: number | null = null;
  /** Wakes the scene for the next change of a light. */
  let wake: ReturnType<typeof setTimeout> | undefined;

  function invalidate(): void {
    if (destroyed || request !== null) return;
    request = requestAnimationFrame(tick);
  }

  function updateExtent(): void {
    const next = { left: 0, top: 0, right: WORLD_WIDTH, bottom: WORLD_HEIGHT };
    for (const view of views) {
      if (view.camera !== 'scene' || !view.visible) continue;
      const seen = visibleExtent(view.size, placeScene(view.size));
      next.left = Math.min(next.left, Math.floor(seen.left));
      next.top = Math.min(next.top, Math.floor(seen.top));
      next.right = Math.max(next.right, Math.ceil(seen.right));
      next.bottom = Math.max(next.bottom, Math.ceil(seen.bottom));
    }
    extent = {
      left: Math.max(-SCENERY_MARGIN, next.left - SHAKE_MARGIN),
      top: Math.max(-2 * SCENERY_MARGIN, next.top - SHAKE_MARGIN),
      right: Math.min(WORLD_WIDTH + SCENERY_MARGIN, next.right + SHAKE_MARGIN),
      bottom: next.bottom + SHAKE_MARGIN,
    };
    invalidate();
  }

  function finishTurn(): void {
    const finished = turn;
    turn = null;
    finished?.finish();
  }

  function setState(next: MatchState): void {
    const continues =
      state !== null && isSameRound(state, next) && next.throws.length >= state.throws.length;
    if (!continues) {
      guides = [[], []];
      for (const view of views) view.cut();
    }
    state = next;
  }

  function endTurn({ before, result }: Turn): void {
    setState(result.state);
    if (isSameRound(before, result.state)) {
      guides[result.flight.thrower] = dotsAlong(result.flight.path, GUIDE_SPACING);
    } else {
      fadeInMs = FADE_MS;
    }
    finishTurn();
  }

  function advanceTurn(current: Turn, ms: number): void {
    current.ms += ms;
    const { events, endAt } = current.timeline;
    // A listener may call `show` or `destroy`, which ends this turn.
    while (turn === current && (events[current.emitted]?.at ?? Infinity) <= current.ms) {
      const { event } = events[current.emitted++]!;
      options.onEvent?.(event);
    }
    if (turn === current && current.ms >= endAt) endTurn(current);
  }

  /** What the active camera looks at, and how quickly it gets there. */
  function cameraFocus(view: View, shown: MatchState): { focus: Point; smoothMs: number } {
    const lookAt = (player: PlayerIndex): Point =>
      gorillaFocus(view.size, shown.round.city.gorillas[player], player);
    if (!turn) return { focus: lookAt(activePlayer), smoothMs: reducedMotion ? 0 : REST_SMOOTH_MS };

    const { timeline, ms, result } = turn;
    const { flight, scorer } = result;
    const flying = ms >= timeline.releaseAt && ms < timeline.impactAt;
    let focus = lookAt(flight.thrower);
    if (timeline.danceAt !== null && ms >= timeline.danceAt) focus = lookAt(scorer!);
    else if (ms >= timeline.impactAt) focus = flight.impact.at;
    else if (flying && !reducedMotion) focus = bananaAt(flight, timeline, ms) ?? focus;
    // With reduced motion there is no travel: the camera cuts from the throw to its result.
    return { focus, smoothMs: reducedMotion ? 0 : flying ? FLIGHT_SMOOTH_MS : REST_SMOOTH_MS };
  }

  function restingGorilla({ winner }: MatchState, player: PlayerIndex): GorillaLook | null {
    if (winner === null) return { pose: 'idle', hop: 0 };
    return winner === player ? { pose: 'bothArmsUp', hop: 0 } : null;
  }

  function describeFrame(shown: MatchState): SceneFrame {
    const fades = lights?.control.fades ?? [];
    if (!turn) {
      return {
        gorillas: [restingGorilla(shown, 0), restingGorilla(shown, 1)],
        guides,
        sunShocked: false,
        banana: null,
        lights: fades,
        blast: null,
      };
    }
    const { result, timeline, ms, blast } = turn;
    const { flight } = result;
    const at = bananaAt(flight, timeline, ms);
    const trail: Point[] = [];
    for (let i = 1; i <= TRAIL_STEPS && ms - i * TRAIL_STEP_MS > timeline.releaseAt; i++) {
      const point = bananaAt(flight, timeline, ms - i * TRAIL_STEP_MS);
      if (point) trail.push(point);
    }
    const spin = Math.max(0, ms - timeline.releaseAt);
    const sunHit = timeline.events.find(({ event }) => event === 'sunHit');
    return {
      gorillas: [
        gorillaAt(0, result, timeline, ms, reducedMotion),
        gorillaAt(1, result, timeline, ms, reducedMotion),
      ],
      guides,
      sunShocked: sunHit !== undefined && ms >= sunHit.at,
      lights: fades,
      banana: at && { at, trail, spinMs: flight.thrower === 0 ? spin : -spin },
      blast:
        blast && ms >= timeline.impactAt
          ? { blast, ms: ms - timeline.impactAt, flash: !reducedMotion }
          : null,
    };
  }

  function prepareLayers(round: Round, seed: number): void {
    const newBackdrop = backdrop?.extent !== extent || backdrop.seed !== seed;
    const newCity = city?.round !== round;
    if (!newBackdrop && !newCity) return;

    if (!reducedMotion) {
      if (lights?.seed !== seed) lights = { control: createWindowLights(seed), seed };
      lights.control.use(livingWindows(round, extent, seed));
    }
    const isLit = lights?.control.isLit;
    if (newBackdrop) {
      backdrop = { layer: new Layer(paintBackdrop(extent, seed, isLit)), extent, seed };
      frameCanvas = createCanvas(extent.right - extent.left, extent.bottom - extent.top);
    }
    if (newCity) city = { layer: new Layer(paintCity(round, isLit)), round };
  }

  function advanceLights(ms: number): void {
    if (!lights || !backdrop || !city) return;
    for (const window of lights.control.advance(ms)) {
      const lit = lights.control.isLit(window);
      const [layer, left, top] =
        window.layer === 'city' ? [city.layer, 0, 0] : [backdrop.layer, extent.left, extent.top];
      layer.repaint(
        (bitmap) => paintWindow(bitmap, extent, window, lit),
        window.x - left,
        window.y - top,
        window.width,
        window.height,
      );
    }
  }

  function render(shown: MatchState, lightsMs: number): void {
    const { round, config } = shown;
    prepareLayers(round, deriveSeed(config.seed, round.index));
    if (!frameCanvas || !backdrop || !city) return;
    advanceLights(lightsMs);

    const frame = describeFrame(shown);
    const layers = { backdrop: backdrop.layer.canvas, city: city.layer.canvas };
    paintFrame(context2d(frameCanvas), extent, layers, round.city, options.gorillaIds, art, frame);
    const shake =
      frame.blast && !reducedMotion
        ? shakeAt(frame.blast.ms, frame.blast.blast.rings > 0 ? 3 : 1.2)
        : STILL;
    const fadeAt = turn?.timeline.fadeAt ?? null;
    const darkness =
      turn && fadeAt !== null ? Math.max(0, turn.ms - fadeAt) / FADE_MS : fadeInMs / FADE_MS;

    for (const view of views) {
      if (!view.visible) continue;
      view.blit(frameCanvas, extent, NIGHT_CSS, shake);
      const { ctx, size, placement } = view;
      if (view.camera === 'scene') paintWind(ctx, placement, round.wind);
      if (frame.banana) paintMarker(ctx, size, placement, frame.banana.at);
      if (darkness > 0) {
        ctx.globalAlpha = Math.min(1, darkness);
        ctx.fillStyle = NIGHT_CSS;
        ctx.fillRect(0, 0, size.width, size.height);
      }
    }
  }

  /** The new crater appears together with the explosion. */
  function shownState(): MatchState | null {
    if (!turn) return state;
    const { result, timeline, ms, before } = turn;
    const exploded = result.flight.impact.kind === 'building' && ms >= timeline.impactAt;
    return exploded ? result.state : before;
  }

  function tick(time: number): void {
    request = null;
    clearTimeout(wake);
    const ms = lastTime === null ? 0 : Math.min(MAX_FRAME_MS, Math.max(0, time - lastTime));
    lastTime = time;
    for (const view of views) view.refresh();
    if (!turn) fadeInMs = Math.max(0, fadeInMs - ms);
    if (turn) advanceTurn(turn, ms);
    const shown = shownState();
    if (destroyed || !shown) return;

    let moving = false;
    for (const view of views) {
      const { focus, smoothMs } = cameraFocus(view, shown);
      moving = view.follow(focus, ms, smoothMs) || moving;
    }
    const lightsMs = lastLightsTime === null ? 0 : Math.min(MAX_LIGHTS_MS, time - lastLightsTime);
    lastLightsTime = time;
    render(shown, lightsMs);
    if (moving || turn || fadeInMs > 0) invalidate();
    else if (request === null) rest();
  }

  /** Draw nothing until a light changes. A hidden tab gets no frames, so it stays asleep. */
  function rest(): void {
    lastTime = null;
    if (lights && [...views].some((view) => view.visible)) {
      wake = setTimeout(invalidate, lights.control.msToNextChange() + WAKE_MARGIN_MS);
    }
  }

  return {
    addView(canvas, camera) {
      if (destroyed) return () => {};
      const view = new View(canvas, camera, updateExtent);
      views.add(view);
      updateExtent();
      return () => {
        if (!views.delete(view)) return;
        view.dispose();
        updateExtent();
      };
    },
    show(next, flights) {
      if (destroyed) return;
      setState(next);
      if (flights) {
        const dots = (index: PlayerIndex) => dotsAlong(flights[index]?.path ?? [], GUIDE_SPACING);
        guides = [dots(0), dots(1)];
      }
      fadeInMs = 0;
      finishTurn();
      invalidate();
    },
    animateTurn(before, result) {
      if (destroyed) return Promise.resolve();
      finishTurn();
      setState(before);
      fadeInMs = 0;
      return new Promise((resolve) => {
        turn = {
          before,
          result,
          timeline: createTimeline(result, !isSameRound(before, result.state)),
          blast: createTurnBlast(before, result),
          finish: resolve,
          ms: 0,
          emitted: 0,
        };
        invalidate();
      });
    },
    setActivePlayer(player) {
      activePlayer = player;
      invalidate();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (request !== null) cancelAnimationFrame(request);
      clearTimeout(wake);
      for (const view of views) view.dispose();
      views.clear();
      finishTurn();
    },
  };
}
