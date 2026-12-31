import { createRng } from '../core';
import type { Sound, SoundEvent } from './sounds';

const MASTER_VOLUME = 0.6;
/** Time constant of the fades for mute and stop: quick, but without a click. */
const FADE = 0.012;
const ATTACK = 0.003;
/** Lets the attack of a sound be scheduled before its time has passed. */
const LEAD = 0.01;
/** One-bit noise, like a PC speaker, where each value lasts this many samples. */
const NOISE_HOLD = 3;

export interface PlayingSound {
  stop(): void;
}

export interface Mixer {
  play(sound: Sound): PlayingSound;
  setMuted(muted: boolean): void;
}

/** Sounds -> limiter -> master volume -> speakers. */
export function createMixer(context: BaseAudioContext, muted: boolean): Mixer {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;

  const master = context.createGain();
  master.gain.value = muted ? 0 : MASTER_VOLUME;
  limiter.connect(master).connect(context.destination);

  const noise = createNoise(context);
  return {
    play: (sound) => schedule(context, limiter, noise, sound),
    setMuted(next) {
      master.gain.setTargetAtTime(next ? 0 : MASTER_VOLUME, context.currentTime, FADE);
    },
  };
}

function createNoise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = buffer.getChannelData(0);
  const rng = createRng(1);
  for (let i = 0; i < samples.length; i += NOISE_HOLD) {
    samples.fill(rng.oneIn(2) ? 1 : -1, i, i + NOISE_HOLD);
  }
  return buffer;
}

function schedule(
  context: BaseAudioContext,
  destination: AudioNode,
  noise: AudioBuffer,
  sound: Sound,
): PlayingSound {
  const start = context.currentTime + LEAD;
  const output = context.createGain();
  output.connect(destination);

  const sources = new Set<AudioScheduledSourceNode>();
  for (const event of sound.events) {
    const at = start + event.at;
    const source = createSource(context, noise, event, at);
    const nodes: AudioNode[] = [source];
    if (event.lowpass) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      glide(filter.frequency, event.lowpass, at, event.duration);
      nodes.push(filter);
    }
    const envelope = context.createGain();
    shape(envelope.gain, event, at);
    nodes.push(envelope, output);
    nodes.reduce((from, to) => from.connect(to));

    source.onended = () => {
      for (const node of nodes) if (node !== output) node.disconnect();
      sources.delete(source);
      if (sources.size === 0) output.disconnect();
    };
    source.start(at);
    source.stop(at + event.duration);
    sources.add(source);
  }

  return {
    stop() {
      const now = context.currentTime;
      output.gain.setTargetAtTime(0, now, FADE);
      for (const source of sources) source.stop(now + FADE * 8);
    },
  };
}

function createSource(
  context: BaseAudioContext,
  noise: AudioBuffer,
  event: SoundEvent,
  at: number,
): AudioScheduledSourceNode {
  if (event.source === 'noise') {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    return source;
  }
  const source = context.createOscillator();
  source.type = event.source;
  glide(source.frequency, event.pitch, at, event.duration);
  return source;
}

function glide(param: AudioParam, values: readonly number[], at: number, duration: number): void {
  values.forEach((value, i) => {
    if (i === 0) param.setValueAtTime(value, at);
    else param.exponentialRampToValueAtTime(value, at + (duration * i) / (values.length - 1));
  });
}

/** Starts and ends at zero, so no sound begins or stops with a click. */
function shape(gain: AudioParam, event: SoundEvent, at: number): void {
  const end = at + event.duration;
  gain.setValueAtTime(0, at);
  gain.linearRampToValueAtTime(event.volume, at + ATTACK);
  gain.setValueAtTime(event.volume, end - event.release);
  gain.exponentialRampToValueAtTime(event.volume * 0.02, end - ATTACK);
  gain.linearRampToValueAtTime(0, end);
}
