import { startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFinance } from '../context/FinanceContext';
import { useSettings } from '../context/SettingsContext';
import { activityRule } from '../settings/processes';
import { getSetting } from '../settings/resolver';
import { buildViewer } from './access';
import { Filters, filtersToSearch, parseFilters } from './filters';
import { loadDataset } from './generate';
import { METRICS } from './registry';
import type { AnalyticsSettings, Ctx } from './service';
import { buildIndex, Index } from './summaries';

let ready: Index | null = null;
let pending: Promise<Index> | null = null;

/** Build the sample data and summary tables once, after the page has painted, a slice at a time. */
export function loadIndex(): Promise<Index> {
  if (ready) return Promise.resolve(ready);
  pending ??= loadDataset()
    // The summary tables in a task of their own, after the last slice of the dataset.
    .then((ds) => new Promise<Index>((resolve) => setTimeout(() => resolve((ready = buildIndex(ds))), 0)))
    .catch((e: unknown) => {
      pending = null;
      throw e;
    });
  return pending;
}

export function useAnalyticsIndex() {
  const [index, setIndex] = useState<Index | null>(ready);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (index) return;
    let live = true;
    loadIndex().then(
      // Not urgent: React renders every chart and figure that waited on it in small pieces.
      (i) => live && startTransition(() => setIndex(i)),
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not build the figures'),
    );
    return () => {
      live = false;
    };
  }, [index, attempt]);
  const retry = useCallback(() => {
    setError(null);
    setAttempt((a) => a + 1);
  }, []);
  return { index, error, retry };
}

/** Settings > Pathway stall limits for each stage a person can be waiting in. */
export const STALL_KEYS: Record<string, string> = {
  first: 'pathway.stallFirst',
  regular: 'pathway.stallRegular',
  'nmc-enrolled': 'pathway.stallNmc',
  'nmc-completed': 'pathway.stallEncounter',
  encounter: 'pathway.stallPassing',
  'passed-out': 'pathway.stallMember',
  department: 'pathway.stallDept',
};

const GOAL_KEYS = ['reach', 'connect', 'grow', 'serve', 'give', 'care'].map((g) => `targets.${g}`);
const TARGET_KEYS = [...new Set([...(METRICS.map((m) => m.target).filter(Boolean) as string[]), ...GOAL_KEYS]), 'insights.changePct', 'insights.minPeople'];

/** The Settings values analytics reads. Also used to build reports for each recipient of an email. */
export function analyticsSettingsOf(state: Parameters<typeof activityRule>[0]): AnalyticsSettings {
  const num = (key: string) => Number(getSetting(state, key, 'church').value);
  return {
    targets: Object.fromEntries(TARGET_KEYS.map((k) => [k, Number(getSetting(state, k, 'church').value)])),
    activity: activityRule(state),
    absentWorship: num('attendance.absentWorship'),
    duplicateThreshold: num('people.duplicateThreshold'),
    stall: Object.fromEntries(Object.entries(STALL_KEYS).map(([stage, key]) => [stage, num(key)])),
  };
}

/** Everything the analytics service needs: data, the viewer's access, filters and Settings. */
export function useAnalytics(filters: Filters) {
  const { index, error, retry } = useAnalyticsIndex();
  const { state, user } = useSettings();
  const { entries, reports, transfers, reconciliations } = useFinance();
  const viewer = useMemo(() => buildViewer(state, user), [state, user]);
  const settings = useMemo<AnalyticsSettings>(() => analyticsSettingsOf(state), [state]);
  const ctx = useMemo<Ctx | null>(() => (index ? { idx: index, state, viewer, filters, settings, finance: { entries, reports, transfers, reconciliations } } : null), [index, state, viewer, filters, settings, entries, reports, transfers, reconciliations]);
  return { ctx, viewer, loading: !index && !error, error, retry };
}

/** Filters are kept in the page address so they survive tab changes, reloads and shared links. */
export function useAnalyticsFilters() {
  const location = useLocation();
  const navigate = useNavigate();
  const filters = useMemo(() => parseFilters(location.search), [location.search]);
  const setFilters = useCallback(
    (patch: Partial<Filters>) => navigate(`${location.pathname}${filtersToSearch({ ...filters, ...patch })}`, { replace: true }),
    [filters, location.pathname, navigate],
  );
  return { filters, setFilters, search: filtersToSearch(filters) };
}
