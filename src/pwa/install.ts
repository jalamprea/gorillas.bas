import { signal } from '@preact/signals';

/** Only Chromium browsers have this event, and TypeScript does not describe it. */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

/** Present only while the browser can install the game and it is not installed yet. */
export const installPrompt = signal<InstallPromptEvent | null>(null);

export async function install(): Promise<void> {
  const event = installPrompt.value;
  // The browser accepts each event once, and sends another if the player can try again.
  installPrompt.value = null;
  await event?.prompt();
}

// Listens on import because the event can arrive before the first render.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt.value = event as InstallPromptEvent;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt.value = null;
  });
}
