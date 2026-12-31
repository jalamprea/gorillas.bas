import type { SceneArt } from '../art/types';
import type { City, Point } from '../core';
import { GORILLA_SIZE, SUN } from '../core';
import type { Extent } from './camera';
import { lightRects } from './layers';
import type { Fade } from './living-windows';
import type { Blast } from './particles';
import { particleAt } from './particles';
import { rasterize } from './pixels';
import type { GorillaLook } from './timeline';

const GUIDE_COLORS = ['#ffe08a', '#9ff0ff'] as const;
const SPIN_FRAME_MS = 55;
const FIRE = ['#c8342b', '#ff7a2f', '#ffd23f', '#fffbe0'] as const;

/** Everything that changes between two frames of the same round. */
export interface SceneFrame {
  readonly gorillas: readonly [GorillaLook | null, GorillaLook | null];
  /** Dots of the previous throw of each player. */
  readonly guides: readonly [readonly Point[], readonly Point[]];
  readonly sunShocked: boolean;
  readonly banana: {
    readonly at: Point;
    /** Previous positions, newest first. */
    readonly trail: readonly Point[];
    /** Negative spins to the left. */
    readonly spinMs: number;
  } | null;
  /** Windows whose light is changing. Their layers show them dark. */
  readonly lights: readonly Fade[];
  readonly blast: { readonly blast: Blast; readonly ms: number; readonly flash: boolean } | null;
}

export interface SceneLayers {
  readonly backdrop: HTMLCanvasElement;
  readonly city: HTMLCanvasElement;
}

/** Draw a whole frame at one canvas pixel per world pixel. */
export function paintFrame(
  ctx: CanvasRenderingContext2D,
  extent: Extent,
  layers: SceneLayers,
  city: City,
  gorillaIds: readonly [string, string],
  art: SceneArt,
  frame: SceneFrame,
): void {
  ctx.setTransform(1, 0, 0, 1, -extent.left, -extent.top);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.drawImage(layers.backdrop, extent.left, extent.top);
  paintLights(ctx, frame.lights, 'backdrop');
  const sun = rasterize(frame.sunShocked ? art.sun.shocked : art.sun.happy);
  drawCentered(ctx, sun, SUN);
  ctx.drawImage(layers.city, 0, 0);
  paintLights(ctx, frame.lights, 'city');

  frame.guides.forEach((dots, player) => {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = GUIDE_COLORS[player]!;
    for (const { x, y } of dots) ctx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
  });
  ctx.globalAlpha = 1;

  for (const player of [0, 1] as const) {
    const look = frame.gorillas[player];
    if (!look) continue;
    const { x, y } = city.gorillas[player];
    const sprite = art.gorilla(gorillaIds[player]).poses[look.pose];
    ctx.drawImage(rasterize(sprite), x, y - look.hop, GORILLA_SIZE, GORILLA_SIZE);
  }

  if (frame.banana) paintBanana(ctx, art, frame.banana);
  if (frame.blast) paintBlast(ctx, extent, frame.blast);
}

function paintLights(
  ctx: CanvasRenderingContext2D,
  lights: readonly Fade[],
  layer: Fade['window']['layer'],
): void {
  for (const { window, brightness } of lights) {
    if (window.layer !== layer) continue;
    ctx.globalAlpha = brightness;
    for (const { x, y, width, height, color } of lightRects(window)) {
      ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(x, y, width, height);
    }
  }
  ctx.globalAlpha = 1;
}

function drawCentered(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, at: Point): void {
  ctx.drawImage(image, Math.round(at.x - image.width / 2), Math.round(at.y - image.height / 2));
}

function paintBanana(
  ctx: CanvasRenderingContext2D,
  art: SceneArt,
  { at, trail, spinMs }: NonNullable<SceneFrame['banana']>,
): void {
  trail.forEach((point, i) => {
    ctx.globalAlpha = 0.8 * (1 - i / trail.length);
    ctx.fillStyle = i < 2 ? '#fff3b0' : '#ffb84d';
    fillDisc(ctx, point.x, point.y, i < trail.length / 2 ? 1 : 0);
  });
  ctx.globalAlpha = 1;
  const count = art.banana.length;
  const turn = Math.floor(spinMs / SPIN_FRAME_MS) % count;
  drawCentered(ctx, rasterize(art.banana[(turn + count) % count]!), at);
}

