import type { PixelSprite } from './types';

/** Part of a drawing: rows of characters placed on a sprite. Dots and spaces are transparent. */
export interface Layer {
  readonly x: number;
  readonly y: number;
  readonly rows: readonly string[];
}

export function isTransparent(char: string | undefined): boolean {
  return char === undefined || char === '.' || char === ' ';
}

export function flip(rows: readonly string[]): string[] {
  return rows.map((row) => [...row].reverse().join(''));
}

/** Complete a symmetric drawing from its left half. */
export function mirror(leftHalf: readonly string[]): string[] {
  const right = flip(leftHalf);
  return leftHalf.map((row, y) => row + right[y]);
}

/** Quarter turn clockwise of a square drawing. */
export function rotate(rows: readonly string[]): string[] {
  return rows.map((_, y) =>
    rows
      .map((row) => row[y])
      .reverse()
      .join(''),
  );
}

/** Stack layers from back to front. Pixels outside the sprite are an error in the art. */
export function compose(
  width: number,
  height: number,
  palette: PixelSprite['palette'],
  layers: readonly Layer[],
): PixelSprite {
  const grid = Array.from({ length: height }, () => Array<string>(width).fill('.'));
  for (const layer of layers) {
    layer.rows.forEach((row, dy) => {
      [...row].forEach((char, dx) => {
        if (isTransparent(char)) return;
        const line = grid[layer.y + dy];
        const x = layer.x + dx;
        if (!line || x < 0 || x >= width) throw new RangeError('Layer outside of the sprite');
        line[x] = char;
      });
    });
  }
  return { width, height, palette, rows: grid.map((line) => line.join('')) };
}
