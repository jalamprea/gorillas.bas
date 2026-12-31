import { describe, expect, it } from 'vitest';
import { noteFrequency, SOUNDS, trackEvents } from './sounds';
import type { SoundName } from './types';

const names = Object.keys(SOUNDS) as SoundName[];
const lengthOf = (name: SoundName) =>
  Math.max(...SOUNDS[name].events.map((event) => event.at + event.duration));

describe('notes', () => {
  it.each([
    ['A4', 440],
    ['A3', 220],
    ['C4', 261.63],
    ['Bb4', 466.16],
    ['F#4', 369.99],
  ] as const)('%s sounds at %d Hz', (name, frequency) => {
    expect(noteFrequency(name)).toBeCloseTo(frequency, 1);
  });

  it('places notes after the rests and notes before them', () => {
    const notes = [
      ['A4', 1],
      [null, 0.5],
      ['A3', 2],
    ] as const;
    const events = trackEvents({ source: 'square', volume: 0.5, notes }, 120);
    expect(events.map((event) => [event.at, event.pitch[0]])).toEqual([
      [0, 440],
      [0.75, 220],
    ]);
  });
});

describe('sounds', () => {
  it.each([
    ['intro', 4, 6],
    ['throw', 0.05, 0.25],
    ['buildingHit', 0.1, 0.4],
    ['gorillaHit', 0.8, 2],
    ['sunHit', 0.15, 0.6],
    ['victory', 1.5, 2.5],
  ] as const)('%s lasts between %d and %d seconds', (name, min, max) => {
    expect(lengthOf(name)).toBeGreaterThanOrEqual(min);
    expect(lengthOf(name)).toBeLessThanOrEqual(max);
  });

  it.each(names)('%s has time to fade in and out in every event', (name) => {
    for (const { duration, release } of SOUNDS[name].events) {
      expect(release).toBeGreaterThan(0.01);
      expect(duration - release).toBeGreaterThan(0.01);
    }
  });
});
