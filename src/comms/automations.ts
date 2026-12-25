import { Directory } from './directory';
import { CommsLog, Env, record, send } from './service';
import { Channel, Kind, Purpose, Recipient } from './types';

/**
 * Templates and automatic messages (comms spec Part 7). Each automatic message runs through the
 * notification service as the system, once per person per day: its request id carries the date.
 * Changing the wording or trigger for the whole church needs approval and makes a new version.
 */

export interface Template {
  id: string;
  name: string;
  purpose: Purpose;
  channel: Channel;
  body: string;
  version: number;
}

export const TEMPLATES: Template[] = [
  { id: 'tpl-welcome', name: 'Welcome a first time visitor', purpose: 'service', channel: 'sms', version: 1, body: 'Akwaaba {first_name}! Thank you for worshipping with Gracefields Chapel, {branch}. Someone from our team will call you this week.' },
  { id: 'tpl-follow-up', name: 'Follow up assigned', purpose: 'service', channel: 'in-app', version: 1, body: 'You have a new follow up: {name}. Please make contact within 72 hours.' },
  { id: 'tpl-birthday', name: 'Birthday greeting', purpose: 'birthday', channel: 'sms', version: 1, body: 'Happy birthday {first_name}! Gracefields Chapel celebrates you today. May God bless your new year.' },
  { id: 'tpl-anniversary', name: 'Wedding anniversary', purpose: 'birthday', channel: 'sms', version: 1, body: 'Happy anniversary {first_name}! Gracefields Chapel rejoices with you both today.' },
  { id: 'tpl-service', name: 'Service reminder', purpose: 'service', channel: 'sms', version: 1, body: 'Hi {first_name}, {service} is on {date}. See you at {branch}!' },
  { id: 'tpl-duty', name: 'Duty reminder', purpose: 'service', channel: 'sms', version: 1, body: 'Dear {first_name}, you are serving at {service} on {date}. Please confirm in the app.' },
  { id: 'tpl-event', name: 'Event update', purpose: 'events', channel: 'sms', version: 1, body: 'Hi {first_name}, an update on {service}: see the details in Gracefields CMS.' },
  { id: 'tpl-approval', name: 'Approval waiting', purpose: 'service', channel: 'in-app', version: 1, body: 'Something is waiting for your approval in Gracefields CMS.' },
  { id: 'tpl-finance-due', name: 'Weekly finance report due', purpose: 'giving', channel: 'in-app', version: 1, body: 'The weekly finance report for {branch} is due today.' },
  { id: 'tpl-absentees', name: 'Absentee and at risk summary', purpose: 'service', channel: 'in-app', version: 1, body: 'This week’s absentee and at risk list for your group is ready.' },
  { id: 'tpl-miss-you', name: 'We miss you', purpose: 'service', channel: 'sms', version: 1, body: 'Hi {first_name}, we have missed you at {branch}. We would love to see you on Sunday.' },
  { id: 'tpl-receipt', name: 'Receipt ready', purpose: 'giving', channel: 'sms', version: 1, body: 'Dear {first_name}, your receipt {ref} is ready in Gracefields CMS. Thank you.' },
];

export interface Automation {
  id: string;
  name: string;
  trigger: string;
  audience: string;
  /** In app and push first; SMS only when not opened in time, where set. */
  channels: Channel[];
  fallbackSms?: boolean;
  time: string;
  templateId: string;
  kind: Kind;
  on: boolean;
  /** Needs a leader to approve the list first. */
  leaderApproves?: boolean;
}

export const AUTOMATIONS: Automation[] = [
  { id: 'welcome', name: 'Welcome a first time visitor', trigger: 'A first time visitor is saved', audience: 'The visitor', channels: ['sms'], time: 'Immediately', templateId: 'tpl-welcome', kind: 'general', on: true },
  { id: 'follow-up', name: 'Follow up assigned or late', trigger: 'A follow up is assigned, or passes 72 hours', audience: 'The person who owns it', channels: ['in-app', 'push'], fallbackSms: true, time: 'Immediately', templateId: 'tpl-follow-up', kind: 'task', on: true },
  { id: 'birthday', name: 'Birthday greeting', trigger: 'A member’s birthday', audience: 'The member', channels: ['sms'], time: '7:00 AM', templateId: 'tpl-birthday', kind: 'general', on: false },
  { id: 'anniversary', name: 'Wedding anniversary', trigger: 'A wedding anniversary', audience: 'The couple', channels: ['sms'], time: '7:00 AM', templateId: 'tpl-anniversary', kind: 'general', on: false },
  { id: 'reminders', name: 'Service, class and duty reminders', trigger: '48 hours before, and that morning', audience: 'People rostered or enrolled', channels: ['in-app', 'push'], fallbackSms: true, time: '48 hours before · 7:00 AM', templateId: 'tpl-duty', kind: 'task', on: true },
  { id: 'events', name: 'Event registration, payment and waitlist', trigger: 'A registration changes', audience: 'The registrant', channels: ['sms'], time: 'Immediately', templateId: 'tpl-event', kind: 'essential', on: true },
  { id: 'approvals', name: 'Approval waiting', trigger: 'Something needs approval', audience: 'The approver', channels: ['in-app', 'push'], time: 'Immediately, then a daily summary', templateId: 'tpl-approval', kind: 'task', on: true },
  { id: 'finance-due', name: 'Weekly finance report due', trigger: 'A weekly report is not in', audience: 'Branch treasurers', channels: ['in-app', 'push'], fallbackSms: true, time: 'Monday, then Tuesday', templateId: 'tpl-finance-due', kind: 'task', on: true },
  { id: 'absentees', name: 'Absentee and at risk summary', trigger: 'Every Monday', audience: 'Group leaders', channels: ['in-app'], time: 'Monday 7:00 AM', templateId: 'tpl-absentees', kind: 'task', on: true },
  { id: 'miss-you', name: 'We miss you', trigger: 'A leader approves the absentee list', audience: 'Absent members, never bereaved or excused', channels: ['sms'], time: 'After approval', templateId: 'tpl-miss-you', kind: 'general', on: false, leaderApproves: true },
];

