import { useEffect, useState } from 'react';
import { loadMatches, type MatchData } from './data';

const RELOAD = 'matchroom:reload-matches';

/** Ask every screen that shows saved dates to load them again, after a failure. */
export const reloadMatches = () => window.dispatchEvent(new Event(RELOAD));

/** Pre-made dates. `undefined` while loading, `null` if they could not be loaded. */
export function useMatches(): MatchData | undefined {
  const [matches, setMatches] = useState<MatchData | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const load = () => {
      setMatches(undefined);
      loadMatches().then(m => live && setMatches(m));
    };
    load();
    window.addEventListener(RELOAD, load);
    return () => {
      live = false;
      window.removeEventListener(RELOAD, load);
    };
  }, []);
  return matches;
}
