// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSetup } from '../app/types';
import { createMatch, type MatchState, playThrow } from '../core';
import {
  addHistoryEntry,
  buildHistoryEntry,
  clearHistory,
  HISTORY_LIMIT,
  history,
  loadHistory,
  watchHistory,
} from './history';
import type { HistoryEntry } from './types';

const KEY = 'gorillas:history';

const setup: MatchSetup = {
  mode: 'solo',
  cpuLevel: 'hard',
  players: [
    { kind: 'human', name: 'Ana', gorillaId: 'rusty' },
    { kind: 'cpu', name: 'Colonel Kernel', gorillaId: 'snow' },
  ],
};

/** Throws at different speeds until someone gets hit. */
function finishedMatch(): MatchState {
  let state = createMatch({ seed: 7, pointsToWin: 1 });
  for (let velocity = 1; state.winner === null; velocity += 1) {
    state = playThrow(state, { angle: 60, velocity: 40 + (velocity % 80) }).state;
  }
  return state;
}

const finished = finishedMatch();

function entry(day: number, changes: Partial<HistoryEntry> = {}): HistoryEntry {
  const finishedAt = new Date(Date.UTC(2026, 0, day)).toISOString();
  return {
    ...buildHistoryEntry({ setup, state: finished, id: `m${day}`, finishedAt }),
    ...changes,
  };
}

const ids = () => loadHistory().map(({ id }) => id);

/** Reading works, but nothing else fits. */
function fillStorage(): void {
  const getItem = localStorage.getItem.bind(localStorage);
  const setItem = () => {
    throw new Error('full');
  };
  vi.stubGlobal('localStorage', { getItem, setItem });
}

beforeEach(() => {
  clearHistory();
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buildHistoryEntry', () => {
  const finishedAt = '2026-12-31T10:00:00.000Z';

  it('describes a finished match', () => {
    const state: MatchState = {
      ...finished,
      scores: [3, 1],
      winner: 0,
      throws: [1, 2, 3, 4, 5].map((velocity) => ({ angle: 45, velocity })),
    };
    expect(buildHistoryEntry({ setup, state, id: 'a', finishedAt })).toEqual({
      version: 1,
      id: 'a',
      finishedAt,
      mode: 'solo',
      cpuLevel: 'hard',
      player: { name: 'Ana', gorillaId: 'rusty' },
      opponent: { name: 'Colonel Kernel', gorillaId: 'snow' },
      scores: [3, 1],
      won: true,
      throwCount: 3,
      record: { version: 1, config: state.config, throws: state.throws },
    });
  });

  it('rejects a match without a winner', () => {
    const state = createMatch({ seed: 7, pointsToWin: 1 });
    expect(() => buildHistoryEntry({ setup, state, id: 'a', finishedAt })).toThrow();
  });
});

describe('history', () => {
  it('lists the newest match first, whatever the order they were added', () => {
    addHistoryEntry(entry(2));
    addHistoryEntry(entry(3));
    addHistoryEntry(entry(1));
    expect(ids()).toEqual(['m3', 'm2', 'm1']);
    expect(history.value).toEqual([entry(3), entry(2), entry(1)]);
  });

  it('saves the same match only once', () => {
    expect(addHistoryEntry(entry(1))).toBe(true);
    expect(addHistoryEntry(entry(1))).toBe(true);
    expect(ids()).toEqual(['m1']);
  });

  it('keeps the most recent matches', () => {
    for (let day = 1; day <= HISTORY_LIMIT + 5; day += 1) addHistoryEntry(entry(day));
    expect(loadHistory()).toHaveLength(HISTORY_LIMIT);
    expect(ids()[0]).toBe(`m${HISTORY_LIMIT + 5}`);
    expect(ids().at(-1)).toBe('m6');
  });

  it('can be deleted', () => {
    addHistoryEntry(entry(1));
    clearHistory();
    expect(loadHistory()).toEqual([]);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('keeps matches added in another tab', () => {
    addHistoryEntry(entry(1));
    localStorage.setItem(KEY, JSON.stringify([entry(2), entry(1)]));
    addHistoryEntry(entry(3));
    expect(ids()).toEqual(['m3', 'm2', 'm1']);
  });

  it('works in memory when saving fails and catches up later', () => {
    addHistoryEntry(entry(1));
    fillStorage();
    expect(addHistoryEntry(entry(2))).toBe(false);
    expect(ids()).toEqual(['m2', 'm1']);
    vi.unstubAllGlobals();
    expect(addHistoryEntry(entry(3))).toBe(true);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toHaveLength(3);
  });

  it.each(['not json', 'null', '{"version":2}', '7'])('ignores a damaged list: %s', (text) => {
    localStorage.setItem(KEY, text);
    expect(loadHistory()).toEqual([]);
  });

  const good = entry(1);
  it.each<[string, unknown]>([
    ['nothing', null],
    ['another shape', { hello: 'world' }],
    ['future version', { ...good, version: 2 }],
    ['invalid date', { ...good, finishedAt: 'yesterday' }],
    ['unknown mode', { ...good, mode: 'online' }],
    ['solo without a level', { ...good, cpuLevel: null }],
    ['nameless player', { ...good, player: { name: '', gorillaId: 'rusty' } }],
    ['missing opponent', { ...good, opponent: undefined }],
    ['wrong scores', { ...good, scores: [1] }],
    ['result against the score', { ...good, won: !good.won }],
    ['negative throws', { ...good, throwCount: -1 }],
    ['impossible throw', { ...good, record: { ...good.record, throws: [{ angle: 1 }] } }],
    ['no seed', { ...good, record: { ...good.record, config: { pointsToWin: 3 } } }],
  ])('skips only the damaged entry: %s', (_, damaged) => {
    localStorage.setItem(KEY, JSON.stringify([damaged, entry(2)]));
    expect(ids()).toEqual(['m2']);
  });

  it('does not delete entries saved by a newer version of the game', () => {
    const future = { version: 2, id: 'future' };
    localStorage.setItem(KEY, JSON.stringify([future, entry(1)]));
    addHistoryEntry(entry(2));
    expect(JSON.parse(localStorage.getItem(KEY)!)).toContainEqual(future);
  });
});

describe('history shared with other tabs', () => {
  it('shows what another tab saves and deletes', () => {
    clearHistory();
    watchHistory();
    const notify = () => window.dispatchEvent(new StorageEvent('storage', { key: KEY }));

    localStorage.setItem(KEY, JSON.stringify([entry(1)]));
    notify();
    expect(history.value.map(({ id }) => id)).toEqual(['m1']);

    localStorage.removeItem(KEY);
    notify();
    expect(history.value).toEqual([]);
  });
});
