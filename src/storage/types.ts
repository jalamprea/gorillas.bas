import type { CpuLevel, GameMode } from '../app/types';
import type { MatchRecord } from '../core';

export interface Profile {
  readonly version: 1;
  readonly name: string;
  readonly gorillaId: string;
}

export interface HistoryEntry {
  readonly version: 1;
  readonly id: string;
  /** ISO 8601 date and time. */
  readonly finishedAt: string;
  readonly mode: GameMode;
  readonly cpuLevel: CpuLevel | null;
  /** The owner of the device, always player 0. */
  readonly player: { readonly name: string; readonly gorillaId: string };
  readonly opponent: { readonly name: string; readonly gorillaId: string };
  readonly scores: readonly [number, number];
  readonly won: boolean;
  /** Throws made by the owner of the device. */
  readonly throwCount: number;
  /** Allows replays and future verification. */
  readonly record: MatchRecord;
}
