import { useSyncExternalStore } from 'react';
import { GivingAccount, sampleAccounts } from './giving';

/**
 * The church's payment accounts per branch (the official payment details members pay into), in memory only.
 * A reload starts from the sample accounts. SERVER: the only store; changes need a second person's approval.
 */

export interface GivingState {
  accounts: GivingAccount[];
}

let state: GivingState = { accounts: sampleAccounts() };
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

/** Back to the sample accounts (tests). */
export function resetGiving() {
  writeGiving({ accounts: sampleAccounts() });
}
