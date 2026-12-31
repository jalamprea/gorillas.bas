// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearOngoingMatch,
  loadOngoingMatch,
  type OngoingMatch,
  saveOngoingMatch,
} from './ongoing-match';

const KEY = 'gorillas:ongoing-match';

const match: OngoingMatch = {
  id: 'm1',
  setup: {
    mode: 'solo',
    cpuLevel: 'hard',
    players: [
      { kind: 'human', name: 'Ana', gorillaId: 'rusty' },
      { kind: 'cpu', name: 'Colonel Kernel', gorillaId: 'snow' },
    ],
  },
  record: {
    version: 1,
    config: { seed: 7, pointsToWin: 3 },
    throws: [{ angle: 45, velocity: 50 }],
  },
};
const [human] = match.setup.players;
const local: OngoingMatch = {
  ...match,
  setup: { mode: 'local', cpuLevel: null, players: [human, { ...human, name: 'Eva' }] },
};

beforeEach(() => localStorage.clear());

describe('ongoing match', () => {
  it.each([match, local])('is the same after closing the page ($setup.mode)', (saved) => {
    saveOngoingMatch(saved);
    expect(loadOngoingMatch()).toEqual(saved);
    clearOngoingMatch();
    expect(loadOngoingMatch()).toBeNull();
  });

  it.each([undefined, 1, 2] as const)('continues with the rules it started with (%s)', (rules) => {
    const config = { ...match.record.config, ...(rules && { rules }) };
    const saved = { ...match, record: { ...match.record, config } };
    saveOngoingMatch(saved);
    expect(loadOngoingMatch()).toEqual(saved);
  });

  it.each([
    ['nothing', null],
    [
      'unknown rules',
      {
        version: 1,
        ...match,
        record: { ...match.record, config: { ...match.record.config, rules: 9 } },
      },
    ],
    ['text that is not data', 'oops'],
    ['another version', { version: 2, ...match }],
    ['no id', { version: 1, ...match, id: '' }],
    [
      'a computer that is not one',
      { version: 1, ...match, setup: { ...match.setup, players: [human, human] } },
    ],
    ['an unknown level', { version: 1, ...match, setup: { ...match.setup, cpuLevel: 'god' } }],
    [
      'an impossible throw',
      { version: 1, ...match, record: { ...match.record, throws: [{ angle: 999, velocity: 1 }] } },
    ],
    [
      'an impossible seed',
      { version: 1, ...match, record: { ...match.record, config: { seed: 1e12, pointsToWin: 3 } } },
    ],
  ])('ignores %s', (_, data) => {
    if (data !== null) localStorage.setItem(KEY, JSON.stringify(data));
    expect(loadOngoingMatch()).toBeNull();
  });
});
