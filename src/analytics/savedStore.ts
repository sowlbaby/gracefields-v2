import { useCallback, useSyncExternalStore } from 'react';
import { accessOf, isLive, userOf, WithAccess } from '../settings/access';
import { scopeName } from '../settings/branches';
import { BranchId, DemoUser } from '../settings/types';
import { buildViewer, Viewer } from './access';
import { ReportSpec, TOPIC_MAP } from './builder';
import { REPORT_MAP } from './reports';

/**
 * Reports people build (R4) and report schedules (R5). Shared by everyone who signs in on this
 * browser, so one person can share a report or schedule it for others.
 * SERVER: store these with the reports API; run schedules on the server at their time, check each
 * recipient's access at send time, and write every delivery to the audit log.
 */

export interface SavedReport {
  id: string;
  name: string;
  spec: ReportSpec;
  ownerId: string;
  ownerName: string;
  /** Role ids it is shared with; empty means private. */
  share: string[];
  createdAt: string;
  updatedAt: string;
}

export type Channel = 'email' | 'sms' | 'whatsapp' | 'in-app';
export const CHANNEL_LABEL: Record<Channel, string> = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp', 'in-app': 'In the app' };

export interface Schedule {
  id: string;
  /** 'std:<report id>' or 'custom:<saved report id>'. */
  report: string;
  title: string;
  branch: 'all' | BranchId;
  frequency: 'weekly' | 'monthly' | 'quarterly';
  /** Weekday 0 (Sunday) to 6 for weekly; day of the month 1 to 28 otherwise. */
  day: number;
  time: string;
  recipients: string[];
  channels: Channel[];
  createdBy: string;
  createdAt: string;
  active: boolean;
  /** Recipients whose access ended: never sent to again. */
  stopped: string[];
  lastRun?: string;
}

export type DeliveryStatus = 'Sent' | 'No access' | 'Failed' | 'Stopped';

export interface Delivery {
  id: string;
  scheduleId: string;
  title: string;
  at: string;
  recipientId: string;
  recipientName: string;
  channel: Channel;
  status: DeliveryStatus;
  /** Why it failed or was skipped, or what the person will see. */
  detail: string;
  /** Exactly what was sent: a title and a link, never figures or names. */
  message: string;
}

export interface SavedStore {
  reports: SavedReport[];
  schedules: Schedule[];
  deliveries: Delivery[];
}

export const EMPTY_SAVED: SavedStore = { reports: [], schedules: [], deliveries: [] };

let seq = 0;
const uid = (p: string, now: string) => `${p}-${now.replace(/\D/g, '').slice(0, 14)}-${(++seq).toString(36)}`;

/* ---------------- saved reports ---------------- */

const liveRoles = (u: DemoUser) => u.assignments.filter((a) => isLive(a)).map((a) => a.roleId);

/** The owner, or anyone holding a role it is shared with. What they see inside is their own access. */
export function canOpenSaved(state: WithAccess, viewer: Viewer, r: SavedReport): boolean {
  const t = TOPIC_MAP[r.spec.topic];
  if (!t || !viewer.tabs[t.tab]) return false;
  if (r.ownerId === viewer.userId) return true;
  const u = userOf(state, viewer.userId);
  return !!u && liveRoles(u).some((id) => r.share.includes(id));
}

export type Result = { ok: true; store: SavedStore; id: string } | { ok: false; error: string };

export function saveReport(store: SavedStore, args: { id?: string; name: string; spec: ReportSpec; share: string[]; viewer: Viewer; now: string }): Result {
  const name = args.name.trim();
  if (!name) return { ok: false, error: 'Give the report a name.' };
  const existing = args.id ? store.reports.find((r) => r.id === args.id) : undefined;
  if (existing && existing.ownerId !== args.viewer.userId) return { ok: false, error: 'Only the person who made this report can change it. Save a copy instead.' };
  if (store.reports.some((r) => r.ownerId === args.viewer.userId && r.name.toLowerCase() === name.toLowerCase() && r.id !== existing?.id)) return { ok: false, error: 'You already have a report with this name.' };
  const id = existing?.id ?? uid('cr', args.now);
  const rec: SavedReport = { id, name, spec: args.spec, ownerId: args.viewer.userId, ownerName: args.viewer.name, share: args.share, createdAt: existing?.createdAt ?? args.now, updatedAt: args.now };
  return { ok: true, id, store: { ...store, reports: existing ? store.reports.map((r) => (r.id === id ? rec : r)) : [rec, ...store.reports] } };
}

