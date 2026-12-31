import { signal } from '@preact/signals';
import { isData, parsePlayer, readJson } from './parse';
import { randomName } from './random-name';
import { onExternalChange, writeText } from './safe-storage';
import type { Profile } from './types';

const KEY = 'profile';

/** Current profile. Null until it is loaded or created. */
export const profile = signal<Profile | null>(null);

function parseProfile(value: unknown): Profile | null {
  if (!isData(value) || value.version !== 1) return null;
  const player = parsePlayer(value);
  return player && { version: 1, ...player };
}

/** Falls back to the profile in memory, for when storage does not work. */
export function loadProfile(): Profile | null {
  profile.value = profile.value ?? parseProfile(readJson(KEY));
  return profile.value;
}

/** Use the profile that another tab saved, so this one does not bring back old values. */
export function watchProfile(): void {
  onExternalChange((key) => {
    if (key === KEY) profile.value = parseProfile(readJson(KEY)) ?? profile.value;
  });
}

function isFromNewerGame(stored: unknown): boolean {
  return isData(stored) && typeof stored.version === 'number' && stored.version > 1;
}

/** Returns whether it was saved in the browser. The profile in memory changes anyway. */
export function saveProfile(next: Profile): boolean {
  const valid = parseProfile(next);
  if (!valid) return false;
  profile.value = valid;
  // Not readable here, but not ours to replace.
  if (isFromNewerGame(readJson(KEY))) return false;
  return writeText(KEY, JSON.stringify(valid));
}

export function createDefaultProfile(gorillaId = 'rusty'): Profile {
  return { version: 1, name: randomName(), gorillaId };
}
