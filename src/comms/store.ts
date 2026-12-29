import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useSettings } from '../context/SettingsContext';
import { getSetting } from '../settings/resolver';
import { integrationOf } from '../settings/system';
import { accessOf } from '../settings/access';
import { DemoUser } from '../settings/types';
import { getDirectory } from './directory';
import { fromNameFor } from './email';
import { scopeName } from '../settings/branches';
import { sampleAnnouncements, sampleChat, sampleLog } from './sample';
import { ChatStore, EMPTY_CHAT, withDefaults } from './chat';
import { Prefs } from './preferences';
import { Announcement } from './announcements';
import type { DeliveryStore } from './reportDelivery';
import { EMPTY_DELIVERY } from './reportDeliverySeed';
export { announcementPath } from './announcements';
import { SEED_STATE } from '../settings/seed';
import { CommsLog, CommsSettings, Env, creditsUsed } from './service';
import { AutomationState, SEED_AUTOMATIONS } from './automations';
import { testPath } from '../settings/approvals';
import { AudienceFilter } from './types';
import { Consent, ConsentChannel, Purpose } from './types';
import { COMMS_KEY } from './readState';

/**
 * What the service has sent, opt outs staff recorded, and which notices each user has read.
 * Kept in this browser for the prototype. SERVER: campaigns, deliveries, opt_outs and
 * notification_preferences tables.
 */

export interface OptOut {
  id: string;
  key: string;
  channel: ConsentChannel;
  /** 'all' covers every purpose. */
  purpose: Purpose | 'all';
  by: string;
  at: string;
  how: 'Recorded by staff' | 'Opt out link' | 'Email unsubscribe';
}

export interface SavedAudience {
  id: string;
  name: string;
  filter: AudienceFilter;
  ownerId: string;
}

export interface CommsStore {
  log: CommsLog;
  optOuts: OptOut[];
  read: Record<string, string[]>;
  saved: SavedAudience[];
  automations: AutomationState;
  /** Mnotify credit bought, less test-free sends. Sample: low, to show the alert. */
  creditBought: number;
  announcements: Announcement[];
  /** Reports sent by email: deliveries, secure links, outside addresses, schedules. */
  reports: DeliveryStore;
  chat: ChatStore;
  /** My preferences, per person. */
  prefs: Record<string, Prefs>;
}

const KEY = COMMS_KEY;
export const EMPTY_COMMS: CommsStore = { log: { campaigns: [], deliveries: [] }, optOuts: [], read: {}, saved: [], automations: SEED_AUTOMATIONS, creditBought: 1850, announcements: [], reports: EMPTY_DELIVERY, chat: EMPTY_CHAT, prefs: {} };
let cache: CommsStore | null = null;
const listeners = new Set<() => void>();

/**
 * The sample history is built by sending every sample message through the service, which is slow, so
 * it is built only when something first reads it (the top bar on every page reads only notices and chat).
 */
function lazyLog(make: () => CommsLog): CommsLog {
  let made: CommsLog | undefined;
  const get = () => (made ??= make());
  return {
    get campaigns() {
      return get().campaigns;
    },
    get deliveries() {
      return get().deliveries;
    },
  };
}

export function readComms(): CommsStore {
  if (cache) return cache;
  let s = EMPTY_COMMS;
  try {
    const raw = window.localStorage.getItem(KEY);
    const seed = commsSettings(SEED_STATE);
    s = raw ? { ...EMPTY_COMMS, ...JSON.parse(raw) } : { ...EMPTY_COMMS, log: lazyLog(() => sampleLog(seed)) };
    // Stores saved before announcements existed get the sample ones too.
    if (!raw || !('announcements' in JSON.parse(raw))) s = { ...s, announcements: sampleAnnouncements(seed) };
    if (!raw || !('chat' in JSON.parse(raw))) s = { ...s, chat: sampleChat() };
    s = { ...s, chat: withDefaults(s.chat) };
  } catch {
    // Private windows and blocked storage: start empty.
  }
  cache = s;
  return s;
}

export function writeComms(next: CommsStore) {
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

/** Consent from the person's record, with recorded opt outs applied. */
export function consentWith(optOuts: OptOut[], prefs: Record<string, Prefs> = {}) {
  const dir = getDirectory();
  const byKey = new Map<string, OptOut[]>();
  for (const o of optOuts) byKey.set(o.key, [...(byKey.get(o.key) ?? []), o]);
  return (key: string): Consent | undefined => {
    // The person's own choices replace the record; opt outs staff recorded still apply.
    const base = prefs[key]?.consent ?? dir.consent.get(key);
    const outs = byKey.get(key);
    if (!base || !outs) return base;
    const c = JSON.parse(JSON.stringify(base)) as Consent;
    for (const o of outs) for (const p of Object.keys(c[o.channel]) as Purpose[]) if (o.purpose === 'all' || o.purpose === p) c[o.channel][p] = false;
    return c;
  };
}

export const creditLeft = (s: CommsStore) => s.creditBought - creditsUsed(s.log);

export function commsSettings(state: typeof SEED_STATE, store?: CommsStore): CommsSettings {
  const v = (k: string) => getSetting(state, `comm.${k}`).value;
  return {
    quietStart: String(v('quietStart')),
    quietEnd: String(v('quietEnd')),
    bulkApproval: Number(v('bulkApproval')),
    weeklyLimit: Number(v('weeklyLimit')),
    testMode: Boolean(v('testMode')),
    smsConnected: integrationOf(state, 'mnotify').connected,
    senderId: (b) => String(getSetting(state, 'comm.senderId', b).value),
    smsRate: Number(v('smsRate')),
    reserveCredit: Number(v('reserveCredit')),
    // Worked out when a send asks, so reading the settings never builds the sample history.
    get credit() {
      return store ? creditLeft(store) : undefined;
    },
    approvalPath: (recipients, branchId, submittedBy) => testPath(state, { chainId: 'bulk-sms', branchId, recipients, submittedBy }).steps.map((x) => ({ position: x.position, people: x.people, skipped: x.skipped, blocked: x.blocked })),
    timeZone: (b) => String(getSetting(state, 'comm.timeZone', b).value),
    // Saved settings from before email existed have no entry: treat as connected, like the seed.
    emailConnected: integrationOf(state, 'email')?.connected ?? true,
    fromName: (b) => fromNameFor(String(v('fromName')), b && b !== 'ahodwo' ? scopeName(b) : null),
    replyTo: String(v('replyTo')),
  };
}

export function useComms() {
  const { state, user } = useSettings();
  const store = useSyncExternalStore(subscribe, readComms, () => EMPTY_COMMS);
  const settings = useMemo(() => commsSettings(state, store), [state, store]);
  const env = useCallback(
    (now = new Date().toISOString()): Env => ({ users: Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, dir: getDirectory(), now, settings, log: readComms().log, consentOf: consentWith(readComms().optOuts, readComms().prefs), prefsOf: (k) => readComms().prefs[k] }),
    [settings, state],
  );
  return { store, user, settings, env, write: writeComms };
}

