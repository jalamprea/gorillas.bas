/** Index of a player: 0 stands on the left, 1 on the right. */
export type PlayerIndex = 0 | 1;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** What a player decides on each turn. Whole numbers only. */
export interface Throw {
  /** Degrees, 0 to 360. 0 points to the opponent and 90 points up, for both players. */
  readonly angle: number;
  /** 1 to 360. */
  readonly velocity: number;
}

export interface Building {
  readonly x: number;
  readonly width: number;
  /** Distance from the top of the world to the roof. */
  readonly top: number;
  /** Index into the building palette of the renderer. */
  readonly color: 0 | 1 | 2;
  /** Seed for cosmetic details such as lit windows. */
  readonly detailSeed: number;
}

export interface City {
  readonly buildings: readonly Building[];
  /** Top left corner of each gorilla. */
  readonly gorillas: readonly [Point, Point];
}

export interface Round {
  readonly index: number;
  readonly city: City;
  /** Whole number. Negative blows to the left. */
  readonly wind: number;
  /** Centers of the craters, oldest first. */
  readonly craters: readonly Point[];
  /** One byte per world pixel, row by row: 1 is building, 0 is air. */
  readonly solid: Uint8Array;
}

export type Impact =
  | { readonly kind: 'gorilla'; readonly victim: PlayerIndex; readonly at: Point }
  | { readonly kind: 'building'; readonly at: Point }
  | { readonly kind: 'out'; readonly at: Point };

export interface Flight {
  readonly thrower: PlayerIndex;
  /** Banana center at every simulation step, launch and impact included. */
  readonly path: readonly Point[];
  /** Index in `path` of the first step that crossed the sun, or null. */
  readonly sunHitStep: number | null;
  readonly impact: Impact;
}

/** How rounds are generated. A match keeps the rules it started with, so it can be replayed. */
export type RulesVersion = 1 | 2;

export interface MatchConfig {
  /** Unsigned 32-bit integer. */
  readonly seed: number;
  readonly pointsToWin: number;
  /** Missing in matches older than version 2. */
  readonly rules?: RulesVersion;
}

export interface MatchState {
  readonly config: MatchConfig;
  readonly round: Round;
  readonly scores: readonly [number, number];
  /** Who throws next. */
  readonly turn: PlayerIndex;
  /** Every throw since the match started, in order. */
  readonly throws: readonly Throw[];
  readonly winner: PlayerIndex | null;
}

export interface TurnResult {
  readonly state: MatchState;
  readonly flight: Flight;
  /** Who earned a point with this throw, if anyone. */
  readonly scorer: PlayerIndex | null;
}

/** Everything needed to reproduce a match. */
export interface MatchRecord {
  readonly version: 1;
  readonly config: MatchConfig;
  readonly throws: readonly Throw[];
}
