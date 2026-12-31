import { LIMITS, type Throw } from '../../core';

export type Field = keyof Throw;
export type Problem = 'empty' | 'notWhole' | 'tooLow' | 'tooHigh';

/** What the player has typed in a field, which may not be a valid number yet. */
export interface Entry {
  readonly text: string;
  readonly problem: Problem | null;
}

export type Draft = Readonly<Record<Field, Entry>>;

const START: Throw = { angle: 45, velocity: 50 };

export function draftOf(shot: Throw | null | undefined): Draft {
  const { angle, velocity } = shot ?? START;
  return {
    angle: { text: String(angle), problem: null },
    velocity: { text: String(velocity), problem: null },
  };
}

/** Check a finished text. Valid numbers are rewritten in their simplest form. */
export function settle(field: Field, text: string): Entry {
  const trimmed = text.trim();
  if (trimmed === '') return { text, problem: 'empty' };
  if (!/^-?\d+$/.test(trimmed)) return { text, problem: 'notWhole' };
  const value = Number(trimmed);
  if (value < LIMITS[field].min) return { text, problem: 'tooLow' };
  if (value > LIMITS[field].max) return { text, problem: 'tooHigh' };
  return { text: String(value), problem: null };
}

/** Add `delta` and stay in range. A text that is not a number counts as the starting value. */
export function stepText(field: Field, text: string, delta: number): string {
  const { min, max } = LIMITS[field];
  const parsed = Number.parseInt(text, 10);
  const value = (Number.isNaN(parsed) ? START[field] : parsed) + delta;
  return String(Math.min(max, Math.max(min, value)));
}
