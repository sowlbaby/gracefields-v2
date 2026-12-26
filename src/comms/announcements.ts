import { isLive } from '../settings/access';
import { testPath, WithApprovals } from '../settings/approvals';
import { BranchId, DemoUser } from '../settings/types';
import { audienceLabel, resolveAudience } from './audience';
import { Directory } from './directory';
import { canSendUrgent, CommsLog, Env, preview, record, send } from './service';
import { ApprovalState, Audience, Channel, SendResult } from './types';

/**
 * Announcements (comms spec Part 4): news with no reply needed. Whole church and branch
 * announcements follow the approval chain in Settings; group news goes straight out.
 * SERVER: the announcements table, with reads and confirmations per person.
 */

export type LinkKind = 'register' | 'service' | 'give' | 'form';
export const LINK_LABEL: Record<LinkKind, string> = { register: 'Register', service: 'View service', give: 'Give', form: 'Open form' };
const LINK_PATH: Record<LinkKind, string> = { register: '/services/events', service: '/services', give: '/mobile/member?tab=giving', form: '/services/events' };

export type AnnouncementStatus = 'Draft' | 'Scheduled' | 'Needs approval' | 'Published' | 'Rejected';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  audienceLabel: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  publishAt: string;
  expiresAt?: string;
  pinned: boolean;
  important: boolean;
  /** Ask people to confirm they have read it. */
  confirm: boolean;
  link?: { kind: LinkKind; label: string; path: string };
  attachment?: { name: string; kind: 'image' | 'document' };
  alsoSend: Channel[];
  status: AnnouncementStatus;
  approval?: ApprovalState;
  /** Who it reached, fixed when it is published. */
  recipients: string[];
  reads: Record<string, string>;
  confirms: Record<string, string>;
  remindedAt?: string;
  urgent?: boolean;
  /** Sample data only: the share counted as read. */
  sampleRead?: number;
}

export interface AnnouncementInput {
  title: string;
  body: string;
  audience: Audience;
  publishAt?: string;
  expiresAt?: string;
  pinned?: boolean;
  important?: boolean;
  confirm?: boolean;
  link?: LinkKind;
  attachment?: Announcement['attachment'];
  alsoSend?: Channel[];
}

export const TITLE_MAX = 60;
export const BODY_MAX = 400;

/** Whole church and branch news needs approval. Group news does not. */
export const needsApproval = (a: Audience) => a.kind === 'church' || a.kind === 'branch' || ((a.kind === 'filter' || a.kind === 'saved') && !a.filter.groupId);

export type ApprovalPath = (chainId: 'announcement-branch' | 'announcement-church', branchId: BranchId, submittedBy: string) => ApprovalState['steps'];

/** The announcement chains from Settings > Approvals. Asked without the submitter, so each step names its real approver; submit() skips a step the author holds. */
export const announcementPath =
  (state: WithApprovals): ApprovalPath =>
  (chainId, branchId) =>
    testPath(state, { chainId, branchId }).steps.map((x) => ({ position: x.position, people: x.people, skipped: x.skipped, blocked: x.blocked }));

function check(input: AnnouncementInput, draft = false): string | null {
  if (!input.title.trim()) return 'Give it a title.';
  if (input.title.length > TITLE_MAX) return `Keep the title to ${TITLE_MAX} characters.`;
  if (!draft && !input.body.trim()) return 'Write a short message.';
  if (input.body.length > BODY_MAX) return `Keep the message to ${BODY_MAX} characters. Attach a document for more.`;
  if (input.expiresAt && input.publishAt && input.expiresAt <= input.publishAt) return 'The expiry date must be after it is published.';
  return null;
}

/** Save a draft, or submit: it goes for approval, waits for its time, or is published now. */
export function submit(input: AnnouncementInput, user: DemoUser, env: Env, opts: { draft?: boolean; id?: string; path?: ApprovalPath } = {}): { ok: true; announcement: Announcement; result?: SendResult } | { ok: false; error: string } {
  const bad = check(input, opts.draft);
  if (bad) return { ok: false, error: bad };
  const r = resolveAudience(input.audience, user, env.dir, env.users);
  if (!r.ok) return { ok: false, error: r.error };
  const publishAt = input.publishAt && input.publishAt > env.now ? input.publishAt : env.now;
  const base: Announcement = {
    id: opts.id ?? `an-${user.id}-${Date.parse(env.now)}`,
    title: input.title.trim(),
    body: input.body.trim(),
    audience: input.audience,
    audienceLabel: audienceLabel(input.audience, env.dir),
    authorId: user.id,
    authorName: user.name,
    createdAt: env.now,
    publishAt,
    expiresAt: input.expiresAt,
    pinned: !!input.pinned,
    important: !!input.important,
    confirm: !!input.confirm,
    link: input.link ? { kind: input.link, label: LINK_LABEL[input.link], path: LINK_PATH[input.link] } : undefined,
    attachment: input.attachment,
    alsoSend: input.alsoSend ?? [],
    status: 'Draft',
    recipients: [],
    reads: {},
    confirms: {},
  };
  if (opts.draft) return { ok: true, announcement: base };
  if (needsApproval(input.audience)) {
    const chain = input.audience.kind === 'church' ? 'announcement-church' : 'announcement-branch';
    const branch = input.audience.kind === 'branch' ? input.audience.branchId : (input.audience.kind === 'filter' || input.audience.kind === 'saved') && input.audience.filter.branch ? input.audience.filter.branch : 'ahodwo';
    // A step the author approves themselves is skipped: a pastor's own branch news goes straight out.
    const steps = (opts.path?.(chain, branch, user.name) ?? [{ position: 'Head of Administration', people: [] }]).map((x) => (!x.skipped && x.people.includes(user.name) ? { ...x, skipped: 'You approve this step' } : x));
    if (steps.every((x) => x.skipped)) return release({ ...base, approval: { steps, at: steps.length, decisions: [] } }, env);
    return { ok: true, announcement: { ...base, status: 'Needs approval', approval: { steps, at: Math.max(0, steps.findIndex((s) => !s.skipped)), decisions: [] } } };
  }
  return release(base, env);
}

