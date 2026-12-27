import { useEffect, useState } from 'react';
import type { UserPlan } from './plans';

/**
 * A member's own Daily Word: steps finished, Amen, saved devotionals.
 * PRIVATE: kept per person on this phone, never read by staff screens, analytics, activity status or follow up.
 * The gfc_member_ prefix means sign out clears it on shared phones. SERVER: user_progress, encrypted, owner only.
 */
const KEY = 'gfc_member_word_v1';

export type WordStep = 'read' | 'remember' | 'bible';
export const WORD_STEPS: WordStep[] = ['read', 'remember', 'bible'];

export interface WordMe {
  /** Date (YYYY-MM-DD) -> steps finished that day. */
  days: Record<string, Partial<Record<WordStep, true>>>;
  /** Devotional ids this person said Amen to. */
  amen: string[];
  /** Devotional ids saved for later. */
  saved: string[];
  /** Reading plans this person started, up to 2 active. */
  plans: UserPlan[];
}

const EMPTY: WordMe = { days: {}, amen: [], saved: [], plans: [] };

function readAll(): Record<string, WordMe> {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, WordMe>) : {};
  } catch {
    return {};
  }
}

export function getWordMe(userId: string): WordMe {
  return { ...EMPTY, ...readAll()[userId] };
}

const listeners = new Set<() => void>();

export function updateWordMe(userId: string, fn: (me: WordMe) => WordMe): WordMe {
  const all = readAll();
  const next = fn(getWordMe(userId));
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...all, [userId]: next }));
  } catch {
    // Kept for this visit only.
  }
  listeners.forEach((l) => l());
  return next;
}

/** Marking a step done never undoes another, so progress only moves forward. */
export function finishStep(me: WordMe, date: string, step: WordStep): WordMe {
  return { ...me, days: { ...me.days, [date]: { ...me.days[date], [step]: true } } };
}

export function toggleIn(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** The member deletes their own reading history. */
export function clearWordMe(userId: string): void {
  updateWordMe(userId, () => EMPTY);
}

export function useWordMe(userId: string) {
  const [me, setMe] = useState<WordMe>(() => getWordMe(userId));
  useEffect(() => {
    const sync = () => setMe(getWordMe(userId));
    sync();
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, [userId]);
  return { me, update: (fn: (m: WordMe) => WordMe) => updateWordMe(userId, fn) };
}
