import type { SoundName } from './types';

/** Values reached one after the other, evenly spread over the duration of the event. */
type Glide = readonly [number, ...number[]];

interface EventShape {
  /** Seconds since the sound started. */
  readonly at: number;
  readonly duration: number;
  /** Peak gain, 0 to 1. */
  readonly volume: number;
  /** Seconds spent fading out, inside the duration. */
  readonly release: number;
  readonly lowpass?: Glide;
}

export interface ToneEvent extends EventShape {
  readonly source: 'square' | 'triangle';
  /** Hertz. */
  readonly pitch: Glide;
}

export interface NoiseEvent extends EventShape {
  readonly source: 'noise';
}

export type SoundEvent = ToneEvent | NoiseEvent;

export interface Sound {
  /** Only one piece of music plays at a time. Effects overlap. */
  readonly music: boolean;
  readonly events: readonly SoundEvent[];
}

type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
type NoteName = `${Letter}${'' | '#' | 'b'}${2 | 3 | 4 | 5}`;
/** Pitch, or null for a rest, and length in beats. */
type Note = readonly [NoteName | null, number];

interface Track {
  readonly source: ToneEvent['source'];
  readonly volume: number;
  readonly notes: readonly Note[];
}

const SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Equal temperament, with A4 at 440 Hz. */
export function noteFrequency(name: NoteName): number {
  const accidental = name.includes('#') ? 1 : name.includes('b') ? -1 : 0;
  const semitone = (SEMITONES[name.charAt(0)] ?? 0) + accidental;
  const octave = Number(name.at(-1));
  return 440 * 2 ** ((semitone - 9) / 12 + octave - 4);
}

/** Part of each note that sounds. The gap keeps repeated notes apart. */
const ARTICULATION = 0.88;

export function trackEvents(track: Track, beatsPerMinute: number): ToneEvent[] {
  const beat = 60 / beatsPerMinute;
  const events: ToneEvent[] = [];
  let at = 0;
  for (const [name, beats] of track.notes) {
    const length = beats * beat;
    if (name) {
      events.push({
        source: track.source,
        at,
        duration: length * ARTICULATION,
        volume: track.volume,
        release: length * 0.4,
        pitch: [noteFrequency(name)],
      });
    }
    at += length;
  }
  return events;
}

function song(beatsPerMinute: number, tracks: readonly Track[]): Sound {
  return { music: true, events: tracks.flatMap((track) => trackEvents(track, beatsPerMinute)) };
}

/* Both tunes were written for this game: a swaggering riff in D with a flat seventh. */

const intro = song(176, [
  {
    source: 'square',
    volume: 0.2,
    // biome-ignore format: one bar per line
    notes: [
      ['D4', 0.5], [null, 0.5], ['A4', 0.5], ['F#4', 0.5], [null, 0.5], ['B4', 0.5], ['A4', 1],
      ['C5', 0.5], [null, 0.5], ['A4', 0.5], ['C5', 0.5], [null, 0.5], ['G4', 0.5], ['E4', 1],
      ['D4', 0.5], [null, 0.5], ['A4', 0.5], ['F#4', 0.5], [null, 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
      ['Bb4', 0.5], ['G4', 0.5], [null, 0.5], ['C#5', 0.5], ['D5', 0.5], [null, 0.5], ['D4', 1],
    ],
  },
  {
    source: 'triangle',
    volume: 0.3,
    // biome-ignore format: one bar per line
    notes: [
      ['D3', 1], ['A3', 1], ['F#3', 1], ['A3', 1],
      ['C3', 1], ['G3', 1], ['E3', 1], ['G3', 1],
      ['D3', 1], ['A3', 1], ['F#3', 1], ['A3', 1],
      ['Bb2', 1], ['G3', 1], ['A3', 1], ['D3', 1],
    ],
  },
]);

const victory = song(180, [
  {
    source: 'square',
    volume: 0.2,
    // biome-ignore format: one phrase per line
    notes: [
      ['F#4', 0.5], ['D5', 0.5], ['A4', 0.25], ['B4', 0.25], ['C5', 0.5],
      [null, 0.5], ['E5', 0.5], ['C#5', 0.5], ['D5', 2.5],
    ],
  },
  {
    source: 'square',
    volume: 0.1,
    // biome-ignore format: one phrase per line
    notes: [
      ['D4', 0.5], ['F#4', 0.5], [null, 0.5], ['A4', 0.5],
      [null, 0.5], ['G4', 0.5], ['E4', 0.5], ['F#4', 2.5],
    ],
  },
]);

export const SOUNDS: Readonly<Record<SoundName, Sound>> = {
  intro,
  throw: {
    music: false,
    events: [
      { source: 'square', at: 0, duration: 0.16, volume: 0.2, release: 0.06, pitch: [260, 1150] },
    ],
  },
  buildingHit: {
    music: false,
    events: [
      { source: 'noise', at: 0, duration: 0.28, volume: 0.8, release: 0.26, lowpass: [2400, 250] },
      { source: 'triangle', at: 0, duration: 0.2, volume: 0.6, release: 0.17, pitch: [170, 55] },
    ],
  },
  gorillaHit: {
    music: false,
    events: [
      { source: 'noise', at: 0, duration: 1.3, volume: 1, release: 1.2, lowpass: [4200, 700, 120] },
      {
        source: 'noise',
        at: 0.22,
        duration: 0.7,
        volume: 0.6,
        release: 0.65,
        lowpass: [1800, 200],
      },
      { source: 'triangle', at: 0, duration: 0.8, volume: 0.8, release: 0.7, pitch: [210, 70, 38] },
      {
        source: 'square',
        at: 0.1,
        duration: 0.9,
        volume: 0.16,
        release: 0.5,
        pitch: [620, 330, 410, 200, 250, 90],
      },
    ],
  },
  // The low-pass filter rounds the square wave into something close to an "oh".
  sunHit: {
    music: false,
    events: [
      {
        source: 'square',
        at: 0,
        duration: 0.36,
        volume: 0.24,
        release: 0.14,
        pitch: [290, 470, 380, 230],
        lowpass: [500, 1000, 600],
      },
    ],
  },
  victory,
};
