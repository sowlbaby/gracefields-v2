import { addMonths, DATA_START, firstSunday, TODAY } from './time';

export type SpecialKind = 'easter' | 'good-friday' | 'koinonia' | 'camp' | 'christmas' | 'watch-night';

export interface SpecialDay {
  date: string;
  /** Last day for events that run several days (Camp). */
  end?: string;
  name: string;
  kind: SpecialKind;
}

const FIXED: SpecialDay[] = [
  { date: '2025-12-21', name: 'Christmas Sunday', kind: 'christmas' },
  { date: '2025-12-25', name: 'Christmas', kind: 'christmas' },
  { date: '2025-12-31', name: 'Watch Night', kind: 'watch-night' },
  { date: '2026-04-03', name: 'Good Friday', kind: 'good-friday' },
  { date: '2026-04-05', name: 'Easter Sunday', kind: 'easter' },
  { date: '2026-08-09', end: '2026-08-15', name: 'Youth Camp', kind: 'camp' },
  { date: '2026-12-20', name: 'Christmas Sunday', kind: 'christmas' },
  { date: '2026-12-25', name: 'Christmas', kind: 'christmas' },
  { date: '2026-12-31', name: 'Watch Night', kind: 'watch-night' },
];

/** Koinonia Sunday is the first Sunday of every month. */
function koinoniaSundays(): SpecialDay[] {
  const out: SpecialDay[] = [];
  for (let m = DATA_START.slice(0, 7); m <= TODAY.slice(0, 7); m = addMonths(m, 1)) out.push({ date: firstSunday(m), name: 'Koinonia Sunday', kind: 'koinonia' });
  return out;
}

export const SPECIAL_DAYS: SpecialDay[] = [...FIXED, ...koinoniaSundays()].sort((a, b) => a.date.localeCompare(b.date));

/** Special days that fall on a date (Camp counts on every day it runs). */
export const specialOn = (date: string) => SPECIAL_DAYS.filter((d) => d.date === date || (d.end && d.date <= date && date <= d.end));

/** Special days inside a period, for marking time charts. */
export const specialBetween = (from: string, to: string) => SPECIAL_DAYS.filter((d) => d.date <= to && (d.end ?? d.date) >= from);

/** The Sunday before Christmas, when attendance rises. */
export const CHRISTMAS_SUNDAYS = ['2025-12-21', '2026-12-20'];
