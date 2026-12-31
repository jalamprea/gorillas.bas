export type GameMode = 'solo' | 'local';
export type CpuLevel = 'easy' | 'normal' | 'hard';

export interface PlayerSlot {
  readonly kind: 'human' | 'cpu';
  readonly name: string;
  /** Id from the gorilla catalog in `src/art`. */
  readonly gorillaId: string;
}

/** Everything the start screen decides before a match. */
export interface MatchSetup {
  readonly mode: GameMode;
  /** Only for solo matches. */
  readonly cpuLevel: CpuLevel | null;
  readonly players: readonly [PlayerSlot, PlayerSlot];
}
