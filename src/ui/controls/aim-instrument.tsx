import type { RefObject } from 'preact';
import { useRef } from 'preact/hooks';
import { cosDeg, LIMITS, type PlayerIndex, type Point, sinDeg, type Throw } from '../../core';
import { useMessages } from '../../i18n';
import { DRAG_RANGE, readAngle, readVelocity } from './aiming';
import type { Field } from './draft';
import { messages } from './messages';
import './aim-instrument.css';
import { type DragTarget, useDrag } from './use-drag';

const WIDTH = 360;
const CENTER = { x: 180, y: 176 } as const;
const RADIUS = 140;
const TRACK = { start: 20, end: 340, y: 17 } as const;

/** Where the center of the protractor is on screen. */
export function protractorCenter(element: Element): Point {
  const { left, top, width } = element.getBoundingClientRect();
  const scale = width / WIDTH;
  return { x: left + CENTER.x * scale, y: top + CENTER.y * scale };
}

interface AimInstrumentProps {
  player: PlayerIndex;
  previous: Throw | null;
  targets: Readonly<Record<Field, DragTarget>>;
  protractor: RefObject<HTMLDivElement | null>;
  onStep(field: Field, delta: number): void;
  onEnter(field: Field): void;
  /** The player starts typing a number: its field has to take the focus. */
  onType(field: Field): void;
}

/** A see-through protractor with an arrow to drag, and a power bar. */
export function AimInstrument(props: AimInstrumentProps) {
  const { player, previous, targets, protractor, onStep, onEnter, onType } = props;
  const angle = targets.angle.value;
  const velocity = targets.velocity.value;
  const side = player === 0 ? 1 : -1;
  const bar = useRef<HTMLDivElement>(null);

  const angleDrag = useDrag({
    disabled: false,
    target: targets.angle,
    begin: (start) => readAngle(protractorCenter(protractor.current!), player, angle, start),
  });
  const velocityDrag = useDrag({
    disabled: false,
    target: targets.velocity,
    begin(start) {
      const { left, top, width } = bar.current!.getBoundingClientRect();
      const [low, high] = [TRACK.start, TRACK.end].map((x) => left + (x * width) / WIDTH);
      const y = top + (TRACK.y * width) / WIDTH;
      const track = player === 0 ? { low: low!, high: high!, y } : { low: high!, high: low!, y };
      return readVelocity(track, velocity, start);
    },
  });

  return (
    <div class="aim-instrument">
      <Slider
        field="angle"
        value={angle}
        elementRef={protractor}
        handlers={angleDrag}
        onStep={(delta) => onStep('angle', delta)}
        onEnter={() => onEnter('angle')}
        onType={() => onType('angle')}
      >
        <Protractor side={side} angle={angle} velocity={velocity} previous={previous?.angle} />
      </Slider>
      <Slider
        field="velocity"
        value={velocity}
        elementRef={bar}
        handlers={velocityDrag}
        onStep={(delta) => onStep('velocity', delta)}
        onEnter={() => onEnter('velocity')}
        onType={() => onType('velocity')}
      >
        <PowerBar side={side} velocity={velocity} previous={previous?.velocity} />
      </Slider>
    </div>
  );
}

const STEPS: Readonly<Record<string, number>> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
  PageUp: 10,
  PageDown: -10,
  Home: Number.NEGATIVE_INFINITY,
  End: Number.POSITIVE_INFINITY,
};

interface SliderProps {
  field: Field;
  value: number;
  elementRef: RefObject<HTMLDivElement | null>;
  handlers: ReturnType<typeof useDrag>;
  onStep(delta: number): void;
  onEnter(): void;
  onType(): void;
  children: preact.ComponentChildren;
}

function Slider(props: SliderProps) {
  const { field, value, elementRef, handlers, onStep, onEnter, onType, children } = props;
  const t = useMessages(messages);
  const valid = !Number.isNaN(value);
  return (
    <div
      ref={elementRef}
      class={`aim-instrument__slider aim-instrument__slider--${field}`}
      role="slider"
      tabIndex={0}
      aria-label={t[field]}
      aria-valuemin={LIMITS[field].min}
      aria-valuemax={LIMITS[field].max}
      aria-valuenow={valid ? value : LIMITS[field].min}
      aria-valuetext={valid ? undefined : t.noValue}
      {...handlers}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          if (!event.repeat) onEnter();
          return;
        }
        // Moving the focus now makes the field receive this same key.
        if (/^\d$/.test(event.key) && !event.ctrlKey && !event.metaKey) return onType();
        const delta = STEPS[event.key];
        if (delta === undefined) return;
        event.preventDefault();
        onStep(event.shiftKey ? delta * 10 : delta);
      }}
    >
      {children}
    </div>
  );
}

const DEGREES = Array.from({ length: 37 }, (_, i) => i * 5);

function radial(side: number, degrees: number, radius: number): Point {
  return {
    x: CENTER.x + side * cosDeg(degrees) * radius,
    y: CENTER.y - sinDeg(degrees) * radius,
  };
}

