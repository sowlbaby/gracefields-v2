import type { Prefs } from './preferences';
import { unsubscribeLink } from './email';
import { isLive } from '../settings/access';
import { scopeName } from '../settings/branches';
import { BranchId, DemoUser } from '../settings/types';
import { audienceLabel, resolveAudience } from './audience';
import { Directory } from './directory';
import { Provider, TEST_PROVIDER } from './providers';
import { fillFields, inQuietHours, localTime, mentionsPassword, smsParts } from './rules';
import { celebrationPauses } from '../care/cases';
import { readCare } from '../care/store';
import { ApprovalState, Campaign, Channel, Consent, Delivery, Exclusion, NEUTRAL_TEXT, Recipient, SendRequest, SendResult } from './types';

/**
 * The one notification service (comms spec Part 2.8). Every module asks it to send.
 * It checks the sender's audience, consent, quiet hours, limits, credit and duplicates, then hands
 * each person their own message to a provider. A retry with the same request id never sends twice.
 * SERVER: this runs in a queue with retries; the screens only call the API.
 */

export interface CommsLog {
  campaigns: Campaign[];
  deliveries: Delivery[];
}

export interface CommsSettings {
  quietStart: string;
  quietEnd: string;
  bulkApproval: number;
  weeklyLimit: number;
  testMode: boolean;
  /** Mnotify has a working key. Without it no SMS or WhatsApp goes out. */
  smsConnected: boolean;
  timeZone: (branchId: Recipient['branchId']) => string;
  /** Approved sender ID for a branch, 11 characters at most. */
  senderId?: (branchId?: BranchId) => string;
  /** GHS per SMS part. */
  smsRate?: number;
  /** SMS credit left with Mnotify. */
  credit?: number;
  /** Credit kept back for login codes and urgent notices. */
  reserveCredit?: number;
  /** The approval chain for a large send, from Settings > Approvals. */
  approvalPath?: (recipients: number, branchId: BranchId, submittedBy: string) => ApprovalState['steps'];
  /** The email provider has a working key. */
  emailConnected?: boolean;
  /** "Gracefields Chapel" or "Gracefields Chapel, Branch 3". */
  fromName?: (branchId?: BranchId) => string;
  /** The monitored inbox replies go to. */
  replyTo?: string;
}

export interface Env {
  users: Record<string, DemoUser>;
  dir: Directory;
  now: string;
  settings: CommsSettings;
  log: CommsLog;
  /** Consent with any opt outs staff recorded. */
  consentOf: (key: string) => Consent | undefined;
  /** The person's own preferences (quiet hours, daily summary, push), when they set any. */
  prefsOf?: (key: string) => Prefs | undefined;
  provider?: Provider;
}

const URGENT_ROLES = ['general-overseer', 'head-admin', 'resident-pastor', 'branch-admin'];
const live = (u: DemoUser) => u.assignments.filter((a) => isLive(a));
export const canSendUrgent = (u: DemoUser) => live(u).some((a) => URGENT_ROLES.includes(a.roleId));
/** Members talk in the app; only church roles send SMS, email, WhatsApp or push to lists. */
export const canBroadcast = (u: DemoUser) => live(u).some((a) => a.roleId !== 'member');

const refuse = (error: string): SendResult => ({ ok: false, error, deliveries: [], reached: 0, excluded: {}, warnings: [] });
const fmt = (n: number) => n.toLocaleString('en-GH');

/** A short opt out link per person. General SMS carry it; essential and urgent ones do not. */
export const optOutLink = (key: string) => `gfc.li/o/${(Math.abs([...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)) % 2176782336).toString(36).padStart(6, '0').toUpperCase()}`;

/** The exact words one person gets on one channel. */
export function messageFor(c: Pick<Campaign, 'body' | 'kind' | 'fields' | 'fallback'>, r: Recipient, ch: Channel): string {
  const body = fillFields(c.body, { first_name: r.firstName, branch: r.branchId === 'hq' ? 'HQ Central' : scopeName(r.branchId), ...c.fields }, { first_name: 'friend', ...c.fallback });
  if (c.kind !== 'general' || c.body === NEUTRAL_TEXT) return body;
  if (ch === 'sms' || ch === 'whatsapp') return `${body}\nOpt out: ${optOutLink(r.key)}`;
  // General emails carry a visible unsubscribe link; it works at once.
  return ch === 'email' ? `${body}\n\nUnsubscribe: ${unsubscribeLink(r.key)}` : body;
}

const wallClocks = new Map<string, Intl.DateTimeFormat>();

