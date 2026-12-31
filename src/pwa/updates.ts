import { signal } from '@preact/signals';

/** A new version is downloaded. Offer it only where a reload loses nothing. */
export const updateReady = signal(false);

let registration: ServiceWorkerRegistration | undefined;

/** `navigator.userActivation` does not work here: Chromium keeps it when the page is reloaded. */
function watchFirstInput(): () => boolean {
  let used = false;
  for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, () => (used = true), { once: true, capture: true });
  }
  return () => used;
}

/** Tell the waiting version to take over, and reload once it has, if `canReload` still allows it. */
function activate(worker: ServiceWorker, message: string, canReload: () => boolean): void {
  worker.addEventListener('statechange', () => {
    if (worker.state === 'activated' && canReload()) location.reload();
  });
  worker.postMessage(message);
}

/** Reload into the new version. Other open windows keep running until they are reloaded. */
export function applyUpdate(): void {
  const waiting = registration?.waiting;
  // Another window may have activated it already: then a reload is enough.
  if (waiting) activate(waiting, 'activate', () => true);
  else location.reload();
}

function announceWhenInstalled(current: ServiceWorkerRegistration): void {
  const worker = current.installing;
  worker?.addEventListener('statechange', () => {
    // Without an active version this is the first visit, not an update.
    if (worker.state === 'installed' && current.active) updateReady.value = true;
  });
}

/** Call once, when the app starts. Does nothing in development. */
export async function registerServiceWorker(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const hasPlayerInput = watchFirstInput();
  try {
    const current = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    registration = current;

    if (current.waiting && current.active) {
      // The player ignored the update last time. Nobody can be playing before the first input.
      updateReady.value = true;
      activate(current.waiting, 'activate-if-alone', () => !hasPlayerInput());
    }
    announceWhenInstalled(current);
    current.addEventListener('updatefound', () => announceWhenInstalled(current));

    // An installed app can stay open for days without a navigation.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') current.update().catch(() => {});
    });
  } catch (error) {
    console.warn('The game will not be available offline', error);
  }
}
