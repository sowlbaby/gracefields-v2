import { ComponentType, lazy } from 'react';

/*
 * Pages download when first opened, so the phone app does not fetch the desktop screens. Once the
 * staff shell is up, every page downloads quietly in the background, so opening one later is
 * instant instead of waiting on the network.
 */

const loaders: (() => Promise<unknown>)[] = [];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  loaders.push(load);
  return lazy(load);
}

const whenIdle = (f: () => void) => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(f, { timeout: 2000 });
  else setTimeout(f, 200);
};

let started = false;
/** One page at a time while the browser is idle; skipped when the phone asks to save data. */
export function preloadPages() {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (started || saveData) return;
  started = true;
  const queue = [...loaders];
  const next = () => {
    const load = queue.shift();
    if (load) load().catch(() => undefined).finally(() => whenIdle(next));
  };
  whenIdle(next);
}
