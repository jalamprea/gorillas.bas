/**
 * Messages between the browser and the server. Free of server APIs, so the browser client can
 * import this file too.
 */
import type { MatchRecord, PlayerIndex, Round, Throw } from '../../src/core';

/** Increase it when a message or a rule of the core changes in an incompatible way. */
export const PROTOCOL_VERSION = 1;

/** Characters. The longest legal message is far below it. */
export const MAX_MESSAGE_LENGTH = 512;
export const MAX_NAME_LENGTH = 20;

/** Plain text frames, answered without waking the server. */
export const PING = 'ping';
export const PONG = 'pong';

export const QUEUE_PATH = '/api/online/queue';
export const matchPath = (matchId: string): string => `/api/online/match/${matchId}`;

/** Why the server closed the connection. Browsers can only read codes from 4000 to 4999. */
export const CLOSE = {
  done: 1000,
  malformed: 4000,
  tooLarge: 4001,
  tooManyRejections: 4002,
  wrongVersion: 4003,
  /** The same player connected from somewhere else. */
  replaced: 4004,
  wrongToken: 4005,
  matchNotFound: 4006,
  unavailable: 4007,
} as const;

export interface PlayerProfile {
  readonly name: string;
  /** Id from the gorilla catalog. An unknown id should be drawn as the default gorilla. */
  readonly gorillaId: string;
}

export interface JoinMessage extends PlayerProfile {
  readonly type: 'join';
  readonly v: number;
}

export interface HelloMessage {
  readonly type: 'hello';
  readonly v: number;
  readonly token: string;
}

export interface ThrowMessage extends Throw {
  readonly type: 'throw';
  /** How many throws the match had when the player decided. Stops late and repeated messages. */
  readonly turnNumber: number;
}

export interface LeaveMessage {
  readonly type: 'leave';
}

export type ClientMessage = JoinMessage | HelloMessage | ThrowMessage | LeaveMessage;

export type QueueServerMessage =
  | { readonly type: 'waiting' }
  /** `token` proves who the player is in this match. Keep it private. */
  | { readonly type: 'matched'; readonly matchId: string; readonly token: string };

/** The terrain is rebuilt from the buildings and the craters. */
export type RoundView = Omit<Round, 'solid'>;

export interface MatchView {
  readonly pointsToWin: number;
  readonly round: RoundView;
  readonly scores: readonly [number, number];
  readonly turn: PlayerIndex;
  readonly throws: readonly Throw[];
}

export type RejectReason = 'not_playing' | 'not_your_turn' | 'stale_turn' | 'invalid_throw';

export type EndReason =
  | 'points'
  | 'left'
  /** Too many turns in a row without a throw. */
  | 'abandoned'
  /** Someone never arrived. */
  | 'no_show'
  | 'throw_limit';

export type MatchServerMessage =
  /** Full picture: when the match starts and after every reconnection. */
  | {
      readonly type: 'sync';
      readonly you: PlayerIndex;
      readonly status: 'waiting' | 'playing';
      readonly players: readonly [PlayerProfile, PlayerProfile];
      readonly connected: readonly [boolean, boolean];
      readonly match: MatchView;
      readonly msLeft: number;
    }
  | {
      readonly type: 'thrown';
      readonly turnNumber: number;
      readonly player: PlayerIndex;
      readonly throw: Throw;
      /** The server threw because the time ran out. */
      readonly auto: boolean;
      readonly scores: readonly [number, number];
      /** Only when this throw started a new round. */
      readonly newRound: RoundView | null;
      readonly msLeft: number;
    }
  | { readonly type: 'rejected'; readonly reason: RejectReason }
  | { readonly type: 'presence'; readonly player: PlayerIndex; readonly connected: boolean }
  /**
   * Official result. The record alone reproduces the scores, but not a winner by any reason
   * other than points.
   */
  | {
      readonly type: 'end';
      readonly reason: EndReason;
      readonly winner: PlayerIndex | null;
      readonly scores: readonly [number, number];
      readonly record: MatchRecord;
    };

function cleanName(name: string): string {
  // Control, invisible and direction-changing characters could fake or break the interface.
  const visible = name.normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();
  return [...visible].slice(0, MAX_NAME_LENGTH).join('').trim();
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Check the shape of a message and copy only the known fields. Whether a throw is legal is up
 * to the core.
 */
export function parseClientMessage(text: string): ClientMessage | 'malformed' | 'wrongVersion' {
  const data = parseJson(text);
  if (!data) return 'malformed';
  const { type, v } = data;
  if ((type === 'join' || type === 'hello') && v !== PROTOCOL_VERSION) return 'wrongVersion';

  if (type === 'join' && typeof data.name === 'string' && typeof data.gorillaId === 'string') {
    const name = cleanName(data.name);
    if (name === '' || !/^[a-z0-9-]{1,32}$/.test(data.gorillaId)) return 'malformed';
    return { type, v: PROTOCOL_VERSION, name, gorillaId: data.gorillaId };
  }
  if (type === 'hello' && typeof data.token === 'string') {
    return { type, v: PROTOCOL_VERSION, token: data.token };
  }
  if (
    type === 'throw' &&
    typeof data.turnNumber === 'number' &&
    typeof data.angle === 'number' &&
    typeof data.velocity === 'number'
  ) {
    return { type, turnNumber: data.turnNumber, angle: data.angle, velocity: data.velocity };
  }
  if (type === 'leave') return { type };
  return 'malformed';
}
