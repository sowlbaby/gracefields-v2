import { useSyncExternalStore } from 'react';

/**
 * Low data mode (Part 10): no drawings, photos or link previews, and no loading pages ahead of time.
 * "Auto" follows the phone: on when Data Saver is on or the connection is 2G. The choice belongs to the
 * phone, not the person, so it stays after sign out and holds nothing personal.
 */
export type LowDataChoice = 'auto' | 'on' | 'off';

const KEY = 'gfc_lowdata';
type Connection = { saveData?: boolean; effectiveType?: string; addEventListener?: (t: 'change', f: () => void) => void };
const connection = (): Connection | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: Connection }).connection);

let choice: LowDataChoice = (() => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'on' || v === 'off' ? v : 'auto';
  } catch {
    return 'auto';
  }
})();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
connection()?.addEventListener?.('change', emit);

/** True when the phone asks to save data: Data Saver on, or a 2G connection. */
export function phoneSavesData(c: Connection | undefined = connection()): boolean {
  return !!c && (!!c.saveData || c.effectiveType === 'slow-2g' || c.effectiveType === '2g');
}

export const lowDataChoice = () => choice;
export const isLowData = (c?: Connection) => (choice === 'auto' ? phoneSavesData(c ?? connection()) : choice === 'on');

export function setLowDataChoice(next: LowDataChoice) {
  choice = next;
  try {
    if (next === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
  emit();
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

export function useLowData(): { on: boolean; choice: LowDataChoice; phone: boolean } {
  const c = useSyncExternalStore(subscribe, lowDataChoice, lowDataChoice);
  const phone = phoneSavesData();
  return { on: c === 'auto' ? phone : c === 'on', choice: c, phone };
}
