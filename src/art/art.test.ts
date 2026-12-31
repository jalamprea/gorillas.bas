import { describe, expect, it } from 'vitest';
import { GORILLA_HIT_BOXES, GORILLA_SIZE, SUN } from '../core';
import { LANGUAGES } from '../i18n';
import {
  DEFAULT_GORILLA_ID,
  GORILLAS,
  type GorillaPose,
  gorillaMessages,
  isGorillaId,
  type PixelSprite,
  sceneArt,
} from './index';

const POSES: readonly GorillaPose[] = ['idle', 'leftArmUp', 'rightArmUp', 'bothArmsUp'];
const HEAD_HEIGHT = GORILLA_HIT_BOXES[0].height;
/** What an accessory may add to the shared silhouette. */
const ACCESSORY_PIXELS = 6;

const sprites: [string, PixelSprite, number][] = [
  ...GORILLAS.flatMap(({ id, poses, portrait }) => [
    ...POSES.map((pose): [string, PixelSprite, number] => [
      `${id} ${pose}`,
      poses[pose],
      GORILLA_SIZE,
    ]),
    [`${id} portrait`, portrait, 32] as [string, PixelSprite, number],
  ]),
  ...sceneArt.banana.map((s, i): [string, PixelSprite, number] => [`banana ${i}`, s, 9]),
  ['happy sun', sceneArt.sun.happy, SUN.radius * 2 + 1],
  ['shocked sun', sceneArt.sun.shocked, SUN.radius * 2 + 1],
];

function opaquePixels(sprite: PixelSprite) {
  return sprite.rows.flatMap((row, y) =>
    [...row].flatMap((char, x) => (char === '.' || char === ' ' ? [] : [{ x, y }])),
  );
}

function silhouette(sprite: PixelSprite): string {
  return sprite.rows.map((row) => row.replace(/[^. ]/g, '#')).join('\n');
}

const insideHitBoxes = ({ x, y }: { x: number; y: number }) =>
  GORILLA_HIT_BOXES.some(
    (box) => x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height,
  );

describe('sprites', () => {
  it.each(sprites)('%s has the right size and only known colors', (_name, sprite, size) => {
    expect([sprite.width, sprite.height]).toEqual([size, size]);
    expect(sprite.rows).toHaveLength(size);
    expect(sprite.rows.filter((row) => row.length !== size)).toEqual([]);
    const used = new Set(sprite.rows.join('').replace(/[. ]/g, ''));
    expect([...used].filter((char) => !sprite.palette[char])).toEqual([]);
  });

  it('spins the banana through eight different frames', () => {
    expect(new Set(sceneArt.banana.map((frame) => frame.rows.join('\n'))).size).toBe(8);
  });

  it('only changes the face of the sun', () => {
    const { happy, shocked } = sceneArt.sun;
    expect(silhouette(shocked)).toBe(silhouette(happy));
    expect(shocked.rows).not.toEqual(happy.rows);
  });
});

describe('gorillas', () => {
  it('offers six gorillas with unique ids', () => {
    expect(new Set(GORILLAS.map(({ id }) => id)).size).toBe(6);
  });

  it.each(LANGUAGES)('names every gorilla in %s', (language) => {
    const names: Readonly<Record<string, string>> = gorillaMessages[language];
    const used = GORILLAS.map(({ nameKey }) => names[nameKey]);
    expect(used.filter(Boolean)).toHaveLength(GORILLAS.length);
    expect(new Set(used).size).toBe(GORILLAS.length);
  });

  it('falls back to the default gorilla for unknown ids', () => {
    expect(isGorillaId(DEFAULT_GORILLA_ID)).toBe(true);
    expect(isGorillaId('toString')).toBe(false);
    expect(sceneArt.gorilla('nobody').id).toBe(DEFAULT_GORILLA_ID);
    expect(sceneArt.gorilla('snow').id).toBe('snow');
  });

  describe.each(GORILLAS)('$id silhouette', ({ poses }) => {
    it('stays inside the hit boxes at rest and fills most of them', () => {
      const pixels = opaquePixels(poses.idle);
      const inside = pixels.filter(insideHitBoxes).length;
      const hittable = GORILLA_HIT_BOXES.reduce((sum, box) => sum + box.width * box.height, 0);
      expect(pixels.length - inside).toBeLessThanOrEqual(ACCESSORY_PIXELS);
      expect(inside / hittable).toBeGreaterThan(0.85);
    });

    it.each(POSES)('%s only leaves the hit boxes next to the head', (pose) => {
      const outside = opaquePixels(poses[pose]).filter((pixel) => !insideHitBoxes(pixel));
      expect(outside.filter(({ y }) => y >= HEAD_HEIGHT)).toEqual([]);
    });

    it.each(POSES)('%s matches the shared silhouette except for accessories', (pose) => {
      const shared = silhouette(sceneArt.gorilla(DEFAULT_GORILLA_ID).poses[pose]);
      const own = silhouette(poses[pose]);
      const different = [...own].filter((char, i) => char !== shared[i]).length;
      expect(different).toBeLessThanOrEqual(ACCESSORY_PIXELS);
    });

    it('stands on the roof', () => {
      for (const pose of POSES) expect(poses[pose].rows.at(-1)).toMatch(/[^. ]/);
    });
  });
});
