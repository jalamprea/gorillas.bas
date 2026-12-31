import { type ReadonlySignal, signal } from '@preact/signals';
import {
  createMatch,
  type Flight,
  type MatchRecord,
  type MatchState,
  type PlayerIndex,
  playThrow,
  type Throw,
  type TurnResult,
  toRecord,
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
  /** Last throw of each player before this session, in any round. */
  readonly earlierThrows: readonly [Throw | null, Throw | null];
  /** Pass here the events of the renderer. */
  onSceneEvent(event: SceneEvent): void;
  /** Play until someone wins. Rejects with an AbortError when `signal` aborts. */
  run(signal: AbortSignal): Promise<MatchState>;
}

interface MatchSessionOptions {
  readonly setup: MatchSetup;
  /** The match to play. With throws, it continues after the last one. */
  readonly record: MatchRecord;
  readonly sources: readonly [ThrowSource, ThrowSource];
  readonly renderer: Pick<SceneRenderer, 'show' | 'animateTurn' | 'setActivePlayer'>;
  /** Called with every throw, before it is shown, so that nobody can take one back. */
  readonly onThrow?: (record: MatchRecord) => void;
}

function outcomeOf({ flight, scorer }: TurnResult): TurnOutcome {
  const { thrower, impact } = flight;
  if (scorer !== null) return { thrower, hit: scorer === thrower ? 'opponent' : 'self' };
  return { thrower, hit: impact.kind === 'building' ? 'building' : 'nothing' };
}

type Pair<T> = readonly [T | null, T | null];

const NOTHING = [null, null] as const;

function withValue<T>(pair: Pair<T>, player: PlayerIndex, value: T): Pair<T> {
  return player === 0 ? [value, pair[1]] : [pair[0], value];
}

/** Play the throws of a record again, to know what each player last did. */
function resume({ config, throws }: MatchRecord) {
  let state = createMatch(config);
  let flights: Pair<Flight> = NOTHING;
  let inRound: Pair<Throw> = NOTHING;
  let inMatch: Pair<Throw> = NOTHING;
  for (const shot of throws) {
    const player = state.turn;
    const { state: next, flight, scorer } = playThrow(state, shot);
    state = next;
    inMatch = withValue(inMatch, player, shot);
    inRound = scorer === null ? withValue(inRound, player, shot) : NOTHING;
    flights = scorer === null ? withValue(flights, player, flight) : NOTHING;
  }
  return { state, flights, inRound, inMatch };
}

/** Run a match by asking each player for throws, whoever they are, and showing the result. */
export function createMatchSession({
  setup,
  record,
  sources,
  renderer,
  onThrow,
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
  const start = resume(record);
  const view = signal(deciding(start.state, start.inRound, null));
  let nextScores: MatchState['scores'] | null = null;

  return {
    view,
    earlierThrows: start.inMatch,
    onSceneEvent(event) {
      if (event === 'gorillaHit' && nextScores) view.value = { ...view.value, scores: nextScores };
    },
    async run(abort) {
      renderer.show(start.state, start.flights);
      while (view.value.state.winner === null) {
        const { state, player, previousThrows } = view.value;
        renderer.setActivePlayer(player);
        const shot = await sources[player].requestThrow(state, player, abort);
        abort.throwIfAborted();

        const result = playThrow(state, shot);
        onThrow?.(toRecord(result.state));
        view.value = { ...view.value, status: 'flying' };
        nextScores = result.state.scores;
        await renderer.animateTurn(state, result);
        nextScores = null;
        abort.throwIfAborted();

        const thrown = result.scorer === null ? withValue(previousThrows, player, shot) : NOTHING;
        view.value = deciding(result.state, thrown, outcomeOf(result));
      }
      return view.value.state;
    },
  };
}
