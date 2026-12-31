import { createCity, createWind } from './city';
import { simulateFlight } from './physics';
import { createRng, deriveSeed } from './rng';
import { carveCrater, createSolid } from './terrain';
import type {
  MatchConfig,
  MatchRecord,
  MatchState,
  PlayerIndex,
  Round,
  Throw,
  TurnResult,
} from './types';
import { LIMITS } from './world';

export const DEFAULT_POINTS_TO_WIN = 3;

function inRange(value: number, { min, max }: { min: number; max: number }): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function isValidThrow({ angle, velocity }: Throw): boolean {
  return inRange(angle, LIMITS.angle) && inRange(velocity, LIMITS.velocity);
}

export function otherPlayer(player: PlayerIndex): PlayerIndex {
  return player === 0 ? 1 : 0;
}

/** Rounds only depend on the match seed and their position. */
export function createRound(seed: number, index: number): Round {
  const rng = createRng(deriveSeed(seed, index));
  const city = createCity(rng);
  return { index, city, wind: createWind(rng), craters: [], solid: createSolid(city.buildings) };
}

export function createMatch(config: MatchConfig): MatchState {
  if (!inRange(config.seed, { min: 0, max: 0xffffffff })) throw new RangeError('Invalid seed');
  if (!inRange(config.pointsToWin, { min: 1, max: 99 })) {
    throw new RangeError('Invalid points to win');
  }
  return {
    config,
    round: createRound(config.seed, 0),
    scores: [0, 0],
    turn: 0,
    throws: [],
    winner: null,
  };
}

/** Apply a throw of the current player. Never changes the given state. */
export function playThrow(state: MatchState, shot: Throw): TurnResult {
  if (state.winner !== null) throw new Error('The match is over');
  if (!isValidThrow(shot)) throw new RangeError('Invalid throw');

  const thrower = state.turn;
  const flight = simulateFlight(state.round, thrower, shot);
  const { impact } = flight;
  const next = {
    ...state,
    turn: otherPlayer(thrower),
    throws: [...state.throws, { angle: shot.angle, velocity: shot.velocity }],
  };

  if (impact.kind === 'building') {
    const round = {
      ...state.round,
      craters: [...state.round.craters, impact.at],
      solid: carveCrater(state.round.solid, impact.at),
    };
    return { flight, scorer: null, state: { ...next, round } };
  }
  if (impact.kind === 'out') return { flight, scorer: null, state: next };

  // Hitting yourself gives the point to the opponent.
  const scorer = otherPlayer(impact.victim);
  const scores: [number, number] = [state.scores[0], state.scores[1]];
  scores[scorer] += 1;
  if (scores[scorer] >= state.config.pointsToWin) {
    return { flight, scorer, state: { ...next, scores, winner: scorer } };
  }
  const round = createRound(state.config.seed, state.round.index + 1);
  return { flight, scorer, state: { ...next, scores, round } };
}

export function toRecord(state: MatchState): MatchRecord {
  return { version: 1, config: state.config, throws: state.throws };
}

/** Rebuild the final state of a match. Throws if the record is not a legal match. */
export function replayMatch(record: MatchRecord): MatchState {
  return record.throws.reduce(
    (state, shot) => playThrow(state, shot).state,
    createMatch(record.config),
  );
}
