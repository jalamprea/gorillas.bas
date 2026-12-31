export type SoundName = 'intro' | 'throw' | 'buildingHit' | 'gorillaHit' | 'sunHit' | 'victory';

export interface AudioPlayer {
  /** Does nothing when muted, before the first interaction or without audio support. */
  play(name: SoundName): void;
  readonly muted: boolean;
  setMuted(muted: boolean): void;
  /** Call from a user gesture. Browsers block audio until then. */
  unlock(): void;
}
