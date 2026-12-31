import { describe, expect, it } from 'vitest';
import { settle, stepText } from './draft';

describe('settle', () => {
  it.each([
    ['angle', '0', '0'],
    ['angle', '360', '360'],
    ['angle', ' 045 ', '45'],
    ['angle', '-0', '0'],
    ['velocity', '1', '1'],
    ['velocity', '360', '360'],
  ] as const)('accepts %s "%s" as %s', (field, text, expected) => {
    expect(settle(field, text)).toEqual({ text: expected, problem: null });
  });

  it.each([
    ['angle', '', 'empty'],
    ['angle', '   ', 'empty'],
    ['angle', '45.5', 'notWhole'],
    ['angle', '4e1', 'notWhole'],
    ['angle', 'abc', 'notWhole'],
    ['angle', '-1', 'tooLow'],
    ['angle', '361', 'tooHigh'],
    ['velocity', '0', 'tooLow'],
    ['velocity', '9'.repeat(400), 'tooHigh'],
  ] as const)('rejects %s "%s" as %s and keeps the text', (field, text, problem) => {
    expect(settle(field, text)).toEqual({ text, problem });
  });
});

describe('stepText', () => {
  it.each([
    ['angle', '45', 1, '46'],
    ['angle', '45', -10, '35'],
    ['angle', '0', -1, '0'],
    ['velocity', '1', -1, '1'],
    ['velocity', '355', 10, '360'],
    ['velocity', '9999', -1, '360'],
    ['angle', '', 1, '46'],
    ['angle', 'abc', -1, '44'],
  ] as const)('%s "%s" by %i becomes %s', (field, text, delta, expected) => {
    expect(stepText(field, text, delta)).toBe(expected);
  });
});
