import { describe, expect, it } from 'vitest';
import { fullscreenSupport } from './fullscreen';

describe('fullscreenSupport', () => {
  it.each([
    ['a desktop browser', { fullscreenEnabled: true, standalone: undefined }, 'button'],
    ['Safari on iPad', { fullscreenEnabled: true, standalone: false }, 'button'],
    ['Safari on iPhone', { fullscreenEnabled: undefined, standalone: false }, 'homeScreen'],
    ['the home screen of an iPhone', { fullscreenEnabled: undefined, standalone: true }, 'none'],
    ['a frame that forbids it', { fullscreenEnabled: false, standalone: undefined }, 'none'],
  ] as const)('in %s', (_, environment, expected) => {
    expect(fullscreenSupport(environment)).toBe(expected);
  });
});
