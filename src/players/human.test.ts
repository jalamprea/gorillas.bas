import { describe, expect, it } from 'vitest';
import { createMatch } from '../core';
import { createHumanSource } from './human';

const state = createMatch({ seed: 1, pointsToWin: 3 });
const shot = { angle: 45, velocity: 50 };

describe('createHumanSource', () => {
  it('resolves the pending request once', async () => {
    const source = createHumanSource();
    const request = source.requestThrow(state, 0, new AbortController().signal);
    expect(source.submit(shot)).toBe(true);
    expect(source.submit({ angle: 10, velocity: 10 })).toBe(false);
    await expect(request).resolves.toEqual(shot);
  });

  it('ignores throws nobody asked for', () => {
    expect(createHumanSource().submit(shot)).toBe(false);
  });

  it('keeps waiting after an invalid throw', async () => {
    const source = createHumanSource();
    const request = source.requestThrow(state, 0, new AbortController().signal);
    expect(source.submit({ angle: 361, velocity: 50 })).toBe(false);
    expect(source.submit({ angle: 45, velocity: 0 })).toBe(false);
    expect(source.submit(shot)).toBe(true);
    await expect(request).resolves.toEqual(shot);
  });

  it('rejects with an AbortError when aborted, whatever the reason', async () => {
    const source = createHumanSource();
    const controller = new AbortController();
    const request = source.requestThrow(state, 0, controller.signal);
    controller.abort('left the match');
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    expect(source.submit(shot)).toBe(false);
  });

  it('rejects at once if the signal was already aborted', async () => {
    const source = createHumanSource();
    await expect(source.requestThrow(state, 0, AbortSignal.abort())).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(source.submit(shot)).toBe(false);
  });

  it('a new request replaces the previous one', async () => {
    const source = createHumanSource();
    const first = new AbortController();
    const stale = source.requestThrow(state, 0, first.signal);
    const current = source.requestThrow(state, 1, new AbortController().signal);
    await expect(stale).rejects.toMatchObject({ name: 'AbortError' });
    first.abort();
    expect(source.submit(shot)).toBe(true);
    await expect(current).resolves.toEqual(shot);
  });
});
