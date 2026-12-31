import type { CpuLevel } from '../app/types';
import {
  cosDeg,
  createMatch,
  createRng,
  deriveSeed,
  GORILLA_SIZE,
  GRAVITY,
  isValidThrow,
  launchPoint,
  type MatchState,
  otherPlayer,
  type PlayerIndex,
  playThrow,
  type Rng,
  type Round,
  simulateFlight,
  sinDeg,
  type Throw,
} from '../core';
import type { ThrowSource } from './types';

interface Skill {
  /** Size of the first miss, in percent of the distance between gorillas. */
  readonly firstMiss: readonly [min: number, max: number];
  /** How much of the previous miss is left after correcting it, in percent. */
  readonly remaining: readonly [min: number, max: number];
}

const SKILLS: Record<CpuLevel, Skill> = {
  easy: { firstMiss: [18, 45], remaining: [50, 85] },
  normal: { firstMiss: [5, 35], remaining: [40, 75] },
  hard: { firstMiss: [3, 20], remaining: [15, 55] },
};

const NATURAL_ANGLES = { min: 30, max: 75 };
const HIGHEST_ANGLE = 88;
const LOWEST_ANGLE = 5;

const DEFAULT_THINKING_MS = 900;

/** The way to the opponent as the thrower sees it: forward and down are positive. */
interface Aim {
  readonly distance: number;
  readonly drop: number;
  readonly wind: number;
}

function aimAtOpponent(round: Round, player: PlayerIndex): Aim {
  const target = round.city.gorillas[otherPlayer(player)];
  const start = launchPoint(round.city.gorillas[player], player);
  const forward = player === 0 ? 1 : -1;
  return {
    distance: (target.x + GORILLA_SIZE / 2 - start.x) * forward,
    drop: target.y + GORILLA_SIZE / 2 - start.y,
    wind: (round.wind / 5) * forward,
  };
}

/** Throw at `angle` that would land `miss` pixels past the opponent if nothing was in between. */
function throwWithMiss(aim: Aim, angle: number, miss: number): Throw | null {
  const distance = aim.distance + miss;
  const slope = sinDeg(angle) / cosDeg(angle);
  const time = Math.sqrt((2 * (aim.drop + slope * distance)) / (GRAVITY + slope * aim.wind));
  const velocity = Math.round((distance / time - (aim.wind * time) / 2) / cosDeg(angle));
  const shot = { angle, velocity };
  return isValidThrow(shot) ? shot : null;
}

/** How far past the opponent a throw would land if nothing was in between. */
function missOf(aim: Aim, { angle, velocity }: Throw): number {
  const up = sinDeg(angle) * velocity;
  // A throw that never gets as high as the opponent is judged at its highest point.
  const time = (up + Math.sqrt(Math.max(0, up * up + 2 * GRAVITY * aim.drop))) / GRAVITY;
  return cosDeg(angle) * velocity * time + (aim.wind * time * time) / 2 - aim.distance;
}

interface Replay {
  readonly state: MatchState;
  /** Last throw of each player in the current round. */
  readonly last: readonly [Throw | null, Throw | null];
}

function replayNext({ state, last }: Replay, shot: Throw): Replay {
  const next = playThrow(state, shot).state;
  if (next.round.index !== state.round.index) return { state: next, last: [null, null] };
  return { state: next, last: state.turn === 0 ? [shot, last[1]] : [last[0], shot] };
}

function isContinuedBy({ state: { config, throws } }: Replay, state: MatchState): boolean {
  return (
    config.seed === state.config.seed &&
    config.pointsToWin === state.config.pointsToWin &&
    throws.every(({ angle, velocity }, i) => {
      const other = state.throws[i];
      return angle === other?.angle && velocity === other.velocity;
    })
  );
}

/** Only saves time: replaying from the start gives the same answer. */
let latestReplay: Replay | null = null;

/**
 * Last throw of the player in the current round, or null.
 *
 * The state only lists the throws of the whole match, and those that leave the screen leave no
 * crater behind, so the start of the round is found by replaying.
 */
