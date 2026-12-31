import { GORILLA_SIZE } from '../core';
import { ARMS, HEAD, PORTRAIT, ROAR, TORSO } from './gorilla-base';
import { compose, type Layer, mirror } from './layers';
import type { GorillaArt, GorillaPose, PixelSprite } from './types';

export const PORTRAIT_SIZE = 32;

/** Adding a gorilla is adding an entry here and its name in `messages.ts`. */
interface GorillaDesign {
  readonly id: string;
  /** From dark to highlight. */
  readonly fur: readonly [string, string, string, string];
  /** From dark to light. */
  readonly skin: readonly [string, string, string];
  readonly accessory?: {
    readonly colors: PixelSprite['palette'];
    readonly figure: Layer;
    readonly portrait: Layer;
  };
}

const DESIGNS = [
  {
    id: 'rusty',
    fur: ['#7a3014', '#a94a1c', '#d46a28', '#f39a4a'],
    skin: ['#a8683f', '#d99a63', '#f7cb94'],
  },
  {
    id: 'silver',
    fur: ['#343b52', '#4f5a78', '#7885a3', '#c3cde0'],
    skin: ['#4a3f4c', '#75636c', '#a08c90'],
    accessory: {
      colors: {},
      figure: { x: 9, y: 9, rows: mirror(['K4....', 'K34...', '.K3443', '..KKKK']) },
      portrait: {
        x: 4,
        y: 21,
        rows: mirror([
          'K3..........',
          'K34.........',
          'K344........',
          'K3444.......',
          '.K344.......',
          '.K33444.....',
          '..K334444444',
          '...K33344444',
          '....KK333333',
          '......KKKKKK',
        ]),
      },
    },
  },
  {
    id: 'snow',
    fur: ['#7f93b8', '#aebfdb', '#d9e4f4', '#ffffff'],
    skin: ['#b77f8c', '#dfa9ad', '#f8cfca'],
  },
  {
    id: 'slugger',
    fur: ['#46281f', '#6b3f2c', '#93593b', '#bd7f54'],
    skin: ['#8f6148', '#c08c66', '#e8b98c'],
    accessory: {
      colors: { R: '#1c3a9e', r: '#2f62e0', q: '#86b0ff', W: '#ffffff', y: '#f2b51d' },
      figure: {
        x: 8,
        y: 0,
        rows: mirror(['....KKK', '..KKrqq', '.KRrrWW', '.KRrrWW', 'KRqqqqq']),
      },
      portrait: {
        x: 2,
        y: 0,
        rows: mirror([
          '.........KKKKK',
          '.......KKrqqqq',
          '......Krrqqqrr',
          '.....KrrrrrRrr',
          '....KRrrrrRWWW',
          '...KRrrrrRWWWW',
          '...KRrrrrRWyWW',
          '..KRRrrrrRWWyy',
          '..KRRrrrrrRWWW',
          '.KKKKKKKKKKKKK',
          'KRrrrrqqqqqqqq',
          'KRRRRrrrrrrrrr',
          '.KKKRRRRRRRRRR',
          '....KKKKKKKKKK',
        ]),
      },
    },
  },
  {
    id: 'shades',
    fur: ['#33235c', '#51398a', '#7857b8', '#a98ae0'],
    skin: ['#6a4a72', '#9a7299', '#cba3c0'],
    accessory: {
      colors: { G: '#0a0d18', g: '#2b7fa8', j: '#7ff0ff' },
      figure: { x: 9, y: 4, rows: mirror(['GGGGGG', '.GjggG', '.GgggG', '..GGG.']) },
      portrait: {
        x: 3,
        y: 12,
        rows: mirror([
          'KGGGGGGGGGGGG',
          '.KGGjjgggggGG',
          '...GjjggggggG',
          '...GjgggggjG.',
          '...GgggggjjG.',
          '....GGGGGGG..',
        ]),
      },
    },
  },
  {
    id: 'dandy',
    fur: ['#8a5a12', '#bd8420', '#e5b23c', '#ffe07a'],
    skin: ['#8a5a3c', '#bd8a60', '#ebc08e'],
    accessory: {
      colors: { B: '#0c5c50', v: '#17a08a', V: '#66e6c8' },
      figure: { x: 10, y: 13, rows: mirror(['vv...', 'vVvKv', 'vvvBV', 'vBvKv', 'BB...']) },
      portrait: {
        x: 6,
        y: 27,
        rows: mirror(['KKKK......', 'KvVvKK..KK', 'KvVvvvKKVv', 'KvvvvvBKvv', 'KvvvBBBKvv']),
      },
    },
  },
] as const satisfies readonly GorillaDesign[];

export type GorillaId = (typeof DESIGNS)[number]['id'];

function build(design: GorillaDesign): GorillaArt {
  const [f1, f2, f3, f4] = design.fur;
  const [a, b, c] = design.skin;
  const palette = {
    K: '#140d18',
    1: f1,
    2: f2,
    3: f3,
    4: f4,
    a,
    b,
    c,
    w: '#ffffff',
    p: '#140d18',
    m: '#5c1626',
    t: '#fff6e0',
    ...design.accessory?.colors,
  };
  const accessory = design.accessory ? [design.accessory.figure] : [];
  const pose = (left: 'up' | 'down', right: 'up' | 'down', face: readonly Layer[] = []) =>
    compose(GORILLA_SIZE, GORILLA_SIZE, palette, [
      TORSO,
      ARMS.left[left],
      ARMS.right[right],
      HEAD,
      ...face,
      ...accessory,
    ]);
  const poses: Record<GorillaPose, PixelSprite> = {
    idle: pose('down', 'down'),
    leftArmUp: pose('up', 'down'),
    rightArmUp: pose('down', 'up'),
    bothArmsUp: pose('up', 'up', [ROAR]),
  };
  const portrait = compose(PORTRAIT_SIZE, PORTRAIT_SIZE, palette, [
    PORTRAIT,
    ...(design.accessory ? [design.accessory.portrait] : []),
  ]);
  return { id: design.id, nameKey: design.id, poses, portrait };
}

export const GORILLAS: readonly GorillaArt[] = DESIGNS.map(build);
export const DEFAULT_GORILLA_ID: GorillaId = 'rusty';

const byId: ReadonlyMap<string, GorillaArt> = new Map(GORILLAS.map((art) => [art.id, art]));

export function isGorillaId(id: string): id is GorillaId {
  return byId.has(id);
}

/** The default gorilla stands in for unknown ids, such as one saved by another version. */
export function findGorilla(id: string): GorillaArt {
  return byId.get(id) ?? byId.get(DEFAULT_GORILLA_ID)!;
}
