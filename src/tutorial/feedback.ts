import {
  createSolid,
  type Flight,
  GORILLA_SIZE,
  launchPoint,
  type Round,
  simulateFlight,
  type Throw,
} from '../core';

/** What happened to a throw, which decides the advice for the next one. */
export type Feedback =
  | 'hit'
  | 'self'
  | 'behind'
  | 'blocked'
  | 'steep'
  | 'headwind'
  | 'short'
  | 'almostShort'
  | 'long'
  | 'almostLong';

/** World pixels from the center of the rival. */
const ALMOST = 75;
/** From here up, more angle takes away a lot of distance. */
const STEEP_ANGLE = 75;

/** Explain a throw of the player on the left. */
export function judgeThrow(round: Round, shot: Throw, flight: Flight): Feedback {
  const { impact } = flight;
  if (impact.kind === 'gorilla') {
    if (impact.victim === 1) return 'hit';
    // A very weak throw lands on the thrower even with a good angle.
    return shot.angle < STEEP_ANGLE ? 'short' : 'self';
  }

  const [own, rival] = round.city.gorillas;
  if (impact.at.x < launchPoint(own, 0).x) return 'behind';

  const missedBy = (x: number) => x - (rival.x + GORILLA_SIZE / 2);
  const distance = missedBy(impact.at.x);
  if (distance >= 0) return distance <= ALMOST ? 'almostLong' : 'long';

  // Without the buildings in between, would the same throw have reached the rival?
  const between = ({ x, width }: Round['city']['buildings'][number]) =>
    x > own.x && x + width < rival.x;
  const cleared = createSolid(round.city.buildings.filter((building) => !between(building)));
  const free = simulateFlight({ ...round, solid: cleared }, 0, shot).impact;
  const reaches = free.kind === 'gorilla' ? free.victim === 1 : missedBy(free.at.x) >= 0;
  if (reaches) return 'blocked';

  if (distance >= -ALMOST) return 'almostShort';
  if (shot.angle >= STEEP_ANGLE) return 'steep';
  return round.wind < 0 ? 'headwind' : 'short';
}