function tick(side: number, degrees: number, from: number, to: number): string {
  const a = radial(side, degrees, from);
  const b = radial(side, degrees, to);
  return `M${a.x} ${a.y}L${b.x} ${b.y}`;
}

const tickLength = (degrees: number) => (degrees % 30 === 0 ? 18 : degrees % 10 === 0 ? 12 : 6);

/** How much of the bar or the arrow is filled, from 0 to 1. */
function forceOf(velocity: number): number {
  const { min, max } = DRAG_RANGE.velocity;
  return Math.min(1, Math.max(0, (velocity - min) / (max - min)));
}

interface ProtractorProps {
  side: number;
  angle: number;
  velocity: number;
  previous: number | undefined;
}

function Protractor({ side, angle, velocity, previous }: ProtractorProps) {
  const length = 52 + 60 * (Number.isNaN(velocity) ? 0 : forceOf(velocity));
  const corner = (forward: boolean) =>
    forward === side > 0 ? { x: WIDTH - 6, 'text-anchor': 'end' as const } : { x: 6 };
  return (
    <svg viewBox={`0 0 ${WIDTH} 184`} aria-hidden="true">
      <path
        class="aim-instrument__sheet"
        d={`M${CENTER.x - RADIUS} 184V${CENTER.y}a${RADIUS} ${RADIUS} 0 0 1 ${2 * RADIUS} 0V184z`}
      />
      <path
        class="aim-instrument__ticks"
        d={DEGREES.map((d) => tick(side, d, RADIUS - tickLength(d), RADIUS)).join('')}
      />
      {DEGREES.filter((degrees) => degrees % 30 === 0).map((degrees) => {
        const { x, y } = radial(side, degrees, RADIUS - 31);
        return (
          <text key={degrees} class="aim-instrument__label" x={x} y={y + 6}>
            {degrees}
          </text>
        );
      })}
      {previous !== undefined && (
        <path class="aim-instrument__previous" d={tick(side, previous, RADIUS - 18, RADIUS + 8)} />
      )}
      {!Number.isNaN(angle) && (
        <g
          transform={`translate(${CENTER.x} ${CENTER.y}) scale(${side} 1) rotate(${-angle})`}
          class="aim-instrument__arrow"
        >
          <path class="aim-instrument__sight" d={`M${length} 0H${RADIUS + 4}`} />
          <path d={`M0 -5H${length - 20}V-14L${length} 0L${length - 20} 14V5H0z`} />
        </g>
      )}
      <path class="aim-instrument__pivot" d={`M${CENTER.x - 7} ${CENTER.y - 7}h14v14h-14z`} />
      <text class="aim-instrument__readout" y="38" {...corner(false)}>
        {Number.isNaN(angle) ? '–' : `${angle}°`}
      </text>
      <text class="aim-instrument__readout" y="38" {...corner(true)}>
        {Number.isNaN(velocity) ? '–' : velocity}
      </text>
    </svg>
  );
}

const VELOCITIES = Array.from(
  { length: (DRAG_RANGE.velocity.max - DRAG_RANGE.velocity.min) / 10 + 1 },
  (_, i) => DRAG_RANGE.velocity.min + i * 10,
);

interface PowerBarProps {
  side: number;
  velocity: number;
  previous: number | undefined;
}

function PowerBar({ side, velocity, previous }: PowerBarProps) {
  const span = TRACK.end - TRACK.start;
  const xOf = (value: number) =>
    side > 0 ? TRACK.start + forceOf(value) * span : TRACK.end - forceOf(value) * span;
  const origin = xOf(DRAG_RANGE.velocity.min);
  const x = xOf(velocity);
  return (
    <svg viewBox={`0 0 ${WIDTH} 58`} aria-hidden="true">
      <path class="aim-instrument__sheet" d={`M0 0H${WIDTH}V58H0z`} />
      <path
        class="aim-instrument__groove"
        d={`M${TRACK.start} 11H${TRACK.end}V23H${TRACK.start}z`}
      />
      {!Number.isNaN(velocity) && (
        <path class="aim-instrument__fill" d={`M${origin} 11H${x}V23H${origin}z`} />
      )}
      <path
        class="aim-instrument__ticks"
        d={VELOCITIES.map((v) => `M${xOf(v)} 28v${v % 30 === 0 ? 8 : 4}`).join('')}
      />
      {VELOCITIES.filter((value) => value % 30 === 0).map((value) => (
        <text key={value} class="aim-instrument__label" x={xOf(value)} y="53">
          {value}
        </text>
      ))}
      {previous !== undefined && (
        <path class="aim-instrument__previous" d={`M${xOf(previous)} 4V36`} />
      )}
      {!Number.isNaN(velocity) && (
        <path class="aim-instrument__handle" d={`M${x - 7} 6h14v22h-14z`} />
      )}
    </svg>
  );
}
