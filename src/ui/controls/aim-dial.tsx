import { useRef } from 'preact/hooks';
import { cosDeg, LIMITS, type PlayerIndex, type Point, sinDeg } from '../../core';
import { useMessages } from '../../i18n';
import type { Reader } from './aiming';
import { type Draft, settle } from './draft';
import { messages } from './messages';
import { type DragTarget, useDrag } from './use-drag';

const CENTER = 24;
const TAP_PX = 8;

interface AimDialProps {
  player: PlayerIndex;
  draft: Draft;
  disabled: boolean;
  /** The aiming instrument is open. */
  open: boolean;
  target: DragTarget;
  begin(start: Point): Reader;
  onToggle(): void;
}

/**
 * Picture of the throw being prepared: dots leave in its direction, more of them if faster.
 * A tap opens the aiming instrument. A drag also opens it and moves its arrow in one gesture.
 */
export function AimDial(props: AimDialProps) {
  const { player, draft, disabled, open, target, begin, onToggle } = props;
  const t = useMessages(messages);
  const dragged = useRef(false);
  const drag = useDrag({
    disabled,
    threshold: TAP_PX,
    target,
    begin(start) {
      dragged.current = true;
      if (!open) onToggle();
      return begin(start);
    },
  });

  return (
    <button
      type="button"
      class="button throw-controls__dial"
      aria-label={t.aim}
      aria-expanded={open}
      {...drag}
      onPointerDown={(event) => {
        dragged.current = false;
        drag.onPointerDown(event);
      }}
      onClick={(event) => {
        // The click that ends a drag is not a tap. Keyboard clicks have no detail.
        if (event.detail === 0 || !dragged.current) onToggle();
      }}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        {open ? (
          <path class="throw-controls__dial-close" d={CLOSE} />
        ) : (
          <DialPicture player={player} draft={draft} />
        )}
      </svg>
    </button>
  );
}

const CLOSE =
  'M12 12h6v4h4v4h4v-4h4v-4h6v6h-4v4h-4v4h4v4h4v6h-6v-4h-4v-4h-4v4h-4v4h-6v-6h4v-4h4v-4h-4v-4h-4z';

function DialPicture({ player, draft }: { player: PlayerIndex; draft: Draft }) {
  const angle = settle('angle', draft.angle.text);
  const velocity = settle('velocity', draft.velocity.text);
  const valid = !angle.problem && !velocity.problem;
  const force = Math.sqrt(Number(velocity.text) / LIMITS.velocity.max);
  const count = valid ? 1 + Math.round(force * 3) : 0;
  const side = player === 0 ? 1 : -1;

  return (
    <>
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
    </>
  );
}
