import { CONSENT_CHANNELS, Consent, ConsentChannel, NEUTRAL_TEXT, PrivateTopic, Purpose, PURPOSES } from './types';

/**
 * My preferences (spec P2) and push (P3). One record per person.
 * Purposes by channel are the person's consent; tasks and chat have their own rows.
 * SERVER: notification_preferences and push_devices tables.
 */

export type TaskTopic = 'tasks' | 'chat' | 'essential';
export type Topic = Purpose | TaskTopic;
export const TOPIC_LABEL: Record<Topic, string> = {
  service: 'Service news',
  events: 'Events',
  giving: 'Giving and receipts',
  birthday: 'Birthdays',
  tasks: 'Tasks and approvals',
  chat: 'Chat messages and mentions',
  essential: 'Login codes and safety alerts',
};
export const TOPICS: Topic[] = [...PURPOSES, 'tasks', 'chat', 'essential'];
export type GridChannel = 'in-app' | ConsentChannel;
export const GRID_CHANNELS: GridChannel[] = ['in-app', 'push', 'sms', 'email', 'whatsapp'];
export const LANGUAGES = { en: 'English', tw: 'Twi', fr: 'French' } as const;
export type Language = keyof typeof LANGUAGES;

export type PushState = 'off' | 'on' | 'denied' | 'unavailable';

export interface Prefs {
  /** Purposes by channel. Missing means the church record's consent applies. */
  consent?: Consent;
  /** Tasks and chat by channel (in app is always on). */
  tasks: Record<'push' | 'email' | 'sms', boolean>;
  chat: Record<'push', boolean>;
  /** Own quiet hours; urgent notices and login codes still arrive. */
  quiet?: { start: string; end: string };
  /** Join general updates into one push a day. */
  dailySummary: boolean;
  summaryTime: string;
  language: Language;
  /** Show the amount in receipt messages. Off by default: phones are shared and lock screens show text. */
  receiptAmount: boolean;
  push: PushState;
  pushAt?: string;
}

export const DEFAULT_PREFS: Prefs = { tasks: { push: true, email: false, sms: false }, chat: { push: true }, dailySummary: false, summaryTime: '18:00', language: 'en', receiptAmount: false, push: 'off' };

/** Why a cell cannot be changed, or null when it can. */
export function lockReason(topic: Topic, ch: GridChannel): string | null {
  if (topic === 'essential') return 'Always on. Login codes and safety alerts keep your account and people safe.';
  if (ch === 'in-app') return topic === 'tasks' || topic === 'chat' ? 'Tasks and chats always show in the app.' : 'News always shows in the app. Mute topics from the bell.';
  if (topic === 'chat' && ch !== 'push') return 'Chat stays in the app. It is never copied to SMS, email or WhatsApp.';
  if (topic === 'tasks' && ch === 'whatsapp') return 'Tasks are not sent by WhatsApp.';
  return null;
}

/** The value shown in a cell. */
export function cellOn(p: Prefs, base: Consent | undefined, topic: Topic, ch: GridChannel): boolean {
  if (topic === 'essential') return ch === 'in-app' || ch === 'sms' || ch === 'email';
  if (ch === 'in-app') return true;
  if (topic === 'chat') return ch === 'push' && p.chat.push;
  if (topic === 'tasks') return ch !== 'whatsapp' && p.tasks[ch];
  const c = p.consent ?? base;
  return c ? c[ch][topic] : false;
}

export function setCell(p: Prefs, base: Consent | undefined, topic: Topic, ch: GridChannel, on: boolean): Prefs {
  if (lockReason(topic, ch)) return p;
  if (topic === 'chat') return { ...p, chat: { push: on } };
  if (topic === 'tasks') return { ...p, tasks: { ...p.tasks, [ch]: on } };
  const c = JSON.parse(JSON.stringify(p.consent ?? base ?? Object.fromEntries(CONSENT_CHANNELS.map((x) => [x, Object.fromEntries(PURPOSES.map((y) => [y, false]))])))) as Consent;
  c[ch as ConsentChannel][topic as Purpose] = on;
  return { ...p, consent: c };
}

const valid = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function setQuiet(p: Prefs, start: string, end: string): { ok: true; prefs: Prefs } | { ok: false; error: string } {
  if (!valid(start) || !valid(end)) return { ok: false, error: 'Use a time like 21:00.' };
  if (start === end) return { ok: false, error: 'Start and end must be different.' };
  return { ok: true, prefs: { ...p, quiet: { start, end } } };
}

/* ---------- Push ---------- */

export interface DeviceInfo {
  hasNotification: boolean;
  hasServiceWorker: boolean;
  ios: boolean;
  /** Opened from the Home Screen. */
  standalone: boolean;
}

export function deviceInfo(): DeviceInfo {
  if (typeof window === 'undefined') return { hasNotification: false, hasServiceWorker: false, ios: false, standalone: false };
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  return { hasNotification: 'Notification' in window, hasServiceWorker: 'serviceWorker' in navigator, ios, standalone };
}

export type PushStep = { step: 'add-to-home' } | { step: 'ask' } | { step: 'unavailable'; why: string };

/** On iPhone push only works from the Home Screen, so guide that first. */
export function pushStep(d: DeviceInfo): PushStep {
  if (d.ios && !d.standalone) return { step: 'add-to-home' };
  if (!d.hasNotification || !d.hasServiceWorker) return { step: 'unavailable', why: 'This browser cannot show notifications.' };
  return { step: 'ask' };
}

/** What lock screens show. Private topics never show content. */
export function lockScreenText(n: { title: string; topic?: PrivateTopic | Topic; private?: boolean }): string {
  const priv: string[] = ['prayer', 'pastoral', 'welfare', 'safeguarding', 'giving'];
  if (n.private || (n.topic && priv.includes(n.topic))) return NEUTRAL_TEXT;
  return n.title.length > 60 ? `${n.title.slice(0, 57)}…` : n.title;
}

/** Where important items go when push is not on: in the app, and SMS if not opened in time. */
export const fallbackText = (p: Prefs) => (p.push === 'on' ? 'Important items come by push. SMS is used only if you do not open them in time.' : 'Push is off, so important items show in the app and come by SMS if you do not open them in time.');
