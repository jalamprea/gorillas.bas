import type { MatchSetup, PlayerSlot } from '../app/types';
import { type MatchRecord, replayMatch } from '../core';
import { isCpuLevel, parseRecord } from './history';
import { isData, isId, parsePlayer, readJson } from './parse';
import { remove, writeText } from './safe-storage';

const KEY = 'ongoing-match';

/** A match that is not over yet. A phone may close the page at any moment. */
export interface OngoingMatch {
  readonly id: string;
  readonly setup: MatchSetup;
  readonly record: MatchRecord;
}

function parseSlot(value: unknown, kind: PlayerSlot['kind']): PlayerSlot | null {
  const player = parsePlayer(value);
  return player && isData(value) && value.kind === kind ? { kind, ...player } : null;
}

function parseSetup(value: unknown): MatchSetup | null {
  if (!isData(value) || !Array.isArray(value.players)) return null;
  const { mode, cpuLevel, players } = value;
  const first = parseSlot(players[0], 'human');
  const second = parseSlot(players[1], mode === 'solo' ? 'cpu' : 'human');
  if (!first || !second) return null;
  if (mode === 'solo' && isCpuLevel(cpuLevel)) return { mode, cpuLevel, players: [first, second] };
  if (mode === 'local') return { mode, cpuLevel: null, players: [first, second] };
  return null;
}

function isPlayable(record: MatchRecord): boolean {
  try {
    replayMatch(record);
    return true;
  } catch {
    return false;
  }
}

/** Null when there is none, or when it is damaged or comes from another version. */
export function loadOngoingMatch(): OngoingMatch | null {
  const data = readJson(KEY);
  if (!isData(data) || data.version !== 1 || !isId(data.id)) return null;
  const setup = parseSetup(data.setup);
  const record = parseRecord(data.record);
  return setup && record && isPlayable(record) ? { id: data.id, setup, record } : null;
}

export function saveOngoingMatch(match: OngoingMatch): void {
  writeText(KEY, JSON.stringify({ version: 1, ...match }));
}

export function clearOngoingMatch(): void {
  remove(KEY);
}
