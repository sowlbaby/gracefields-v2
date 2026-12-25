import type { PeriodId } from '../analytics/filters';
import type { ReportDef, ReportDoc } from '../analytics/reports';
import { isLive } from '../settings/access';
import { scopeName } from '../settings/branches';
import { BranchId, DemoUser } from '../settings/types';
import { Directory } from './directory';
import { misspelling, validEmail } from './email';

/**
 * Sending reports by email (comms spec Part 6). This replaces the share rules in the analytics
 * instructions. Every recipient's copy is built with their own access, so one report sent to
 * nine pastors gives each only their own branch.
 * SERVER: build each copy on the server, sign link tokens, and send through the email provider.
 */

export type Level = 'Internal' | 'Confidential' | 'Restricted';
export type Method = 'attach' | 'link' | 'attach-password';
export type Format = 'pdf' | 'xlsx' | 'both';

export const LEVEL_HOW: Record<Level, string> = {
  Internal: 'The document is attached.',
  Confidential: 'A secure link is sent. It opens only after sign in.',
  Restricted: 'Never sent by email. People open it in the app.',
};
export const METHOD_LABEL: Record<Method, string> = { attach: 'Attached', link: 'Secure link', 'attach-password': 'Attached with a code sent by SMS' };

/** Individual giving, prayer, pastoral, welfare, safeguarding and children's records never leave the app. */
const RESTRICTED = new Set(['tithe-summary']);
/** Lists with names or contacts, and finance totals. */
const CONFIDENTIAL = new Set(['birthdays', 'transfers', 'new-members', 'not-in-group', 'bible-study', 'stalled', 'vacancies', 'users-access']);

export function levelOf(def: ReportDef): Level {
  if (def.need === 'individual-giving' || RESTRICTED.has(def.id)) return 'Restricted';
  if (def.confidentiality === 'Restricted' || CONFIDENTIAL.has(def.id) || def.tab === 'finance') return 'Confidential';
  return 'Internal';
}

export type RecipientInput = { kind: 'user'; userId: string } | { kind: 'email'; email: string };

export interface ExternalRecipient {
  id: string;
  name: string;
  email: string;
  phone?: string;
  purpose: string;
  until: string;
  reports: string[];
  status: 'Approved' | 'Needs approval' | 'Rejected';
  requestedBy: string;
  approvedBy?: string;
}

export interface SecureLink {
  id: string;
  token: string;
  deliveryId: string;
  reportId: string;
  version: number;
  userId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  revokedWhy?: string;
  opens: string[];
}

export interface ReportDelivery {
  id: string;
  batchId: string;
  reportId: string;
  title: string;
  version: number;
  periodLabel: string;
  branchLabel: string;
  recipientName: string;
  userId?: string;
  email: string;
  method: Method;
  format: Format;
  fileNames: string[];
  subject: string;
  at: string;
  status: 'Delivered' | 'Failed';
  attempts: number;
  reason?: string;
  linkId?: string;
  openedAt?: string;
  downloadedAt?: string;
  senderId: string;
  senderName: string;
  scheduleId?: string;
  correctionOf?: string;
  /** Why the file was attached instead of linked. */
  attachReason?: string;
  test: boolean;
}

export type Audience = 'resident-pastors' | 'group-leaders' | 'finance-leads' | 'gem' | 'leadership';

export interface Schedule {
  id: string;
  name: string;
  reportId: string;
  when: string;
  to: string;
  audience: Audience;
  period: PeriodId;
  ownerId: string;
  on: boolean;
  /** Only a "ready" notice with a link, never the list itself. */
  linkOnly?: boolean;
  lastRun?: string;
  /** Data was missing at the last run: the owner chooses to send anyway or wait. */
  waiting?: string;
  stopped?: string;
  /** A one off send set for later. */
  once?: { input: SendInput; at: string };
}

export interface Alert {
  id: string;
  at: string;
  toUserId: string;
  text: string;
}

