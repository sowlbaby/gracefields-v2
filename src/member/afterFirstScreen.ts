import { useEffect, useState } from 'react';

/** Runs `go` once the first screen has drawn: when the browser is idle, or shortly after on browsers without idle callbacks. */
export function afterFirstScreen(go: () => void, fallbackMs = 500): () => void {
  const w = window as Window & { requestIdleCallback?: (f: () => void) => number; cancelIdleCallback?: (id: number) => void };
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(go);
    return () => w.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(go, fallbackMs);
  return () => window.clearTimeout(id);
}

/** False for the first screen, true once it has drawn. Parts below the fold wait for it, so the first download stays small. */
export function useAfterFirstScreen(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => afterFirstScreen(() => setReady(true)), []);
  return ready;
}
