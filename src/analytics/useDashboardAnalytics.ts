import { useMemo } from 'react';
import { DateRangeId } from '../data/leadershipData';
import { BRANCH_IDS } from '../settings/branches';
import { BranchId } from '../settings/types';
import { DEFAULT_FILTERS, Filters, filtersToSearch, Period, PeriodId, resolvePeriod } from './filters';
import { addDays } from './time';
import { activityBreakdown, computeMetric, MetricResult } from './service';
import { useAnalytics } from './useAnalytics';

/** Dashboard period chips mapped to analytics periods, so both show the same figure. */
export const DASHBOARD_PERIOD: Record<DateRangeId, PeriodId> = {
  week: 'last-week',
  '30d': 'last-4-weeks',
  '12w': 'last-12-weeks',
  quarter: 'this-quarter',
  ytd: 'this-year',
};

/** Figures for the dashboard, from the same service as Analytics. */
export function useDashboardAnalytics(periodId: DateRangeId, branchId: string) {
  const filters = useMemo<Filters>(
    () => ({ ...DEFAULT_FILTERS, period: DASHBOARD_PERIOD[periodId] ?? 'last-4-weeks', branch: (BRANCH_IDS as string[]).includes(branchId) ? (branchId as BranchId) : 'all' }),
    [periodId, branchId],
  );
  const { ctx, loading } = useAnalytics(filters);
  const search = filtersToSearch(filters);
  return useMemo(() => {
    const metric = (key: string): MetricResult | null => (ctx ? computeMetric(key, ctx) : null);
    return {
      loading,
      search,
      metric,
      activity: () => (ctx ? activityBreakdown(ctx) : null),
      /** The metric week by week for the last n weeks, oldest first, for sparklines. */
      weekly: (key: string, n = 8): { v: number }[] => {
        if (!ctx) return [];
        const last = resolvePeriod({ ...filters, period: 'last-week' });
        return Array.from({ length: n }, (_, i) => {
          const shift = -7 * (n - 1 - i);
          const period: Period = { ...last, from: addDays(last.from, shift), to: addDays(last.to, shift) };
          return { v: computeMetric(key, ctx, { period }).value ?? 0 };
        });
      },
      /** Analytics page for a metric, keeping the dashboard's period and branch. */
      linkFor: (tab: string) => `/analytics/${tab}${search}`,
    };
  }, [ctx, loading, search, filters]);
}
