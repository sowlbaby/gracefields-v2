import { useEffect, useState } from 'react';
import { formatRef, parseStandardRef } from './canon';
import { BUNDLED_CHAPTERS } from './sampleBible';
import { BibleVersionId } from './types';
import type { ReadingPlan } from './plans';

/**
 * Isolated management store for Daily Word (Phase 2).
 * Completely separate from member private data, pastor care journal (src/care/journal.ts),
 * analytics, activity status, absentee lists, and follow-up.
 */
const MGMT_KEY = 'gfc_daily_word_mgmt_v1';

export type DevotionalStatus =
  | 'Draft'
  | 'Needs approval'
  | 'Approved'
  | 'Scheduled'
  | 'Published'
  | 'Returned'
  | 'Reserve'
  | 'Withdrawn';

export type WordLanguage = 'en' | 'tw';

export interface ApprovalDecisionRecord {
  byId: string;
  byName: string;
  at: string;
  decision: 'Approved' | 'Returned';
  note?: string;
}

export interface MediaRights {
  source: string;
  permission: string;
  url?: string;
}

export type WordAudience = { kind: 'church' } | { kind: 'branch'; branchId: string };

export interface DevotionalItem {
  id: string;
  title: string;
  series: string;
  /** Standard passage code, e.g. 'PSA.23.1' or 'PSA.23'. */
  scriptureRef: string;
  scriptureVersion: BibleVersionId;
  /** Verbatim text loaded from approved Bible store — never edited or AI-written. */
  scriptureText: string;
  message: string;
  questions: string[];
  action: string;
  prayer: string;
  writer: string;
  authorId: string;
  language: WordLanguage;
  audience: WordAudience;
  /** Scheduled calendar date (YYYY-MM-DD); undefined when sitting in Draft or Reserve. */
  date?: string;
  audio?: MediaRights;
  picture?: MediaRights;
  /** Mock content: members see "Sample, not church teaching". */
  sample?: boolean;
  status: DevotionalStatus;
  approvals: ApprovalDecisionRecord[];
  /** Taken down after publishing: who, when and why. It stays in the record but is never shown to members. */
  withdrawn?: { by: string; at: string; reason: string };
  createdAt: string;
  updatedAt: string;
}

export type MemoryCadence = 'weekly' | 'daily';

export interface MemoryVerseItem {
  id: string;
  /** Standard passage code, e.g. 'PSA.23.1'. */
  ref: string;
  version: BibleVersionId;
  /** Verbatim text loaded from approved Bible store. */
  text: string;
  startDate: string;
  cadence: MemoryCadence;
  status: 'Draft' | 'Needs approval' | 'Approved' | 'Published';
  authorId: string;
  approvals: ApprovalDecisionRecord[];
  createdAt: string;
}

export interface SpecialDay {
  date: string;
  label: string;
  kind: 'easter' | 'koinonia' | 'fasting' | 'christmas' | 'church';
}

export interface WordMgmtState {
  devotionals: DevotionalItem[];
  memoryVerses: MemoryVerseItem[];
  memoryCadence: MemoryCadence;
  specialDays: SpecialDay[];
  /** Date (YYYY-MM-DD) -> approved reading label (e.g. 'Psalm 23'). */
  readingSchedule: Record<string, string>;
  /** Reading plans. Missing in stores saved before Phase 4; the sample plans fill in. */
  plans?: ReadingPlan[];
}

