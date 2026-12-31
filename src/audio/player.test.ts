import { effect } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioContext } from './fake-audio-context';
import { createAudioPlayer } from './player';
import { SOUNDS } from './sounds';

const saved = new Map<string, string>();

beforeEach(() => {
  saved.clear();
  FakeAudioContext.created = [];
  FakeAudioContext.initialState = 'running';
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function unlockedPlayer() {
  const player = createAudioPlayer();
  player.unlock();
  const context = FakeAudioContext.created[0]!;
  const master = context.nodes.find((node) => node.outputs.has(context.destination))!;
  return { player, context, master };
}

/** Let the promise returned by `resume` settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('starting', () => {
  it('creates no audio context until the player interacts', () => {
    const player = createAudioPlayer();
    player.play('intro');
    player.setMuted(true);
    player.setMuted(false);
    expect(FakeAudioContext.created).toHaveLength(0);
  });

  it('plays after unlocking, with a single context', () => {
    const { player, context } = unlockedPlayer();
    player.unlock();
    player.play('intro');
    expect(FakeAudioContext.created).toHaveLength(1);
    expect(context.sources).toHaveLength(SOUNDS.intro.events.length);
  });

  it('plays a sound requested while the browser is still starting the context', async () => {
    FakeAudioContext.initialState = 'suspended';
    const { player, context } = unlockedPlayer();
    context.state = 'suspended';
    player.play('intro');
    expect(context.sources).toHaveLength(0);
    context.state = 'running';
    await settle();
    expect(context.sources).toHaveLength(SOUNDS.intro.events.length);
  });

  it('forgets a sound when the context takes too long to start', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    FakeAudioContext.initialState = 'suspended';
    const { player, context } = unlockedPlayer();
    context.state = 'suspended';
    player.play('gorillaHit');
    vi.setSystemTime(Date.now() + 5000);
    context.state = 'running';
    await settle();
    expect(context.sources).toHaveLength(0);
  });

  it.each(['suspended', 'interrupted'])(
    'drops sounds while %s and resumes on unlock',
    async (state) => {
      const { player, context } = unlockedPlayer();
      context.state = state;
      player.play('throw');
      await settle();
      expect(context.sources).toHaveLength(0);

      player.unlock();
      await settle();
      expect(context.resumeCalls).toBe(1);
      expect(context.sources).toHaveLength(0);
      player.play('throw');
      expect(context.sources).toHaveLength(1);
    },
  );
});

describe('without working audio', () => {
  it.each([
    ['is missing', undefined],
    [
      'fails to start',
      class {
        constructor() {
          throw new Error('no audio device');
        }
      },
    ],
  ])('stays silent when Web Audio %s', (_case, implementation) => {
    vi.stubGlobal('AudioContext', implementation);
    const player = createAudioPlayer();
    expect(() => {
      player.unlock();
      player.play('throw');
      player.setMuted(true);
    }).not.toThrow();
    expect(player.muted).toBe(true);
  });

  it('stays silent when the context refuses to resume or to create nodes', async () => {
    const { player, context } = unlockedPlayer();
    context.state = 'interrupted';
    context.resume = () => Promise.reject(new Error('not allowed'));
    player.unlock();
    player.play('throw');
    await settle();

    context.state = 'running';
    context.createOscillator = () => {
      throw new Error('closed');
    };
    expect(() => player.play('throw')).not.toThrow();
  });
});

describe('mute', () => {
  it('is off by default and remembered on the device', () => {
    expect(createAudioPlayer().muted).toBe(false);
    createAudioPlayer().setMuted(true);
    expect(createAudioPlayer().muted).toBe(true);
    createAudioPlayer().setMuted(false);
    expect(createAudioPlayer().muted).toBe(false);
  });

  it('fades what is playing, starts nothing new and comes back', () => {
    const { player, context, master } = unlockedPlayer();
    const volume = master.gain.value;
    expect(volume).toBeGreaterThan(0);
    player.play('intro');
    const playing = context.sources.length;

    context.currentTime = 1;
    player.setMuted(true);
    expect(master.gain.events).toEqual([{ kind: 'target', value: 0, time: 1 }]);
    player.play('throw');
    expect(context.sources).toHaveLength(playing);

    player.setMuted(false);
    expect(master.gain.events.at(-1)).toEqual({ kind: 'target', value: volume, time: 1 });
  });

  it('starts silent when it was saved as muted', () => {
    createAudioPlayer().setMuted(true);
    expect(unlockedPlayer().master.gain.value).toBe(0);
  });
});

describe('playing', () => {
  it('does not repeat a sound played from an effect when mute changes', () => {
    const { player, context } = unlockedPlayer();
    const dispose = effect(() => player.play('throw'));
    player.setMuted(true);
    player.setMuted(false);
    dispose();
    expect(context.sources).toHaveLength(SOUNDS.throw.events.length);
  });

  it('starts and ends every source in silence', () => {
    const { player, context } = unlockedPlayer();
    player.play('gorillaHit');
    for (const source of context.sources) {
      let node = [...source.outputs][0]!;
      while (node.kind === 'filter') node = [...node.outputs][0]!;
      const [first, last] = [node.gain.events[0]!, node.gain.events.at(-1)!];
      expect(first).toMatchObject({ value: 0, time: source.startedAt });
      expect(last).toMatchObject({ value: 0, time: source.stopsAt });
    }
  });

  it('disconnects every node of a sound when it ends', () => {
    const { player, context } = unlockedPlayer();
    const permanent = context.nodes.length;
    player.play('gorillaHit');
    context.advanceTo(0.5);
    expect(context.nodes.slice(permanent).some((node) => node.outputs.size > 0)).toBe(true);
    context.advanceTo(10);
    expect(context.nodes.slice(permanent).every((node) => node.outputs.size === 0)).toBe(true);
    expect(context.nodes.slice(0, permanent).every((node) => node.outputs.size > 0)).toBe(true);
  });

  it('replaces the music that was playing but lets effects overlap', () => {
    const { player, context } = unlockedPlayer();
    player.play('intro');
    const introSources = [...context.sources];
    player.play('throw');
    expect(Math.max(...introSources.map((source) => source.stopsAt))).toBeGreaterThan(4);
    player.play('victory');
    expect(Math.max(...introSources.map((source) => source.stopsAt))).toBeLessThan(0.2);
  });
});
