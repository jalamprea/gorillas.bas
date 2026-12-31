import { compose, type Layer } from './layers';
import type { SceneArt } from './types';

export const SUN_SIZE = 27;

const PALETTE = {
  O: '#e07b16',
  o: '#ffb02e',
  y: '#ffd84a',
  Y: '#fff6b8',
  k: '#4a1c10',
  w: '#ffffff',
  r: '#ff7f50',
  m: '#8c2018',
  t: '#ff8d7a',
};

const DISK = [
  '.............y.............',
  '............yyy............',
  '............yyy............',
  '...........yyyyy...........',
  '....oo......OOO......oo....',
  '....ooo..OOOyyyOOO..ooo....',
  '.....oo.OyyYYYyyyyO.oo.....',
  '.......OyYYYYyyyyyyO.......',
  '......OyYYYYyyyyyyyyO......',
  '.....OyYYYYyyyyyyyyyyO.....',
  '.....OyYYYyyyyyyyyyyyO.....',
  '...y.OYYYyyyyyyyyyyyyO.y...',
  '.yyyOyYYyyyyyyyyyyyyyoOyyy.',
  'yyyyOyYyyyyyyyyyyyyyooOyyyy',
  '.yyyOyyyyyyyyyyyyyyoooOyyy.',
  '...y.OyyyyyyyyyyyyoooO.y...',
  '.....OyyyyyyyyyyyooooO.....',
  '.....OyyyyyyyyyyoooooO.....',
  '......OyyyyyyyyoooooO......',
  '.......OyyyyyyoooooO.......',
  '.....oo.OyyyyoooooO.oo.....',
  '....ooo..OOOoooOOO..ooo....',
  '....oo......OOO......oo....',
  '...........yyyyy...........',
  '............yyy............',
  '............yyy............',
  '.............y.............',
];

const HAPPY: Layer = {
  x: 7,
  y: 9,
  rows: [
    '..kk.....kk..',
    '.kwkk...kwkk.',
    '.kkkk...kkkk.',
    '..kk.....kk..',
    'rr.........rr',
    'rrk.......krr',
    '..kkkkkkkkk..',
    '...kmmmmmk...',
    '....ktttk....',
    '.....kkk.....',
  ],
};

const SHOCKED: Layer = {
  x: 7,
  y: 7,
  rows: [
    '..kk.....kk..',
    '.k.........k.',
    '..kkk...kkk..',
    '.kwwwk.kwwwk.',
    '.kwkwk.kwkwk.',
    '.kwwwk.kwwwk.',
    '..kkk...kkk..',
    '.............',
    '.....kkk.....',
    '....kmmmk....',
    '....kmmmk....',
    '....kmtmk....',
    '.....kkk.....',
  ],
};

const withFace = (face: Layer) =>
  compose(SUN_SIZE, SUN_SIZE, PALETTE, [{ x: 0, y: 0, rows: DISK }, face]);

export const SUN_ART: SceneArt['sun'] = { happy: withFace(HAPPY), shocked: withFace(SHOCKED) };