export function deleteReport(store: SavedStore, id: string, viewer: Viewer): Result {
  const r = store.reports.find((x) => x.id === id);
  if (!r || r.ownerId !== viewer.userId) return { ok: false, error: 'Only the person who made this report can delete it.' };
  // Schedules that sent it stop too.
  return { ok: true, id, store: { ...store, reports: store.reports.filter((x) => x.id !== id), schedules: store.schedules.map((s) => (s.report === `custom:${id}` ? { ...s, active: false } : s)) } };
}

/* ---------------- schedules ---------------- */

/** Sample contact details: the demo users have none on file. One person has no phone number. */
export function contactOf(u: DemoUser): { email?: string; phone?: string } {
  if (u.contact) return u.contact.includes('@') ? { email: u.contact } : { phone: u.contact };
  const parts = u.name.replace(/^(Rev\.|Mrs\.|Mr\.|Bro\.|Dr\.|Pastor)\s+/, '').toLowerCase().split(/\s+/);
  const email = `${parts[0]}.${parts[parts.length - 1]}@gracefields.org`.replace(/[^a-z.@]/g, '');
  let h = 0;
  for (const c of u.id) h = (h * 31 + c.charCodeAt(0)) % 10000000;
  return { email, phone: u.id === 'u-darko' ? undefined : `+233 24 ${String(h).padStart(7, '0').replace(/(\d{3})(\d{4})/, '$1 $2')}` };
}

export function reportTitle(state: WithAccess, store: SavedStore, key: string): string | null {
  const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'std') return REPORT_MAP[id]?.title ?? null;
  return store.reports.find((r) => r.id === id)?.name ?? null;
}

/** Can this person open the scheduled report for the scheduled branch, today? */
function accessFor(state: WithAccess, store: SavedStore, s: Schedule, u: DemoUser): { ok: true; scope: string } | { ok: false; why: string } {
  const v = buildViewer(state, u);
  const [kind, id] = [s.report.slice(0, s.report.indexOf(':')), s.report.slice(s.report.indexOf(':') + 1)];
  if (kind === 'std') {
    const def = REPORT_MAP[id];
    if (!def || !v.tabs[def.tab]) return { ok: false, why: 'This report is not open to their role.' };
  } else {
    const r = store.reports.find((x) => x.id === id);
    if (!r) return { ok: false, why: 'The report was deleted.' };
    if (!canOpenSaved(state, v, r)) return { ok: false, why: 'The report is not shared with their role.' };
  }
  const branches = s.branch === 'all' ? v.branches : v.branches.filter((b) => b === s.branch);
  if (!branches.length) return { ok: false, why: `They cannot see ${s.branch === 'all' ? 'any branch' : scopeName(s.branch)}.` };
  return { ok: true, scope: s.branch === 'all' && v.churchWide ? 'All branches' : branches.length === 1 ? `${scopeName(branches[0])} only` : `${branches.length} branches` };
}

export function scheduleProblems(s: Pick<Schedule, 'recipients' | 'channels' | 'time' | 'day' | 'frequency'>): string[] {
  const out: string[] = [];
  if (!s.recipients.length) out.push('Choose at least one person to send it to.');
  if (!s.channels.length) out.push('Choose how to send it.');
  if (!/^\d{2}:\d{2}$/.test(s.time)) out.push('Choose a time.');
  if (s.frequency !== 'weekly' && (s.day < 1 || s.day > 28)) out.push('Choose a day from 1 to 28, so every month has it.');
  return out;
}

export function saveSchedule(store: SavedStore, s: Omit<Schedule, 'id' | 'stopped' | 'createdAt'> & { id?: string }, now: string): Result {
  const p = scheduleProblems(s);
  if (p.length) return { ok: false, error: p[0] };
  const existing = s.id ? store.schedules.find((x) => x.id === s.id) : undefined;
  const id = existing?.id ?? uid('sc', now);
  const rec: Schedule = { ...s, id, stopped: existing?.stopped.filter((x) => s.recipients.includes(x)) ?? [], createdAt: existing?.createdAt ?? now };
  return { ok: true, id, store: { ...store, schedules: existing ? store.schedules.map((x) => (x.id === id ? rec : x)) : [rec, ...store.schedules] } };
}

const pad = (n: number) => String(n).padStart(2, '0');
const DAY = 86400000;

