import { useEffect, useRef } from 'react';
import { track } from './analytics';

// Logs a search once the user stops typing (1.5 s), with how many results
// it found — searches with 0 results show demand the app doesn't meet yet.
export const useTrackSearch = (query: string, results: number) => {
  const last = useRef('');
  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2 || q === last.current) return;
    const timer = setTimeout(() => {
      last.current = q;
      track('search', q.slice(0, 60), { results });
    }, 1500);
    return () => clearTimeout(timer);
  }, [query, results]);
};
