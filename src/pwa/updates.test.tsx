// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

class FakeWorker extends EventTarget {
  state = 'installed';
  postMessage = vi.fn();
  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null;
  waiting: FakeWorker | null = null;
  active: FakeWorker | null = null;
  update = vi.fn(async () => {});

  /** The browser downloads another version. */
  download(): FakeWorker {
    const worker = new FakeWorker();
    this.installing = worker;
    this.dispatchEvent(new Event('updatefound'));
    this.installing = null;
    this.waiting = worker;
    worker.become('installed');
    return worker;
  }
}

let registration: FakeRegistration;
const reload = vi.fn();

async function launch() {
  vi.resetModules();
  const pwa = await import('.');
  render(<pwa.UpdateNotice />);
  await pwa.registerServiceWorker();
  return pwa;
}

beforeEach(() => {
  registration = new FakeRegistration();
  reload.mockClear();
  vi.stubEnv('PROD', true);
  vi.spyOn(location, 'reload').mockImplementation(reload);
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: async () => registration },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('does not announce the first installation', async () => {
  const { updateReady } = await launch();
  registration.download();
  expect(updateReady.value).toBe(false);
});

it('offers an update, and reloads only after the player accepts it', async () => {
  registration.active = new FakeWorker();
  await launch();
  const worker = registration.download();
  const button = await screen.findByRole('button', { name: 'Update now' });
  expect(worker.postMessage).not.toHaveBeenCalled();

  fireEvent.click(button);
  expect(worker.postMessage).toHaveBeenCalledWith('activate');
  expect(reload).not.toHaveBeenCalled();
  worker.become('activated');
  expect(reload).toHaveBeenCalledOnce();
});

it('does not reload when another window accepts the update, and can still apply it', async () => {
  registration.active = new FakeWorker();
  const { applyUpdate } = await launch();
  const worker = registration.download();
  registration.waiting = null;
  worker.become('activated');
  expect(reload).not.toHaveBeenCalled();
  applyUpdate();
  expect(reload).toHaveBeenCalledOnce();
});

it.each([
  { played: false, reloads: 1 },
  { played: true, reloads: 0 },
])('activates an ignored update on launch (already playing: $played)', async (example) => {
  registration.active = new FakeWorker();
  const waiting = new FakeWorker();
  registration.waiting = waiting;
  await launch();
  expect(waiting.postMessage).toHaveBeenCalledWith('activate-if-alone');
  if (example.played) fireEvent.keyDown(document.body, { key: '4' });
  waiting.become('activated');
  expect(reload).toHaveBeenCalledTimes(example.reloads);
});

it('keeps the game running when the registration fails', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: () => Promise.reject(new Error('blocked')) },
  });
  await launch();
  expect(warn).toHaveBeenCalledOnce();
});

it('has the notice in Spanish', async () => {
  registration.active = new FakeWorker();
  await launch();
  const i18n = await import('../i18n');
  i18n.language.value = 'es';
  registration.download();
  expect(await screen.findByRole('button', { name: 'Actualizar ahora' })).toBeTruthy();
});
