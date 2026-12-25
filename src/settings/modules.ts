/**
 * Small rules the module pages (ST11) share. Values come from the settings registry; these
 * functions only turn them into what a screen needs. The server must apply the same rules.
 */

/* ---------------- age bands ("0-12", "13-17", "65+") ---------------- */

export interface Band {
  label: string;
  min: number;
  max: number;
}

export function parseBand(label: string): Band | null {
  const t = label.trim();
  const plus = /^(\d+)\s*\+$/.exec(t);
  if (plus) return { label: t, min: Number(plus[1]), max: Infinity };
  const range = /^(\d+)\s*-\s*(\d+)$/.exec(t);
  if (range && Number(range[1]) <= Number(range[2])) return { label: t, min: Number(range[1]), max: Number(range[2]) };
  return null;
}

/** Problems with a band list: unreadable items, overlaps or gaps. */
export function bandProblems(list: string[]): string[] {
  const bands = list.map(parseBand);
  const bad = list.filter((_, i) => !bands[i]);
  if (bad.length) return [`Write age bands like 0-12 or 65+ (${bad.join(', ')}).`];
  const sorted = (bands as Band[]).slice().sort((a, b) => a.min - b.min);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].min <= sorted[i - 1].max) return [`${sorted[i - 1].label} and ${sorted[i].label} overlap.`];
    if (sorted[i].min !== sorted[i - 1].max + 1) return [`No band covers ages ${sorted[i - 1].max + 1} to ${sorted[i].min - 1}.`];
  }
  return [];
}

/** Bands youngest first, whatever order they were added in. */
export const sortBands = (list: string[]) => [...list].sort((a, b) => (parseBand(a)?.min ?? 0) - (parseBand(b)?.min ?? 0));

/** The band an age falls in, or undefined when the list does not cover it. */
export function bandFor(age: number, list: string[]): string | undefined {
  return list.map(parseBand).find((b) => b && age >= b.min && age <= b.max)?.label;
}

/* ---------------- membership numbers ---------------- */

/** "GFC/{BR}/{YYYY}/{####}" with branch code, year and a running number padded to the # count. */
export function formatMemberNo(format: string, code: string, year: number, seq: number): string {
  return format
    .replace(/\{BR\}/g, code)
    .replace(/\{YYYY\}/g, String(year))
    .replace(/\{YY\}/g, String(year).slice(-2))
    .replace(/\{(#+)\}/g, (_, h: string) => String(seq).padStart(h.length, '0'));
}

export function memberNoProblems(format: string): string[] {
  if (!/\{#+\}/.test(format)) return ['The format needs a running number, like {####}.'];
  const unknown = (format.match(/\{[^}]*\}/g) ?? []).filter((t) => !/^\{(BR|YYYY|YY|#+)\}$/.test(t));
  if (unknown.length) return [`Unknown part ${unknown.join(', ')}. Use {BR}, {YYYY}, {YY} or {####}.`];
  return [];
}

/* ---------------- quiet hours ("21:00" to "07:00") ---------------- */

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** True when a time falls inside quiet hours. Handles windows that cross midnight. */
export function inQuietHours(time: string, start: string, end: string): boolean {
  const t = minutes(time);
  const s = minutes(start);
  const e = minutes(end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

/* ---------------- "Last Tuesday" style days ---------------- */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ORDINALS = ['First', 'Second', 'Third', 'Fourth'];

/** The date of e.g. "Last Tuesday" or "First Friday" in a month. */
export function monthDay(rule: string, year: number, month: number): Date | null {
  const [which, day] = rule.split(' ');
  const wd = WEEKDAYS.indexOf(day);
  if (wd < 0) return null;
  if (which === 'Last') {
    const d = new Date(year, month + 1, 0);
    while (d.getDay() !== wd) d.setDate(d.getDate() - 1);
    return d;
  }
  const n = ORDINALS.indexOf(which);
  if (n < 0) return null;
  const d = new Date(year, month, 1);
  while (d.getDay() !== wd) d.setDate(d.getDate() + 1);
  d.setDate(d.getDate() + n * 7);
  return d;
}

/** Next occurrence on or after `from`; "Every Tuesday" means the next Tuesday. */
export function nextMonthDay(rule: string, from: Date): Date | null {
  const [which, day] = rule.split(' ');
  if (which === 'Every') {
    const wd = WEEKDAYS.indexOf(day);
    if (wd < 0) return null;
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    while (d.getDay() !== wd) d.setDate(d.getDate() + 1);
    return d;
  }
  const here = monthDay(rule, from.getFullYear(), from.getMonth());
  if (here && here >= new Date(from.getFullYear(), from.getMonth(), from.getDate())) return here;
  return monthDay(rule, from.getFullYear(), from.getMonth() + 1);
}

/* ---------------- event reminders ---------------- */

/** "2 days before" style label used by the event SMS reminder chips. */
export const reminderLabel = (days: number) => (days === 0 ? 'Morning of' : days === 1 ? '1 day before' : `${days} days before`);
