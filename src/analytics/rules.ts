/**
 * Rules that make numbers trustworthy (spec Part 2). Every figure passes through these, so
 * the dashboard, analytics, reports and exports apply them the same way.
 */

/** Fewer people than this in a rate: show the counts and "Too few to compare". */
export const MIN_RATE_PEOPLE = 20;
/** Giving, care and children figures are never shown for fewer people than this. */
export const MIN_SENSITIVE_PEOPLE = 5;
/** Below this share of services recorded, pages warn and draw no conclusions. */
export const MIN_COMPLETENESS = 0.8;

export type MetricState =
  | 'ok'
  | 'too-few'
  | 'too-early'
  | 'suppressed'
  | 'not-recorded'
  | 'no-data'
  | 'no-access'
  | 'not-used'
  | 'not-available';

export const STATE_TEXT: Record<Exclude<MetricState, 'ok'>, string> = {
  'too-few': 'Too few to compare',
  'too-early': 'Too early to judge',
  suppressed: 'Hidden: fewer than 5 people',
  'not-recorded': 'Not recorded',
  'no-data': 'No data for this period',
  'no-access': 'Not open to your role',
  'not-used': 'Not used by this branch',
  'not-available': 'Not available yet',
};

export const fmtCount = (n: number) => Math.round(n).toLocaleString('en-GB');
export const fmtPct = (x: number) => `${Math.round(x * 100)}%`;
export const fmtRatio = (x: number) => x.toFixed(1);
/** Amounts are held in pesewas, like the finance ledger. */
export const fmtGhs = (pesewas: number) => `GHS ${(pesewas / 100).toLocaleString('en-GB', { maximumFractionDigits: 0 })}`;

export interface RateResult {
  state: MetricState;
  value: number | null;
  num: number;
  den: number;
  display: string;
}

/**
 * A rate always shows the count behind it: "62% (31 of 50)". For rates of people under 20,
 * only the counts are shown.
 */
export function rate(num: number, den: number, peopleRate = true): RateResult {
  if (den <= 0) return { state: 'no-data', value: null, num, den, display: 'No one to count yet' };
  const value = num / den;
  if (peopleRate && den < MIN_RATE_PEOPLE) return { state: 'too-few', value: null, num, den, display: `${fmtCount(num)} of ${fmtCount(den)}` };
  return { state: 'ok', value, num, den, display: `${fmtPct(value)} (${fmtCount(num)} of ${fmtCount(den)})` };
}

/**
 * Small-number protection for sensitive figures.
 * SERVER: this check must run on the server once the API exists, before any total leaves it.
 */
export const isSuppressed = (people: number) => people > 0 && people < MIN_SENSITIVE_PEOPLE;

export interface Part {
  key: string;
  value: number;
  /** People behind the value. */
  people: number;
}

/**
 * Hides parts under 5 people. If exactly one part would be hidden while the total is shown, the
 * next smallest part is hidden too, so the hidden one cannot be worked out by subtraction.
 * SERVER: apply on the server for every breakdown, chart, tooltip and export.
 */
export function suppressParts<T extends Part>(parts: T[], totalShown = true): (T & { hidden: boolean })[] {
  const out = parts.map((p) => ({ ...p, hidden: isSuppressed(p.people) }));
  const hidden = out.filter((p) => p.hidden);
  if (totalShown && hidden.length === 1) {
    const next = out.filter((p) => !p.hidden && p.people > 0).sort((a, b) => a.people - b.people)[0];
    if (next) next.hidden = true;
  }
  return out;
}

/**
 * Filters can also be used to subtract: church total minus "everyone except branch X" reveals X.
 * A narrowed figure is hidden when the people left out of it are fewer than 5 but more than none.
 * SERVER: apply on the server whenever a filter narrows a sensitive figure.
 */
export const leavesOutTooFew = (shownPeople: number, totalPeople: number) => isSuppressed(totalPeople - shownPeople);

export const FEWER_THAN_5 = 'Fewer than 5';

/** A sensitive count shown on its own: null when it is under 5. */
export const guardOne = (n: number): number | null => (isSuppressed(n) ? null : n);

/** A guarded count for a sentence: "fewer than 5" in place of a small number. */
export const sayCount = (n: number | null) => (n === null ? 'fewer than 5' : fmtCount(n));

/**
 * Sensitive counts by branch, for pages that count records themselves. The same branches stay
 * hidden whichever branch filter is chosen, so no figure under 5 can be read in a cell or worked
 * out as all branches minus the others.
 * SERVER: the API returns the hidden cells as hidden, never the numbers.
 */
export function countGuard<K extends string>(keys: K[], count: (k: K) => number) {
  const hidden = new Set(suppressParts(keys.map((k) => ({ key: k, value: count(k), people: count(k) }))).filter((p) => p.hidden).map((p) => p.key));
  return {
    cell: (k: K): number | null => (hidden.has(k) ? null : count(k)),
    total: (sel: K[]): number | null => {
      const n = sel.reduce((t, k) => t + count(k), 0);
      return isSuppressed(n) || (sel.length < keys.length && sel.some((k) => hidden.has(k))) ? null : n;
    },
  };
}

export interface Completeness {
  recorded: number;
  scheduled: number;
  share: number | null;
  warn: boolean;
  label: string;
}

/** "Attendance recorded for 32 of 36 services." Below 80%: warn and draw no conclusions. */
export function completeness(recorded: number, scheduled: number, noun = 'services'): Completeness {
  const share = scheduled ? recorded / scheduled : null;
  return {
    recorded,
    scheduled,
    share,
    warn: share !== null && share < MIN_COMPLETENESS,
    label: scheduled ? `Attendance recorded for ${fmtCount(recorded)} of ${fmtCount(scheduled)} ${noun}` : `No ${noun} scheduled in this period`,
  };
}

export interface Change {
  abs: number;
  pct: number | null;
}

export function change(current: number, previous: number): Change {
  return { abs: current - previous, pct: previous ? (current - previous) / previous : null };
}

export function fmtChange(c: Change, unit: 'count' | 'pp' | 'ghs' = 'count'): string {
  const sign = c.abs > 0 ? '+' : c.abs < 0 ? '−' : '';
  if (unit === 'pp') return `${sign}${Math.abs(Math.round(c.abs * 100))} pts`;
  if (c.pct === null) return c.abs === 0 ? 'No change' : `${sign}${unit === 'ghs' ? fmtGhs(Math.abs(c.abs)) : fmtCount(Math.abs(c.abs))}`;
  return `${sign}${Math.abs(c.pct * 100).toFixed(1)}%`;
}