/** Look up verbatim text from bundled preview chapters for a standard ref (e.g. 'PSA.23.1' or 'PSA.23'). */
export function lookupScriptureText(stdRef: string, version: BibleVersionId = 'KJV'): string {
  const parsed = parseStandardRef(stdRef);
  if (!parsed) return '';
  const chId = `${parsed.bookCode}.${parsed.chapter}`;
  const chapter = BUNDLED_CHAPTERS.find((c) => c.version === version && c.chapterId === chId);
  if (!chapter) return '';
  if (parsed.verse) {
    return chapter.verses.find((v) => v.verse === parsed.verse)?.text ?? '';
  }
  return chapter.verses.map((v) => `${v.verse} ${v.text}`).join(' ');
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function isMessageLengthInRange(text: string): boolean {
  const n = countWords(text);
  return n >= 200 && n <= 350;
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Only devotionals that have been explicitly approved by a reviewer OTHER than the author
 * may be scheduled/published.
 */
export function hasExternalApproval(item: { authorId: string; approvals: ApprovalDecisionRecord[] }): boolean {
  return item.approvals.some((a) => a.decision === 'Approved' && a.byId !== item.authorId);
}

export function canPublishDevotional(d: DevotionalItem): boolean {
  return (d.status === 'Approved' || d.status === 'Scheduled' || d.status === 'Published') && hasExternalApproval(d);
}

export function validateDevotionalForSubmit(d: DevotionalItem): string | null {
  if (!d.title.trim()) return 'Add a title for the devotional.';
  if (!parseStandardRef(d.scriptureRef)) return 'Choose a valid standard scripture reference (for example PSA.23.1).';
  if (!d.message.trim()) return 'Write the devotional message before sending for approval.';
  if (!d.prayer.trim()) return 'Include a short closing prayer.';
  if (!d.writer.trim()) return 'Record the writer name.';
  if (d.audio && (!d.audio.source.trim() || !d.audio.permission.trim())) {
    return 'Record both the source and permission for attached audio.';
  }
  if (d.picture && (!d.picture.source.trim() || !d.picture.permission.trim())) {
    return 'Record both the source and permission for attached pictures.';
  }
  return null;
}

export function submitDevotionalForApproval(d: DevotionalItem, now = new Date().toISOString()): { ok: true; item: DevotionalItem } | { ok: false; error: string } {
  const err = validateDevotionalForSubmit(d);
  if (err) return { ok: false, error: err };
  return {
    ok: true,
    item: { ...d, status: 'Needs approval', updatedAt: now },
  };
}

export function decideDevotional(
  d: DevotionalItem,
  reviewerId: string,
  reviewerName: string,
  decision: 'Approved' | 'Returned',
  note?: string,
  now = new Date().toISOString(),
): { ok: true; item: DevotionalItem } | { ok: false; error: string } {
  if (reviewerId === d.authorId) {
    return { ok: false, error: 'You cannot approve your own devotional. Another pastor or reviewer must review it.' };
  }
  if (decision === 'Returned' && !note?.trim()) {
    return { ok: false, error: 'Add a short note explaining what needs to be changed.' };
  }
  const nextApprovals: ApprovalDecisionRecord[] = [
    ...d.approvals,
    { byId: reviewerId, byName: reviewerName, at: now, decision, note: note?.trim() || undefined },
  ];
  const nextStatus: DevotionalStatus =
    decision === 'Returned' ? 'Returned' : d.date ? 'Scheduled' : 'Approved';
  return {
    ok: true,
    item: { ...d, status: nextStatus, approvals: nextApprovals, updatedAt: now },
  };
}

export function decideMemoryVerse(
  v: MemoryVerseItem,
  reviewerId: string,
  reviewerName: string,
  decision: 'Approved' | 'Returned',
  note?: string,
  now = new Date().toISOString(),
): { ok: true; item: MemoryVerseItem } | { ok: false; error: string } {
  if (reviewerId === v.authorId) {
    return { ok: false, error: 'You cannot approve your own memory verse submission.' };
  }
  if (decision === 'Returned' && !note?.trim()) {
    return { ok: false, error: 'Add a short note explaining what needs to be changed.' };
  }
  return {
    ok: true,
    item: {
      ...v,
      status: decision === 'Approved' ? 'Approved' : 'Draft',
      approvals: [...v.approvals, { byId: reviewerId, byName: reviewerName, at: now, decision, note: note?.trim() || undefined }],
    },
  };
}

/** Part 8 check 9: take a devotional down. Members stop seeing it at once on this device and within a minute elsewhere. */
export function withdrawDevotional(d: DevotionalItem, by: string, reason: string, now = new Date().toISOString()): { ok: true; item: DevotionalItem } | { ok: false; error: string } {
  if (!reason.trim()) return { ok: false, error: 'Say why it is being withdrawn.' };
  if (d.status === 'Withdrawn') return { ok: false, error: 'It is already withdrawn.' };
  return { ok: true, item: { ...d, status: 'Withdrawn', withdrawn: { by, at: now, reason: reason.trim() }, updatedAt: now } };
}

export function moveDevotionalDate(d: DevotionalItem, newDate: string, now = new Date().toISOString()): DevotionalItem {
  const nextStatus: DevotionalStatus =
    d.status === 'Reserve' && hasExternalApproval(d)
      ? 'Scheduled'
      : d.status === 'Approved' && newDate
        ? 'Scheduled'
        : d.status;
  return { ...d, date: newDate, status: nextStatus, updatedAt: now };
}

export function fillDateFromReserve(state: WordMgmtState, targetDate: string, now = new Date().toISOString()): { ok: true; state: WordMgmtState; placed: DevotionalItem } | { ok: false; error: string } {
  const already = state.devotionals.some((d) => d.date === targetDate && d.status !== 'Returned');
  if (already) return { ok: false, error: `${targetDate} already has a devotional assigned.` };
  const candidate = state.devotionals.find((d) => d.status === 'Reserve' && hasExternalApproval(d));
  if (!candidate) return { ok: false, error: 'No approved reserve devotionals are available.' };
  const placed = moveDevotionalDate(candidate, targetDate, now);
  return {
    ok: true,
    placed,
    state: {
      ...state,
      devotionals: state.devotionals.map((d) => (d.id === candidate.id ? placed : d)),
    },
  };
}

/**
 * Reuses a past devotional onto a future date as a Draft that MUST go through approval again.
 * Never auto-publishes.
 */
export function cloneFromLastYearAsDraft(source: DevotionalItem, targetDate: string, authorId: string, now = new Date().toISOString()): DevotionalItem {
  return {
    ...source,
    id: `dev-copy-${Date.parse(now)}-${Math.random().toString(36).slice(2, 6)}`,
    date: targetDate,
    status: 'Draft',
    authorId,
    approvals: [],
    createdAt: now,
    updatedAt: now,
  };
}

export interface DayCalendarMarks {
  date: string;
  devotional?: DevotionalItem;
  devotionalLabel: string;
  devotionalReady: boolean;
  verse?: MemoryVerseItem;
  verseLabel: string;
  verseReady: boolean;
  readingLabel: string;
  readingReady: boolean;
  special?: SpecialDay;
  allReady: boolean;
}

export function getCalendarDayMarks(state: WordMgmtState, date: string): DayCalendarMarks {
  const devotional = state.devotionals.find((d) => d.date === date);
  const devotionalReady = Boolean(devotional && canPublishDevotional(devotional));
  const devotionalLabel = devotional
    ? devotionalReady
      ? 'Ready'
      : devotional.status
    : 'Empty';

  const verse = state.memoryVerses.find((mv) =>
    mv.cadence === 'weekly'
      ? date >= mv.startDate && date <= addDaysIso(mv.startDate, 6)
      : mv.startDate === date,
  );
  const verseReady = Boolean(verse && (verse.status === 'Approved' || verse.status === 'Published') && hasExternalApproval(verse));
  const verseLabel = verse ? (verseReady ? 'Ready' : verse.status) : 'Empty';

  const reading = state.readingSchedule[date];
  const readingReady = Boolean(reading);
  const readingLabel = reading ? 'Ready' : 'Empty';

  const special = state.specialDays.find((s) => s.date === date);

  return {
    date,
    devotional,
    devotionalLabel,
    devotionalReady,
    verse,
    verseLabel,
    verseReady,
    readingLabel,
    readingReady,
    special,
    allReady: devotionalReady && verseReady && readingReady,
  };
}

/** Counts consecutive upcoming days (starting today) that are ready for publication. */
export function countDaysReadyAhead(state: WordMgmtState, fromIso = todayIso(), maxCheck = 60): number {
  let count = 0;
  for (let i = 0; i < maxCheck; i++) {
    const marks = getCalendarDayMarks(state, addDaysIso(fromIso, i));
    if (marks.devotionalReady) count++;
    else break;
  }
  return count;
}

function buildSeedState(): WordMgmtState {
  const today = todayIso();
  const approvedAt = new Date().toISOString();
  const sampleMessage = [
    'When life feels rushed and noisy, it is easy to assume that peace depends on fixing every problem around us first. Yet the shepherd psalm begins with a calm declaration before mentioning any pasture or valley: the Lord is my shepherd. Peace begins with who walks ahead of us, not with the absence of pressure.',
    'Notice that the psalm uses gentle verbs. He makes us lie down. He leads us beside still waters. He restores our soul. God does not drive His flock with harsh impatience. When we pause each morning to listen to His Word, we are simply letting the Good Shepherd set the pace for our work, our homes, and our decisions.',
    'Even when the day brings difficult conversations, uncertainty at work, or quiet grief inside the family, we are not left alone. The shepherd’s rod protects and His staff guides. That means God is close enough to steady you and strong enough to guard you.',
    'Today, take one quiet moment before checking messages or rushing into tasks. Thank the Lord for being your shepherd, and ask Him to lead one specific choice you face today in stillness and trust.',
  ].join('\n\n');

  const sampleDev = (
    id: string,
    title: string,
    series: string,
    ref: string,
    offsetDays: number | undefined,
    status: DevotionalStatus,
    writer: string,
    authorId: string,
    approvedBy?: { id: string; name: string },
  ): DevotionalItem => ({
    id,
    title,
    series,
    scriptureRef: ref,
    scriptureVersion: 'KJV',
    scriptureText: lookupScriptureText(ref, 'KJV') || formatRef(ref),
    message: sampleMessage,
    questions: [
      'Where do you feel hurried today, and what would it look like to let God set your pace?',
      'Which promise in this passage brings you the deepest calm right now?',
    ],
    action: 'Pause for five quiet minutes at midday and read today’s verse aloud slowly.',
    prayer: 'Lord, You are my shepherd. Steady my heart today, restore my soul, and lead me in paths of righteousness for Your name’s sake. Amen.',
    writer,
    authorId,
    language: 'en',
    audience: { kind: 'church' },
    date: offsetDays !== undefined ? addDaysIso(today, offsetDays) : undefined,
    status,
    approvals: approvedBy
      ? [{ byId: approvedBy.id, byName: approvedBy.name, at: approvedAt, decision: 'Approved' }]
      : [],
    sample: true,
    createdAt: approvedAt,
    updatedAt: approvedAt,
  });

  const readingSchedule: Record<string, string> = {};
  const readings = ['Psalms 23', 'Psalms 1', 'Psalms 100', 'Psalms 117', 'Psalms 121', 'Psalms 150', '1 Corinthians 13'];
  for (let i = -7; i < 21; i++) {
    readingSchedule[addDaysIso(today, i)] = readings[(i + 7) % readings.length];
  }

  return {
    memoryCadence: 'weekly',
    devotionals: [
      // Earlier days, so members can step back through the week.
      sampleDev('dev-p6', 'A Song for Every Breath', 'Songs of Praise', 'PSA.150.6', -6, 'Published', 'Pastor Grace Osei', 'u-osei', { id: 'u-mensah', name: 'Rev. Daniel Mensah' }),
      sampleDev('dev-p5', 'Love Is Patient', 'The Way of Love', '1CO.13.4', -5, 'Published', 'Rev. Daniel Mensah', 'u-mensah', { id: 'u-go', name: 'Rev. Kwaku Boateng' }),
      sampleDev('dev-p4', 'The Lord Keeps You', 'Walking with the Shepherd', 'PSA.121.8', -4, 'Published', 'Mrs. Joyce Badu', 'u-badu', { id: 'u-mensah', name: 'Rev. Daniel Mensah' }),
      sampleDev('dev-p3', 'His Mercy Is Everlasting', 'Songs of Praise', 'PSA.100.5', -3, 'Published', 'Pastor Grace Osei', 'u-osei', { id: 'u-mensah', name: 'Rev. Daniel Mensah' }),
      sampleDev('dev-p2', 'Great Is His Kindness', 'Songs of Praise', 'PSA.117.1', -2, 'Published', 'Mrs. Joyce Badu', 'u-badu', { id: 'u-go', name: 'Rev. Kwaku Boateng' }),
      sampleDev('dev-p1', 'The Way of the Righteous', 'Walking with the Shepherd', 'PSA.1.6', -1, 'Published', 'Rev. Daniel Mensah', 'u-mensah', { id: 'u-go', name: 'Rev. Kwaku Boateng' }),
      sampleDev('dev-1', 'Guided Beside Still Waters', 'Walking with the Shepherd', 'PSA.23.1', 0, 'Scheduled', 'Rev. Daniel Mensah', 'u-mensah', { id: 'u-go', name: 'Rev. Kwaku Boateng' }),
      sampleDev('dev-2', 'Planted by Living Streams', 'Walking with the Shepherd', 'PSA.1.3', 1, 'Scheduled', 'Mrs. Joyce Badu', 'u-badu', { id: 'u-mensah', name: 'Rev. Daniel Mensah' }),
      sampleDev('dev-3', 'Help That Never Sleeps', 'Walking with the Shepherd', 'PSA.121.2', 2, 'Scheduled', 'Pastor Grace Osei', 'u-osei', { id: 'u-mensah', name: 'Rev. Daniel Mensah' }),
      sampleDev('dev-4', 'Entering with Thanksgiving', 'Walking with the Shepherd', 'PSA.100.4', 3, 'Needs approval', 'Mrs. Joyce Badu', 'u-badu'),
      sampleDev('dev-5', 'Love That Endures', 'The Way of Love', '1CO.13.4', 4, 'Draft', 'Rev. Daniel Mensah', 'u-mensah'),
      sampleDev('dev-res-1', 'Praise in Every Season', 'Reserve Bank', 'PSA.150.6', undefined, 'Reserve', 'Pastor Grace Osei', 'u-osei', { id: 'u-mensah', name: 'Rev. Daniel Mensah' }),
      sampleDev('dev-res-2', 'Faithful Love Forever', 'Reserve Bank', 'PSA.117.2', undefined, 'Reserve', 'Mrs. Joyce Badu', 'u-badu', { id: 'u-go', name: 'Rev. Kwaku Boateng' }),
    ],
    memoryVerses: [
      {
        id: 'mv-1',
        ref: 'PSA.23.1',
        version: 'KJV',
        text: lookupScriptureText('PSA.23.1', 'KJV'),
        startDate: today,
        cadence: 'weekly',
        status: 'Approved',
        authorId: 'u-badu',
        approvals: [{ byId: 'u-mensah', byName: 'Rev. Daniel Mensah', at: approvedAt, decision: 'Approved' }],
        createdAt: approvedAt,
      },
      {
        id: 'mv-2',
        ref: 'PSA.121.2',
        version: 'KJV',
        text: lookupScriptureText('PSA.121.2', 'KJV'),
        startDate: addDaysIso(today, 7),
        cadence: 'weekly',
        status: 'Needs approval',
        authorId: 'u-mensah',
        approvals: [],
        createdAt: approvedAt,
      },
    ],
    specialDays: [
      { date: addDaysIso(today, 5), label: 'Fasting & Prayer', kind: 'fasting' },
      { date: addDaysIso(today, 12), label: 'Koinonia Night', kind: 'koinonia' },
      { date: `${today.slice(0, 4)}-12-25`, label: 'Christmas Day', kind: 'christmas' },
      { date: '2027-03-28', label: 'Easter Sunday', kind: 'easter' },
    ],
    readingSchedule,
  };
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export function getWordMgmtState(): WordMgmtState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return buildSeedState();
    const raw = window.localStorage.getItem(MGMT_KEY);
    if (!raw) return buildSeedState();
    return JSON.parse(raw) as WordMgmtState;
  } catch {
    return buildSeedState();
  }
}

export function saveWordMgmtState(next: WordMgmtState): WordMgmtState {
  try {
    window.localStorage.setItem(MGMT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  notify();
  return next;
}

/** Open pages check for changes at least this often, so a withdrawn devotional disappears within a minute. */
export const REFRESH_MS = 60_000;

export function useWordMgmt() {
  const [state, setState] = useState<WordMgmtState>(() => getWordMgmtState());

  useEffect(() => {
    const sync = () => setState(getWordMgmtState());
    listeners.add(sync);
    // Other tabs on this device at once; everywhere else on the next check. SERVER: fetch the published days here.
    window.addEventListener('storage', sync);
    const timer = window.setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') sync();
    }, REFRESH_MS);
    return () => {
      listeners.delete(sync);
      window.removeEventListener('storage', sync);
      window.clearInterval(timer);
    };
  }, []);

  const update = (fn: (cur: WordMgmtState) => WordMgmtState) => {
    saveWordMgmtState(fn(getWordMgmtState()));
  };

  return { state, update };
}