export interface DeliveryStore {
  deliveries: ReportDelivery[];
  links: SecureLink[];
  external: ExternalRecipient[];
  schedules: Schedule[];
  alerts: Alert[];
}

export const SUGGESTED_SCHEDULES: Schedule[] = [
  { id: 'sch-monday', name: 'Monday branch summary', reportId: 'monday-summary', when: 'Every Monday, 7:00 AM', to: 'Each Resident Pastor', audience: 'resident-pastors', period: 'last-week', ownerId: 'u-badu', on: true },
  { id: 'sch-absentees', name: 'Absentee list ready', reportId: 'absentees', when: 'Every Monday, 8:00 AM', to: 'Group leaders, link only', audience: 'group-leaders', period: 'last-week', ownerId: 'u-badu', on: true, linkOnly: true },
  { id: 'sch-late-finance', name: 'Late finance reports', reportId: 'reconciliation', when: 'Every Tuesday, 8:00 AM', to: 'Head of Administration and Church Treasurer', audience: 'finance-leads', period: 'last-month', ownerId: 'u-badu', on: true },
  { id: 'sch-monthly', name: 'Monthly branch report', reportId: 'monthly-branch', when: 'Day 3 of each month, 8:00 AM', to: 'Each Resident Pastor', audience: 'resident-pastors', period: 'last-month', ownerId: 'u-badu', on: true },
  { id: 'sch-gem', name: 'Consolidated finance report', reportId: 'branch-finance', when: 'After the month is approved', to: 'GEM oversight accountant (outside address)', audience: 'gem', period: 'last-month', ownerId: 'u-badu', on: true },
  { id: 'sch-event', name: 'Event summary', reportId: 'event-performance', when: 'After each event', to: 'Event coordinator and leadership', audience: 'leadership', period: 'this-year', ownerId: 'u-badu', on: true },
];

export const SEED_EXTERNAL: ExternalRecipient[] = [
  { id: 'ext-gem', name: 'GEM oversight accountant', email: 'gem.oversight@example.org', phone: '020 000 0190', purpose: 'Monthly consolidated finance report for oversight', until: '2027-12-31', reports: ['branch-finance'], status: 'Approved', requestedBy: 'Mrs. Joyce Badu', approvedBy: 'Rev. Kwabena Asante' },
];

export const EMPTY_DELIVERY: DeliveryStore = { deliveries: [], links: [], external: SEED_EXTERNAL, schedules: SUGGESTED_SCHEDULES, alerts: [] };

export interface DeliveryEnv {
  now: string;
  users: Record<string, DemoUser>;
  dir: Directory;
  /** The report as this user may see it, or null when their role cannot open it. */
  build: (reportId: string, user: DemoUser, branch: 'all' | BranchId, period: PeriodId) => ReportDoc | null;
  /** Branches with no attendance recorded in the period. */
  missing: (doc: ReportDoc) => BranchId[];
  /** Finance and approval chain reports go only once approved. Drafts are never emailed. */
  isApproved: (doc: ReportDoc) => boolean;
  allowAttach: boolean;
  linkDays: number;
  testMode: boolean;
  replyTo: string;
}

export interface SendInput {
  reportId: string;
  branch: 'all' | BranchId;
  period: PeriodId;
  format: Format;
  recipients: RecipientInput[];
  message?: string;
  senderId: string;
  /** Confidential report attached for one named person, with a reason. */
  attach?: { reason: string };
  /** Data is missing and the sender chose to send anyway. */
  sendAnyway?: boolean;
  scheduleId?: string;
  linkOnly?: boolean;
  correctionOf?: string;
}

export interface PlanItem {
  key: string;
  name: string;
  firstName: string;
  email: string;
  userId?: string;
  doc: ReportDoc | null;
  method: Method;
  subject: string;
  body: string[];
  fileNames: string[];
  excluded?: string;
  warning?: string;
}

