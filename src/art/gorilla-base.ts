import { flip, type Layer, mirror } from './layers';

/*
 * Characters shared by every gorilla:
 * K outline, 1-4 fur from dark to highlight, a-c skin from dark to light,
 * w eye, p pupil, m inside of the mouth, t teeth.
 */

export const TORSO: Layer = {
  x: 7,
  y: 9,
  rows: mirror([
    'K2222222',
    'K2222222',
    'K2222222',
    'K2211111',
    'K21cccba',
    'K1bcccba',
    'K1bcbbba',
    'K1aaaaaa',
    'K2311111',
    'K2332223',
    '.K233333',
    '.K233333',
    '.K223322',
    '.K222211',
    'K233221K',
    'K233221K',
    'K23321K.',
    'K1221K..',
    'KbbbaK..',
    'KcbcbaK.',
    'KKKKKKK.',
  ]),
};

const ARM_DOWN = [
  '..KKKKK',
  '.K34443',
  'K344433',
  'K344332',
  'K344331',
  'K343321',
  'K333321',
  'K233211',
  '.K3321K',
  '.K2321K',
  'K23321K',
  'K34321K',
  'K34332K',
  'K34332K',
  'K33321K',
  'K2321K.',
  'KbcbaK.',
  'KccbbaK',
  'KbabaaK',
  '.KKKKK.',
];

const ARM_UP = [
  '.KKKKK...',
  'KcbcbbK..',
  'KcbcbbK..',
  'KccbbaK..',
  'KbbbaaK..',
  'K23221K..',
  'K343321K.',
  'K343321K.',
  'K343321K.',
  '.K34332KK',
  '.K3444333',
  '.K2344433',
  '..K234432',
  '...K23321',
  '....K2221',
  '.....K221',
  '......K1.',
];

export const ARMS = {
  left: { down: { x: 2, y: 9, rows: ARM_DOWN }, up: { x: 1, y: 0, rows: ARM_UP } },
  right: { down: { x: 21, y: 9, rows: flip(ARM_DOWN) }, up: { x: 20, y: 0, rows: flip(ARM_UP) } },
} as const satisfies Record<string, Record<string, Layer>>;

export const HEAD: Layer = {
  x: 9,
  y: 0,
  rows: mirror([
    '...KKK',
    '..K344',
    '.K2344',
    'K23333',
    'K11111',
    'abwp1b',
    'abbbbb',
    'K1bccc',
    'K1ccac',
    'Kbcccc',
    'Kbmmmm',
    'K1bbbb',
    '.KKKKK',
  ]),
};

/** Drawn over the head to celebrate. */
export const ROAR: Layer = {
  x: 10,
  y: 9,
  rows: mirror(['cmttt', 'cmmmm', '1cttt']),
};

export const PORTRAIT: Layer = {
  x: 0,
  y: 0,
  rows: mirror([
    '............KKKK',
    '..........KK3444',
    '.........K334444',
    '........K3344444',
    '.......K23344444',
    '......K223344444',
    '.....K2233344444',
    '.....K2233333444',
    '....K22233333333',
    '....K22222333332',
    '....K21111111111',
    '..KK21bbbbbbba11',
    '.Kbb1aaaaaaaaaa1',
    'Kbcb1aKKKKKKKa1b',
    'Kbab1aKwwppwKabb',
    'Kbab1bawwppwabbb',
    'Kbbb1bbaaaaabbbb',
    '.KbK2abbbbbbbaaa',
    '..KK21bbbccaaaab',
    '....K2bbccabbbbc',
    '....K2bccabKKKbc',
    '....K2bccaabKKac',
    '....K2bccccaaccc',
    '....K2bccccccccc',
    '...KK2bcKccccccc',
    '.KK322bbKKKKKKKK',
    'K33332abcbbbbbbb',
    '3443332abccccccc',
    '44433332aabbbbbb',
    '4433333221aaaaaa',
    '4333333322111111',
    '333333333221abbb',
  ]),
};
