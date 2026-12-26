import { en, MemberKey } from './en';

export type { MemberKey };

/** Languages the member app can show. Twi is added here once its file is approved. */
const LANGS: Record<string, Partial<Record<MemberKey, string>>> = { en };

/** A member app word, with {name} style gaps filled in. Falls back to English. */
export function t(key: MemberKey, vars: Record<string, string | number> = {}, lang = 'en'): string {
  const raw = LANGS[lang]?.[key] ?? en[key];
  return raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
