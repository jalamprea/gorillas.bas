import { describe, expect, it } from 'vitest';
import {
  readAngle,
  readAngleFromBelow,
  readVelocity,
  type Sample,
  settledValue,
  slowdown,
  snap,
} from './aiming';

const center = { x: 200, y: 300 };
const polar = (degrees: number, radius: number, side = 1) => ({
  x: center.x + side * Math.cos((degrees * Math.PI) / 180) * radius,
  y: center.y - Math.sin((degrees * Math.PI) / 180) * radius,
});

describe('angle', () => {
  it.each([0, 45, 90, 135, 180])('points at the pointer, mirrored for player 2: %i', (degrees) => {
    const right = polar(degrees, 100);
    const left = polar(degrees, 100, -1);
    expect(readAngle(center, 0, Number.NaN, right)(right)).toBeCloseTo(degrees);
    expect(readAngle(center, 1, Number.NaN, left)(left)).toBeCloseTo(degrees);
  });

  it('stays at the nearest end below the horizon', () => {
    const read = readAngle(center, 0, 90, polar(20, 100));
    expect(read(polar(-30, 100))).toBe(0);
    expect(read(polar(-150, 100))).toBe(180);
  });

  it('does not jump when the arrow is grabbed a little off, and still reaches 0', () => {
    const start = polar(53, 100);
    const read = readAngle(center, 0, 45, start);
    expect(read(start)).toBeCloseTo(45);
    expect(read(polar(63, 100))).toBeCloseTo(55);
    expect(read(polar(0, 100))).toBe(0);
  });

  it('ignores the center, where a pixel is many degrees', () => {
    expect(readAngle(center, 0, 45, polar(45, 100))(polar(200, 5))).toBeNull();
  });

  it('coming from the controls, waits until the pointer is over the protractor', () => {
    const read = readAngleFromBelow(center, 0);
    expect(read({ x: 380, y: 390 })).toBeNull();
    expect(read({ x: 380, y: 310 })).toBeNull();
    expect(read(polar(30, 100))).toBeCloseTo(30);
    expect(read({ x: 380, y: 310 })).toBe(0);
  });
});

describe('velocity', () => {
  // 3 pixels per unit.
  const track = { low: 0, high: 360, y: 500 };
  const at = (x: number, y = track.y) => ({ x, y });

  it('goes to the pressed place, or stays when the handle is held', () => {
    expect(readVelocity(track, 50, at(300))(at(300))).toBe(130);
    const held = readVelocity(track, 50, at(70));
    expect(held(at(70))).toBe(50);
    expect(held(at(100))).toBe(60);
  });

  it('grows towards the rival of player 2 too', () => {
    const mirrored = { low: 360, high: 0, y: 500 };
    expect(readVelocity(mirrored, 50, at(300))(at(270))).toBe(60);
  });

  it('is up to 4 times finer far from the track', () => {
    expect([0, 40, 80, 160, 900].map(slowdown)).toEqual([1, 1, 2, 4, 4]);
    const read = readVelocity(track, 50, at(60));
    expect(read(at(60, 300))).toBe(50);
    expect(read(at(72, 300))).toBe(51);
  });

  it('stays in the useful range and follows the pointer back from outside', () => {
    const read = readVelocity(track, 140, at(330));
    expect(read(at(420))).toBe(150);
    expect(read(at(330))).toBe(140);
  });
});

it('a whole number resists small movements around its border', () => {
  expect(snap(45.6, 45)).toBe(45);
  expect(snap(45.7, 45)).toBe(46);
  expect(snap(46.4, 46)).toBe(46);
  expect(snap(80.2, Number.NaN)).toBe(80);
});

describe('release', () => {
  const sample = (time: number, x: number, value: number): Sample => ({
    time,
    at: { x, y: 0 },
    value,
  });

  it('keeps the value that was being held when the finger rolls away', () => {
    const samples = [sample(0, 0, 40), sample(200, 50, 45), sample(560, 54, 46)];
    expect(settledValue(samples, 600)).toBe(45);
  });

  it('keeps the value shown the longest when the finger trembles', () => {
    const samples = [sample(0, 0, 45), sample(400, 1, 46), sample(420, 0, 45), sample(470, 1, 46)];
    expect(settledValue(samples, 600)).toBe(45);
  });

  it('keeps a correction that the player had time to see', () => {
    expect(settledValue([sample(0, 0, 45), sample(390, 3, 46)], 600)).toBe(46);
  });

  it('keeps the last value of a deliberate move', () => {
    const samples = [sample(0, 0, 40), sample(560, 30, 52)];
    expect(settledValue(samples, 600)).toBe(52);
  });

  it('keeps the value of a tap', () => {
    expect(settledValue([sample(560, 0, 70)], 600)).toBe(70);
    expect(settledValue([], 600)).toBeNull();
  });
});
