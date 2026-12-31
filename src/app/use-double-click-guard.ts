import { useEffect, useRef } from 'preact/hooks';

const DOUBLE_CLICK_MS = 400;
const SAME_PLACE_PX = 30;

/**
 * Ignore the second click of a double click when the first one changed the screen. It would
 * press whatever button happens to be in the same place, such as starting a match.
 */
export function useDoubleClickGuard(screen: unknown): void {
  const current = useRef(screen);
  current.current = screen;

  useEffect(() => {
    let last: { time: number; x: number; y: number; screen: unknown } | null = null;
    const onClick = (event: MouseEvent) => {
      // The keyboard also produces clicks, without a position.
      if (event.detail === 0) return;
      const { timeStamp: time, clientX: x, clientY: y } = event;
      const repeated =
        last !== null &&
        last.screen !== current.current &&
        time - last.time < DOUBLE_CLICK_MS &&
        Math.abs(x - last.x) < SAME_PLACE_PX &&
        Math.abs(y - last.y) < SAME_PLACE_PX;
      if (repeated) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      last = { time, x, y, screen: current.current };
    };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, []);
}
