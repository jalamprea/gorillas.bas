import { useEffect, useRef } from 'preact/hooks';
import type { Point } from '../../core';
import { type Reader, type Sample, settledValue, snap } from './aiming';

/** The value that a gesture changes. */
export interface DragTarget {
  /** NaN while the player has typed something that is not a valid number. */
  readonly value: number;
  /** Returns how to undo the whole gesture. */
  onStart(): () => void;
  onChange(value: number): void;
  onEnd(): void;
}

interface DragOptions {
  target: DragTarget;
  disabled: boolean;
  /** Pixels to move before the gesture starts, to tell it from a tap. */
  threshold?: number;
  begin(start: Point): Reader;
}

interface Gesture {
  readonly pointerId: number;
  readonly start: Point;
  readonly samples: Sample[];
  read: Reader | null;
  undo: (() => void) | null;
  value: number;
}

/** Pointer handlers to set a whole number by dragging, with mouse, finger or pen. */
export function useDrag(options: DragOptions) {
  const { disabled, threshold = 0 } = options;
  const latest = useRef(options);
  latest.current = options;
  const gesture = useRef<Gesture | null>(null);

  const change = (current: Gesture, value: number) => {
    if (value === current.value) return;
    current.value = value;
    latest.current.target.onChange(value);
  };

  const drop = () => {
    gesture.current = null;
    window.removeEventListener('keydown', onKeyDown.current, true);
  };

  const cancel = () => {
    const undo = gesture.current?.undo;
    drop();
    undo?.();
  };

  const onKeyDown = useRef((event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
  });

  useEffect(() => drop, [disabled]);

  const move = (event: PointerEvent) => {
    const current = gesture.current;
    if (event.pointerId !== current?.pointerId) return;
    const at = { x: event.clientX, y: event.clientY };
    if (!current.read) {
      if (Math.hypot(at.x - current.start.x, at.y - current.start.y) < threshold) return;
      current.undo = latest.current.target.onStart();
      current.read = latest.current.begin(current.start);
    }
    const raw = current.read(at);
    if (raw === null) return;
    change(current, snap(raw, current.value));
    current.samples.push({ time: event.timeStamp, at, value: current.value });
  };

  return {
    onPointerDown(event: PointerEvent & { currentTarget: Element }) {
      if (disabled || gesture.current || event.button > 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      window.addEventListener('keydown', onKeyDown.current, true);
      gesture.current = {
        pointerId: event.pointerId,
        start: { x: event.clientX, y: event.clientY },
        samples: [],
        read: null,
        undo: null,
        value: latest.current.target.value,
      };
      move(event);
    },
    onPointerMove: move,
    onPointerUp(event: PointerEvent) {
      const current = gesture.current;
      if (event.pointerId !== current?.pointerId) return;
      // The position of this event is where the finger left, not where it was aiming.
      const value = settledValue(current.samples, event.timeStamp);
      if (value !== null) change(current, value);
      drop();
      if (current.read) latest.current.target.onEnd();
    },
    onPointerCancel(event: PointerEvent) {
      if (event.pointerId === gesture.current?.pointerId) cancel();
    },
    onContextMenu: (event: Event) => event.preventDefault(),
  };
}
