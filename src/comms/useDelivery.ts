import { useCallback, useMemo } from 'react';
import { useSettings } from '../context/SettingsContext';
import { useFinance } from '../context/FinanceContext';
import { useAnalyticsIndex, analyticsSettingsOf } from '../analytics/useAnalytics';
import { useReportStore } from '../analytics/reportStore';
import { accessOf } from '../settings/access';
import { DemoUser } from '../settings/types';
import { getDirectory } from './directory';
import { DeliveryEnv, DeliveryStore } from './reportDelivery';
import { makeDeliveryEnv } from './reportEnv';
import { readComms, useComms } from './store';

/** Report delivery for the signed in user: the rules' environment, the store and a writer. */
export function useDelivery() {
  const { state } = useSettings();
  const { index, error } = useAnalyticsIndex();
  const { entries, reports, transfers, reconciliations } = useFinance();
  const { store: reportStore } = useReportStore();
  const { store, user, write } = useComms();
  const users = useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
  const env = useCallback(
    (now = new Date().toISOString()): DeliveryEnv | null =>
      index ? makeDeliveryEnv({ idx: index, state, settings: analyticsSettingsOf(state), finance: { entries, reports, transfers, reconciliations }, reportStore, users, dir: getDirectory(), now }) : null,
    [index, state, entries, reports, transfers, reconciliations, reportStore, users],
  );
  const save = useCallback((next: DeliveryStore) => write({ ...readComms(), reports: next }), [write]);
  return { env, ready: !!index, error, delivery: store.reports, save, user, users };
}
