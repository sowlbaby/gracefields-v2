import { useEffect, useRef, useState } from 'react';
import type { Segment, ServiceOccurrence } from '../data/servicesData';
import { toMin } from '../data/servicesData';
import type { UserRoleId } from '../types';

/*
 * Service timekeeping (docs/service-timekeeping-spec.md). The service manager starts the service,
 * then starts and stops each item of the order of service. Times are the moments Start and Stop were
 * tapped, so the clock is right even if the page was closed in between.
 */

export interface ItemLog {
  /** Each start and stop; an item restarted after a mistaken stop carries on in a new span. */
  spans: { start: number; stop?: number }[];
  comment?: string;
}
export type CommentTone = 'Positive' | 'Concern' | 'Recommendation';
export interface GeneralComment {
  id: string;
  tone: CommentTone;
  text: string;
  by: string;
  at: number;
}
export interface ServiceRun {
  serviceId: string;
  startedAt?: number;
  endedAt?: number;
  items: Record<string, ItemLog>;
  comments: GeneralComment[];
}

/** Within a minute of the plan counts as on time. */
export const ON_TIME_MS = 60_000;
export const TONES: CommentTone[] = ['Positive', 'Concern', 'Recommendation'];

export const emptyRun = (serviceId: string): ServiceRun => ({ serviceId, items: {}, comments: [] });

export const usedMs = (log: ItemLog | undefined, now: number) => (log?.spans ?? []).reduce((n, s) => n + ((s.stop ?? now) - s.start), 0);
export const isRunning = (log: ItemLog | undefined) => !!log?.spans.length && log.spans[log.spans.length - 1].stop === undefined;
export const runningId = (run: ServiceRun) => Object.keys(run.items).find((id) => isRunning(run.items[id])) ?? null;

const stopAll = (items: Record<string, ItemLog>, now: number) =>
  Object.fromEntries(Object.entries(items).map(([id, l]) => [id, isRunning(l) ? { ...l, spans: l.spans.map((s, i) => (i === l.spans.length - 1 ? { ...s, stop: now } : s)) } : l]));

export const startService = (run: ServiceRun, now: number): ServiceRun => (run.startedAt ? run : { ...run, startedAt: now, endedAt: undefined });

/** Starts an item, stopping whichever one is running. Starting an item also starts the service. */
export function startItem(run: ServiceRun, id: string, now: number): ServiceRun {
  const items = stopAll(run.items, now);
  const log = items[id] ?? { spans: [] };
  return { ...startService(run, now), endedAt: undefined, items: { ...items, [id]: { ...log, spans: [...log.spans, { start: now }] } } };
}

export const stopItem = (run: ServiceRun, now: number): ServiceRun => ({ ...run, items: stopAll(run.items, now) });

/** Stops the running item and starts the next one that has not been timed yet. */
export function nextItem(run: ServiceRun, order: Segment[], now: number): ServiceRun {
  const current = runningId(run);
  const from = current ? order.findIndex((o) => o.id === current) + 1 : 0;
  const next = order.slice(from).find((o) => !run.items[o.id]?.spans.length);
  return next ? startItem(run, next.id, now) : stopItem(run, now);
}

export const endService = (run: ServiceRun, now: number): ServiceRun => ({ ...run, items: stopAll(run.items, now), endedAt: run.endedAt ?? now });

/** Clears an item's time after a mistaken tap; its comment stays. */
export const resetItem = (run: ServiceRun, id: string): ServiceRun => ({ ...run, items: { ...run.items, [id]: { spans: [], comment: run.items[id]?.comment } } });

/** Back to before Start service: every time is cleared, comments stay. */
export const resetService = (run: ServiceRun): ServiceRun => ({
  ...run,
  startedAt: undefined,
  endedAt: undefined,
  items: Object.fromEntries(Object.entries(run.items).map(([id, l]) => [id, { spans: [], comment: l.comment }])),
});

/** Services with a log in this browser, plus the sample. */
export function loggedServiceIds(): string[] {
  const all = readAll();
  const ids = Object.keys(all).filter((id) => all[id].startedAt);
  return SAMPLE_SERVICE_ID in all ? ids : [...ids, SAMPLE_SERVICE_ID];
}

export const setItemComment = (run: ServiceRun, id: string, comment: string): ServiceRun => ({
  ...run,
  items: { ...run.items, [id]: { spans: run.items[id]?.spans ?? [], comment: comment.trim() || undefined } },
});

