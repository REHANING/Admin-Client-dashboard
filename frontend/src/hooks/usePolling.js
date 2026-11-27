import { useEffect, useRef } from 'react';

/**
 * Calls `callback` every `delay` ms while `delay` is a number; pass null to pause.
 * Waits for the previous call to finish before scheduling the next one (no
 * overlapping requests on a slow network), and always uses the latest callback.
 */
export default function usePolling(callback, delay) {
  const saved = useRef(callback);
  saved.current = callback;

  useEffect(() => {
    if (delay === null || delay === undefined) return undefined;
    let cancelled = false;
    let timer;

    const tick = async () => {
      try {
        await saved.current();
      } catch {
        /* callers handle their own errors */
      }
      if (!cancelled) timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [delay]);
}
