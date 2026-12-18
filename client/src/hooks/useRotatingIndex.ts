import { useCallback, useEffect, useState } from 'react';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Steps an index through `count` items every `intervalMs`.
 * Never moves under reduced motion, while `paused`, or while the tab is hidden.
 * `select` jumps to an item and stops the rotation for good: the shopper took control.
 */
export function useRotatingIndex(count: number, intervalMs: number, paused: boolean) {
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(prefersReducedMotion);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  useEffect(() => {
    if (stopped || paused || count < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % count);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [count, intervalMs, paused, stopped]);

  const select = useCallback((next: number) => {
    setStopped(true);
    setIndex(next);
  }, []);

  return { index: count > 0 ? Math.min(index, count - 1) : 0, select };
}
