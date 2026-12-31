import { useEffect, useRef } from 'preact/hooks';

const DELAY = 400;
const INTERVAL = 50;

/** Button handlers that run `action` once per click and repeatedly while pressed. */
export function useHoldRepeat(action: () => void, disabled: boolean) {
  const latest = useRef(action);
  latest.current = action;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const repeated = useRef(false);

  const stop = () => clearTimeout(timer.current);
  const repeat = () => {
    repeated.current = true;
    latest.current();
    timer.current = setTimeout(repeat, INTERVAL);
  };

  useEffect(() => stop, [disabled]);

  return {
    onPointerDown(event: PointerEvent) {
      if (event.button > 0) return;
      stop();
      repeated.current = false;
      timer.current = setTimeout(repeat, DELAY);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (event: Event) => event.preventDefault(),
    onClick(event: MouseEvent) {
      // The click that ends a hold already did its job. Keyboard clicks have no detail.
      if (event.detail === 0 || !repeated.current) latest.current();
    },
  };
}
