// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { language } from '../i18n';
import { createAudioPlayer, MuteButton } from '.';

beforeEach(() => localStorage.clear());

afterEach(() => {
  cleanup();
  language.value = 'en';
});

it('toggles the sound and shows the state', async () => {
  const player = createAudioPlayer();
  render(<MuteButton player={player} />);
  const button = screen.getByRole('button', { name: 'Mute sound' });
  const icon = button.innerHTML;
  expect(button.getAttribute('aria-pressed')).toBe('false');

  fireEvent.click(button);
  expect(player.muted).toBe(true);
  await expect.poll(() => button.getAttribute('aria-pressed')).toBe('true');
  expect(button.innerHTML).not.toBe(icon);

  fireEvent.click(button);
  expect(player.muted).toBe(false);
});

it('follows changes made elsewhere', async () => {
  const player = createAudioPlayer();
  render(<MuteButton player={player} />);
  player.setMuted(true);
  await expect.poll(() => screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
});

it('has a name in Spanish', () => {
  language.value = 'es';
  render(<MuteButton player={createAudioPlayer()} />);
  expect(screen.getByRole('button', { name: 'Silenciar sonido' })).toBeTruthy();
});