export interface Plan {
  ok: boolean;
  error?: string;
  level: Level;
  method: Method;
  items: PlanItem[];
  warnings: string[];
  /** "Branch 6 attendance is missing. Send anyway or wait?" */
  incomplete?: string;
}

const live = (u: DemoUser | undefined) => !!u && u.status === 'Active' && u.assignments.some((a) => isLive(a));
const MANAGERS = ['general-overseer', 'head-admin', 'church-treasurer', 'resident-pastor'];
/** Who may attach a confidential report for a named person. */
export const canAttach = (u: DemoUser) => u.assignments.some((a) => isLive(a) && MANAGERS.includes(a.roleId));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "21 to 27 Dec 2026", "30 Nov to 6 Dec 2026". */
export function rangeText(from: string, to: string): string {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  if (fy !== ty) return `${fd} ${MONTHS[fm - 1]} ${fy} to ${td} ${MONTHS[tm - 1]} ${ty}`;
  if (fm !== tm) return `${fd} ${MONTHS[fm - 1]} to ${td} ${MONTHS[tm - 1]} ${ty}`;
  return `${fd} to ${td} ${MONTHS[tm - 1]} ${ty}`;
}

const lcFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const camel = (s: string) => s.replace(/\(.*?\)/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');

/** Subject: names the report, branch and dates. Never figures or people's names. */
export const subjectOf = (doc: ReportDoc) => `${doc.branchLabel} ${doc.def.title}, ${rangeText(doc.period.from, doc.period.to)}`;

/** GFC_Branch3_WeeklySummary_2026-12-27_v1.pdf */
export function fileNamesOf(doc: ReportDoc, format: Format): string[] {
  const base = `GFC_${camel(doc.branchLabel)}_${camel(doc.def.title)}_${doc.period.to}_v${doc.version}`;
  return format === 'both' ? [`${base}.pdf`, `${base}.xlsx`] : [`${base}.${format}`];
}

/** Document footer: prepared for, date, version, confidentiality level. */
export const footerOf = (doc: ReportDoc, preparedFor: string, at: string, level: Level) => `Prepared for ${preparedFor} on ${at.slice(0, 10)}. Version ${doc.version}. ${level}.`;

/** Body: greeting, 3 short findings, what needs action, one "Open report" button, who to contact. */
function bodyOf(doc: ReportDoc, first: string, level: Level, method: Method, sender: DemoUser, env: DeliveryEnv, message?: string, linkOnly?: boolean): string[] {
  const out = [`Dear ${first},`];
  if (message?.trim()) out.push(message.trim());
  if (linkOnly) out.push(`The ${lcFirst(doc.def.title)} for ${rangeText(doc.period.from, doc.period.to)} is ready.`);
  else if (level === 'Internal') {
    const f = doc.findings.slice(0, 3);
    if (f.length) out.push(...f.map((x) => `• ${x.text}`));
    if (f[0]) out.push(`What needs action: ${f[0].action}`);
  } else out.push('This report is confidential, so its findings are not in this email.');
  out.push(method === 'link' ? `[Open report] Sign in to open it. The link stops working after ${env.linkDays} days.` : method === 'attach-password' ? '[Open report] The file is attached. The code to open it comes separately by SMS.' : '[Open report] The document is attached.');
  out.push(`Questions? Contact ${sender.name} at ${env.replyTo}.`);
  return out;
}

/** Find the person behind each recipient, check what they may receive, and build their copy. */
export function plan(input: SendInput, env: DeliveryEnv, store: DeliveryStore): Plan {
  const sender = env.users[input.senderId];
  const fail = (error: string, level: Level = 'Internal'): Plan => ({ ok: false, error, level, method: 'attach', items: [], warnings: [] });
  if (!live(sender)) return fail('This account cannot send reports.');
  const mine = env.build(input.reportId, sender, input.branch, input.period);
  if (!mine) return fail('Your role cannot open this report, so you cannot send it.');
  const level = levelOf(mine.def);
  if (level === 'Restricted') return fail('This report is restricted. It is never sent by email. People open it in the app.', level);
  if (!env.isApproved(mine)) return fail('This report is still a draft. Drafts are never emailed. Send it once it is approved.', level);
  const attaching = level === 'Confidential' && !!input.attach;
  if (attaching) {
    if (!env.allowAttach) return fail('Settings do not allow confidential reports as attachments. A secure link will be sent instead.', level);
    if (!canAttach(sender)) return fail('Your role cannot attach confidential reports. Send a secure link.', level);
    if (!input.attach!.reason.trim()) return fail('Give a reason for attaching the file.', level);
    if (input.recipients.length !== 1) return fail('A confidential file can be attached for one named person only.', level);
  }
  const method: Method = level === 'Internal' ? 'attach' : attaching ? 'attach-password' : 'link';
  const warnings: string[] = [];

  const byEmail = new Map(env.dir.all.filter((r) => r.userId && r.email).map((r) => [r.email!.toLowerCase(), r.userId!]));
  const items: PlanItem[] = [];
  const seen = new Set<string>();
  for (const rin of input.recipients) {
    const userId = rin.kind === 'user' ? rin.userId : byEmail.get(rin.email.trim().toLowerCase());
    if (userId) {
      if (seen.has(userId)) continue;
      seen.add(userId);
      const u = env.users[userId];
      const rec = env.dir.byKey.get(`u:${userId}`);
      const base = { key: `u:${userId}`, name: u?.name ?? userId, firstName: rec?.firstName ?? 'friend', email: rec?.email ?? '', userId, method, subject: '', body: [], fileNames: [] };
      if (!live(u)) {
        items.push({ ...base, doc: null, excluded: 'Their role has ended.' });
        continue;
      }
      if (input.linkOnly) {
        // A "ready" notice: no copy of the list, just a link to it in the app, where their own access applies.
        const range = rangeText(mine.period.from, mine.period.to);
        items.push({ ...base, doc: mine, subject: `${mine.def.title.split(',')[0]} list ready, ${range}`, body: [`Dear ${base.firstName},`, `Your list for ${range} is ready in the app.`, '[Open in the app] You see only your own groups.', `Questions? Contact ${sender.name} at ${env.replyTo}.`] });
        continue;
      }
      // Their own branch version: the sender's branch if they can see it, otherwise their own reach.
      const theirs = env.build(input.reportId, u, input.branch, input.period) ?? env.build(input.reportId, u, 'all', input.period);
      if (!theirs || !theirs.branches.length) {
        items.push({ ...base, doc: null, excluded: 'Their role cannot open this report.' });
        continue;
      }
      items.push({ ...base, doc: theirs, subject: subjectOf(theirs), fileNames: method === 'link' ? [] : fileNamesOf(theirs, input.format), body: bodyOf(theirs, base.firstName, level, method, sender, env, input.message, input.linkOnly) });
      continue;
    }
    const email = rin.kind === 'email' ? rin.email.trim() : '';
    const base = { key: `e:${email.toLowerCase()}`, name: email, firstName: 'friend', email, method, subject: '', body: [], fileNames: [] };
    if (seen.has(base.key)) continue;
    seen.add(base.key);
    if (!validEmail(email)) {
      items.push({ ...base, doc: null, excluded: 'Not an email address.' });
      continue;
    }
    const typo = misspelling(email);
    const ext = store.external.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!ext || ext.status !== 'Approved' || ext.until < env.now.slice(0, 10) || !ext.reports.includes(input.reportId)) {
      const why = !ext ? 'This address is not in the system. Outside addresses need approval, a purpose and an end date.' : ext.status !== 'Approved' ? 'This outside address is waiting for approval.' : ext.until < env.now.slice(0, 10) ? `Approval for this address ended on ${ext.until}.` : 'This outside address is not approved for this report.';
      items.push({ ...base, doc: null, excluded: why, warning: typo ? `Did you mean ${typo}?` : undefined });
      continue;
    }
    // Outside people have no account, so a sign in link cannot work for them.
    const extMethod: Method = level === 'Internal' ? 'attach' : 'attach-password';
    if (extMethod === 'attach-password' && !env.allowAttach) {
      items.push({ ...base, doc: null, excluded: 'Outside people cannot sign in, and Settings do not allow attaching confidential files.' });
      continue;
    }
    items.push({ ...base, name: ext.name, method: extMethod, doc: mine, subject: subjectOf(mine), fileNames: fileNamesOf(mine, input.format), body: bodyOf(mine, 'colleague', level, extMethod, sender, env, input.message, input.linkOnly) });
  }
  for (const r of input.recipients) if (r.kind === 'email' && validEmail(r.email) && !byEmail.has(r.email.toLowerCase()) && misspelling(r.email)) warnings.push(`${r.email} looks misspelled. Did you mean ${misspelling(r.email)}?`);
  // Only the branches actually going out count: a gap elsewhere does not hold this send.
  const going = new Set(items.filter((i) => !i.excluded && i.doc).flatMap((i) => i.doc!.branches));
  const gaps = env.missing(mine).filter((g) => going.has(g));
  const incomplete = gaps.length ? `${gaps.map((g) => scopeName(g)).join(', ')} attendance ${gaps.length === 1 ? 'is' : 'are'} missing. Send anyway or wait?` : undefined;
  const ok = items.some((i) => !i.excluded);
  return { ok, error: ok ? undefined : 'Nobody here can receive this report.', level, method, items, warnings, incomplete };
}

