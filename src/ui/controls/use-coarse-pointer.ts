import { useEffect, useState } from 'preact/hooks';

const QUERY = '(pointer: coarse)';

/** True when the main pointer is a finger, so a system keyboard would cover the game. */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(() => matchMedia(QUERY).matches);
  useEffect(() => {
    const query = matchMedia(QUERY);
    const update = () => setCoarse(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return coarse;
}
