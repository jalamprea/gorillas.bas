import { BANANA } from './banana';
import { findGorilla } from './gorillas';
import { SUN_ART } from './sun';
import type { SceneArt } from './types';

export { DEFAULT_GORILLA_ID, GORILLAS, type GorillaId, isGorillaId } from './gorillas';
export { gorillaMessages, useGorillaName } from './messages';
export { GorillaFigure, GorillaPortrait } from './pixel-image';
export { rasterize } from './rasterize';
export type * from './types';

export const sceneArt: SceneArt = { gorilla: findGorilla, banana: BANANA, sun: SUN_ART };
