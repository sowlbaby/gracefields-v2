import { useSyncExternalStore } from 'react';
import { CareCtx } from './access';
import { sampleCare, SAMPLE_CARE_CONFIG } from './sample';
import { CareConfig, CareStore } from './types';

/**
 * Care data lives in memory only: never in browser storage, the offline cache or page addresses.
 * A reload starts again from sample data. SERVER: the API is the only store, and drafts autosave there, encrypted.
 */

let state: CareStore = sampleCare();
const listeners = new Set<() => void>();

export function readCare(): CareStore {
  return state;
}

export function writeCare(next: CareStore) {
  state = next;
  listeners.forEach((l) => l());
}

export function subscribeCare(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

// Development only: browser checks act as the server, changing the store while a screen is open.
if (typeof window !== 'undefined' && (import.meta as { env?: { DEV?: boolean } }).env?.DEV) (window as unknown as Record<string, unknown>).__careStore = { readCare, writeCare };

/** Back to sample data (tests and sign out). */
export function resetCare() {
  writeCare(sampleCare());
}

let config: CareConfig = SAMPLE_CARE_CONFIG;

/** Settings feed the lead and deputy in here (see CareSettingsBridge). */
export function setCareConfig(patch: Partial<CareConfig>) {
  const next = { ...config, ...patch };
  if (JSON.stringify(next) === JSON.stringify(config)) return;
  config = next;
  listeners.forEach((l) => l());
}

export const careConfig = () => config;

export const careCtx = (now = new Date().toISOString()): CareCtx => ({ config, grants: state.grants, now });

/** The care store, updating when anything changes. */
export function useCare() {
  const store = useSyncExternalStore(subscribeCare, readCare);
  return { store, write: writeCare };
}
