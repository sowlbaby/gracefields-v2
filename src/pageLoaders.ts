import { isLowData } from './member/lowData';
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
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(f);
  else setTimeout(f, 200);
};

/**
 * After the page has loaded, its fonts have arrived and it has settled, so the background downloads never
 * compete with the first screen. On a slow connection they would hold up the fonts, and the late swap to
 * the brand font then counts as the page's largest paint.
 */
const afterLoad = (f: () => void) => {
  const settle = () => setTimeout(() => whenIdle(f), 3000);
  const go = () => void (document.fonts?.ready ?? Promise.resolve()).then(settle, settle);
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
};

let started = false;
/**
 * One page at a time while the browser is idle; skipped when the phone asks to save data. Only in the
 * built app: the development server sends every source file separately, so warming would fetch thousands.
 */
export function preloadPages() {
  if (started || import.meta.env.DEV || isLowData()) return;
  started = true;
  const queue = [...loaders];
  const next = () => {
    const load = queue.shift();
    if (load) load().catch(() => undefined).finally(() => whenIdle(next));
  };
  afterLoad(next);
}