function lastThrowInRound(state: MatchState, player: PlayerIndex): Throw | null {
  const from: Replay =
    latestReplay && isContinuedBy(latestReplay, state)
      ? latestReplay
      : { state: createMatch(state.config), last: [null, null] };
  latestReplay = state.throws.slice(from.state.throws.length).reduce(replayNext, from);
  return latestReplay.last[player];
}

/** Natural lobs first, starting with the closest to `preferred`, then high lobs, then flat throws. */
function anglesToTry(preferred: number): number[] {
  const { min, max } = NATURAL_ANGLES;
  const natural = Array.from({ length: max - min + 1 }, (_, i) => min + i).sort(
    (a, b) => Math.abs(a - preferred) - Math.abs(b - preferred),
  );
  const high = Array.from({ length: HIGHEST_ANGLE - max }, (_, i) => max + 1 + i);
  const flat = Array.from({ length: min - LOWEST_ANGLE }, (_, i) => min - 1 - i);
  return [...natural, ...high, ...flat];
}

type Plan =
  /** This angle reaches the opponent. */
  | { readonly kind: 'clear'; readonly angle: number }
  /** Nothing reaches the opponent: this throw opens the way, one crater at a time. */
  | { readonly kind: 'dig'; readonly shot: Throw };

function findPlan(round: Round, player: PlayerIndex, aim: Aim, preferred: number): Plan | null {
  const targetX = round.city.gorillas[otherPlayer(player)].x + GORILLA_SIZE / 2;
  let dig: Throw | null = null;
  let closest = Number.POSITIVE_INFINITY;
  for (const angle of anglesToTry(preferred)) {
    const shot = throwWithMiss(aim, angle, 0);
    if (!shot) continue;
    const { impact } = simulateFlight(round, player, shot);
    if (impact.kind === 'gorilla' && impact.victim !== player) return { kind: 'clear', angle };
    const left = Math.abs(impact.at.x - targetX);
    if (impact.kind === 'building' && left < closest) {
      closest = left;
      dig = shot;
    }
  }
  return dig && { kind: 'dig', shot: dig };
}

function plannedMiss(rng: Rng, aim: Aim, skill: Skill, last: Throw | null): number {
  const side = rng.oneIn(2) ? 1 : -1;
  if (!last) return (side * aim.distance * rng.int(...skill.firstMiss)) / 100;
  // Sometimes the correction goes too far and the next miss is on the other side.
  const direction = rng.oneIn(3) ? -1 : 1;
  return (direction * missOf(aim, last) * rng.int(...skill.remaining)) / 100;
}

/** Decide a throw like a person would: a rough guess first, then corrections of the last miss. */
export function chooseCpuThrow(state: MatchState, player: PlayerIndex, level: CpuLevel): Throw {
  const { round, config, throws } = state;
  const rng = createRng(deriveSeed(deriveSeed(config.seed, round.index), throws.length));
  const aim = aimAtOpponent(round, player);
  const last = lastThrowInRound(state, player);

  const plan = findPlan(round, player, aim, last?.angle ?? rng.int(42, 62));
  if (plan?.kind === 'dig') return plan.shot;
  // Not even a wall within reach, only with a wind that no real round has.
  if (!plan) return { angle: rng.int(30, 75), velocity: rng.int(80, 200) };

  const miss = plannedMiss(rng, aim, SKILLS[level], last);
  const hitsItself = (shot: Throw) => {
    const { impact } = simulateFlight(round, player, shot);
    return impact.kind === 'gorilla' && impact.victim === player;
  };
  const options = [miss, -miss, 0].map((value) => throwWithMiss(aim, plan.angle, value));
  // The last option is the one that reaches the opponent, so there is always one.
  return options.find((shot) => shot !== null && !hitsItself(shot))!;
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('The match was left', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });
}

/** The computer as a player. Pauses before each throw so the turn is easy to follow. */
export function createCpuSource(
  level: CpuLevel,
  { thinkingMs = DEFAULT_THINKING_MS }: { thinkingMs?: number } = {},
): ThrowSource {
  return {
    async requestThrow(state, player, signal) {
      await pause(thinkingMs, signal);
      return chooseCpuThrow(state, player, level);
    },
  };
}
