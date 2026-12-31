import { otherPlayer, type PlayerIndex, type Throw } from '../../core';
import type { HistoryEntry } from '../../storage';

export interface MatchSummary {
  readonly winner: PlayerIndex;
  /** Throws of each player. */
  readonly throws: readonly [number, number];
  /** Null when the match has no throws saved. */
  readonly lastThrow: { readonly by: PlayerIndex; readonly shot: Throw } | null;
}

export function summarize({ won, throwCount, record }: HistoryEntry): MatchSummary {
  const total = record.throws.length;
  const shot = record.throws[total - 1];
  // Turns alternate on every throw and player 0 always starts.
  const by: PlayerIndex = total % 2 === 1 ? 0 : 1;
  return {
    winner: won ? 0 : otherPlayer(0),
    throws: [throwCount, Math.max(0, total - throwCount)],
    lastThrow: shot ? { by, shot } : null,
  };
}
