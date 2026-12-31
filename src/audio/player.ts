import { type ReadonlySignal, signal } from '@preact/signals';
import { readText, writeText } from '../storage/safe-storage';
import { createMixer, type Mixer, type PlayingSound } from './mixer';
import { SOUNDS } from './sounds';
import type { AudioPlayer, SoundName } from './types';

const STORAGE_KEY = 'muted';
/** A sound that could not start by then no longer matches what is on screen. */
const MAX_DELAY_MS = 1000;

export interface WebAudioPlayer extends AudioPlayer {
  /** Same value as `muted`. Reading either one in a component subscribes it to changes. */
  readonly mutedSignal: ReadonlySignal<boolean>;
}

export function createAudioPlayer(): WebAudioPlayer {
  const muted = signal(readText(STORAGE_KEY) === 'true');
  let context: AudioContext | null = null;
  let mixer: Mixer | null = null;
  let music: PlayingSound | null = null;
  let resuming = false;
  /** Last sound requested while the browser was starting the context. */
  let waiting: { name: SoundName; since: number } | null = null;

  function play(name: SoundName): void {
    if (muted.peek() || !context || !mixer) return;
    if (context.state !== 'running') {
      if (resuming) waiting = { name, since: Date.now() };
      return;
    }
    try {
      const sound = SOUNDS[name];
      if (sound.music) music?.stop();
      const playing = mixer.play(sound);
      if (sound.music) music = playing;
    } catch {
      // The game goes on without this sound.
    }
  }

  async function resume(target: AudioContext): Promise<void> {
    resuming = true;
    try {
      await target.resume();
    } catch {
      // Not allowed yet. The next gesture tries again.
    }
    resuming = false;
    const pending = waiting;
    waiting = null;
    if (pending && Date.now() - pending.since < MAX_DELAY_MS) play(pending.name);
  }

  return {
    play,
    mutedSignal: muted,
    get muted() {
      return muted.value;
    },
    setMuted(next) {
      muted.value = next;
      writeText(STORAGE_KEY, String(next));
      mixer?.setMuted(next);
    },
    unlock() {
      if (!context) {
        try {
          const created = new AudioContext();
          mixer = createMixer(created, muted.peek());
          context = created;
        } catch {
          return;
        }
      }
      if (context.state !== 'running') void resume(context);
    },
  };
}
