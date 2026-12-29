import { useSyncExternalStore } from 'react';
import { applyOutcome, GivingAccount, OnlinePayment, outcomeFor, sampleAccounts } from './giving';

/**
 * Payment accounts and online payments live in memory only, like care and finance: never in browser
 * storage or the offline cache (member Part 13 check 10). A reload starts from the sample accounts.
 * SERVER: the only store. It starts payments with the provider and receives its confirmations.
 */

export interface GivingState {
  accounts: GivingAccount[];
  payments: OnlinePayment[];
}

let state: GivingState = { accounts: sampleAccounts(), payments: [] };
const listeners = new Set<() => void>();

export const readGiving = () => state;

export function writeGiving(next: Partial<GivingState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function subscribeGiving(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useGiving() {
  return useSyncExternalStore(subscribeGiving, readGiving, readGiving);
}

/** How long the simulated provider takes to answer. */
export const PROVIDER_DELAY = 2500;

/** Stands in for the provider's confirmation reaching the server. */
export function simulateProvider(id: string, delay = PROVIDER_DELAY) {
  window.setTimeout(() => {
    const p = state.payments.find((x) => x.id === id);
    if (!p) return;
    writeGiving({ payments: applyOutcome(state.payments, id, outcomeFor(p), new Date().toISOString()) });
  }, delay);
}

/** Back to the sample accounts (tests). */
export function resetGiving() {
  writeGiving({ accounts: sampleAccounts(), payments: [] });
}
