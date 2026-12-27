import { AkRecord, localPhone, phoneComplete } from './core';
import type { Count } from './today';
import { total } from './today';

/**
 * AK13 to AK16 rules: the duty roster and its statuses, the lead's checklist, the service report and
 * paper rows. SERVER: the roster comes from Services; the report and paper rows are saved there.
 */

/* ---------------- Duty (AK13, AK14) ---------------- */

export const POSITIONS = ['Main door', 'Registration desk', 'Seating', 'Car park', "Children's area"] as const;
export type Position = (typeof POSITIONS)[number];

/** Five lines or fewer for each position. SERVER: Settings > positions and guides. */
export const GUIDES: Record<Position, string[]> = {
  'Main door': ['Smile and greet everyone by name if you can.', 'Ask new faces: "Is this your first time with us?"', 'Walk visitors to the registration desk.', 'Keep the doorway clear.'],
  'Registration desk': ['Register visitors on the phone or tablet.', 'Number first, then name, then the last page.', 'Pass the phone for prayer requests. Never read them.', 'Show the QR when the queue is long.'],
  Seating: ['Keep two rows near the front for visitors.', 'Seat latecomers during songs, not the sermon.', 'Count the room when the lead asks.'],
  'Car park': ['Guide cars into the marked spaces.', 'Keep the gate and the ambulance lane clear.', 'Point visitors to the main door.'],
  "Children's area": ['Only children\'s workers check children in.', 'Every child leaves with the pickup code.', 'Send any concern to the safeguarding lead.'],
};

export type DutyStatus = 'pending' | 'confirmed' | 'cannot' | 'swap' | 'arrived';

export interface DutySlot {
  name: string;
  position: Position;
  arrive: string;
  status: DutyStatus;
  /** A swap request or a reason for not coming. */
  note?: string;
}

export interface DutyDay {
  day: string;
  lead: string;
  dress: string;
  slots: DutySlot[];
  checklist: Record<string, boolean>;
  messages: { at: string; by: string; text: string }[];
}

export const CHECKLIST = ['QR printed', 'Tablets charged', 'Forms and pens', 'Welcome packs', 'Seats kept'];

/** Team status for the lead: Confirmed, Arrived or Missing. Not here after their time, or cannot come, is Missing. */
export function teamStatus(s: DutySlot, now: Date, day: string): 'Confirmed' | 'Arrived' | 'Missing' | 'Not confirmed' {
  if (s.status === 'arrived') return 'Arrived';
  if (s.status === 'cannot' || s.status === 'swap') return 'Missing';
  const late = now.getTime() > new Date(`${day}T${s.arrive}:00`).getTime();
  if (late) return 'Missing';
  return s.status === 'confirmed' ? 'Confirmed' : 'Not confirmed';
}

/** Move someone to another position, or put someone else in their place. */
export function moveSlot(d: DutyDay, name: string, to: { position?: Position; replaceWith?: string }): DutyDay {
  return {
    ...d,
    slots: d.slots.map((s) => {
      if (s.name !== name) return s;
      if (to.replaceWith) return { ...s, name: to.replaceWith, status: 'pending', note: `In place of ${name}` };
      return to.position ? { ...s, position: to.position } : s;
    }),
  };
}

/** One short message to the team on duty. */
export const MESSAGE_MAX = 160;
export function teamMessage(text: string): string | null {
  const t = text.trim();
  return t && t.length <= MESSAGE_MAX ? t : null;
}

/* ---------------- Service report (AK15, check 13) ---------------- */

export interface DayTotals {
  visitors: number;
  firstTime: number;
  returning: number;
  contactAllowed: number;
  prayer: number;
  waiting: number;
  noOwner: number;
}

/**
 * The one count of a day's visitors. Home, Today's visitors, the service report and what is sent to the
 * Dashboard and Analytics all use it, so they cannot disagree. Hidden records are left out. A member
 * registered by mistake stays a visitor record, marked To check, until the Church Secretary sorts it out.
 */
export function dayTotals(rows: AkRecord[]): DayTotals {
  const v = rows.filter((r) => !r.hidden);
  return {
    visitors: v.length,
    firstTime: v.filter((r) => r.visit <= 1).length,
    returning: v.filter((r) => r.visit > 1).length,
    contactAllowed: v.filter((r) => r.contact === 'yes').length,
    prayer: v.filter((r) => r.prayer).length,
    waiting: v.filter((r) => r.status === 'waiting').length,
    noOwner: v.filter((r) => r.status !== 'waiting' && !r.owner).length,
  };
}

export interface ServiceReport {
  sessionId: string;
  totals: DayTotals;
  headcount?: number;
  wentWell: string;
  problems: string;
  needed: string;
  submittedAt?: string;
  submittedBy?: string;
  /** Sent with records still waiting: how many. */
  waitingAtSubmit?: number;
  to: string[];
}

/** Submit is blocked while records wait, unless the lead accepts sending with the number shown. */
export function canSubmit(r: Pick<ServiceReport, 'totals'>, acceptWaiting: boolean): boolean {
  return r.totals.waiting === 0 || acceptWaiting;
}

export const headcountTotal = (c?: Count) => (c ? total(c) : undefined);

/* ---------------- Paper forms (AK16) ---------------- */

export interface PaperRow {
  id: string;
  first: string;
  last: string;
  phone: string;
  area: string;
  ageGroup: 'adult' | 'youth' | 'child';
  source: string;
  contact: '' | 'yes' | 'no';
  prayer: boolean;
}

export const emptyRow = (id: string): PaperRow => ({ id, first: '', last: '', phone: '', area: '', ageGroup: 'adult', source: '', contact: '', prayer: false });
export const rowBlank = (r: PaperRow) => !r.first.trim() && !r.last.trim() && !r.phone.trim() && !r.area.trim();

/** What a paper row still needs. Paper often has no number; that is allowed. */
export function rowProblems(r: PaperRow): ('first' | 'phone' | 'contact')[] {
  if (rowBlank(r)) return [];
  const out: ('first' | 'phone' | 'contact')[] = [];
  if (!r.first.trim()) out.push('first');
  if (r.phone.trim() && !phoneComplete(r.phone)) out.push('phone');
  if (r.ageGroup !== 'child' && r.phone.trim() && !r.contact) out.push('contact');
  return out;
}

/** The same number twice in one batch is the same paper entered twice, or a family: flag it. */
export function repeatedPhones(rows: PaperRow[]): string[] {
  const seen = new Map<string, number>();
  for (const r of rows) if (phoneComplete(r.phone)) seen.set(localPhone(r.phone), (seen.get(localPhone(r.phone)) ?? 0) + 1);
  return [...seen].filter(([, n]) => n > 1).map(([p]) => p);
}

/** A paper date: today or up to 14 days back, never in the future. */
export function paperDateOk(date: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return false;
  return (Date.parse(today) - Date.parse(date)) / 86_400_000 <= 14;
}

/** SERVER: Settings > retention. Paper is kept until the next month's audit, then shredded. */
export const PAPER_RETENTION = 'Keep the papers in the office box until the end of next month, then shred them.';
