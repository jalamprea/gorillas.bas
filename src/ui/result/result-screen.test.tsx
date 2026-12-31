// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { language } from '../../i18n';
import type { HistoryEntry } from '../../storage';
import { ResultScreen } from '.';

const onRematch = vi.fn();
const onHome = vi.fn();

/** Velocity tells which throw is which: 1, 2, 3... */
function match(throwTotal: number, changes: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    version: 1,
    id: 'a',
    finishedAt: '2026-12-31T10:00:00.000Z',
    mode: 'solo',
    cpuLevel: 'normal',
    player: { name: 'Ana', gorillaId: 'rusty' },
    opponent: { name: 'Kernel', gorillaId: 'snow' },
    scores: [3, 1],
    won: true,
    throwCount: Math.ceil(throwTotal / 2),
    record: {
      version: 1,
      config: { seed: 1, pointsToWin: 3 },
      throws: Array.from({ length: throwTotal }, (_, i) => ({ angle: 45, velocity: i + 1 })),
    },
    ...changes,
  };
}

const lost = { won: false, scores: [1, 3] } as const;

function show(entry: HistoryEntry, saved = true) {
  render(
    <ResultScreen
      entry={entry}
      saved={saved}
      renderPortrait={() => null}
      onRematch={onRematch}
      onHome={onHome}
    />,
  );
  return screen.getByRole('main').textContent;
}

const title = () => screen.getByRole('heading', { level: 1 }).textContent;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  language.value = 'en';
});

describe('winner', () => {
  it.each([
    ['solo won', match(5), 'You win!'],
    ['solo lost', match(6, lost), 'Kernel wins!'],
    ['2 players, first one', match(5, { mode: 'local', cpuLevel: null }), 'Ana wins!'],
    ['2 players, guest', match(6, { ...lost, mode: 'local', cpuLevel: null }), 'Kernel wins!'],
  ])('%s', (_, entry, expected) => {
    show(entry);
    expect(title()).toBe(expected);
    expect(document.activeElement?.textContent).toBe(expected);
  });

  it('is shown in Spanish', () => {
    language.value = 'es';
    show(match(5));
    expect(title()).toBe('¡Ganaste!');
  });
});

it('shows the score, the throws of each player and the winning throw', () => {
  const text = show(match(5));
  expect(text).toContain('3 to 1');
  expect(text).toContain('3 throws');
  expect(text).toContain('2 throws');
  expect(text).toContain('Winning throw: angle 45, velocity 5');
});

it('does not credit the winner when the rival hit themself', () => {
  const text = show(match(6));
  expect(text).toContain('Kernel got hit by their own banana');
  expect(text).not.toContain('Winning throw');
});

it('warns only when the match was not saved', () => {
  show(match(5));
  expect(screen.queryByRole('status')).toBeNull();
  cleanup();
  show(match(5), false);
  expect(screen.getByRole('status').textContent).toContain('could not be saved');
});

it('plays again or goes back to the start', () => {
  show(match(5));
  fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
  expect(onRematch).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Back to start' }));
  expect(onHome).toHaveBeenCalledOnce();
});