/** The next time the clock reads HH:MM where the branch is, as an ISO time. */
export function nextLocal(nowIso: string, timeZone: string, hhmm: string): string {
  const now = new Date(nowIso);
  let clock = wallClocks.get(timeZone);
  if (!clock) wallClocks.set(timeZone, (clock = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })));
  const parts = Object.fromEntries(clock.formatToParts(now).map((p) => [p.type, p.value]));
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  const offset = wall - Math.floor(now.getTime() / 60000) * 60000;
  const [h, m] = hhmm.split(':').map(Number);
  let target = Date.UTC(+parts.year, +parts.month - 1, +parts.day, h, m);
  if (target <= wall) target += 864e5;
  return new Date(target - offset).toISOString();
}

export function send(req: SendRequest, env: Env): SendResult {
  const { dir, settings, log } = env;
  const system = req.senderId === 'system';
  const sender = system ? null : env.users[req.senderId];
  if (!system && (!sender || sender.status !== 'Active')) return refuse('This account cannot send messages.');
  if (!req.body.trim()) return refuse('Write a message first.');
  if (mentionsPassword(req.body)) return refuse('Passwords are never sent. Ask the person to reset it themselves.');
  if ((req.kind === 'essential' || req.essential) && !system) return refuse('Only the system sends essential messages, such as login codes and safety alerts.');
  if (req.essential === 'login-code' && req.channels.some((c) => c !== 'sms' && c !== 'email')) return refuse('Login codes go by SMS or email only.');
  if (sender && req.kind === 'urgent' && !canSendUrgent(sender)) return refuse('Your role cannot send urgent notices.');
  if (!settings.smsConnected && req.channels.some((c) => c === 'sms' || c === 'whatsapp')) return refuse('SMS is not connected. Add the Mnotify key in Settings > Integrations.');
  if (settings.emailConnected === false && req.channels.includes('email')) return refuse('Email is not connected. Add the email service key in Settings > Integrations.');
  if (req.channels.includes('email') && req.kind !== 'essential' && !req.subject?.trim() && !req.topic) return refuse('Give the email a subject.');
  if (sender && !canBroadcast(sender) && req.channels.some((c) => c !== 'in-app')) return refuse('Members can message in the app only.');
  const senderName = settings.senderId?.(req.branchId) ?? 'Gracefields';
  if (req.channels.includes('sms') && (senderName.length > 11 || !senderName)) return refuse('The SMS sender ID must be 1 to 11 characters. Fix it in Settings > Communication.');
  if (req.sendAt && req.sendAt <= env.now) return refuse('Choose a time in the future.');

  let recipients: Recipient[];
  if (sender) {
    const r = resolveAudience(req.audience, sender, dir, env.users);
    if (!r.ok) return refuse(r.error);
    recipients = r.recipients;
  } else {
    recipients = req.audience.kind === 'people' ? req.audience.keys.map((k) => dir.byKey.get(k)).filter((x): x is Recipient => !!x) : dir.all;
  }

  const essential = req.kind === 'essential' || req.kind === 'urgent';
  const waitsForQuiet = req.kind === 'general' || req.kind === 'task';
  const campaignId = `cm-${req.id}`;
  const existing = new Set(log.deliveries.map((d) => d.key));
  const provider = env.provider ?? TEST_PROVIDER;
  const usedPhone = new Map<Channel, Set<string>>();
  const usedEmail = new Set<string>();
  // Numbers and addresses that failed before are left out until someone fixes them.
  const failed = new Set(log.deliveries.filter((d) => d.status === 'Failed').map((d) => `${d.channel === 'email' ? 'e' : 'p'}:${d.recipientKey}`));
  const text = req.topic ? { subject: 'New item', body: NEUTRAL_TEXT } : { subject: req.subject, body: req.body };
  const shape = { body: text.body, kind: req.kind, fields: req.fields, fallback: req.fallback };

  // Per person: delivered on at least one channel, or excluded for the first channel's reason.
  type Plan = { r: Recipient; ch: Channel; quiet?: string; parts: number };
  const plans: Plan[] = [];
  const excluded: Partial<Record<Exclusion, number>> = {};
  let reached = 0;
  for (const r of recipients) {
    let first: Exclusion | null = null;
    let any = false;
    for (const ch of req.channels) {
      // Push needs a device the person turned on; with no saved preferences the record's app flag applies.
      const pushOff = ch === 'push' && !!env.prefsOf?.(r.key) && env.prefsOf(r.key)!.push !== 'on';
      const why = pushOff ? 'no-app' : exclusion(r, ch, req, essential, env.consentOf(r.key), usedPhone, usedEmail, failed);
      if (why) {
        first ??= why;
        continue;
      }
      any = true;
      const tz = settings.timeZone(r.branchId);
      const mine = env.prefsOf?.(r.key);
      const q = mine?.quiet ?? { start: settings.quietStart, end: settings.quietEnd };
      let quiet = !req.sendAt && waitsForQuiet && ch !== 'in-app' && inQuietHours(localTime(env.now, tz), q.start, q.end) ? nextLocal(env.now, tz, q.end) : undefined;
      // A daily summary joins general push updates into one, at the person's chosen time.
      if (!req.sendAt && ch === 'push' && req.kind === 'general' && mine?.dailySummary) quiet = nextLocal(env.now, tz, mine.summaryTime);
      plans.push({ r, ch, quiet, parts: ch === 'sms' ? smsParts(messageFor(shape, r, ch)).parts : 0 });
    }
    if (any) reached++;
    else if (first) excluded[first] = (excluded[first] ?? 0) + 1;
  }

  const credits = plans.reduce((n, p) => n + p.parts, 0);
  const costGhs = Math.round(credits * (settings.smsRate ?? 0.035) * 100) / 100;
  const warnings: string[] = [];
  if (credits && settings.credit !== undefined) {
    const free = settings.credit - (essential ? 0 : settings.reserveCredit ?? 0);
    const short = `Not enough SMS credit: this needs ${fmt(credits)}, and ${fmt(Math.max(0, free))} can be used${essential ? '' : ` (${fmt(settings.reserveCredit ?? 0)} is kept for login codes and urgent notices)`}. Top up with Mnotify.`;
    // Test mode uses no credit, so it only warns.
    if (credits > free && !settings.testMode) return { ...refuse(short), reached, excluded };
    if (credits > free) warnings.push(`${short} In test mode it still goes through.`);
  }

  if (req.kind === 'general') {
    const weekAgo = new Date(Date.parse(env.now) - 7 * 864e5).toISOString();
    const general = new Set(log.campaigns.filter((c) => c.kind === 'general' && c.createdAt >= weekAgo).map((c) => c.id));
    const counts = new Map<string, number>();
    for (const d of log.deliveries) if (general.has(d.campaignId)) counts.set(d.recipientKey, (counts.get(d.recipientKey) ?? 0) + 1);
    const over = new Set(plans.filter((p) => (counts.get(p.r.key) ?? 0) >= settings.weeklyLimit).map((p) => p.r.key)).size;
    if (over) warnings.push(`${fmt(over)} ${over === 1 ? 'person' : 'people'} would get more than ${settings.weeklyLimit} general messages this week.`);
  }
  const needsApproval = req.kind === 'general' && reached > settings.bulkApproval;
  if (needsApproval) warnings.push(`More than ${fmt(settings.bulkApproval)} people, so this waits for approval.`);
  if (plans.some((p) => p.quiet)) warnings.push(`Quiet hours: SMS, email and push wait until ${settings.quietEnd}.`);
  if (req.channels.includes('sms') && smsParts(req.body).unicode) warnings.push('A special character or emoji makes each SMS part shorter, so it costs more.');

  const deliveries: Delivery[] = [];
  for (const p of plans) {
    const key = `${campaignId}:${p.r.key}:${p.ch}`;
    if (existing.has(key)) continue;
    const base = { key, campaignId, recipientKey: p.r.key, channel: p.ch, at: env.now, provider: settings.testMode ? ('test' as const) : provider.id, attempts: 0, parts: p.parts || undefined };
    if (needsApproval) deliveries.push({ ...base, status: 'Needs approval', sendAt: req.sendAt });
    else if (req.sendAt) deliveries.push({ ...base, status: 'Scheduled', sendAt: req.sendAt });
    else if (p.quiet) deliveries.push({ ...base, status: 'Waiting', sendAt: p.quiet });
    else deliveries.push(deliver(base, p.r, provider, messageFor(shape, p.r, p.ch), text.subject));
  }

  const branchId = req.branchId ?? (req.audience.kind === 'branch' ? req.audience.branchId : sender && recipients[0] && recipients[0].branchId !== 'hq' ? (recipients[0].branchId as BranchId) : 'ahodwo');
  const approval: ApprovalState | undefined = needsApproval ? { steps: settings.approvalPath?.(reached, branchId, sender?.name ?? '') ?? [{ position: 'Head of Administration', people: [] }], at: 0, decisions: [] } : undefined;
  if (approval) approval.at = Math.max(0, approval.steps.findIndex((s) => !s.skipped));

  const prior = log.campaigns.find((c) => c.id === campaignId);
  const campaign: Campaign = prior ?? {
    id: campaignId,
    senderId: req.senderId,
    senderName: sender?.name ?? 'Gracefields CMS',
    kind: req.kind,
    purpose: req.purpose,
    channels: req.channels,
    audienceLabel: audienceLabel(req.audience, dir),
    subject: text.subject,
    body: text.body,
    fields: req.fields,
    fallback: req.fallback,
    createdAt: env.now,
    status: needsApproval ? 'Needs approval' : req.sendAt ? 'Scheduled' : plans.every((p) => p.quiet) && plans.length ? 'Waiting' : 'Sent',
    sendAt: req.sendAt,
    approval,
    senderIdName: req.channels.includes('sms') ? senderName : undefined,
    recipients: reached,
    excluded,
    credits,
    costGhs,
    branchId,
    templateId: req.templateId,
    blocks: req.channels.includes('email') && !req.topic ? req.blocks : undefined,
    fromName: req.channels.includes('email') ? settings.fromName?.(branchId) : undefined,
    replyTo: req.channels.includes('email') ? settings.replyTo : undefined,
    test: settings.testMode,
  };
  return { ok: true, campaign, deliveries, reached, excluded, warnings };
}

