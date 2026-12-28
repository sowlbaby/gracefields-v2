import { useSyncExternalStore } from 'react';
import { MemberSession, SignInState, emptySignIn } from './signin';
import { clearPasskeys } from './passkey';

/**
 * Who is using the member app on this phone, and the sign in records.
 * SERVER: the session is an HttpOnly cookie and the records live on the server. In the prototype they
 * live in memory; only the chosen sample person's id is kept for the tab so a reload stays signed in.
 * No codes, PINs, giving or prayer are ever written to browser storage.
 */
const KEY = 'gfc_member_session';
const DEVICE_KEY = 'gfc_member_device';

interface State {
  /** null when signed out. The Member persona from the role switcher starts as Kofi. */
  session: MemberSession | null;
  signedOut: boolean;
  records: SignInState;
  /** Shown once after the first sign in. */
  setupDone: Record<string, true>;
  /** The church office queue for "I am a member" and visitor forms. Names only. */
  officeQueue: { kind: 'link' | 'visitor' | 'problem'; name: string; phone: string; at: string; duplicateOf?: string; note?: string }[];
}

const read = (): Pick<State, 'session' | 'signedOut'> => {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return { session: null, signedOut: false };
    const v = JSON.parse(raw) as { userId?: string; trusted?: boolean; signedOut?: boolean };
    if (v.signedOut) return { session: null, signedOut: true };
    if (!v.userId) return { session: null, signedOut: false };
    const now = new Date().toISOString();
    return { session: { userId: v.userId, device: deviceId(), trusted: !!v.trusted, signedInAt: now, lastActive: now }, signedOut: false };
  } catch {
    return { session: null, signedOut: false };
  }
};

let state: State = { ...read(), records: emptySignIn(), setupDone: {}, officeQueue: [] };
const subs = new Set<() => void>();

function persist() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state.session ? { userId: state.session.userId, trusted: state.session.trusted } : { signedOut: state.signedOut }));
  } catch {
    // Storage blocked: the session simply lasts until the page closes.
  }
}

export function getMember(): State {
  return state;
}

export function setMember(next: Partial<State>) {
  state = { ...state, ...next };
  if ('session' in next || 'signedOut' in next) persist();
  subs.forEach((f) => f());
}

export function subscribeMember(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}

export function useMember(): State {
  return useSyncExternalStore(subscribeMember, getMember, getMember);
}

/** A random id for this browser, standing in for the device id the server would issue. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = 'dev-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'dev-preview';
  }
}

export function startSession(userId: string, trusted: boolean) {
  const now = new Date().toISOString();
  setMember({ session: { userId, device: deviceId(), trusted, signedInAt: now, lastActive: now }, signedOut: false });
}

export function touch() {
  if (!state.session) return;
  state = { ...state, session: { ...state.session, lastActive: new Date().toISOString() } };
}

/** Sign out clears the session, anything saved on this phone for the app, and push for this phone. */
export async function endSession() {
  setMember({ session: null, signedOut: true });
  clearPasskeys();
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('gfc_member_') && k !== DEVICE_KEY) localStorage.removeItem(k);
  } catch {
    // nothing saved
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    await sub?.unsubscribe();
    // SERVER: also removes this phone's push registration.
  } catch {
    // push not set up
  }
}

/** The role switcher's Member persona: Kofi, without the PIN steps. */
export function previewAsKofi() {
  if (!state.session) startSession('u-agyemang', true);
}

if (import.meta.env?.DEV && typeof window !== 'undefined') {
  // Browser tests move the clock on the session.
  (window as unknown as { __memberSession: unknown }).__memberSession = { getMember, setMember };
}
