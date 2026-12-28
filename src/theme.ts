import { useEffect, useState } from 'react';
import { setInlineDark } from './darkInline';

/** Light, dark, or follow the phone or computer. Kept per device; index.html applies it before first paint. */
export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'gf-theme';
const EVENT = 'gf-theme-change';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

/** Whether the page is dark right now, whatever the choice. */
export const isDarkNow = () => {
  const choice = readTheme();
  return choice === 'dark' || (choice === 'system' && media().matches);
};

function apply() {
  const dark = isDarkNow();
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111827' : '#1B2A4E');
  setInlineDark(dark);
}

/** Called once at start up, for every app (desk, member, Akwaaba). */
export function startTheme() {
  apply();
  media().addEventListener('change', apply);
  window.addEventListener(EVENT, apply);
  // Another tab changed it: follow, and let the switches here update too.
  window.addEventListener('storage', (e) => e.key === KEY && window.dispatchEvent(new Event(EVENT)));
}

export function setTheme(next: ThemeChoice) {
  try {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useTheme(): [ThemeChoice, (next: ThemeChoice) => void] {
  const [choice, setChoice] = useState(readTheme);
  useEffect(() => {
    const sync = () => setChoice(readTheme());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return [choice, setTheme];
}

/** The switch: flips between light and dark from whatever shows now. */
export function useDarkSwitch(): [boolean, () => void] {
  const [dark, setDark] = useState(isDarkNow);
  useEffect(() => {
    const sync = () => setDark(isDarkNow());
    const m = media();
    window.addEventListener(EVENT, sync);
    m.addEventListener('change', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      m.removeEventListener('change', sync);
    };
  }, []);
  return [dark, () => setTheme(isDarkNow() ? 'light' : 'dark')];
}
