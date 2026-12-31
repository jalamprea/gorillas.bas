import { describe, expect, it } from 'vitest';
import { launchPoint, simulateFlight } from './physics';
import { createSolid, isSolid } from './terrain';
import { cosDeg, sinDeg } from './trig';
import type { Building, Round } from './types';
import { GORILLA_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from './world';

const GROUND = 300;

function flatRound(overrides: Partial<Round> = {}, extra: readonly Building[] = []): Round {
  const floor: Building = { x: 0, width: WORLD_WIDTH, top: GROUND, color: 0, detailSeed: 1 };
  const buildings = [floor, ...extra];
  return {
    index: 0,
    city: {
      buildings,
      // Mirrored around the center of the world.
      gorillas: [
        { x: 100, y: GROUND - GORILLA_SIZE },
        { x: WORLD_WIDTH - 100 - GORILLA_SIZE, y: GROUND - GORILLA_SIZE },
      ],
    },
    wind: 0,
    craters: [],
    solid: createSolid(buildings),
    ...overrides,
  };
}

describe('trigonometry', () => {
  it('matches the real functions for every whole degree', () => {
    for (let d = -360; d <= 720; d++) {
      expect(sinDeg(d)).toBeCloseTo(Math.sin((d * Math.PI) / 180), 10);
      expect(cosDeg(d)).toBeCloseTo(Math.cos((d * Math.PI) / 180), 10);
    }
  });
});

describe('simulateFlight', () => {
  it('follows the original formula', () => {
    const round = flatRound({ wind: 10 });
    const { path } = simulateFlight(round, 0, { angle: 60, velocity: 50 });
    const start = launchPoint(round.city.gorillas[0], 0);
    const t = 2;
    expect(path[20]?.x).toBeCloseTo(start.x + 25 * t + 0.5 * (10 / 5) * t * t, 8);
    expect(path[20]?.y).toBeCloseTo(start.y - 43.30127018922 * t + 0.5 * 9.8 * t * t, 8);
  });

  it('is identical when repeated', () => {
    const round = flatRound({ wind: -7 });
    const shot = { angle: 47, velocity: 63 };
    expect(simulateFlight(round, 1, shot)).toEqual(simulateFlight(round, 1, shot));
  });

  it('mirrors the angle of player 2', () => {
    const round = flatRound();
    const left = simulateFlight(round, 0, { angle: 50, velocity: 55 });
    const right = simulateFlight(round, 1, { angle: 50, velocity: 55 });
    left.path.slice(0, -1).forEach((point, i) => {
      expect(right.path[i]?.x).toBeCloseTo(WORLD_WIDTH - point.x, 8);
      expect(right.path[i]?.y).toBeCloseTo(point.y, 8);
    });
  });

  it('is pushed by the wind in both directions', () => {
    const land = (wind: number) =>
      simulateFlight(flatRound({ wind }), 0, { angle: 60, velocity: 45 }).impact.at.x;
    expect(land(10)).toBeGreaterThan(land(0));
    expect(land(-10)).toBeLessThan(land(0));
  });

  it('hits the opponent', () => {
    const shots = Array.from({ length: 60 }, (_, i) =>
      simulateFlight(flatRound(), 0, { angle: 45, velocity: 40 + i }),
    );
    expect(shots.some(({ impact }) => impact.kind === 'gorilla' && impact.victim === 1)).toBe(true);
  });

  it('comes back down on the thrower after leaving the top of the screen', () => {
    const { impact, path } = simulateFlight(flatRound(), 0, { angle: 90, velocity: 360 });
    expect(Math.min(...path.map((point) => point.y))).toBeLessThan(0);
    expect(impact).toMatchObject({ kind: 'gorilla', victim: 0 });
  });

  it('hits a building', () => {
    const { impact } = simulateFlight(flatRound(), 0, { angle: 45, velocity: 30 });
    expect(impact.kind).toBe('building');
    expect(impact.at.y).toBeGreaterThan(GROUND - 5);
  });

  it('ends when it leaves through a side', () => {
    const { impact } = simulateFlight(flatRound(), 0, { angle: 135, velocity: 80 });
    expect(impact.kind).toBe('out');
  });

  it('cannot jump over a thin wall at full speed', () => {
    const wall: Building = { x: 400, width: 1, top: 0, color: 0, detailSeed: 1 };
    const { impact } = simulateFlight(flatRound({}, [wall]), 0, { angle: 10, velocity: 360 });
    expect(impact.kind).toBe('building');
    expect(Math.abs(impact.at.x - 400)).toBeLessThanOrEqual(4);
  });

  it('crosses the sun without stopping', () => {
    const wide = Array.from({ length: 360 }, (_, i) => i + 1).map((velocity) =>
      simulateFlight(flatRound(), 0, { angle: 60, velocity }),
    );
    const hit = wide.find(({ sunHitStep }) => sunHitStep !== null);
    expect(hit).toBeDefined();
    expect(hit!.path.length - 1).toBeGreaterThan(hit!.sunHitStep!);
  });

  it('starts in the air for both players', () => {
    const round = flatRound();
    for (const player of [0, 1] as const) {
      const { x, y } = launchPoint(round.city.gorillas[player], player);
      expect(isSolid(round.solid, x, y)).toBe(false);
      expect(y).toBeLessThan(WORLD_HEIGHT);
    }
  });
});
