import type { PixelSprite } from '../art/types';

/** 0xRRGGBB. */
export type Color = number;

/** RGBA pixels that can be painted, and tested, without a browser. */
export interface Bitmap {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export function createBitmap(width: number, height: number): Bitmap {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

export function setPixel(bitmap: Bitmap, x: number, y: number, color: Color, alpha = 255): void {
  if (x < 0 || y < 0 || x >= bitmap.width || y >= bitmap.height) return;
  const i = (y * bitmap.width + x) * 4;
  bitmap.data[i] = color >> 16;
  bitmap.data[i + 1] = (color >> 8) & 0xff;
  bitmap.data[i + 2] = color & 0xff;
  bitmap.data[i + 3] = alpha;
}

export function getPixel({ data, width }: Bitmap, x: number, y: number): Color {
  const i = (y * width + x) * 4;
  return (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!;
}

export function fillRect(
  bitmap: Bitmap,
  x: number,
  y: number,
  width: number,
  height: number,
  color: Color,
  alpha = 255,
): void {
  const right = Math.min(bitmap.width, x + width);
  const bottom = Math.min(bitmap.height, y + height);
  for (let py = Math.max(0, y); py < bottom; py++) {
    for (let px = Math.max(0, x); px < right; px++) setPixel(bitmap, px, py, color, alpha);
  }
}

export function mix(from: Color, to: Color, amount: number): Color {
  const channel = (shift: number): number => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * amount) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/** Ordered dithering threshold, from 0 to just below 1. Accepts negative coordinates. */
export function dither(x: number, y: number): number {
  return BAYER[(y & 3) * 4 + (x & 3)]! / 16;
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  return ctx;
}

export function bitmapToCanvas({ width, height, data }: Bitmap): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const ctx = context2d(canvas);
  const image = ctx.createImageData(width, height);
  image.data.set(data);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

const rasterized = new WeakMap<PixelSprite, HTMLCanvasElement>();

export function rasterize(sprite: PixelSprite): HTMLCanvasElement {
  const cached = rasterized.get(sprite);
  if (cached) return cached;
  const canvas = createCanvas(sprite.width, sprite.height);
  const ctx = context2d(canvas);
  sprite.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = sprite.palette[row[x]!];
      if (row[x] === ' ' || row[x] === '.' || !color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  rasterized.set(sprite, canvas);
  return canvas;
}
