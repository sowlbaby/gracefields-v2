import { addDays } from './time';

/**
 * Forecast (spec Part 4, method 8): the next weeks as a range, only with 52 weeks of good data.
 *
 * A week is good when every branch in view recorded it. The middle of the range is the recent
 * level (median of the last 8 good ordinary weeks) times the same week last year against its own
 * level, so Easter, Christmas and the usual seasons come through. The range comes from how far
 * this method missed in the past: the 10th and 90th percentiles of actual ÷ forecast.
 * A forecast is a guide for planning, not a promise; pages say so.
 */

export const FORECAST_MIN_WEEKS = 52;
export const FORECAST_WEEKS = 8;
const LEVEL_WEEKS = 8;
const BACKTEST_ORIGINS = 26;

export interface WeekPoint {
  date: string;
  value: number | null;
  /** False when a branch did not record the week: never used to learn from. */
  good: boolean;
  /** Christmas, Easter and other special days: shown, not used for the level. */
  special: boolean;
}

export interface ForecastPoint {
  date: string;
  low: number;
  mid: number;
  high: number;
}

export type Forecast =
  | { ok: true; points: ForecastPoint[]; goodWeeks: number; spread: [number, number]; tested: number; from: string }
  | { ok: false; goodWeeks: number; reason: string };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo);
};

/** Level at a week: median of the last 8 good ordinary weeks up to and including it. */
function levelAt(byDate: Map<string, WeekPoint>, date: string, first: string): number | null {
  const xs: number[] = [];
  for (let d = date; d >= first && xs.length < LEVEL_WEEKS; d = addDays(d, -7)) {
    const w = byDate.get(d);
    if (w?.good && !w.special && w.value !== null) xs.push(w.value);
  }
  return xs.length >= LEVEL_WEEKS / 2 ? median(xs) : null;
}

/** Same week last year against its own level; 1 when last year's week was not good. */
function seasonAt(byDate: Map<string, WeekPoint>, target: string, first: string): number {
  const ago = addDays(target, -364);
  const w = byDate.get(ago);
  const level = levelAt(byDate, addDays(ago, -7), first);
  return w?.good && w.value !== null && level ? w.value / level : 1;
}

function predict(byDate: Map<string, WeekPoint>, origin: string, h: number, first: string): number | null {
  const level = levelAt(byDate, origin, first);
  return level === null ? null : level * seasonAt(byDate, addDays(origin, 7 * h), first);
}

/** Weekly series, oldest first, one point per week (Sundays). */
export function forecast(weeks: WeekPoint[], ahead = FORECAST_WEEKS): Forecast {
  if (!weeks.length) return { ok: false, goodWeeks: 0, reason: 'No weeks recorded yet.' };
  const last = weeks[weeks.length - 1].date;
  // 52 good weeks within the last 56: a few gaps in a year are fine, a patchy year is not.
  const goodWeeks = weeks.filter((w) => w.date > addDays(last, -7 * (FORECAST_MIN_WEEKS + 4)) && w.good && w.value !== null).length;
  if (goodWeeks < FORECAST_MIN_WEEKS) return { ok: false, goodWeeks, reason: `Not enough history: a forecast needs ${FORECAST_MIN_WEEKS} weeks of complete records in the last ${FORECAST_MIN_WEEKS + 4}, and there are ${goodWeeks}.` };
  const byDate = new Map(weeks.map((w) => [w.date, w]));
  const first = weeks[0].date;
  // How far the method missed before: forecasts made at earlier weeks against what happened.
  const ratios: number[] = [];
  for (let k = 1; k <= BACKTEST_ORIGINS; k++) {
    const origin = addDays(last, -7 * (k + ahead));
    if (origin < addDays(first, 364 + 7 * LEVEL_WEEKS)) break;
    for (let h = 1; h <= ahead; h++) {
      const w = byDate.get(addDays(origin, 7 * h));
      const p = predict(byDate, origin, h, first);
      if (w?.good && w.value !== null && p) ratios.push(w.value / p);
    }
  }
  if (ratios.length < 20) return { ok: false, goodWeeks, reason: 'Not enough history to test the forecast against past weeks.' };
  const spread: [number, number] = [Math.min(0.97, quantile(ratios, 0.1)), Math.max(1.03, quantile(ratios, 0.9))];
  const points: ForecastPoint[] = [];
  for (let h = 1; h <= ahead; h++) {
    const mid = predict(byDate, last, h, first);
    if (mid === null) break;
    points.push({ date: addDays(last, 7 * h), low: Math.round(mid * spread[0]), mid: Math.round(mid), high: Math.round(mid * spread[1]) });
  }
  return { ok: true, points, goodWeeks, spread, tested: ratios.length, from: last };
}
