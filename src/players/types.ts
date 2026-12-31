import type { MatchState, PlayerIndex, Throw } from '../core';

/** Whoever decides throws: a person, the computer or, later, a remote player. */
export interface ThrowSource {
  /** Rejects with an AbortError when `signal` aborts, for example when leaving the match. */
  requestThrow(state: MatchState, player: PlayerIndex, signal: AbortSignal): Promise<Throw>;
}