function deliver(base: Delivery | Omit<Delivery, 'status'>, r: Recipient, provider: Provider, body: string, subject?: string): Delivery {
  const out = provider.send(r, base.channel, { subject, body });
  return out.ok ? { ...base, status: 'Sent', attempts: base.attempts + 1 } : { ...base, status: 'Failed', error: out.error, attempts: base.attempts + 1 };
}

function exclusion(r: Recipient, ch: Channel, req: SendRequest, essential: boolean, consent: Consent | undefined, usedPhone: Map<Channel, Set<string>>, usedEmail: Set<string>, failed: Set<string>): Exclusion | null {
  if (r.deceased) return 'deceased';
  if (r.paused && !essential) return 'paused';
  if (req.purpose === 'birthday' && celebrationPauses(readCare(), new Date().toISOString().slice(0, 10)).has(r.name.toLowerCase())) return 'paused';
  if ((ch === 'in-app' || ch === 'push') && !r.hasApp) return 'no-app';
  if (ch !== 'in-app' && !essential && consent && !consent[ch][req.purpose]) return 'opted-out';
  if (ch === 'sms' || ch === 'whatsapp') {
    if (!r.phone) return 'no-phone';
    if (failed.has(`p:${r.key}`)) return 'wrong-number';
    const seen = usedPhone.get(ch) ?? new Set<string>();
    usedPhone.set(ch, seen);
    if (seen.has(r.phone)) return 'duplicate';
    seen.add(r.phone);
  }
  if (ch === 'email') {
    if (!r.email) return 'no-email';
    if (failed.has(`e:${r.key}`)) return 'wrong-email';
    if (usedEmail.has(r.email)) return 'duplicate';
    usedEmail.add(r.email);
  }
  return null;
}

