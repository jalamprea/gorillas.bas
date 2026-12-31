/** Local storage that never throws: it can be blocked, full or missing. */
const PREFIX = 'gorillas:';

export function readText(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(PREFIX + key) ?? null;
  } catch {
    return null;
  }
}

/** Returns whether the value was saved. */
export function writeText(key: string, value: string): boolean {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(PREFIX + key, value);
    return true;
  } catch {
    return false;
  }
}

/** Listen to changes made by other tabs. The key is null when everything was cleared. */
export function onExternalChange(listener: (key: string | null) => void): void {
  globalThis.addEventListener?.('storage', ({ key }) => {
    if (key === null) listener(null);
    else if (key.startsWith(PREFIX)) listener(key.slice(PREFIX.length));
  });
}

export function remove(key: string): void {
  try {
    globalThis.localStorage?.removeItem(PREFIX + key);
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}
