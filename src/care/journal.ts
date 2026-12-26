import { DemoUser } from '../settings/types';
import { createRequest, NewRequest, Result } from './requests';
import { CareStore, JournalEntry } from './types';

/**
 * PC8: the pastor's journal, in place of the booklet. Belongs only to its owner: no grant, role or
 * emergency access opens it. SERVER: kept in its own table with its own access rule.
 */

export const journalOf = (user: DemoUser, store: CareStore) => store.journal.filter((j) => j.ownerId === user.id);

export function addEntry(user: DemoUser, input: { personName?: string; note: string; remindOn?: string; prayToday?: boolean }, store: CareStore, now: string): Result<JournalEntry> {
  const note = input.note.trim();
  if (!note) return { ok: false, why: 'Write a short note.' };
  const entry: JournalEntry = { kind: 'journal', id: `jn-${now.replace(/\D/g, '').slice(0, 14)}-${store.journal.length + 1}`, ownerId: user.id, personName: input.personName?.trim() || undefined, note, remindOn: input.remindOn || undefined, prayToday: !!input.prayToday, createdAt: now };
  return { ok: true, store: { ...store, journal: [entry, ...store.journal] }, value: entry };
}

function own(user: DemoUser, store: CareStore, id: string) {
  const e = store.journal.find((j) => j.id === id);
  return e && e.ownerId === user.id ? e : undefined;
}

export function updateEntry(user: DemoUser, id: string, patch: Partial<Pick<JournalEntry, 'personName' | 'note' | 'remindOn' | 'prayToday'>>, store: CareStore): Result<JournalEntry> {
  const e = own(user, store, id);
  if (!e) return { ok: false, why: 'Not found.' };
  const next = { ...e, ...patch };
  return { ok: true, store: { ...store, journal: store.journal.map((j) => (j.id === id ? next : j)) }, value: next };
}

export function deleteEntry(user: DemoUser, id: string, store: CareStore): Result<null> {
  if (!own(user, store, id)) return { ok: false, why: 'Not found.' };
  return { ok: true, store: { ...store, journal: store.journal.filter((j) => j.id !== id) }, value: null };
}

export function searchJournal(entries: JournalEntry[], q: string): JournalEntry[] {
  const t = q.trim().toLowerCase();
  return t ? entries.filter((e) => e.note.toLowerCase().includes(t) || (e.personName ?? '').toLowerCase().includes(t)) : entries;
}

/** Reminders due on or before today. */
export const dueReminders = (entries: JournalEntry[], day: string) => entries.filter((e) => e.remindOn && e.remindOn <= day);

/**
 * Turn an entry into a prayer request. The pastor chooses what text to copy; nothing is copied
 * that they did not choose. The entry stays in the journal.
 */
export function entryToRequest(user: DemoUser, id: string, input: NewRequest, store: CareStore, now: string) {
  if (!own(user, store, id)) return { ok: false as const, why: 'Not found.' };
  return createRequest(user, { ...input, source: 'Pastor' }, store, now);
}