const token = (seed: string) => {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = (h * 33 + seed.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}${(h ^ 0x5bd1e995).toString(36)}`;
};

/** Send to everyone the plan allows. A failed email is retried 3 times, then the sender is alerted. */
export function sendReport(input: SendInput, env: DeliveryEnv, store: DeliveryStore): { ok: true; store: DeliveryStore; plan: Plan; sent: number; failed: number } | { ok: false; error: string; plan: Plan } {
  const p = plan(input, env, store);
  if (!p.ok) return { ok: false, error: p.error!, plan: p };
  if (p.incomplete && !input.sendAnyway) return { ok: false, error: p.incomplete, plan: p };
  const sender = env.users[input.senderId];
  const batchId = `rb-${input.reportId}-${Date.parse(env.now)}-${input.senderId}`;
  const deliveries: ReportDelivery[] = [];
  const links: SecureLink[] = [];
  const alerts: Alert[] = [];
  for (const it of p.items) {
    if (it.excluded || !it.doc) continue;
    const id = `${batchId}:${it.key}`;
    // Test addresses that bounce: anything with "bounce", and directory emails marked wrong.
    const bounces = /bounce/i.test(it.email) || !!(it.userId && env.dir.byKey.get(`u:${it.userId}`)?.emailBad);
    const d: ReportDelivery = {
      id,
      batchId,
      reportId: input.reportId,
      title: it.doc.def.title,
      version: it.doc.version + (input.correctionOf ? 1 : 0),
      periodLabel: rangeText(it.doc.period.from, it.doc.period.to),
      branchLabel: it.doc.branchLabel,
      recipientName: it.name,
      userId: it.userId,
      email: it.email,
      method: it.method,
      format: input.format,
      fileNames: it.fileNames,
      subject: input.correctionOf ? `Corrected: ${it.subject}` : it.subject,
      at: env.now,
      status: bounces ? 'Failed' : 'Delivered',
      attempts: bounces ? 3 : 1,
      reason: bounces ? 'The address does not accept mail.' : undefined,
      senderId: sender.id,
      senderName: sender.name,
      scheduleId: input.scheduleId,
      correctionOf: input.correctionOf,
      attachReason: it.method === 'attach-password' ? input.attach?.reason ?? 'Approved outside recipient' : undefined,
      test: env.testMode,
    };
    if (it.method === 'link' && it.userId && !bounces && !input.linkOnly) {
      const link: SecureLink = { id: `ln-${id}`, token: token(id), deliveryId: id, reportId: input.reportId, version: d.version, userId: it.userId, createdAt: env.now, expiresAt: new Date(Date.parse(env.now) + env.linkDays * 864e5).toISOString(), opens: [] };
      links.push(link);
      d.linkId = link.id;
    }
    if (bounces) alerts.push({ id: `al-${id}`, at: env.now, toUserId: sender.id, text: `The ${it.doc.def.title} email to ${it.name} failed 3 times. Check the address.` });
    deliveries.push(d);
  }
  return {
    ok: true,
    plan: p,
    sent: deliveries.filter((d) => d.status === 'Delivered').length,
    failed: deliveries.filter((d) => d.status === 'Failed').length,
    store: { ...store, deliveries: [...deliveries, ...store.deliveries], links: [...links, ...store.links], alerts: [...alerts, ...store.alerts] },
  };
}

/** Opening a secure link: signed in as the right person, not expired or revoked, and still allowed. */
export function openLink(store: DeliveryStore, linkToken: string, viewer: DemoUser | undefined, env: Pick<DeliveryEnv, 'now' | 'users'> & { canOpen: (reportId: string, user: DemoUser) => boolean }): { ok: true; store: DeliveryStore; link: SecureLink } | { ok: false; error: string } {
  const link = store.links.find((l) => l.token === linkToken);
  if (!link) return { ok: false, error: 'This link does not exist.' };
  if (!viewer) return { ok: false, error: 'Sign in to open this report.' };
  if (viewer.id !== link.userId) return { ok: false, error: 'This link was sent to someone else.' };
  if (link.revokedAt) return { ok: false, error: `This link was cancelled${link.revokedWhy ? `: ${link.revokedWhy}` : ''}.` };
  if (link.expiresAt <= env.now) return { ok: false, error: 'This link has expired. Ask the sender for a new one.' };
  const u = env.users[viewer.id];
  if (!live(u) || !env.canOpen(link.reportId, u)) return { ok: false, error: 'Your role no longer allows you to open this report.' };
  const opened = { ...link, opens: [...link.opens, env.now] };
  return {
    ok: true,
    link: opened,
    store: { ...store, links: store.links.map((l) => (l.id === link.id ? opened : l)), deliveries: store.deliveries.map((d) => (d.id === link.deliveryId && !d.openedAt ? { ...d, openedAt: env.now } : d)) },
  };
}

export const markDownloaded = (store: DeliveryStore, deliveryId: string, now: string): DeliveryStore => ({ ...store, deliveries: store.deliveries.map((d) => (d.id === deliveryId && !d.downloadedAt ? { ...d, downloadedAt: now } : d)) });

export function revokeLink(store: DeliveryStore, linkId: string, by: DemoUser, now: string): { ok: true; store: DeliveryStore } | { ok: false; error: string } {
  const link = store.links.find((l) => l.id === linkId);
  if (!link) return { ok: false, error: 'No such link.' };
  const d = store.deliveries.find((x) => x.id === link.deliveryId);
  const manager = by.assignments.some((a) => isLive(a) && (a.roleId === 'general-overseer' || a.roleId === 'head-admin'));
  if (d?.senderId !== by.id && !manager) return { ok: false, error: 'Only the sender can cancel this link.' };
  if (link.revokedAt) return { ok: false, error: 'This link is already cancelled.' };
  return { ok: true, store: { ...store, links: store.links.map((l) => (l.id === linkId ? { ...l, revokedAt: now, revokedWhy: `Cancelled by ${by.name}` } : l)) } };
}

/** When a role ends: their links stop working and schedules they own stop. */
export function sweepEnded(store: DeliveryStore, users: Record<string, DemoUser>, now: string): DeliveryStore {
  let changed = false;
  const links = store.links.map((l) => {
    if (l.revokedAt || live(users[l.userId])) return l;
    changed = true;
    return { ...l, revokedAt: now, revokedWhy: 'Their role ended' };
  });
  const schedules = store.schedules.map((s) => {
    if (!s.on || live(users[s.ownerId])) return s;
    changed = true;
    return { ...s, on: false, stopped: 'Stopped because the owner’s role ended.' };
  });
  return changed ? { ...store, links, schedules } : store;
}

/** The people a schedule goes to, worked out when it runs, so role changes count at once. */
export function recipientsOf(a: Audience, users: Record<string, DemoUser>, store: DeliveryStore): RecipientInput[] {
  const holders = (roles: string[]) => Object.values(users).filter((u) => live(u) && u.assignments.some((x) => isLive(x) && roles.includes(x.roleId))).map((u) => ({ kind: 'user' as const, userId: u.id }));
  if (a === 'resident-pastors') return holders(['resident-pastor']);
  if (a === 'group-leaders') return holders(['hod', 'homecell-leader']);
  if (a === 'finance-leads') return holders(['head-admin', 'church-treasurer']);
  if (a === 'leadership') return holders(['general-overseer', 'head-admin']);
  return store.external.filter((x) => x.status === 'Approved' && x.id === 'ext-gem').map((x) => ({ kind: 'email' as const, email: x.email }));
}

/** Run a schedule now. Missing data holds it and asks the owner. */
export function runSchedule(id: string, env: DeliveryEnv, store: DeliveryStore, opts: { sendAnyway?: boolean } = {}): { store: DeliveryStore; result: string; ok: boolean } {
  const s = store.schedules.find((x) => x.id === id);
  if (!s) return { store, result: 'No such schedule.', ok: false };
  if (!s.on) return { store, result: 'This schedule is off.', ok: false };
  const request: SendInput = s.once ? { ...s.once.input, scheduleId: s.id, sendAnyway: opts.sendAnyway } : { reportId: s.reportId, branch: 'all', period: s.period, format: 'pdf', recipients: recipientsOf(s.audience, env.users, store), senderId: s.ownerId, scheduleId: s.id, linkOnly: s.linkOnly, sendAnyway: opts.sendAnyway };
  const out = sendReport(request, env, store);
  const put = (next: DeliveryStore, patch: Partial<Schedule>) => ({ ...next, schedules: next.schedules.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  if (!out.ok) {
    if (out.plan.incomplete && out.plan.ok) {
      const alert: Alert = { id: `al-${id}-${Date.parse(env.now)}`, at: env.now, toUserId: s.ownerId, text: `${s.name}: ${out.plan.incomplete}` };
      return { store: put({ ...store, alerts: [alert, ...store.alerts] }, { waiting: out.plan.incomplete }), result: out.plan.incomplete, ok: false };
    }
    return { store: put(store, { waiting: undefined, lastRun: env.now }), result: `Not sent: ${out.error}`, ok: false };
  }
  const skipped = out.plan.items.filter((i) => i.excluded).length;
  return { store: put(out.store, { waiting: undefined, lastRun: env.now, ...(s.once ? { on: false, stopped: 'Sent.' } : {}) }), result: `Sent to ${out.sent} ${out.sent === 1 ? 'person' : 'people'}${out.failed ? `, ${out.failed} failed` : ''}${skipped ? `, ${skipped} left out` : ''}.`, ok: true };
}

/** A corrected version goes to the same people as the first. */
export function sendCorrection(batchId: string, env: DeliveryEnv, store: DeliveryStore, senderId: string, input: Pick<SendInput, 'branch' | 'period' | 'format'>) {
  const first = store.deliveries.filter((d) => d.batchId === batchId);
  if (!first.length) return { ok: false as const, error: 'No such send.' };
  const recipients: RecipientInput[] = first.map((d) => (d.userId ? { kind: 'user', userId: d.userId } : { kind: 'email', email: d.email }));
  return sendReport({ ...input, reportId: first[0].reportId, recipients, senderId, correctionOf: batchId, message: 'This is a corrected version. Please use it instead of the one sent before.', sendAnyway: true }, env, store);
}

/** Send later: kept as a one off schedule that goes when its time comes. */
export function scheduleOnce(store: DeliveryStore, input: SendInput, at: string, title: string, env: Pick<DeliveryEnv, 'now'>): { ok: true; store: DeliveryStore } | { ok: false; error: string } {
  if (at <= env.now) return { ok: false, error: 'Choose a time in the future.' };
  const s: Schedule = { id: `once-${Date.parse(env.now)}-${input.senderId}`, name: title, reportId: input.reportId, when: `Once, ${at.slice(0, 16).replace('T', ' ')}`, to: `${input.recipients.length} ${input.recipients.length === 1 ? 'person' : 'people'}`, audience: 'leadership', period: input.period, ownerId: input.senderId, on: true, once: { input, at } };
  return { ok: true, store: { ...store, schedules: [...store.schedules, s] } };
}

/** One off sends whose time has come. SERVER: a scheduled job. */
export function runDue(env: DeliveryEnv, store: DeliveryStore): DeliveryStore {
  let next = store;
  for (const s of store.schedules) if (s.on && s.once && s.once.at <= env.now && !s.waiting) next = runSchedule(s.id, env, next).store;
  return next;
}

const CHURCH_WIDE = ['general-overseer', 'head-admin'];
export const canApproveOutside = (u: DemoUser) => u.assignments.some((a) => isLive(a) && CHURCH_WIDE.includes(a.roleId));

/** Ask for an outside address: a named purpose and an end date. Someone else approves it. */
export function requestExternal(store: DeliveryStore, x: Pick<ExternalRecipient, 'name' | 'email' | 'phone' | 'purpose' | 'until' | 'reports'>, by: DemoUser, now: string): { ok: true; store: DeliveryStore } | { ok: false; error: string } {
  if (!x.name.trim()) return { ok: false, error: 'Give their name or organisation.' };
  if (!validEmail(x.email)) return { ok: false, error: 'Enter a valid email address.' };
  const typo = misspelling(x.email);
  if (typo) return { ok: false, error: `This looks misspelled. Did you mean ${typo}?` };
  if (!x.purpose.trim()) return { ok: false, error: 'Say why they need the report.' };
  if (!x.until || x.until <= now.slice(0, 10)) return { ok: false, error: 'Choose an end date in the future.' };
  if (!x.reports.length) return { ok: false, error: 'Choose the report they may receive.' };
  if (store.external.some((e) => e.email.toLowerCase() === x.email.trim().toLowerCase() && e.status !== 'Rejected')) return { ok: false, error: 'This address is already listed.' };
  const rec: ExternalRecipient = { ...x, email: x.email.trim(), id: `ext-${Date.parse(now)}`, status: 'Needs approval', requestedBy: by.name };
  return { ok: true, store: { ...store, external: [rec, ...store.external] } };
}

export function decideExternal(store: DeliveryStore, id: string, by: DemoUser, decision: 'Approved' | 'Rejected'): { ok: true; store: DeliveryStore } | { ok: false; error: string } {
  const x = store.external.find((e) => e.id === id);
  if (!x || x.status !== 'Needs approval') return { ok: false, error: 'Nothing to decide.' };
  if (!canApproveOutside(by)) return { ok: false, error: 'Only the General Overseer or Head of Administration approves outside addresses.' };
  if (x.requestedBy === by.name) return { ok: false, error: 'Someone else must approve your request.' };
  return { ok: true, store: { ...store, external: store.external.map((e) => (e.id === id ? { ...e, status: decision, approvedBy: by.name } : e)) } };
}
