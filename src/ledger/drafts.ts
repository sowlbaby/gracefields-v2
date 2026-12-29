import { useSyncExternalStore } from 'react';
import { LogInput } from './rules';

/**
 * A payment logged without internet waits on the phone and sends when the connection is back.
 * This is the one giving record kept on the phone: only the unsent log (never the ledger, totals or a
 * screenshot), removed once sent and at sign out. Its clientKey makes a second send the same payment.
 */
const KEY = 'gfc_giving_drafts';

export interface Draft {
  input: Omit<LogInput, 'proof'>;
  memberName: string;
  savedAt: string;
  /** Why it could not be sent once the phone was back online. */
  error?: string;
}

const load = (): Draft[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Draft[];
  } catch {
    return [];
  }
};
let drafts: Draft[] = typeof window === 'undefined' ? [] : load();
const subs = new Set<() => void>();
const set = (next: Draft[]) => {
  drafts = next;
  try {
    if (next.length) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the draft waits only while the app stays open.
  }
  subs.forEach((f) => f());
};

export const getDrafts = () => drafts;
export const useDrafts = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    getDrafts,
    getDrafts,
  );

export function saveDraft(d: Draft) {
  set([...drafts.filter((x) => x.input.clientKey !== d.input.clientKey), d]);
}
export const removeDraft = (clientKey: string) => set(drafts.filter((x) => x.input.clientKey !== clientKey));
export const draftsFor = (memberId: string) => drafts.filter((d) => d.input.memberId === memberId);
/** Sign out removes every unsent log from the phone. */
export const forgetDrafts = () => set([]);

/** Sends what is waiting. A refusal stays, with the reason, until the member removes it. */
export function sendDrafts(send: (d: Draft) => { ok: true } | { ok: false; why: string } | 'offline'): number {
  let sent = 0;
  for (const d of drafts) {
    if (d.error) continue;
    const r = send(d);
    if (r === 'offline') break;
    if (r.ok) {
      removeDraft(d.input.clientKey);
      sent++;
    } else set(drafts.map((x) => (x.input.clientKey === d.input.clientKey ? { ...x, error: r.why } : x)));
  }
  return sent;
}
