import { isLive } from '../settings/access';
import type { BranchId, DemoUser } from '../settings/types';
import { AkRecord, AkSession } from './core';

/**
 * AK10 to AK12 rules: who sees today's list, the list's filters, same day edits and "Added by mistake",
 * and the headcount. SERVER: the API applies the same cut off, branch and log on every read.
 */

/* ---------------- Access (check 7) ---------------- */

const AKWAABA_ROLES = ['akwaaba', 'akwaaba-lead'];

/** A person must hold a live Akwaaba role for that branch to open it. Another branch stays closed. */
export function canOpenAkwaaba(user: Pick<DemoUser, 'assignments'>, branch: BranchId, today?: string): boolean {
  return user.assignments.some((a) => AKWAABA_ROLES.includes(a.roleId) && isLive(a, today) && a.branchId === branch);
}

const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * What an usher may see: today's records of their own branch, nothing from before midnight and nothing
 * hidden as a mistake. The lead also sees what was hidden, to check it.
 */
export function visibleToday(records: AkRecord[], sessions: AkSession[], o: { branch: string; now?: Date; lead?: boolean }): AkRecord[] {
  const day = dayOf(o.now ?? new Date());
  const branchOf = (r: AkRecord) => sessions.find((s) => s.id === r.sessionId)?.branch;
  return records.filter((r) => dayOf(new Date(r.at)) === day && branchOf(r) === o.branch && (o.lead || !r.hidden));
}

/* ---------------- Today's visitors (AK10) ---------------- */

export type ListChip = 'all' | 'first' | 'returning' | 'waiting' | 'help' | 'hidden';
export const LIST_CHIPS: ListChip[] = ['all', 'first', 'returning', 'waiting', 'help'];

/** "Needs help": nobody owns them yet, the number or message failed, a pastor was asked for, or it waits to be checked. */
export const needsHelp = (r: AkRecord) => !r.member && (!r.owner || r.sms === 'failed' || !!r.checkNumber || !!r.seePastor || !!r.toCheck || !!r.review);

export function filterList(rows: AkRecord[], chip: ListChip, q: string): AkRecord[] {
  const words = q.trim().toLowerCase();
  return rows
    .filter((r) => (chip === 'hidden' ? !!r.hidden : !r.hidden))
    .filter((r) => {
      if (chip === 'first') return !r.member && r.visit === 1;
      if (chip === 'returning') return !r.member && r.visit > 1;
      if (chip === 'waiting') return r.status === 'waiting';
      if (chip === 'help') return needsHelp(r);
      return true;
    })
    .filter((r) => !words || `${r.title ?? ''} ${r.first} ${r.last}`.toLowerCase().includes(words))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** Fields an usher may correct on the day. Later corrections go to the Church Secretary. */
export const EDITABLE = ['first', 'last', 'area', 'whatsapp', 'source', 'invitedBy'] as const;
export type Editable = (typeof EDITABLE)[number];

export const canEdit = (r: AkRecord, now = new Date()) => dayOf(new Date(r.at)) === dayOf(now) && !r.hidden && !r.member && !r.sample;

/** Apply a same day correction. Only the allowed fields change, and the change is noted. */
export function editRecord(r: AkRecord, patch: Partial<Pick<AkRecord, Editable>>, by: string, now = new Date()): AkRecord | null {
  if (!canEdit(r, now)) return null;
  const clean: Partial<AkRecord> = {};
  for (const k of EDITABLE) if (patch[k] !== undefined && patch[k] !== r[k]) clean[k] = String(patch[k]).trim();
  if (!Object.keys(clean).length) return r;
  return { ...r, ...clean, edits: [...(r.edits ?? []), { at: now.toISOString(), by, fields: Object.keys(clean) }] };
}

/** "Added by mistake": a reason is needed; the record is hidden from lists and counts, never deleted. */
export function hideRecord(r: AkRecord, reason: string, by: string, now = new Date()): AkRecord | null {
  if (!reason.trim()) return null;
  return { ...r, hidden: { reason: reason.trim(), by, at: now.toISOString() } };
}

export const MISTAKE_REASONS = ['Registered twice', 'Wrong person', 'Test entry', 'Member, not a visitor'];

/* ---------------- Headcount (AK12) ---------------- */

export interface Count {
  men: number;
  women: number;
  youth: number;
  children: number;
}
export const COUNT_KEYS: (keyof Count)[] = ['men', 'women', 'youth', 'children'];
export const emptyCount = (): Count => ({ men: 0, women: 0, youth: 0, children: 0 });
export const total = (c: Count) => COUNT_KEYS.reduce((n, k) => n + (c[k] || 0), 0);

/** A number someone typed: whole, not below zero, not absurd. */
export const clampCount = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(9999, Math.round(v))) : 0);

/** The average of two counts. Halves are shared out so the groups add up to the averaged total. */
export function averageCounts(a: Count, b: Count): Count {
  const out = emptyCount();
  for (const k of COUNT_KEYS) out[k] = Math.floor((a[k] + b[k]) / 2);
  let short = Math.round((total(a) + total(b)) / 2) - total(out);
  for (const k of COUNT_KEYS) if (short > 0 && (a[k] + b[k]) % 2) { out[k] += 1; short -= 1; }
  return out;
}

/** How far apart two counts are, as a share of the larger total. Shown so the lead can decide. */
export function countGap(a: Count, b: Count): number {
  const big = Math.max(total(a), total(b));
  return big ? Math.abs(total(a) - total(b)) / big : 0;
}
