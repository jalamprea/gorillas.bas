// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { language } from '../i18n';
import { InstallButton, installPrompt } from '.';

function offerInstallation() {
  const prompt = vi.fn(async () => {});
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  window.dispatchEvent(event);
  return { event, prompt };
}

beforeEach(() => {
  installPrompt.value = null;
});

afterEach(() => {
  cleanup();
  language.value = 'en';
});

it('appears when the browser can install the game and is used once', async () => {
  render(<InstallButton />);
  expect(screen.queryByRole('button')).toBeNull();

  const { event, prompt } = offerInstallation();
  expect(event.defaultPrevented).toBe(true);
  fireEvent.click(await screen.findByRole('button', { name: 'Install the game' }));
  expect(prompt).toHaveBeenCalledOnce();
  await expect.poll(() => screen.queryByRole('button')).toBeNull();
});

it('disappears when the game is installed another way', async () => {
  language.value = 'es';
  offerInstallation();
  render(<InstallButton />);
  expect(screen.getByRole('button', { name: 'Instalar el juego' })).toBeTruthy();
  window.dispatchEvent(new Event('appinstalled'));
  await expect.poll(() => screen.queryByRole('button')).toBeNull();
});
