import { chapterIdOf, parseUserRef } from './canon';
import { countWords, DevotionalItem, hasExternalApproval, MemoryVerseItem, WordMgmtState } from './management';

/**
 * What a member sees on a given day (Daily Word Phase 3). Pure functions, so the rules can be tested:
 * only devotionals a second person approved, never a future day, never an empty page.
 */

/** The day's Word goes live at 4:00 AM Africa/Accra (UTC, no summer time). Before that, members still see yesterday. */
export const PUBLISH_HOUR_UTC = 4;

export function wordToday(now = new Date()): string {
  return new Date(now.getTime() - PUBLISH_HOUR_UTC * 3600_000).toISOString().slice(0, 10);
}

/** Members can open today and earlier days. Future days stay hidden. */
export function canOpenDay(date: string, today: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;
}

function forAudience(d: DevotionalItem, branchId?: string): boolean {
  return d.audience.kind === 'church' || (!!branchId && d.audience.branchId === branchId);
}

/** Scheduled or published for that date, approved by someone other than the writer. */
export function isLiveOn(d: DevotionalItem, date: string, branchId?: string): boolean {
  return (d.status === 'Scheduled' || d.status === 'Published') && d.date === date && hasExternalApproval(d) && forAudience(d, branchId);
}

/** Approved reserve devotionals with no date. */
export function reservePool(state: WordMgmtState): DevotionalItem[] {
  return state.devotionals.filter((d) => d.status === 'Reserve' && !d.date && hasExternalApproval(d));
}

function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export interface DayDevotional {
  item: DevotionalItem;
  /** True when the day was empty and a reserve devotional filled it. */
  reserve: boolean;
}

/**
 * The devotional for a day. A branch devotional shows first where HQ allows one; otherwise the church one.
 * An empty day uses a reserve devotional, the same one for everyone that day. Null only when even the reserve is empty.
 */
export function devotionalFor(state: WordMgmtState, date: string, branchId?: string): DayDevotional | null {
  const live = state.devotionals.filter((d) => isLiveOn(d, date, branchId));
  const pick = live.find((d) => d.audience.kind === 'branch') ?? live[0];
  if (pick) return { item: pick, reserve: false };
  const pool = reservePool(state).sort((a, b) => a.id.localeCompare(b.id));
  if (!pool.length) return null;
  return { item: pool[hashOf(date) % pool.length], reserve: true };
}

/** The memory verse running on that day: the latest approved one that has started, for a week or a day. */
export function memoryVerseFor(state: WordMgmtState, date: string): MemoryVerseItem | null {
  const ready = state.memoryVerses
    .filter((v) => (v.status === 'Approved' || v.status === 'Published') && hasExternalApproval(v) && v.startDate <= date)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return ready[0] ?? null;
}

export type PracticeWay = 'read' | 'listen' | 'fill' | 'letters' | 'arrange' | 'say' | 'review';

/** A weekly verse is practised a new way each day: Mon read, Tue listen, Wed fill, Thu first letters, Fri arrange, Sat say, Sun review. */
export const PRACTICE_BY_WEEKDAY: PracticeWay[] = ['review', 'read', 'listen', 'fill', 'letters', 'arrange', 'say'];

export function practiceWayFor(date: string): PracticeWay {
  return PRACTICE_BY_WEEKDAY[new Date(`${date}T12:00:00Z`).getUTCDay()];
}

export const PRACTICE_LABEL: Record<PracticeWay, string> = {
  read: 'Read it slowly',
  listen: 'Listen to it',
  fill: 'Fill the missing words',
  letters: 'First letters only',
  arrange: 'Put the phrases in order',
  say: 'Say it from memory',
  review: 'Review the week',
};

export interface VerseWord {
  word: string;
  hidden: boolean;
}

/** Every third longer word hidden. The verse itself is never changed, only covered. */
export function blankWords(text: string): VerseWord[] {
  let n = 0;
  return text.split(/\s+/).filter(Boolean).map((word) => {
    const letters = word.replace(/[^\p{L}]/gu, '');
    const hide = letters.length > 3 && ++n % 3 === 0;
    return { word, hidden: hide };
  });
}

/** "The LORD is my shepherd" becomes "T L i m s". Punctuation stays. */
export function firstLetters(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/^([^\p{L}]*)(\p{L})\p{L}*(.*)$/u, '$1$2$3'))
    .join(' ');
}

/** The verse split at its own punctuation, so each phrase reads naturally. */
export function phrasesOf(text: string): string[] {
  const parts = text.match(/[^,;:.!?]+[,;:.!?]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
  if (parts.length > 1) return parts;
  // One long phrase: split into pieces of about four words.
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 4) out.push(words.slice(i, i + 4).join(' '));
  return out;
}

/** A fixed shuffle for the day, never the original order when there is more than one phrase. */
export function shuffledFor(items: string[], seed: string): string[] {
  const out = items.map((x, i) => ({ x, k: hashOf(`${seed}:${i}:${x}`) })).sort((a, b) => a.k - b.k).map((o) => o.x);
  if (items.length > 1 && out.every((x, i) => x === items[i])) out.push(out.shift()!);
  return out;
}

export interface DayReading {
  label: string;
  /** Standard chapter code, e.g. 'PSA.23', or null when the label is not a chapter. */
  chapterId: string | null;
}

export function readingFor(state: WordMgmtState, date: string): DayReading | null {
  const label = state.readingSchedule[date];
  if (!label) return null;
  const ref = parseUserRef(label) ?? parseUserRef(label.replace(/^Psalms\b/i, 'Psalm'));
  return { label, chapterId: ref ? chapterIdOf(ref.bookCode, ref.chapter) : null };
}

/** About 200 words a minute, at least one minute. */
export function readMinutes(text: string): number {
  return Math.max(1, Math.round(countWords(text) / 200));
}

/** Amen shows a total only from 5 people, never names. */
export const AMEN_MIN = 5;
export function amenShown(total: number): number | null {
  return total >= AMEN_MIN ? total : null;
}

/** Sample totals from other members, until the server counts them. */
export function sampleAmenTotal(devotionalId: string): number {
  return devotionalId === 'dev-p2' ? 3 : 6 + (hashOf(devotionalId) % 40);
}
