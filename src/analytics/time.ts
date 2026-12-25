import { DEMO_NOW, DEMO_TODAY } from '../data/financeData';

/**
 * Dates for analytics. Every date is an ISO day (YYYY-MM-DD) in Africa/Accra.
 * Accra is UTC+0 all year with no daylight saving, so UTC arithmetic gives Accra days exactly.
 */
export const TZ = 'Africa/Accra';
export const TODAY = DEMO_TODAY;
export const NOW = DEMO_NOW;
/** First day of the 18 months of sample history. */
export const DATA_START = '2025-07-01';

const DAY_MS = 86400000;
const pad2 = (n: number) => (n < 10 ? `0${n}` : String(n));

/** Days since 1970-01-01. Plain arithmetic (Hinnant's civil calendar) because the generator calls it often. */
export function dayNumber(iso: string): number {
  let y = +iso.slice(0, 4);
  const m = +iso.slice(5, 7);
  const d = +iso.slice(8, 10);
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
}

export function fromDayNumber(n: number): string {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  return `${yoe + era * 400 + (m <= 2 ? 1 : 0)}-${pad2(m)}-${pad2(d)}`;
}
export const addDays = (iso: string, n: number) => fromDayNumber(dayNumber(iso) + n);
export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);
/** 0 is Sunday. */
export const weekday = (iso: string) => (((dayNumber(iso) + 4) % 7) + 7) % 7;
export const isoAt = (dayNo: number, hours = 12) => new Date(dayNo * DAY_MS + hours * 3600000).toISOString();
export const monthOf = (iso: string) => iso.slice(0, 7);

/** The Sunday on or before a day. */
export const sundayOnOrBefore = (iso: string) => addDays(iso, -weekday(iso));
/** The Monday that starts the week holding a day. */
export const mondayOf = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7));

export function eachDay(from: string, to: string, step = 1): string[] {
  const out: string[] = [];
  for (let n = dayNumber(from); n <= dayNumber(to); n += step) out.push(fromDayNumber(n));
  return out;
}

/** Sundays from the first on or after `from` to `to`. */
export function sundaysBetween(from: string, to: string): string[] {
  const first = addDays(from, (7 - weekday(from)) % 7);
  return first > to ? [] : eachDay(first, to, 7);
}

/** The first Sunday of a month. */
export function firstSunday(month: string): string {
  const d1 = `${month}-01`;
  return addDays(d1, (7 - weekday(d1)) % 7);
}

export const monthEnd = (month: string) => addDays(`${nextMonth(month)}-01`, -1);
export function nextMonth(month: string): string {
  const y = +month.slice(0, 4);
  const m = +month.slice(5, 7);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}
export function addMonths(month: string, n: number): string {
  const total = +month.slice(0, 4) * 12 + (+month.slice(5, 7) - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

export const fmtDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
export const fmtShortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: TZ });
export const fmtMonth = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: TZ });
export const fmtStamp = (isoTs: string) =>
  new Date(isoTs).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
