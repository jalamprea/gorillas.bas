// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { formatDateTime, language } from '../../i18n';
import type { HistoryEntry } from '../../storage';
import { HistoryScreen } from '.';

const won: HistoryEntry = {
  version: 1,
  id: 'a',
  finishedAt: '2026-12-31T10:00:00.000Z',
  mode: 'solo',
  cpuLevel: 'hard',
  player: { name: 'Ana', gorillaId: 'rusty' },
  opponent: { name: 'Kernel', gorillaId: 'snow' },
  scores: [3, 1],
  won: true,
  throwCount: 1,
  record: { version: 1, config: { seed: 1, pointsToWin: 3 }, throws: [] },
};
const lost: HistoryEntry = {
  ...won,
  id: 'b',
  mode: 'local',
  cpuLevel: null,
  opponent: { name: '<b>Luis</b>', gorillaId: 'snow' },
  scores: [2, 3],
  won: false,
  throwCount: 12,
};

const onClear = vi.fn();

function show(entries: readonly HistoryEntry[]) {
  render(
    <HistoryScreen
      entries={entries}
      renderPortrait={() => null}
      onBack={() => {}}
      onClear={onClear}
    />,
  );
}

const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  language.value = 'en';
});

it('describes every match with words', () => {
  show([won, lost]);
  const [first, second] = rows();
  for (const text of ['Won', '3 to 1', 'vs Kernel', 'Computer, Hard', '1 throw']) {
    expect(first).toContain(text);
  }
  for (const text of ['Lost', '2 to 3', 'vs <b>Luis</b>', '2 players', '12 throws']) {
    expect(second).toContain(text);
  }
});

it('shows date and time in the active language', () => {
  show([won]);
  const english = formatDateTime(won.finishedAt);
  expect(rows()[0]).toContain(english);
  cleanup();
  language.value = 'es';
  show([won]);
  const spanish = formatDateTime(won.finishedAt);
  expect(spanish).not.toBe(english);
  expect(rows()[0]).toContain(spanish);
});

it('adds up the matches played and won', () => {
  show([won, lost, { ...lost, id: 'c' }]);
  const totals = screen.getAllByRole('definition').map((total) => total.textContent);
  expect(totals).toEqual(['3', '1']);
});

it('explains an empty history and offers nothing to delete', () => {
  show([]);
  expect(screen.getByText('No matches yet')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Delete history' })).toBeNull();
});

it('deletes only after confirming', () => {
  show([won]);
  press('Delete history');
  press('Keep it');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(onClear).not.toHaveBeenCalled();
  press('Delete history');
  press('Delete');
  expect(onClear).toHaveBeenCalledOnce();
});