/** Add a send's result to the log. Deliveries already there are kept, so retries stay single. */
export function record(log: CommsLog, res: SendResult): CommsLog {
  if (!res.ok || !res.campaign) return log;
  const keys = new Set(log.deliveries.map((d) => d.key));
  return {
    campaigns: log.campaigns.some((c) => c.id === res.campaign!.id) ? log.campaigns : [res.campaign, ...log.campaigns],
    deliveries: [...res.deliveries.filter((d) => !keys.has(d.key)), ...log.deliveries],
  };
}

/** Who an audience reaches before sending: counts only, with reasons. Nothing goes out. */
export function preview(req: Omit<SendRequest, 'id'>, env: Env): SendResult {
  return send({ ...req, id: `preview-${Date.now()}` }, { ...env, provider: { id: 'test', send: () => ({ ok: true }) } });
}

const setCampaign = (log: CommsLog, id: string, f: (c: Campaign) => Campaign): CommsLog => ({ ...log, campaigns: log.campaigns.map((c) => (c.id === id ? f(c) : c)) });

/** Send what is due: scheduled sends and messages held for quiet hours. Each goes once. */
export function releaseDue(log: CommsLog, env: Env): CommsLog {
  const due = log.deliveries.filter((d) => (d.status === 'Scheduled' || d.status === 'Waiting') && d.sendAt && d.sendAt <= env.now);
  if (!due.length) return log;
  const provider = env.provider ?? TEST_PROVIDER;
  const byId = new Map(log.campaigns.map((c) => [c.id, c]));
  const done = new Map(
    due.map((d) => {
      const c = byId.get(d.campaignId);
      const r = env.dir.byKey.get(d.recipientKey);
      return [d.key, c && r ? deliver({ ...d, at: env.now }, r, provider, messageFor(c, r, d.channel), c.subject) : { ...d, status: 'Cancelled' as const }];
    }),
  );
  let next: CommsLog = { ...log, deliveries: log.deliveries.map((d) => done.get(d.key) ?? d) };
  for (const id of new Set(due.map((d) => d.campaignId))) {
    if (!next.deliveries.some((d) => d.campaignId === id && (d.status === 'Scheduled' || d.status === 'Waiting'))) next = setCampaign(next, id, (c) => ({ ...c, status: 'Sent' }));
  }
  return next;
}

