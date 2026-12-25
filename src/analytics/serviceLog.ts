import { BranchId } from '../settings/types';
import { specialOn } from './specialDays';
import { ASession } from './types';

/**
 * Planned against actual service times (spec A6, Phase 2). Sample data: the service log is kept
 * from July 2026 for Sunday services whose attendance was recorded. Worked out from the session
 * id, so it never moves the rest of the sample data.
 *
 * Stories: Branch 5 often starts late; the sermon is the segment that runs over most; Christmas
 * services are planned longer and are not judged against an ordinary Sunday.
 */

export const LOG_START = '2026-07-05';
/** Minutes late before a start or end counts as late. */
export const START_GRACE = 5;
export const END_GRACE = 10;

export interface Segment {
  name: string;
  planned: number;
  actual: number;
}

export interface Timing {
  sessionId: string;
  branchId: BranchId;
  date: string;
  plannedStart: string;
  /** Minutes after the planned start that the service began; negative = early. */
  startDelay: number;
  segments: Segment[];
  plannedMinutes: number;
  actualMinutes: number;
  /** Minutes the service ended after its planned end. */
  endDelay: number;
  special: boolean;
}

const PLAN: [string, number][] = [
  ['Praise and worship', 30],
  ['Prayer', 15],
  ['Offering', 15],
  ['Sermon', 45],
  ['Announcements and close', 15],
];

function hash(key: string): number {
  let h = 2166136261;
  for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const at = (hhmm: string, add: number) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m + add;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
export const clock = at;

/** The log entry for a Sunday service, or null when nothing was logged. */
export function timingOf(s: ASession): Timing | null {
  if (s.type !== 'sunday' || !s.recorded || s.date < LOG_START) return null;
  const h = (k: string) => hash(`${s.id}|${k}`);
  // About 1 in 12 services were not logged even though attendance was.
  if (h('logged') < 0.08) return null;
  const special = specialOn(s.date).some((d) => d.kind !== 'koinonia');
  const late = s.branchId === 'branch-5' ? 0.55 : 0.18;
  const startDelay = h('late') < late ? 6 + Math.floor(h('mins') * (s.branchId === 'branch-5' ? 20 : 12)) : Math.floor(h('mins') * 5) - 1;
  const segments: Segment[] = PLAN.map(([name, planned]) => {
    const p = special && name === 'Praise and worship' ? planned + 30 : planned;
    const spread = name === 'Sermon' ? 22 : name === 'Praise and worship' ? 12 : 6;
    const lean = name === 'Sermon' ? 0.6 : name === 'Offering' ? 0.35 : 0.45;
    return { name, planned: p, actual: Math.max(5, p + Math.round((h(name) - (1 - lean)) * spread)) };
  });
  const plannedMinutes = segments.reduce((n, x) => n + x.planned, 0);
  const actualMinutes = segments.reduce((n, x) => n + x.actual, 0);
  return { sessionId: s.id, branchId: s.branchId, date: s.date, plannedStart: s.branchId === 'ahodwo' ? '07:30' : '08:00', startDelay, segments, plannedMinutes, actualMinutes, endDelay: startDelay + actualMinutes - plannedMinutes, special };
}
