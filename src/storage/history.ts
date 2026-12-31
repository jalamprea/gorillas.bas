import { signal } from '@preact/signals';
import type { CpuLevel, MatchSetup } from '../app/types';
import { isValidThrow, type MatchRecord, type MatchState, type Throw, toRecord } from '../core';
import { isData, isId, parsePlayer, readJson } from './parse';
import { onExternalChange, remove, writeText } from './safe-storage';
import type { HistoryEntry } from './types';

const KEY = 'history';
export const HISTORY_LIMIT = 200;
export const CPU_LEVELS: readonly CpuLevel[] = ['easy', 'normal', 'hard'];

/** Finished matches, newest first. */
export const history = signal<readonly HistoryEntry[]>([]);

/** Matches that could not be saved. They live as long as the page. */
let unsaved: readonly HistoryEntry[] = [];

export function isCpuLevel(value: unknown): value is CpuLevel {
  return CPU_LEVELS.some((level) => level === value);
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

export function parseRecord(value: unknown): MatchRecord | null {
  if (!isData(value) || value.version !== 1) return null;
  const { config, throws } = value;
  if (!isData(config) || !isCount(config.seed) || !isCount(config.pointsToWin)) return null;
  const { rules } = config;
  if (rules !== undefined && rules !== 1 && rules !== 2) return null;
  if (!Array.isArray(throws)) return null;
  if (!throws.every((shot) => isData(shot) && isValidThrow(shot as unknown as Throw))) return null;
  return {
    version: 1,
    config: {
      seed: config.seed,
      pointsToWin: config.pointsToWin,
      // Older matches have none, and stay that way.
      ...(rules && { rules }),
    },
    throws: throws.map(({ angle, velocity }: Throw) => ({ angle, velocity })),
  };
}

function parseEntry(value: unknown): HistoryEntry | null {
  if (!isData(value) || value.version !== 1) return null;
  const { id, finishedAt, mode, cpuLevel, scores, won, throwCount } = value;
  const player = parsePlayer(value.player);
  const opponent = parsePlayer(value.opponent);
  const record = parseRecord(value.record);
  if (!isId(id) || !player || !opponent || !record || !isCount(throwCount)) return null;
  if (typeof finishedAt !== 'string' || Number.isNaN(Date.parse(finishedAt))) return null;
  if (!Array.isArray(scores) || scores.length !== 2 || !scores.every(isCount)) return null;
  const [own, rival] = scores as [number, number];
  if (won !== own > rival) return null;

  const rest = { player, opponent, scores: [own, rival] as const, won, throwCount, record };
  if (mode === 'solo' && isCpuLevel(cpuLevel)) {
    return { version: 1, id, finishedAt, mode, cpuLevel, ...rest };
  }
  if (mode === 'local') return { version: 1, id, finishedAt, mode, cpuLevel: null, ...rest };
  return null;
}

function readStored(): { entries: HistoryEntry[]; newer: unknown[] } {
  const data = readJson(KEY);
  const items: unknown[] = Array.isArray(data) ? data : [];
  return {
    entries: items.map(parseEntry).filter((entry) => entry !== null),
    // Saved by a newer version of the game: not readable here, but not ours to delete.
    newer: items.filter((item) => isData(item) && isCount(item.version) && item.version > 1),
  };
}

function merge(...lists: (readonly HistoryEntry[])[]): readonly HistoryEntry[] {
  const byId = new Map<string, HistoryEntry>();
  for (const entry of lists.flat()) if (!byId.has(entry.id)) byId.set(entry.id, entry);
  return [...byId.values()]
    .sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt))
    .slice(0, HISTORY_LIMIT);
}

export function loadHistory(): readonly HistoryEntry[] {
  history.value = merge(readStored().entries, unsaved);
  return history.value;
}

/** Show what other tabs save or delete. */
export function watchHistory(): void {
  onExternalChange((key) => {
    if (key === KEY || key === null) loadHistory();
  });
}

/** Returns whether it was saved in the browser. Adding the same match again changes nothing. */
export function addHistoryEntry(entry: HistoryEntry): boolean {
  const { entries, newer } = readStored();
  const next = merge(entries, unsaved, [entry]);
  const saved = writeText(KEY, JSON.stringify([...next, ...newer]));
  unsaved = saved ? [] : merge(unsaved, [entry]);
  history.value = next;
  return saved;
}

export function clearHistory(): void {
  remove(KEY);
  unsaved = [];
  history.value = [];
}

export function buildHistoryEntry(match: {
  readonly setup: MatchSetup;
  readonly state: MatchState;
  readonly id: string;
  readonly finishedAt: string;
}): HistoryEntry {
  const { setup, state, id, finishedAt } = match;
  if (state.winner === null) throw new Error('The match is not over');
  const [player, opponent] = setup.players;
  return {
    version: 1,
    id,
    finishedAt,
    mode: setup.mode,
    cpuLevel: setup.cpuLevel,
    player: { name: player.name, gorillaId: player.gorillaId },
    opponent: { name: opponent.name, gorillaId: opponent.gorillaId },
    scores: state.scores,
    won: state.winner === 0,
    // Turns alternate on every throw and player 0 always starts.
    throwCount: Math.ceil(state.throws.length / 2),
    record: toRecord(state),
  };
}