/** Who may decide the step a campaign is waiting on. */
export function canDecide(c: Campaign, user: DemoUser): boolean {
  if (c.status !== 'Needs approval' || !c.approval || c.senderId === user.id) return false;
  const step = c.approval.steps[c.approval.at];
  if (!step) return false;
  if (step.people.includes(user.name)) return true;
  // With nobody named, the church-wide leaders decide.
  return !step.people.length && live(user).some((a) => a.roleId === 'general-overseer' || a.roleId === 'head-admin');
}

/** Approve or reject a large send. The last approval releases it, as scheduled or now. */
export function decide(log: CommsLog, id: string, user: DemoUser, decision: 'Approved' | 'Rejected', env: Env, note?: string): { ok: true; log: CommsLog } | { ok: false; error: string } {
  const c = log.campaigns.find((x) => x.id === id);
  if (!c || !c.approval) return { ok: false, error: 'That message is not waiting for approval.' };
  if (!canDecide(c, user)) return { ok: false, error: c.senderId === user.id ? 'You cannot approve your own message.' : 'This step is for someone else.' };
  if (decision === 'Rejected' && !note?.trim()) return { ok: false, error: 'Say why it is rejected. The sender is told.' };
  const decisions = [...c.approval.decisions, { by: user.name, at: env.now, decision, note }];
  if (decision === 'Rejected') {
    const next = setCampaign(log, id, (x) => ({ ...x, status: 'Rejected', approval: { ...x.approval!, decisions } }));
    return { ok: true, log: { ...next, deliveries: next.deliveries.map((d) => (d.campaignId === id ? { ...d, status: 'Cancelled' } : d)) } };
  }
  let at = c.approval.at + 1;
  while (c.approval.steps[at]?.skipped) at++;
  if (at < c.approval.steps.length) return { ok: true, log: setCampaign(log, id, (x) => ({ ...x, approval: { ...x.approval!, at, decisions } })) };
  const status: Delivery['status'] = c.sendAt && c.sendAt > env.now ? 'Scheduled' : 'Waiting';
  let next = setCampaign(log, id, (x) => ({ ...x, status: status === 'Scheduled' ? 'Scheduled' : 'Sent', approval: { ...x.approval!, at, decisions } }));
  next = { ...next, deliveries: next.deliveries.map((d) => (d.campaignId === id && d.status === 'Needs approval' ? { ...d, status, sendAt: status === 'Scheduled' ? c.sendAt : env.now } : d)) };
  return { ok: true, log: releaseDue(next, env) };
}

/** Stop a scheduled send, or one still waiting for approval. Sent messages cannot be taken back. */
export function cancel(log: CommsLog, id: string, user: DemoUser): { ok: true; log: CommsLog } | { ok: false; error: string } {
  const c = log.campaigns.find((x) => x.id === id);
  if (!c) return { ok: false, error: 'Message not found.' };
  if (c.senderId !== user.id) return { ok: false, error: 'Only the sender can cancel it.' };
  if (c.status !== 'Scheduled' && c.status !== 'Needs approval') return { ok: false, error: 'It has already gone out and cannot be taken back.' };
  const next = setCampaign(log, id, (x) => ({ ...x, status: 'Cancelled' }));
  return { ok: true, log: { ...next, deliveries: next.deliveries.map((d) => (d.campaignId === id && d.status !== 'Sent' ? { ...d, status: 'Cancelled' } : d)) } };
}

/** Credits used by sends that went out (test sends use none). */
export const creditsUsed = (log: CommsLog) => log.deliveries.filter((d) => d.status === 'Sent' && d.provider !== 'test').reduce((n, d) => n + (d.parts ?? 0), 0);