export const addComment = (run: ServiceRun, tone: CommentTone, text: string, by: string, now: number): ServiceRun => ({
  ...run,
  comments: [...run.comments, { id: `c${now}-${run.comments.length}`, tone, text: text.trim(), by, at: now }],
});
export const removeComment = (run: ServiceRun, id: string): ServiceRun => ({ ...run, comments: run.comments.filter((c) => c.id !== id) });

export type VerdictKind = 'On time' | 'Over' | 'Under' | 'Skipped';
/** How an item went against its plan. `diff` is positive when it ran over. */
export function verdict(planMinutes: number, log: ItemLog | undefined, now: number): { kind: VerdictKind; diff: number; used: number } {
  const used = usedMs(log, now);
  if (!log?.spans.length) return { kind: 'Skipped', diff: 0, used };
  const diff = used - planMinutes * 60_000;
  return { kind: Math.abs(diff) <= ON_TIME_MS ? 'On time' : diff > 0 ? 'Over' : 'Under', diff, used };
}

/** 754000 -> "12:34"; an hour or more -> "1:02:34". */
export function fmtClock(ms: number) {
  const t = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
export const fmtDiff = (ms: number) => `${ms >= 0 ? '+' : '−'}${fmtClock(Math.abs(ms))}`;

const minuteOfDay = (at: number) => {
  const d = new Date(at);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};
/** Minutes after a planned "HH:MM" (negative when early), by the time of day. */
export const lateBy = (at: number, planned: string) => Math.round(minuteOfDay(at) - toMin(planned));
const fmtMins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
export const lateText = (mins: number, what: 'Started' | 'Ended') => (Math.abs(mins) <= (what === 'Started' ? 5 : 10) ? `${what} on time` : `${what} ${fmtMins(Math.abs(mins))} ${mins > 0 ? 'late' : 'early'}`);
export const clockTime = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Who may run the clock: the people who prepare and lead the service, for their own branch. */
const KEEPERS: UserRoleId[] = ['service-manager', 'admin', 'head-admin', 'pastor', 'leadership'];
export const canKeepTime = (roleId: UserRoleId, branchOfRole: string | undefined, s: Pick<ServiceOccurrence, 'branch'>) =>
  KEEPERS.includes(roleId) && (!branchOfRole || branchOfRole === s.branch);

export interface ServiceReport {
  plannedStart: string;
  plannedEnd: string;
  startedAt?: number;
  endedAt?: number;
  plannedMs: number;
  actualMs: number;
  rows: { seg: Segment; kind: VerdictKind; used: number; diff: number; comment?: string }[];
  counts: Record<VerdictKind, number>;
  worst: { seg: Segment; diff: number } | null;
  comments: Record<CommentTone, GeneralComment[]>;
}

export function buildReport(s: Pick<ServiceOccurrence, 'start' | 'end' | 'order'>, run: ServiceRun, now: number): ServiceReport {
  const rows = s.order.map((seg) => ({ seg, ...verdict(seg.minutes, run.items[seg.id], now), comment: run.items[seg.id]?.comment }));
  const counts: Record<VerdictKind, number> = { 'On time': 0, Over: 0, Under: 0, Skipped: 0 };
  rows.forEach((r) => counts[r.kind]++);
  const over = rows.filter((r) => r.kind === 'Over').sort((a, b) => b.diff - a.diff)[0];
  return {
    plannedStart: s.start,
    plannedEnd: s.end,
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    plannedMs: s.order.reduce((n, o) => n + o.minutes * 60_000, 0),
    actualMs: run.startedAt ? (run.endedAt ?? now) - run.startedAt : 0,
    rows,
    counts,
    worst: over ? { seg: over.seg, diff: over.diff } : null,
    comments: { Positive: run.comments.filter((c) => c.tone === 'Positive'), Concern: run.comments.filter((c) => c.tone === 'Concern'), Recommendation: run.comments.filter((c) => c.tone === 'Recommendation') },
  };
}

/** Plain text for WhatsApp. */
export function reportText(s: Pick<ServiceOccurrence, 'name' | 'date' | 'branch'>, r: ServiceReport) {
  const lines = [`*Service report: ${s.name}*`, `${s.date} · ${s.branch}`, ''];
  if (r.startedAt) lines.push(`${lateText(lateBy(r.startedAt, r.plannedStart), 'Started')} (${clockTime(r.startedAt)}, planned ${r.plannedStart})`);
  if (r.endedAt) lines.push(`${lateText(lateBy(r.endedAt, r.plannedEnd), 'Ended')} (${clockTime(r.endedAt)}, planned ${r.plannedEnd})`);
  lines.push(`Length ${fmtClock(r.actualMs)} against ${fmtClock(r.plannedMs)} planned`, `${r.counts['On time']} on time · ${r.counts.Over} over · ${r.counts.Under} under${r.counts.Skipped ? ` · ${r.counts.Skipped} not timed` : ''}`, '');
  r.rows.forEach((x) => lines.push(`${x.seg.name}: ${x.kind === 'Skipped' ? 'not timed' : `${fmtClock(x.used)} of ${x.seg.minutes}:00 (${x.kind === 'On time' ? 'on time' : fmtDiff(x.diff)})`}${x.comment ? ` · ${x.comment}` : ''}`));
  const group = (label: string, cs: GeneralComment[]) => cs.length && lines.push('', `*${label}*`, ...cs.map((c) => `• ${c.text}`));
  group('What went well', r.comments.Positive);
  group('Concerns', r.comments.Concern);
  group('Recommendations', r.comments.Recommendation);
  return lines.join('\n');
}

/* ---------------- sample and storage ---------------- */

/** Last Sunday at Ahodwo comes with a finished log so the report can be seen before a live service. */
export const SAMPLE_SERVICE_ID = 'mgs-ahodwo-main-2026-12-20';
/** Minutes over (or under) plan for each item in the sample. */
const SAMPLE_DRIFT: Record<string, number> = { 'Opening prayer': 0.4, Lesson: 1.6, Discussion: -2.5, 'Call to worship': 0.3, 'Praise & worship': 4.5, Prayer: 0.2, 'Scripture reading': -1.5, Announcements: 2.4, Offering: 0.6, Sermon: 11.2, 'Altar call': -4, Benediction: 0.1 };
const SAMPLE_NOTES: Record<string, string> = { 'Praise & worship': 'Extra song added by the worship leader.', Announcements: 'Too many announcements; some could go on the screen.', Sermon: 'Ran over; the altar call was shortened to recover time.', Offering: 'Second offering for the building fund.' };

export function sampleRun(s: Pick<ServiceOccurrence, 'id' | 'date' | 'start' | 'order'>): ServiceRun {
  let at = new Date(`${s.date}T${s.start}:00`).getTime() + 7 * 60_000;
  const run = emptyRun(s.id);
  run.startedAt = at;
  s.order.forEach((seg) => {
    const used = Math.max(60_000, (seg.minutes + (SAMPLE_DRIFT[seg.name] ?? 0)) * 60_000);
    run.items[seg.id] = { spans: [{ start: at, stop: at + used }], comment: SAMPLE_NOTES[seg.name] };
    at += used + 20_000;
  });
  run.endedAt = at;
  run.comments = [
    { id: 'c1', tone: 'Positive', text: 'Ushers seated latecomers quickly and the hall was full by the sermon.', by: 'Branch Admin', at },
    { id: 'c2', tone: 'Concern', text: 'Started 7 minutes late while the sound desk was being set up.', by: 'Branch Admin', at },
    { id: 'c3', tone: 'Recommendation', text: 'Sound check 30 minutes before the start, and agree the sermon length with the preacher on Saturday.', by: 'Branch Admin', at },
  ];
  return run;
}

const KEY = 'gf-service-runs';
const EVENT = 'gf-service-runs-change';

function readAll(): Record<string, ServiceRun> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, ServiceRun>;
  } catch {
    return {};
  }
}

/** The log for one service, kept in this browser (no server yet), and a way to change it. */
export function useServiceRun(s: Pick<ServiceOccurrence, 'id' | 'date' | 'start' | 'order'>): [ServiceRun, (change: (r: ServiceRun) => ServiceRun) => void] {
  const fallback = () => readAll()[s.id] ?? (s.id === SAMPLE_SERVICE_ID ? sampleRun(s) : emptyRun(s.id));
  const [run, setRun] = useState<ServiceRun>(fallback);
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    setRun(fallback());
    const sync = () => setRun(fallback());
    const onStorage = (e: StorageEvent) => e.key === KEY && sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.id]);
  const update = (change: (r: ServiceRun) => ServiceRun) => {
    const next = change(latest.current);
    latest.current = next;
    setRun(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [s.id]: next }));
      window.dispatchEvent(new Event(EVENT));
    } catch {
      // Storage blocked: the log lasts for this visit.
    }
  };
  return [run, update];
}

/** Re-renders every second while something is running, so timers count. */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}