/** Disc made of whole pixels, without soft edges. */
function fillDisc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  const r = Math.round(radius);
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r + r * 0.8 - dy * dy));
    if (half >= 0) ctx.fillRect(Math.round(x) - half, Math.round(y) + dy, 2 * half + 1, 1);
  }
}

function strokeRing(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  const outer = Math.round(radius);
  const inner = outer - 2;
  for (let dy = -outer; dy <= outer; dy++) {
    const far = Math.round(Math.sqrt(outer * outer - dy * dy));
    const near = Math.abs(dy) < inner ? Math.round(Math.sqrt(inner * inner - dy * dy)) : 0;
    ctx.fillRect(Math.round(x) - far, Math.round(y) + dy, far - near, 1);
    ctx.fillRect(Math.round(x) + near, Math.round(y) + dy, far - near, 1);
  }
}

function paintBlast(
  ctx: CanvasRenderingContext2D,
  extent: Extent,
  { blast, ms, flash }: NonNullable<SceneFrame['blast']>,
): void {
  const { at, radius, fireMs } = blast;

  for (let ring = 0; ring < blast.rings; ring++) {
    const age = ms - ring * 130;
    const size = 8 + age * 0.13;
    const alpha = 1 - age / 620;
    if (age < 0 || alpha <= 0) continue;
    ctx.globalAlpha = alpha * 0.8;
    ctx.fillStyle = ring % 2 === 0 ? '#fff3b0' : '#ff8a3c';
    strokeRing(ctx, at.x, at.y, size);
  }

  const puffs = blast.particles.slice(0, 7);
  const smoke = (ms - fireMs * 0.45) / (fireMs * 1.3);
  if (smoke > 0 && smoke < 1) {
    ctx.globalAlpha = 0.45 * (1 - smoke);
    ctx.fillStyle = '#5a5470';
    puffs.forEach(({ vx, vy }, i) => {
      const spread = radius * (0.35 + smoke * 0.35);
      const size = Math.hypot(vx, vy) || 1;
      const x = at.x + (vx / size) * spread;
      fillDisc(ctx, x, at.y + (vy / size) * spread - smoke * 14, radius * (0.3 + (i % 3) * 0.07));
    });
  }

  if (ms < fireMs) {
    const progress = ms / fireMs;
    const grow = 1 - (1 - Math.min(1, progress / 0.4)) ** 3;
    const fade = progress < 0.45 ? 1 : 1 - ((progress - 0.45) / 0.55) ** 2;
    ctx.globalAlpha = 1;
    FIRE.forEach((color, layer) => {
      // The hottest colors burn out first.
      const heat = Math.max(0, 1 - layer * 0.24 - Math.max(0, progress - 0.25) * layer * 0.5);
      const size = radius * grow * fade * heat;
      if (size < 1) return;
      ctx.fillStyle = color;
      fillDisc(ctx, at.x, at.y, size * 0.75);
      for (const { vx, vy } of puffs) {
        const force = Math.hypot(vx, vy) || 1;
        const reach = radius * grow * 0.5 * heat;
        fillDisc(ctx, at.x + (vx / force) * reach, at.y + (vy / force) * reach, size * 0.45);
      }
    });
  }

  for (const particle of blast.particles) {
    const point = particleAt(blast, particle, ms);
    if (!point) continue;
    ctx.globalAlpha = Math.min(1, 2 * (1 - ms / particle.lifeMs));
    ctx.fillStyle = `#${particle.color.toString(16).padStart(6, '0')}`;
    ctx.fillRect(Math.floor(point.x), Math.floor(point.y), particle.size, particle.size);
  }

  if (flash && ms < 90) {
    ctx.globalAlpha = (blast.rings > 0 ? 0.55 : 0.18) * (1 - ms / 90);
    ctx.fillStyle = '#fff6dc';
    ctx.fillRect(extent.left, extent.top, extent.right - extent.left, extent.bottom - extent.top);
  }
  ctx.globalAlpha = 1;
}