/** Publish now or schedule, and send the "also by" copies through the notification service. */
function release(a: Announcement, env: Env): { ok: true; announcement: Announcement; result?: SendResult } | { ok: false; error: string } {
  if (a.publishAt > env.now) return { ok: true, announcement: { ...a, status: 'Scheduled' } };
  return publish(a, env);
}

function publish(a: Announcement, env: Env): { ok: true; announcement: Announcement; result?: SendResult } | { ok: false; error: string } {
  const author = env.users[a.authorId];
  if (!author) return { ok: false, error: 'The author no longer has an account.' };
  const r = resolveAudience(a.audience, author, env.dir, env.users);
  if (!r.ok) return { ok: false, error: r.error };
  const published: Announcement = { ...a, status: 'Published', publishAt: a.publishAt > env.now ? a.publishAt : env.now, recipients: r.recipients.map((x) => x.key) };
  if (!a.alsoSend.length) return { ok: true, announcement: published };
  const result = send(copyRequest(published), env);
  if (!result.ok) return { ok: false, error: result.error ?? 'The copies could not be sent.' };
  return { ok: true, announcement: published, result };
}

const copyRequest = (a: Announcement) => ({
  id: `ann-${a.id}`,
  senderId: a.authorId,
  kind: a.urgent ? ('urgent' as const) : ('general' as const),
  purpose: 'service' as const,
  channels: a.alsoSend,
  audience: a.audience,
  subject: a.title,
  body: `${a.title}: ${a.body}`,
});

/** The cost and reach of the "also send by" copies, before sending. */
export function copyPreview(input: AnnouncementInput, user: DemoUser, env: Env): SendResult | null {
  if (!input.alsoSend?.length || !input.title.trim()) return null;
  return preview({ senderId: user.id, kind: 'general', purpose: 'service', channels: input.alsoSend, audience: input.audience, subject: input.title, body: `${input.title}: ${input.body || ' '}` }, env);
}

export function canDecideAnnouncement(a: Announcement, user: DemoUser): boolean {
  if (a.status !== 'Needs approval' || !a.approval || a.authorId === user.id) return false;
  const step = a.approval.steps[a.approval.at];
  if (!step) return false;
  if (step.people.includes(user.name)) return true;
  return !step.people.length && user.assignments.some((x) => isLive(x) && (x.roleId === 'general-overseer' || x.roleId === 'head-admin'));
}

export function decideAnnouncement(a: Announcement, user: DemoUser, decision: 'Approved' | 'Rejected', env: Env, note?: string): { ok: true; announcement: Announcement; result?: SendResult } | { ok: false; error: string } {
  if (!canDecideAnnouncement(a, user)) return { ok: false, error: a.authorId === user.id ? 'You cannot approve your own announcement.' : 'This step is for someone else.' };
  if (decision === 'Rejected' && !note?.trim()) return { ok: false, error: 'Say why it is rejected. The author is told.' };
  const decisions = [...a.approval!.decisions, { by: user.name, at: env.now, decision, note }];
  if (decision === 'Rejected') return { ok: true, announcement: { ...a, status: 'Rejected', approval: { ...a.approval!, decisions } } };
  let at = a.approval!.at + 1;
  while (a.approval!.steps[at]?.skipped) at++;
  const next = { ...a, approval: { ...a.approval!, at, decisions } };
  if (at < a.approval!.steps.length) return { ok: true, announcement: next };
  return release(next, env);
}

/** Scheduled announcements whose time has come. */
export function publishDue(list: Announcement[], env: Env): { list: Announcement[]; log: CommsLog } {
  let log = env.log;
  let changed = false;
  const out = list.map((a) => {
    if (a.status !== 'Scheduled' || a.publishAt > env.now) return a;
    const res = publish(a, { ...env, log });
    if (!res.ok) return a;
    changed = true;
    if (res.result) log = record(log, res.result);
    return res.announcement;
  });
  return changed ? { list: out, log } : { list, log };
}

