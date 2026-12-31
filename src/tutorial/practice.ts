import { createMatch, type MatchState, playThrow, type Throw, type TurnResult } from '../core';
import { type Feedback, judgeThrow } from './feedback';
import { PRACTICE_ROUNDS } from './scenes';

export type PracticeStep = 'throw' | 'velocity' | 'angle' | 'wind' | 'done';

export interface Practice {
  readonly step: PracticeStep;
  /** The player is always on the left and always throws. */
  readonly state: MatchState;
  /** About the last throw. */
  readonly feedback: Feedback | null;
  /** Last throw in the current scene. */
  readonly previousThrow: Throw | null;
}

/** What comes after a throw, by number of hits so far. */
const NEXT_STEP: readonly PracticeStep[] = ['velocity', 'angle', 'wind', 'done'];

export function createPractice(): Practice {
  const match = createMatch({ seed: 1991, pointsToWin: PRACTICE_ROUNDS.length });
  return {
    step: 'throw',
    state: { ...match, round: PRACTICE_ROUNDS[0]! },
    feedback: null,
    previousThrow: null,
  };
}

/** The rules of a match, but the rival never throws or scores, and each hit opens a set scene. */
function settle(before: MatchState, { state, scorer }: TurnResult): MatchState {
  if (scorer === 1) return { ...before, throws: state.throws };
  if (scorer === null || state.winner !== null) return { ...state, turn: 0 };
  return { ...state, turn: 0, round: PRACTICE_ROUNDS[state.scores[0]]! };
}

export function playPracticeThrow(
  { state: before }: Practice,
  shot: Throw,
): { readonly practice: Practice; readonly result: TurnResult } {
  const played = playThrow(before, shot);
  const state = settle(before, played);
  const hit = played.scorer === 0;
  return {
    practice: {
      step: NEXT_STEP[state.scores[0]]!,
      state,
      feedback: judgeThrow(before.round, shot, played.flight),
      previousThrow: hit ? null : shot,
    },
    result: { flight: played.flight, scorer: hit ? 0 : null, state },
  };
}
