import { useMemo } from 'react';
import { useMenuScope, useSettings } from '../context/SettingsContext';
import { groupTypeFeature } from './impact';
import { AssimPersonCard } from '../data/assimilationData';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, METHODS } from '../data/financeData';
import { applyPathwayRules, followUpRules, pathwayStages, processesOf, scopeOfName } from './processes';
import { isBranchId } from './branches';
import { can, getSetting, isFeatureOn } from './resolver';
import { ScopeId, SettingValue } from './types';

/** Follow up rules in force for a branch (by display name). */
export function useFollowUpRules(branch?: string) {
  const { state } = useSettings();
  return useMemo(() => followUpRules(state, scopeOfName(branch)), [state, branch]);
}

/** Outcomes a caller can log now (archived ones are kept for history but not offered). */
export function useOutcomeNames(): string[] {
  const { state } = useSettings();
  return processesOf(state).outcomes.filter((o) => !o.archived).map((o) => o.name);
}

/** Exemption reasons offered on a member's profile. */
export function useExemptionReasons(): string[] {
  const { state } = useSettings();
  return processesOf(state).exemptions.filter((e) => !e.archived).map((e) => e.name);
}

/** The pathway stage chain for a branch filter, plus the cards recalculated from the completion rules. */
export function usePathway(people: AssimPersonCard[], branch?: string) {
  const { state } = useSettings();
  const stages = useMemo(() => pathwayStages(state, scopeOfName(branch)), [state, branch]);
  const stageMap = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])) as Record<AssimPersonCard['stage'], (typeof stages)[number]>, [stages]);
  const cards = useMemo(() => people.map((p) => applyPathwayRules(state, p)), [people, state]);
  const details = processesOf(state).stages;
  return { stages, stageMap, cards, details };
}

/** One setting's value for a branch (id or display name), or the church default. */
export function useSettingValue<T extends SettingValue = SettingValue>(key: string, branch?: string): T {
  const { state } = useSettings();
  const scope: ScopeId = !branch ? 'church' : isBranchId(branch) || branch === 'hq' ? (branch as ScopeId) : scopeOfName(branch);
  return getSetting(state, key, scope).value as T;
}

/** Read settings outside render-time hooks (callbacks, filters) with the current state. */
export function useSettingReader() {
  const { state } = useSettings();
  return <T extends SettingValue = SettingValue>(key: string, branch?: string): T => {
    const scope: ScopeId = !branch ? 'church' : isBranchId(branch) || branch === 'hq' ? (branch as ScopeId) : scopeOfName(branch);
    return getSetting(state, key, scope).value as T;
  };
}

/**
 * Finance lists from Settings. `income`, `expense` and `methods` are what new entries can use;
 * the `…All` lists add names found on older entries so reports still total archived items.
 */
export function useFinanceLists(ledger?: string) {
  const income = useSettingValue<string[]>('finance.incomeCategories');
  const expense = useSettingValue<string[]>('finance.expenseCategories');
  const methods = useSettingValue<string[]>('finance.methods', ledger);
  return useMemo(
    () => ({
      income,
      expense,
      methods,
      incomeAll: [...new Set([...income, ...INCOME_CATEGORIES])],
      expenseAll: [...new Set([...expense, ...EXPENSE_CATEGORIES])],
      methodsAll: [...new Set([...methods, ...METHODS])],
    }),
    [income, expense, methods],
  );
}

/** The official Gracefields wordmark (dark blue and green on white). */
export const OFFICIAL_LOGO = '/brand/gracefields-logo.webp';

/** Church name, short name, logo and colours from Settings > Profile and branding. */
export function useChurch() {
  const name = useSettingValue<string>('church.name');
  const shortName = useSettingValue<string>('church.shortName');
  const logo = useSettingValue<string>('church.logo');
  const primary = useSettingValue<string>('church.primary');
  const accent = useSettingValue<string>('church.accent');
  // 'official' is the Gracefields wordmark in public/brand; an upload is a data URL; 'none' shows the short name.
  const official = logo === 'official';
  return { name, shortName, logo: logo.startsWith('data:image') ? logo : official ? OFFICIAL_LOGO : null, logoWide: official, nameInLogo: official && name.trim().toLowerCase() === 'gracefields chapel', primary, accent };
}

/** Church terms from Settings > Words and lists. `term('Visitors')` returns the church's own word. */
export function useTerms() {
  const homecell = useSettingValue<string>('terms.homecell');
  const homecells = useSettingValue<string>('terms.homecells');
  const visitor = useSettingValue<string>('terms.visitor');
  const visitors = useSettingValue<string>('terms.visitors');
  return useMemo(() => {
    const map: Record<string, string> = { Homecell: homecell, Homecells: homecells, Visitor: visitor, Visitors: visitors };
    /** Replaces whole words only, keeping the rest of the label. */
    const term = (text: string) => text.replace(/\b(Homecells|Homecell|Visitors|Visitor)\b/g, (w) => map[w] ?? w);
    return { ...map, term };
  }, [homecell, homecells, visitor, visitors]);
}

/** A pick list from Settings, keeping a record's current value even if it was removed from the list. */
export function useList(key: string, current?: string): string[] {
  const list = useSettingValue<string[]>(key);
  return useMemo(() => (current && !list.includes(current) ? [...list, current] : list), [list, current]);
}

/** Records an export in the export log on Settings > Import and export. */
export function useExportLog() {
  const { store, actor } = useSettings();
  return (what: string, rows: number) => store.logExport(what, rows, actor);
}

/** Records that someone opened a sensitive record (Settings > Privacy and data, Sensitive view log). */
export function useSensitiveViewLog() {
  const { store, actor } = useSettings();
  return (what: string, record: string) => store.logSensitiveView(what, record, actor);
}

/** Group types from Settings, without types whose feature is off where this person works. */
export function useGroupTypesHere(): string[] {
  const { state } = useSettings();
  const scope = useMenuScope();
  const types = useSettingValue<string[]>('groups.types');
  return useMemo(() => types.filter((t) => {
    const feat = groupTypeFeature(t);
    return !feat || isFeatureOn(state, feat, scope);
  }), [types, state, scope]);
}

/** Named giving needs the individual giving grant (Settings > Roles and access), never just a role. */
export function useIndividualGiving(): boolean {
  const { state, user } = useSettings();
  const scope = useMenuScope();
  return can(state, user, 'view', 'finance.individual', scope).allowed;
}
