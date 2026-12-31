import { type ReadonlySignal, signal } from '@preact/signals';
import {
  createMatch,
  DEFAULT_POINTS_TO_WIN,
  type MatchState,
  otherPlayer,
  type PlayerIndex,
  playThrow,
  type Throw,
  type TurnResult,
} from '../core';
import type { ThrowSource } from '../players/types';
import type { SceneEvent, SceneRenderer } from '../render/types';
import type { MatchSetup } from './types';

export type MatchStatus = 'aiming' | 'thinking' | 'flying';

export interface TurnOutcome {
  readonly thrower: PlayerIndex;
  readonly hit: 'opponent' | 'self' | 'building' | 'nothing';
}

export interface MatchView {
  readonly state: MatchState;
  /** Score to show. It changes at the moment of the hit, before `state` does. */
  readonly scores: MatchState['scores'];
  /** How the last throw ended. */
  readonly lastOutcome: TurnOutcome | null;
  readonly status: MatchStatus;
  /** Whose throw is being decided or is in the air. */
  readonly player: PlayerIndex;
  /** Last throw of each player in the current round. */
  readonly previousThrows: readonly [Throw | null, Throw | null];
}

export interface MatchSession {
  readonly view: ReadonlySignal<MatchView>;
  /** Pass here the events of the renderer. */
  onSceneEvent(event: SceneEvent): void;
  /** Play until someone wins. Rejects with an AbortError when `signal` aborts. */
  run(signal: AbortSignal): Promise<MatchState>;
}

interface MatchSessionOptions {
  readonly setup: MatchSetup;
  readonly seed: number;
  readonly sources: readonly [ThrowSource, ThrowSource];
  readonly renderer: Pick<SceneRenderer, 'show' | 'animateTurn' | 'setActivePlayer'>;
  readonly pointsToWin?: number;
}

function outcomeOf({ flight, scorer }: TurnResult): TurnOutcome {
  const { thrower, impact } = flight;
  if (scorer !== null) return { thrower, hit: scorer === thrower ? 'opponent' : 'self' };
  return { thrower, hit: impact.kind === 'building' ? 'building' : 'nothing' };
}

const NO_THROWS: MatchView['previousThrows'] = [null, null];

/** Run a match by asking each player for throws, whoever they are, and showing the result. */
export function createMatchSession({
  setup,
  seed,
  sources,
  renderer,
  pointsToWin = DEFAULT_POINTS_TO_WIN,
}: MatchSessionOptions): MatchSession {
  const deciding = (
    state: MatchState,
    previousThrows: MatchView['previousThrows'],
    lastOutcome: TurnOutcome | null,
  ): MatchView => ({
    state,
    scores: state.scores,
    lastOutcome,
    status: setup.players[state.turn].kind === 'cpu' ? 'thinking' : 'aiming',
    player: state.turn,
    previousThrows,
  });
  const view = signal(deciding(createMatch({ seed, pointsToWin }), NO_THROWS, null));
  let nextScores: MatchState['scores'] | null = null;

  return {
    view,
    onSceneEvent(event) {
      if (event === 'gorillaHit' && nextScores) view.value = { ...view.value, scores: nextScores };
    },
    async run(abort) {
      renderer.show(view.value.state);
      while (view.value.state.winner === null) {
        const { state, player, previousThrows } = view.value;
        renderer.setActivePlayer(player);
        const shot = await sources[player].requestThrow(state, player, abort);
        abort.throwIfAborted();

        const result = playThrow(state, shot);
        view.value = { ...view.value, status: 'flying' };
        nextScores = result.state.scores;
        await renderer.animateTurn(state, result);
        nextScores = null;
        abort.throwIfAborted();

        const sameRound = result.scorer === null;
        const other = previousThrows[otherPlayer(player)];
        const thrown: MatchView['previousThrows'] = player === 0 ? [shot, other] : [other, shot];
        view.value = deciding(result.state, sameRound ? thrown : NO_THROWS, outcomeOf(result));
      }
      return view.value.state;
    },
  };
}
