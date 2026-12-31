import { cleanName } from './name';
import { readText } from './safe-storage';

export type Data = Readonly<Record<string, unknown>>;

const MAX_ID_LENGTH = 64;

export function isData(value: unknown): value is Data {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isId(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && value.length <= MAX_ID_LENGTH;
}

/** Returns null when the text is missing or is not JSON. */
export function readJson(key: string): unknown {
  try {
    return JSON.parse(readText(key) ?? 'null');
  } catch {
    return null;
  }
}

/** The part shared by profiles and history entries, or null if it is damaged. */
export function parsePlayer(value: unknown): { name: string; gorillaId: string } | null {
  if (!isData(value) || typeof value.name !== 'string' || !isId(value.gorillaId)) return null;
  const name = cleanName(value.name);
  return name ? { name, gorillaId: value.gorillaId } : null;
}
