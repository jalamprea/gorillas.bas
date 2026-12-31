import type { Point } from '../core';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../core';
import type { Placement, Size } from './camera';

/** Arrow length in world pixels for each unit of wind. */
const WIND_UNIT = 6;
const ARROW_Y = WORLD_HEIGHT - 14;
const INK = '#080a1c';
const ARROW = '#ffffff';
const MARKER = '#ffd23f';

/** x, y, width and height in world pixels. */
export type Block = readonly [x: number, y: number, width: number, height: number];

/** Centered in the world, and exactly as long as the wind is strong. */
export function windArrow(wind: number): Block[] {
  const center = WORLD_WIDTH / 2;
  if (wind === 0) return [[center - 2, ARROW_Y - 2, 5, 5]];
  const length = Math.abs(wind) * WIND_UNIT;
  const head = Math.min(6, length);
  const blocks: Block[] = [];
  const start = -length / 2;
  if (length > head) blocks.push([start, ARROW_Y - 1, length - head, 3]);
  for (let i = 0; i < head; i++) {
    blocks.push([start + length - head + i, ARROW_Y - (head - 1 - i), 1, 2 * (head - 1 - i) + 1]);
  }
  return blocks.map(([x, y, width, height]) => [
    wind > 0 ? center + x : center - x - width,
    y,
    width,
    height,
  ]);
}

/** Rounding both edges keeps neighbor blocks together at any scale. */
function fillBlock(
  ctx: CanvasRenderingContext2D,
  { scale, x: originX, y: originY }: Placement,
  [x, y, width, height]: Block,
  grow = 0,
): void {
  const left = Math.round(originX + (x - grow) * scale);
  const top = Math.round(originY + (y - grow) * scale);
  const right = Math.round(originX + (x + width + grow) * scale);
  const bottom = Math.round(originY + (y + height + grow) * scale);
  ctx.fillRect(left, top, right - left, bottom - top);
}

function fillOutlined(
  ctx: CanvasRenderingContext2D,
  placement: Placement,
  blocks: readonly Block[],
  color: string,
  outline: number,
): void {
  ctx.fillStyle = INK;
  for (const block of blocks) fillBlock(ctx, placement, block, outline);
  ctx.fillStyle = color;
  for (const block of blocks) fillBlock(ctx, placement, block);
}

export function paintWind(ctx: CanvasRenderingContext2D, placement: Placement, wind: number): void {
  fillOutlined(ctx, placement, windArrow(wind), ARROW, 2);
}

/** Point at a banana that is above the visible area. */
export function paintMarker(
  ctx: CanvasRenderingContext2D,
  view: Size,
  placement: Placement,
  banana: Point,
): void {
  const { scale } = placement;
  if (placement.y + banana.y * scale >= 0) return;
  // Small views need a larger marker to stay readable.
  const unit = Math.max(1, Math.round(Math.max(scale, view.width / 320) * 0.75));
  const margin = 8 * unit;
  const x = Math.min(view.width - margin, Math.max(margin, placement.x + banana.x * scale));
  const blocks: Block[] = [0, 1, 2, 3, 4].map((row) => [-row, row, 2 * row + 1, 1]);
  fillOutlined(ctx, { scale: unit, x: Math.round(x), y: 4 * unit }, blocks, MARKER, 1);
}
