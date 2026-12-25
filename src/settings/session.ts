/**
 * Sign in rules from Settings > Security, kept in sessionStorage for the preview.
 * The server enforces the same rules; these only make them visible.
 */

const FAILS = 'gf_login_fails';
const SESSION = 'gf_session';

const read = <T,>(k: string, fallback: T): T => {
  try {
    const raw = sessionStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    if (v === null) sessionStorage.removeItem(k);
    else sessionStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private mode: rules still apply for this page view */
  }
};

/** In the preview, a password shorter than 6 characters counts as wrong. */
export const PREVIEW_MIN_PASSWORD = 6;

export const failedAttempts = () => read<number>(FAILS, 0);
export const recordFailure = () => {
  const n = failedAttempts() + 1;
  write(FAILS, n);
  return n;
};
export const clearFailures = () => write(FAILS, null);

export interface SessionInfo {
  start: number;
  last: number;
}
export const sessionInfo = () => read<SessionInfo | null>(SESSION, null);
export const startSession = (now = Date.now()) => write(SESSION, { start: now, last: now });
export const touchSession = (now = Date.now()) => {
  const s = sessionInfo();
  if (s) write(SESSION, { ...s, last: now });
};
export const endSession = () => write(SESSION, null);

/** Why a session should end now, or null. Sessions started before sign in existed are left alone. */
export function sessionExpiry(s: SessionInfo | null, now: number, idleMinutes: number, maxHours: number): 'idle' | 'max' | null {
  if (!s) return null;
  if (now - s.start >= maxHours * 3_600_000) return 'max';
  if (now - s.last >= idleMinutes * 60_000) return 'idle';
  return null;
}
