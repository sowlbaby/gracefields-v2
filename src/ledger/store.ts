import { useSyncExternalStore } from 'react';
import { DEMO_TODAY, INITIAL_CAMPAIGNS, INITIAL_ENTRIES, INITIAL_PLEDGES } from '../data/financeData';
import { SampleGiving, sampleGiving } from './samples';
import { GivingState } from './types';

/**
 * The member giving ledger lives in memory only, like care and finance: never in browser storage
 * (member Part 13 check 10). The one exception is an unsent log, kept by drafts.ts until it sends.
 * SERVER: the only store; it checks every rule again.
 */

let seed: SampleGiving | null = null;
/** Built once: Finance starts with the samples' income so the books and ledgers agree. */
export const seedGiving = () => (seed ??= sampleGiving(INITIAL_ENTRIES, INITIAL_PLEDGES, INITIAL_CAMPAIGNS));

let state: GivingState | null = null;
const subs = new Set<() => void>();

export const readLedger = (): GivingState => (state ??= seedGiving().state);

export function writeLedger(next: GivingState) {
  if (next === state) return;
  state = next;
  subs.forEach((f) => f());
}

export function subscribeLedger(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

export const useLedgerState = () => useSyncExternalStore(subscribeLedger, readLedger, readLedger);

/** The time used for actions: the demo's day, with the real time of day. */
export const nowAt = () => `${DEMO_TODAY}T${new Date().toISOString().slice(11)}`;

/** Screenshots stay in this tab's memory only. SERVER: private storage, opened through short lived links. */
const proofs = new Map<string, string>();
export function keepProof(id: string, file: Blob) {
  proofs.set(id, URL.createObjectURL(file));
}
export const proofUrl = (id: string) => proofs.get(id);