/** Published and not yet expired. Expired ones leave the Dashboard and the member portal. */
export const isCurrent = (a: Announcement, now: string) => a.status === 'Published' && a.publishAt <= now && (!a.expiresAt || a.expiresAt > now);

/** The recipient key for a signed-in user. */
export const keyOf = (user: DemoUser, dir: Directory) => dir.personOfUser[user.id] ?? `u:${user.id}`;

/** Announcements this person sees: those that reached them, plus their own and ones they approve. */
export function visibleTo(list: Announcement[], user: DemoUser, dir: Directory): Announcement[] {
  const me = keyOf(user, dir);
  return list.filter((a) => a.recipients.includes(me) || a.authorId === user.id || canDecideAnnouncement(a, user) || (a.status === 'Needs approval' && a.approval?.steps.some((s) => s.people.includes(user.name))));
}

export const sortForFeed = (list: Announcement[]) => [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishAt.localeCompare(a.publishAt));

export function markRead(a: Announcement, key: string, now: string): Announcement {
  return a.reads[key] ? a : { ...a, reads: { ...a.reads, [key]: now } };
}

export function confirmRead(a: Announcement, key: string, now: string): Announcement {
  return { ...markRead(a, key, now), confirms: a.confirms[key] ? a.confirms : { ...a.confirms, [key]: now } };
}

/** N4: reached, read, confirmed, not read. */
export function results(a: Announcement) {
  const reached = a.recipients.length;
  const read = a.recipients.filter((k) => hasRead(a, k)).length;
  const confirmed = a.recipients.filter((k) => hasConfirmed(a, k)).length;
  return { reached, read, confirmed, notRead: reached - read, rate: reached ? read / reached : 0 };
}

/** One reminder to those who have not read it, in the app and by push. */
export function remind(a: Announcement, user: DemoUser, env: Env): { ok: true; announcement: Announcement; result: SendResult } | { ok: false; error: string } {
  if (a.authorId !== user.id) return { ok: false, error: 'Only the author can send a reminder.' };
  if (a.remindedAt) return { ok: false, error: 'A reminder was already sent. Only one is allowed.' };
  if (!isCurrent(a, env.now)) return { ok: false, error: 'Only current announcements can be reminded.' };
  const keys = a.recipients.filter((k) => !hasRead(a, k));
  if (!keys.length) return { ok: false, error: 'Everyone has read it.' };
  // The system sends it: these people were already approved as the audience.
  const result = send({ id: `ann-remind-${a.id}`, senderId: 'system', kind: 'task', purpose: 'service', channels: ['in-app', 'push'], audience: { kind: 'people', keys }, subject: a.title, body: `Reminder: ${a.title}` }, env);
  if (!result.ok) return { ok: false, error: result.error ?? 'Not sent.' };
  return { ok: true, announcement: { ...a, remindedAt: env.now }, result };
}

/**
 * Urgent notice: cancelled service, venue change, safety. Approved roles only; a second
 * confirmation; ignores quiet hours; push and SMS; logged as a campaign.
 */
export function sendUrgent(input: { title: string; body: string; audience: Audience; confirmation: string }, user: DemoUser, env: Env): { ok: true; announcement: Announcement; result: SendResult } | { ok: false; error: string } {
  if (!canSendUrgent(user)) return { ok: false, error: 'Your role cannot send urgent notices.' };
  if (input.confirmation.trim().toUpperCase() !== 'SEND') return { ok: false, error: 'Type SEND to confirm.' };
  const bad = check(input);
  if (bad) return { ok: false, error: bad };
  const r = resolveAudience(input.audience, user, env.dir, env.users);
  if (!r.ok) return { ok: false, error: r.error };
  const a: Announcement = { id: `urgent-${user.id}-${Date.parse(env.now)}`, title: input.title.trim(), body: input.body.trim(), audience: input.audience, audienceLabel: audienceLabel(input.audience, env.dir), authorId: user.id, authorName: user.name, createdAt: env.now, publishAt: env.now, pinned: true, important: true, confirm: false, alsoSend: ['push', 'sms'], status: 'Published', recipients: r.recipients.map((x) => x.key), reads: {}, confirms: {}, urgent: true };
  const result = send(copyRequest(a), env);
  if (!result.ok) return { ok: false, error: result.error ?? 'Not sent.' };
  return { ok: true, announcement: a, result };
}

const hash = (k: string) => {
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};
/** Sample data: a share of people counted as having read it, without storing thousands of reads. */
export const hasRead = (a: Announcement, key: string) => !!a.reads[key] || (a.sampleRead !== undefined && hash(key) < a.sampleRead);
export const hasConfirmed = (a: Announcement, key: string) => !!a.confirms[key] || (a.confirm && a.sampleRead !== undefined && hash(key) < a.sampleRead * 0.7);