/** The next send after `now` (ISO timestamp, Africa/Accra is UTC). */
export function nextRun(s: Pick<Schedule, 'frequency' | 'day' | 'time'>, now: string): string {
  const t = Date.parse(now);
  const [hh, mm] = s.time.split(':').map(Number);
  const d = new Date(t);
  if (s.frequency === 'weekly') {
    for (let k = 0; k <= 7; k++) {
      const c = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + k, hh, mm));
      if (c.getUTCDay() === s.day && c.getTime() > t) return c.toISOString().slice(0, 16) + ':00Z';
    }
  }
  const step = s.frequency === 'monthly' ? 1 : 3;
  for (let k = 0; k < 15; k++) {
    const c = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, s.day, hh, mm));
    if (s.frequency === 'quarterly' && c.getUTCMonth() % step !== 0) continue;
    if (c.getTime() > t) return `${c.getUTCFullYear()}-${pad(c.getUTCMonth() + 1)}-${pad(c.getUTCDate())}T${pad(hh)}:${pad(mm)}:00Z`;
  }
  return new Date(t + DAY).toISOString();
}

/** One send: every recipient is checked again, and each gets a link, never the figures. */
export function runSchedule(store: SavedStore, args: { id: string; state: WithAccess; now: string; church: string; link: string }): Result {
  const s = store.schedules.find((x) => x.id === args.id);
  if (!s) return { ok: false, error: 'This schedule no longer exists.' };
  const title = reportTitle(args.state, store, s.report);
  if (!title) return { ok: false, error: 'The report was deleted, so the schedule cannot send.' };
  const out: Delivery[] = [];
  const stopped = [...s.stopped];
  for (const rid of s.recipients) {
    if (stopped.includes(rid)) continue;
    const u = userOf(args.state, rid);
    const base = { scheduleId: s.id, title, at: args.now, recipientId: rid, recipientName: u?.name ?? rid };
    if (!u || u.status !== 'Active' || !liveRoles(u).length) {
      stopped.push(rid);
      out.push({ ...base, id: uid('dl', args.now), channel: s.channels[0], status: 'Stopped', detail: u?.status === 'Suspended' ? 'Their account is suspended. No more sends to them.' : 'Their access has ended. No more sends to them.', message: '' });
      continue;
    }
    const acc = accessFor(args.state, store, s, u);
    const contact = contactOf(u);
    for (const ch of s.channels) {
      if (!acc.ok) {
        out.push({ ...base, id: uid('dl', args.now), channel: ch, status: 'No access', detail: acc.why, message: '' });
        continue;
      }
      // SMS and WhatsApp carry the title and a link only: no names, figures or giving.
      const message = `${args.church}: ${title} is ready. Sign in to open it: ${args.link}`;
      const missing = ch === 'email' ? !contact.email && 'No email address on file.' : ch === 'sms' || ch === 'whatsapp' ? !contact.phone && 'No phone number on file.' : false;
      out.push(missing ? { ...base, id: uid('dl', args.now), channel: ch, status: 'Failed', detail: missing, message } : { ...base, id: uid('dl', args.now), channel: ch, status: 'Sent', detail: `${ch === 'email' ? contact.email : ch === 'in-app' ? 'Notification' : contact.phone}. They will see ${acc.scope}.`, message });
    }
  }
  return { ok: true, id: s.id, store: { ...store, schedules: store.schedules.map((x) => (x.id === s.id ? { ...x, stopped, lastRun: args.now } : x)), deliveries: [...out, ...store.deliveries].slice(0, 500) } };
}

/** People who could be sent a schedule: active users with a live role. */
export const recipientsFor = (state: WithAccess) => accessOf(state).users.filter((u) => u.status === 'Active' && liveRoles(u).length);

/* ---------------- persistence ---------------- */

const KEY = 'gf_saved_reports';
let cache: SavedStore | null = null;
const listeners = new Set<() => void>();

export function readSaved(): SavedStore {
  if (cache) return cache;
  let s = EMPTY_SAVED;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) s = { ...EMPTY_SAVED, ...JSON.parse(raw) };
  } catch {
    // Private windows and blocked storage: start empty.
  }
  cache = s;
  return s;
}

export function writeSaved(next: SavedStore) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Kept for this visit.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
};

export function useSaved() {
  const store = useSyncExternalStore(subscribe, readSaved, () => EMPTY_SAVED);
  const apply = useCallback((r: Result): string | null => {
    if (!r.ok) return r.error;
    writeSaved(r.store);
    return null;
  }, []);
  return { store, apply };
}
