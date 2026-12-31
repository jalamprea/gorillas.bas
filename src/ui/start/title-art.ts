/** The title is a skyline: letters made of building blocks, with a crater like the ones in a match. */

/** Rows 0-1 are for tall letters and 8-9 for the tail of the g. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  g: ['', '', '.#####', '##..##', '##..##', '##..##', '.#####', '....##', '##..##', '.####.'],
  o: ['', '', '.####.', '##..##', '##..##', '##..##', '##..##', '.####.'],
  r: ['', '', '##.##', '#####', '##...', '##...', '##...', '##...'],
  i: ['##', '', '##', '##', '##', '##', '##', '##'],
  l: ['##', '##', '##', '##', '##', '##', '##', '##'],
  a: ['', '', '.####.', '....##', '.#####', '##..##', '##..##', '.#####'],
  s: ['', '', '.#####', '##....', '.####.', '....##', '....##', '#####.'],
  b: ['##....', '##....', '#####.', '##..##', '##..##', '##..##', '##..##', '#####.'],
  '.': ['', '', '', '', '', '', '##', '##'],
};

/** Each block is a square of this many dots, with a window in the middle. */
export const BLOCK = 4;
const LETTER_ROWS = 10;

export interface Crater {
  /** In dots, like everything below. */
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface TitleArt {
  readonly columns: number;
  readonly rows: number;
  /** SVG paths of the walls and windows that survive the crater. */
  readonly walls: string;
  readonly windows: string;
  /** The part that the banana blows up. */
  readonly rubble: string;
  readonly rubbleWindows: string;
  /** Burnt edge of the crater. */
  readonly scorch: string;
}

/** SVG path with one rectangle per horizontal run of dots. */
export function dotsToPath(
  width: number,
  height: number,
  isOn: (x: number, y: number) => boolean,
): string {
  let path = '';
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isOn(x, y)) continue;
      const start = x;
      while (x < width && isOn(x, y)) x += 1;
      path += `M${start} ${y}h${x - start}v1h${start - x}z`;
    }
  }
  return path;
}

export function createTitleArt(text: string, crater?: Crater): TitleArt {
  const letters = [...text].map((letter) => LETTERS[letter] ?? []);
  const widths = letters.map((rows) => Math.max(...rows.map((row) => row.length)));
  const lines = Array.from({ length: LETTER_ROWS }, (_, row) =>
    letters.map((rows, i) => (rows[row] ?? '').padEnd(widths[i]!, '.')).join('.'),
  );
  const columns = lines[0]!.length;
  const width = columns * BLOCK;
  const height = LETTER_ROWS * BLOCK;

  const isBlock = (x: number, y: number) =>
    lines[Math.floor(y / BLOCK)]?.[Math.floor(x / BLOCK)] === '#';
  const isMiddle = (dot: number) => dot % BLOCK === 1 || dot % BLOCK === 2;
  const isWindow = (x: number, y: number) => isBlock(x, y) && isMiddle(x) && isMiddle(y);
  const distance = (x: number, y: number) =>
    crater ? Math.hypot(x + 0.5 - crater.x, y + 0.5 - crater.y) - crater.radius : Infinity;
  const draw = (isOn: (x: number, y: number) => boolean) => dotsToPath(width, height, isOn);

  return {
    columns,
    rows: LETTER_ROWS,
    walls: draw((x, y) => isBlock(x, y) && distance(x, y) > 0),
    windows: draw((x, y) => isWindow(x, y) && distance(x, y) > 0),
    rubble: draw((x, y) => isBlock(x, y) && distance(x, y) <= 0),
    rubbleWindows: draw((x, y) => isWindow(x, y) && distance(x, y) <= 0),
    scorch: draw((x, y) => isBlock(x, y) && distance(x, y) > 0 && distance(x, y) <= 1.2),
  };
}
