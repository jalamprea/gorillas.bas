/**
 * Draws the app icons from the art of the game: `node scripts/generate-icons.ts`.
 * One art pixel is always a whole number of icon pixels.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { runnerImport } from 'vite';

const { module: art } =
  await runnerImport<typeof import('../src/art/gorillas')>('./src/art/gorillas.ts');
const { portrait } = art.findGorilla(art.DEFAULT_GORILLA_ID);

const SKY = ['#0b1033', '#141a4a', '#222463', '#383079'];
const STARS = [
  '2,3',
  '3,9',
  '27,2',
  '30,9',
  '24,6',
  '6,0',
  '1,12',
  '-4,6',
  '35,4',
  '20,-5',
  '4,-4',
];
/** First portrait row where the shoulders reach both sides of the drawing. */
const SHOULDERS = 26;

/** Color at a point of the portrait grid, which continues outside the portrait. */
function colorAt(x: number, y: number): string {
  const char = portrait.rows[y]?.[x];
  if (char && char !== '.' && char !== ' ') return portrait.palette[char]!;
  const outside = Math.max(-x, x - (portrait.width - 1));
  if (y >= portrait.height && outside <= 0) return portrait.palette['3']!;
  if (outside > 0 && y >= SHOULDERS + outside) {
    return portrait.palette[y === SHOULDERS + outside ? 'K' : '3']!;
  }
  if (STARS.includes(`${x},${y}`)) return '#fff6dc';
  return SKY[Math.min(SKY.length - 1, Math.max(0, Math.floor((y + 4) / 7)))]!;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

/** `left` and `top` place the portrait, in icon pixels. */
function png(size: number, scale: number, left: number, top: number): Buffer {
  const rows = Array.from({ length: size }, (_, py) => {
    const row = Buffer.alloc(1 + size * 3);
    for (let px = 0; px < size; px++) {
      const color = colorAt(Math.floor((px - left) / scale), Math.floor((py - top) / scale));
      row.write(color.slice(1), 1 + px * 3, 'hex');
    }
    return row;
  });
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2], 8); // 8 bits per channel, RGB without alpha.
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function svg(size: number, top: number): string {
  const paths = new Map<string, string>();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; ) {
      const color = colorAt(x, y - top);
      const start = x;
      while (x < size && colorAt(x, y - top) === color) x++;
      paths.set(color, `${paths.get(color) ?? ''}M${start} ${y}h${x - start}v1h-${x - start}z`);
    }
  }
  const shapes = [...paths].map(([color, d]) => `<path fill="${color}" d="${d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><title>gorillas.bas</title>${shapes}</svg>\n`;
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/favicon.svg', svg(32, 3));
writeFileSync('public/icons/icon-192.png', png(192, 6, 0, 18));
writeFileSync('public/icons/icon-512.png', png(512, 16, 0, 48));
writeFileSync('public/icons/apple-touch-icon.png', png(180, 6, -6, 12));
// The whole head fits in the safe zone: a centered circle of radius 40%.
writeFileSync('public/icons/maskable-512.png', png(512, 12, 64, 106));