export interface AutomationState {
  on: Record<string, boolean>;
  /** Wording in use and waiting for approval, by template id. */
  wording: Record<string, { body: string; version: number; pending?: { body: string; by: string; at: string } }>;
  lastRun: Record<string, string>;
  /** The old birthday job set up directly in Mnotify. It is switched off when the new one starts. */
  legacyBirthday: boolean;
}

export const SEED_AUTOMATIONS: AutomationState = { on: {}, wording: {}, lastRun: { welcome: '2026-12-23T10:20:00Z', 'follow-up': '2026-12-23T11:05:00Z', reminders: '2026-12-23T07:00:00Z', approvals: '2026-12-23T09:12:00Z', 'finance-due': '2026-12-21T08:00:00Z', absentees: '2026-12-21T07:00:00Z', events: '2026-12-22T15:40:00Z' }, legacyBirthday: true };

export const isOn = (a: Automation, s: AutomationState) => s.on[a.id] ?? a.on;
export const wordingOf = (t: Template, s: AutomationState) => s.wording[t.id] ?? { body: t.body, version: t.version };

/** Switch an automatic message on or off. The new birthday greeting replaces the old Mnotify job. */
export function setOn(s: AutomationState, id: string, on: boolean): AutomationState {
  const next = { ...s, on: { ...s.on, [id]: on } };
  if (id === 'birthday' && on) next.legacyBirthday = false;
  return next;
}

/** Who sends birthday greetings today. Never both. */
export const birthdaySenders = (s: AutomationState): ('Mnotify job' | 'Gracefields CMS')[] => (isOn(AUTOMATIONS.find((a) => a.id === 'birthday')!, s) ? ['Gracefields CMS'] : s.legacyBirthday ? ['Mnotify job'] : []);

/** Propose new wording. It applies once someone else approves it. */
export function proposeWording(s: AutomationState, t: Template, body: string, by: string, at: string): AutomationState {
  const cur = wordingOf(t, s);
  return { ...s, wording: { ...s.wording, [t.id]: { ...cur, pending: { body, by, at } } } };
}

export function approveWording(s: AutomationState, t: Template, by: string): { ok: true; state: AutomationState } | { ok: false; error: string } {
  const cur = wordingOf(t, s);
  if (!cur.pending) return { ok: false, error: 'Nothing is waiting for approval.' };
  if (cur.pending.by === by) return { ok: false, error: 'Someone else must approve your change.' };
  return { ok: true, state: { ...s, wording: { ...s.wording, [t.id]: { body: cur.pending.body, version: cur.version + 1 } } } };
}

/** People whose birthday is on this date (MM-DD), adults and teenagers with a known date. */
export const birthdaysOn = (dir: Directory, date: string): Recipient[] => dir.all.filter((r) => r.kind !== 'staff' && r.birthday === date.slice(5) && !r.deceased);

/** Run the birthday greeting for one day. Running it again the same day sends nothing new. */
export function runBirthdays(s: AutomationState, date: string, env: Env): { log: CommsLog; sent: number; skipped?: string } {
  if (!birthdaySenders(s).includes('Gracefields CMS')) return { log: env.log, sent: 0, skipped: s.legacyBirthday ? 'The old Mnotify job is sending greetings.' : 'The birthday greeting is off.' };
  const t = TEMPLATES.find((x) => x.id === 'tpl-birthday')!;
  const people = birthdaysOn(env.dir, date);
  const res = send({ id: `auto-birthday-${date}`, senderId: 'system', kind: 'general', purpose: 'birthday', channels: ['sms'], audience: { kind: 'people', keys: people.map((p) => p.key) }, body: wordingOf(t, s).body, templateId: t.id }, env);
  return { log: record(env.log, res), sent: res.deliveries.filter((d) => d.status === 'Sent' || d.status === 'Waiting').length };
}
