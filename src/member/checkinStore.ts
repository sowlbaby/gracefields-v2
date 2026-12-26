import { useSyncExternalStore } from 'react';
import { SendResult, Waiting, enqueue, flush } from './checkin';

/**
 * Check ins waiting to send, kept on the phone so they survive closing the app. Only the session,
 * the scanned code and the time are kept: nothing about giving, prayer or the family.
 * Bible study check ins are held here too (SERVER: the attendance service records both parts).
 */
const KEY = 'gfc_member_queue';

interface State {
  queue: Waiting[];
  /** Bible study and other parts the live session does not hold: userId > session ids. */
  done: Record<string, string[]>;
  /** The last refusal after reconnecting, shown once with a next step. */
  refused: { sessionId: string; why: string } | null;
}

const load = (): Waiting[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Waiting[];
  } catch {
    return [];
  }
};
let state: State = { queue: typeof window === 'undefined' ? [] : load(), done: {}, refused: null };
const subs = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  if ('queue' in next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.queue));
    } catch {
      // Storage blocked: the item waits only while the app stays open.
    }
  }
  subs.forEach((f) => f());
};
export const getCheckins = () => state;
export const useCheckins = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    getCheckins,
    getCheckins,
  );

export function saveWaiting(item: Waiting) {
  set({ queue: enqueue(state.queue, item) });
}
export function markDone(userId: string, sessionId: string) {
  const mine = state.done[userId] ?? [];
  if (!mine.includes(sessionId)) set({ done: { ...state.done, [userId]: [...mine, sessionId] } });
}
export const clearRefused = () => set({ refused: null });

/** Sends what is waiting, once the connection is back. */
export function sendWaiting(send: (w: Waiting) => SendResult | 'offline') {
  if (!state.queue.length) return;
  const r = flush(state.queue, send);
  set({ queue: r.left, refused: r.refused[0] ? { sessionId: r.refused[0].item.sessionId, why: r.refused[0].why } : state.refused });
}

export const waitingFor = (userId: string) => state.queue.filter((q) => q.userId === userId);
export const forgetQueue = () => set({ queue: [], done: {}, refused: null });

if (import.meta.env?.DEV && typeof window !== 'undefined') {
  (window as unknown as { __memberCheckins: unknown }).__memberCheckins = { getCheckins };
}
