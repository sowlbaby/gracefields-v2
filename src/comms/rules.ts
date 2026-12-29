/** Small rules the service and the screens share (comms spec Part 2.4 to 2.6). */

/** Simple on-device check for text that looks private. It only reminds; it never blocks. */
const PRIVATE_WORDS = /\b(pray(er|ing)? (for|request)|sick|hospital|surgery|diagnos|pregnan|bereave|funeral|died|passed away|counsel|abuse|divorce|tithe[sd]?|pledge[sd]? of|gave GHS|giving of|HIV|cancer|mental health)\b/i;
export const looksPrivate = (text: string) => PRIVATE_WORDS.test(text);
export const PRIVATE_NUDGE = 'This looks private. Send it to a pastor instead?';

/** Passwords are never sent, in any channel. */
export const mentionsPassword = (text: string) => /\bpass(word|code)\s*[:=]?\s*\S{4,}/i.test(text);

/** One formatter per time zone: making one is slow, and this runs for every message. */
const clocks = new Map<string, Intl.DateTimeFormat>();

/** Hour and minute where the branch is, as HH:MM. */
export function localTime(nowIso: string, timeZone: string): string {
  let f = clocks.get(timeZone);
  if (!f) clocks.set(timeZone, (f = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })));
  return f.format(new Date(nowIso));
}

/** Quiet hours wrap past midnight: 21:00 to 07:00 covers 23:30 and 06:59, not 07:00. */
export function inQuietHours(hhmm: string, start: string, end: string): boolean {
  return start <= end ? hhmm >= start && hhmm < end : hhmm >= start || hhmm < end;
}

/** SMS parts: 160 characters, or 70 once any character falls outside the basic SMS alphabet. */
const GSM = /^[A-Za-z0-9 @£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\[~\]|€]*$/;
export function smsParts(text: string): { parts: number; unicode: boolean; chars: number } {
  const unicode = !GSM.test(text);
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const chars = [...text].length;
  return { parts: chars <= single ? 1 : Math.ceil(chars / multi), unicode, chars };
}

/** Fill {first_name}, {branch} and friends. Empty fields take the fallback. */
export function fillFields(text: string, values: Record<string, string | undefined>, fallback: Record<string, string> = {}): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => values[k] || fallback[k] || m);
}
