import { useCallback, useSyncExternalStore } from 'react';
import { Dismissal, TrackedAction } from './insights';

/**
 * What a user did with insights: dismissed (with reason), assigned, tasks created, added to the
 * next meeting. Kept per user in this browser for the prototype.
 * SERVER: move to the analytics API so dismissals, assignments and the agenda are shared and audited.
 */

export interface Assignment {
  to: string;
  toName: string;
  at: string;
  by: string;
}

export interface AgendaItem {
  finding: string;
  at: string;
}

export interface InsightLog {
  dismissed: Record<string, Dismissal>;
  assigned: Record<string, Assignment>;
  actions: Record<string, TrackedAction>;
  agenda: Record<string, AgendaItem>;
}

const EMPTY: InsightLog = { dismissed: {}, assigned: {}, actions: {}, agenda: {} };
const keyOf = (userId: string) => `gf_insights_${userId}`;
const cache = new Map<string, InsightLog>();
const listeners = new Set<() => void>();

export function readLog(userId: string): InsightLog {
  const hit = cache.get(userId);
  if (hit) return hit;
  let log = EMPTY;
  try {
    const raw = window.localStorage.getItem(keyOf(userId));
    if (raw) log = { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    // Private windows and blocked storage: start empty.
  }
  cache.set(userId, log);
  return log;
}

export function writeLog(userId: string, change: (log: InsightLog) => InsightLog) {
  const next = change(readLog(userId));
  cache.set(userId, next);
  try {
    window.localStorage.setItem(keyOf(userId), JSON.stringify(next));
  } catch {
    // Still kept for this session.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useInsightLog(userId: string) {
  const log = useSyncExternalStore(subscribe, () => readLog(userId), () => EMPTY);
  const update = useCallback((change: (log: InsightLog) => InsightLog) => writeLog(userId, change), [userId]);
  return { log, update };
}

/** Remove one key from a record, keeping the rest. */
export function without<T>(rec: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _gone, ...rest } = rec;
  void _gone;
  return rest;
}
