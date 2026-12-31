import { type ReadonlySignal, signal } from '@preact/signals';
import {
  createMatch,
  DEFAULT_POINTS_TO_WIN,
  type MatchState,
  otherPlayer,
  type PlayerIndex,
  playThrow,
  type Throw,
} from '../core';
import type { ThrowSource } from '../players/types';
import type { SceneRenderer } from '../render/types';
import type { MatchSetup } from './types';

export type MatchStatus = 'aiming' | 'thinking' | 'flying';

export interface MatchView {
  readonly state: MatchState;
  readonly status: MatchStatus;
  /** Whose throw is being decided or is in the air. */
  readonly player: PlayerIndex;
  /** Last throw of each player in the current round. */
  readonly previousThrows: readonly [Throw | null, Throw | null];
}

export interface MatchSession {
  readonly view: ReadonlySignal<MatchView>;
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

const NO_THROWS: MatchView['previousThrows'] = [null, null];

/** Run a match by asking each player for throws, whoever they are, and showing the result. */
export function createMatchSession({
  setup,
  seed,
  sources,
  renderer,
  pointsToWin = DEFAULT_POINTS_TO_WIN,
}: MatchSessionOptions): MatchSession {
  const deciding = (state: MatchState, previousThrows: MatchView['previousThrows']): MatchView => ({
    state,
    status: setup.players[state.turn].kind === 'cpu' ? 'thinking' : 'aiming',
    player: state.turn,
    previousThrows,
  });
  const view = signal(deciding(createMatch({ seed, pointsToWin }), NO_THROWS));

  return {
    view,
    async run(abort) {
      renderer.show(view.value.state);
      while (view.value.state.winner === null) {
        const { state, player, previousThrows } = view.value;
        renderer.setActivePlayer(player);
        const shot = await sources[player].requestThrow(state, player, abort);
        abort.throwIfAborted();

        const result = playThrow(state, shot);
        view.value = { ...view.value, status: 'flying' };
        await renderer.animateTurn(state, result);
        abort.throwIfAborted();

        const sameRound = result.scorer === null;
        const other = previousThrows[otherPlayer(player)];
        const thrown: MatchView['previousThrows'] = player === 0 ? [shot, other] : [other, shot];
        view.value = deciding(result.state, sameRound ? thrown : NO_THROWS);
      }
      return view.value.state;
    },
  };
}
