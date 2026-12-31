import { cosDeg, LIMITS, type PlayerIndex, sinDeg } from '../../core';
import { type Draft, settle } from './draft';

const CENTER = 24;

/** Picture of the throw being prepared: dots leave in its direction, more of them if faster. */
export function AimDial({ player, draft }: { player: PlayerIndex; draft: Draft }) {
  const angle = settle('angle', draft.angle.text);
  const velocity = settle('velocity', draft.velocity.text);
  const valid = !angle.problem && !velocity.problem;
  const force = Math.sqrt(Number(velocity.text) / LIMITS.velocity.max);
  const count = valid ? 1 + Math.round(force * 3) : 0;
  const side = player === 0 ? 1 : -1;

  return (
    <svg class="throw-controls__dial" viewBox="0 0 48 48" aria-hidden="true">
      <path
        class="throw-controls__dial-ticks"
        d="M23 0h2v3h-2zM23 45h2v3h-2zM0 23h3v2H0zM45 23h3v2h-3z"
      />
      <path class="throw-controls__dial-origin" d="M21 21h6v6h-6z" />
      {Array.from({ length: count }, (_, i) => {
        const radius = 8 + i * 5;
        const x = Math.round(CENTER + side * cosDeg(Number(angle.text)) * radius) - 2;
        const y = Math.round(CENTER - sinDeg(Number(angle.text)) * radius) - 2;
        return <path key={radius} class="throw-controls__dial-dot" d={`M${x} ${y}h4v4h-4z`} />;
      })}
    </svg>
  );
}
