import { addDaysIso } from './management';

/**
 * Daily Word Phase 5: My verses, reminders and the private journal. Pure functions so the rules can be tested.
 */

/* ---------------- My verses (W4) ---------------- */

/** "I know it" brings a verse back after 1, 3, 7, 14, 30 and 90 days. */
export const REVIEW_GAPS = [1, 3, 7, 14, 30, 90];

export interface VerseReview {
  ref: string;
  version: string;
  text: string;
  /** Index into REVIEW_GAPS of the gap used for the next review. */
  step: number;
  due: string;
  addedAt: string;
}

export function knowIt(list: VerseReview[], v: { ref: string; version: string; text: string }, today: string): VerseReview[] {
  if (list.some((x) => x.ref === v.ref)) return list;
  return [...list, { ...v, step: 0, due: addDaysIso(today, REVIEW_GAPS[0]), addedAt: today }];
}

/** Got it: the next, longer gap. Show me again: start gently from a shorter gap, never a penalty. */
export function reviewVerse(r: VerseReview, gotIt: boolean, today: string): VerseReview {
  const step = gotIt ? Math.min(r.step + 1, REVIEW_GAPS.length - 1) : Math.max(0, r.step - 2);
  return { ...r, step, due: addDaysIso(today, REVIEW_GAPS[step]) };
}

export function dueReviews(list: VerseReview[], today: string): VerseReview[] {
  return list.filter((r) => r.due <= today).sort((a, b) => a.due.localeCompare(b.due));
}

/* ---------------- Reminders (W10) ---------------- */

/** Push or in app only. Daily SMS is never an option, because of cost. */
export const REMINDER_CHANNELS = ['push', 'inapp'] as const;
export type ReminderChannel = (typeof REMINDER_CHANNELS)[number];
export const SUGGESTED_TIMES = ['05:30', '12:30', '20:30'];
export const IGNORED_DAYS_BEFORE_ASKING = 7;

export interface ReminderPrefs {
  /** HH:MM. Unset means off: reminders stay off until the member chooses a time. */
  time?: string;
  channel: ReminderChannel;
  /** Days a reminder was sent, and days the member opened Today's Word. Kept short. */
  sentDays: string[];
  openedDays: string[];
  /** The one time the member was asked about a different time. */
  askedOn?: string;
  /** Counting starts again from here after the member picks a new time. */
  restartedOn?: string;
  stopped?: boolean;
}

export const REMINDERS_OFF: ReminderPrefs = { channel: 'push', sentDays: [], openedDays: [] };

/** Reminders sent in a row, before today, that the member did not open. */
export function ignoredInRow(p: ReminderPrefs, today: string): number {
  let n = 0;
  // Any day they opened Today's Word ends the run, reminder or not.
  const days = [...new Set([...p.sentDays, ...p.openedDays])].filter((d) => d < today && (!p.restartedOn || d >= p.restartedOn)).sort().reverse();
  for (const d of days) {
    if (p.openedDays.includes(d)) break;
    n++;
  }
  return n;
}

/** After 7 ignored reminders, ask once: "Would you like a different time?" */
export function needsTimeQuestion(p: ReminderPrefs, today: string): boolean {
  return !!p.time && !p.stopped && !p.askedOn && ignoredInRow(p, today) >= IGNORED_DAYS_BEFORE_ASKING;
}

/** At most one a day, only after the chosen time, never once they have opened today, and silent once ignored for a week. */
export function shouldRemind(p: ReminderPrefs, today: string, nowHHMM: string): boolean {
  if (!p.time || p.stopped || nowHHMM < p.time) return false;
  if (p.sentDays.includes(today) || p.openedDays.includes(today)) return false;
  // Ignored for a week: wait for the member's answer. Already asked once: stop.
  return ignoredInRow(p, today) < IGNORED_DAYS_BEFORE_ASKING;
}

const keep = (days: string[], day: string) => [...new Set([...days, day])].sort().slice(-30);

export function recordSent(p: ReminderPrefs, today: string): ReminderPrefs {
  return { ...p, sentDays: keep(p.sentDays, today) };
}

export function recordOpened(p: ReminderPrefs, today: string): ReminderPrefs {
  return p.openedDays.includes(today) ? p : { ...p, openedDays: keep(p.openedDays, today) };
}

/** A new time starts counting again; "No, stop" switches reminders off. Either way, the question is never asked again. */
export function answerTimeQuestion(p: ReminderPrefs, newTime: string | null, today: string): ReminderPrefs {
  return newTime ? { ...p, time: newTime, askedOn: today, restartedOn: today } : { ...p, askedOn: today, stopped: true };
}

/** Choosing a time (or switching off) by hand starts fresh. A chosen time may sit inside quiet hours. */
export function chooseReminder(p: ReminderPrefs, time: string | undefined, channel: ReminderChannel, today: string): ReminderPrefs {
  return { ...p, time, channel, stopped: false, restartedOn: today };
}

/* ---------------- Journal (W7) ---------------- */

export interface JournalEntry {
  id: string;
  at: string;
  updatedAt: string;
  text: string;
  /** What the entry is about: a devotional, a verse, or just a date. */
  link?: { kind: 'devotional' | 'verse' | 'date'; ref: string; label: string };
}

export function searchJournal(entries: JournalEntry[], q: string): JournalEntry[] {
  const s = q.trim().toLowerCase();
  const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at));
  return s ? sorted.filter((e) => e.text.toLowerCase().includes(s) || e.link?.label.toLowerCase().includes(s)) : sorted;
}

/** "Download my entries": plain text the member keeps. */
export function journalText(entries: JournalEntry[]): string {
  return searchJournal(entries, '')
    .map((e) => `${e.at.slice(0, 10)}${e.link ? ` · ${e.link.label}` : ''}\n${e.text}`)
    .join('\n\n---\n\n');
}
