import { useEffect, useState } from 'react';
import type { UserPlan } from './plans';
import { JournalEntry, REMINDERS_OFF, ReminderPrefs, VerseReview } from './practice';
import { TOGETHER_OFF, TogetherPrefs } from './together';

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
  /** Verse ref -> highlight colour, and verse ref -> private note. */
  highlights: Record<string, Highlight>;
  notes: Record<string, string>;
  /** Verses saved from the reader. */
  savedVerses: string[];
  /** "I know it" verses and when each comes back. */
  myVerses: VerseReview[];
  reminder: ReminderPrefs;
  /** Private entries. Never scanned, never shown to anyone, never sent to analytics. SERVER: encrypted, owner only. */
  journal: JournalEntry[];
  /** Groups this person reads with, and whether they share "Read today". Off by default. */
  together: TogetherPrefs;
}

export type Highlight = 'lemon' | 'teal' | 'rose';

const EMPTY: WordMe = { days: {}, amen: [], saved: [], plans: [], highlights: {}, notes: {}, savedVerses: [], myVerses: [], reminder: REMINDERS_OFF, journal: [], together: TOGETHER_OFF };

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

/** The member deletes their reading history, or their journal, or both. Nothing is kept anywhere else. */
export function clearWordMe(userId: string, what: 'reading' | 'journal' | 'all' = 'all'): void {
  updateWordMe(userId, (m) => (what === 'journal' ? { ...m, journal: [] } : what === 'reading' ? { ...EMPTY, journal: m.journal, reminder: m.reminder } : EMPTY));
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
