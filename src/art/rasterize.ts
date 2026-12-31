import { isTransparent } from './layers';
import type { PixelSprite } from './types';

const cache = new WeakMap<PixelSprite, HTMLCanvasElement | OffscreenCanvas>();

function createCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  return Object.assign(document.createElement('canvas'), { width, height });
}

/**
 * Sprite as a canvas where one sprite pixel is one canvas pixel. The result is shared: do not
 * draw on it. Turn off `imageSmoothingEnabled` in the target to scale it without blur.
 */
export function rasterize(sprite: PixelSprite): HTMLCanvasElement | OffscreenCanvas {
  const cached = cache.get(sprite);
  if (cached) return cached;

  const canvas = createCanvas(sprite.width, sprite.height);
  const context = canvas.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!context) throw new Error('Canvas 2D is not available');
  sprite.rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      if (isTransparent(char)) return;
      context.fillStyle = sprite.palette[char]!;
      context.fillRect(x, y, 1, 1);
    });
  });
  cache.set(sprite, canvas);
  return canvas;
}
