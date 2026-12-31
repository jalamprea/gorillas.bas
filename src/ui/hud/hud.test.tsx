// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { language } from '../../i18n';
import { Hud, type HudProps } from '.';

const defaults: HudProps = {
  names: ['Kong', '<b>Ñandú</b>'],
  scores: [2, 0],
  pointsToWin: 3,
  turn: 0,
  status: 'aiming',
  wind: 0,
};

function setup(props: Partial<HudProps> = {}) {
  const view = render(<Hud {...defaults} {...props} />);
  return (next: Partial<HudProps>) => view.rerender(<Hud {...defaults} {...props} {...next} />);
}

afterEach(() => {
  cleanup();
  language.value = 'en';
});

describe('Hud', () => {
  it('shows names as plain text and scores with the goal', () => {
    setup();
    expect(screen.getByText('Kong')).toBeTruthy();
    expect(screen.getByText('<b>Ñandú</b>')).toBeTruthy();
    expect(screen.getByText('2 of 3 points')).toBeTruthy();
    expect(screen.getByText('0 of 3 points')).toBeTruthy();
  });

  it('marks the active player with text and announces each turn', () => {
    const update = setup();
    const player = (name: string) => screen.getByRole('group', { name });
    expect(player('Kong').textContent).toContain('Aiming');
    expect(player('Kong').getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe('Turn: Kong');

    update({ turn: 1, status: 'thinking' });
    expect(player('Kong').textContent).not.toContain('Aiming');
    expect(player('Kong').getAttribute('aria-current')).toBeNull();
    expect(player('<b>Ñandú</b>').textContent).toContain('Thinking');
    expect(screen.getByRole('status').textContent).toBe('Turn: <b>Ñandú</b>');
  });

  it.each([
    [7, 'Wind 7 to the right', 'Viento 7 hacia la derecha'],
    [-12, 'Wind 12 to the left', 'Viento 12 hacia la izquierda'],
    [0, 'No wind', 'Sin viento'],
  ])('describes wind %i', (wind, english, spanish) => {
    setup({ wind });
    expect(screen.getByText(english)).toBeTruthy();
    cleanup();
    language.value = 'es';
    setup({ wind });
    expect(screen.getByText(spanish)).toBeTruthy();
  });
});
