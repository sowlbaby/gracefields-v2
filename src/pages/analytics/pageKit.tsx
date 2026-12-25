import { useMemo, useState } from 'react';
import { branchesFor } from '../../analytics/access';
import { comparePeriod, Period, resolvePeriod } from '../../analytics/filters';
import { computeMetric, Ctx, MetricResult } from '../../analytics/service';
import { fmtCount } from '../../analytics/rules';
import { PeopleList, PeopleModal } from '../../components/analytics/AnalyticsCharts';

/** What each analytics page needs from the filters, worked out once. */
export function usePageCtx(ctx: Ctx) {
  return useMemo(() => {
    const period = resolvePeriod(ctx.filters);
    const prev = comparePeriod(period, ctx.filters.compare === 'last-year' ? 'last-year' : 'previous');
    const branches = branchesFor(ctx.viewer, ctx.filters.branch);
    const metric = (key: string, opts?: { period?: Period }) => computeMetric(key, ctx, opts);
    return { period, prev, branches, metric };
  }, [ctx]);
}

/** One drawer per page for "See people". */
export function usePeople(ctx: Ctx) {
  const [list, setList] = useState<PeopleList | null>(null);
  const modal = <PeopleModal list={list} onClose={() => setList(null)} idx={ctx.idx} viewer={ctx.viewer} />;
  return { open: setList, modal };
}

export const periodText = (p: Period) => p.label;

/** "up 4.5% compared with …", or nothing when there is no comparison. */
export function changePhrase(r: MetricResult): string {
  const c = r.compare;
  if (!c || c.state !== 'ok' || !c.change) return '';
  if (c.change.abs === 0) return `, no change compared with ${c.label}`;
  return `, ${c.change.abs > 0 ? 'up' : 'down'} ${c.changeDisplay.replace(/^[+−]/, '')} compared with ${c.label}`;
}

/** A chart title that states the finding, e.g. "Sunday attendance rose 4.5%". */
export function findingTitle(subject: string, r: MetricResult, fallback: string): string {
  const c = r.compare;
  if (r.state !== 'ok' || !c || c.state !== 'ok' || !c.change) return fallback;
  if (c.change.abs === 0) return `${subject} held steady`;
  return `${subject} ${c.change.abs > 0 ? 'rose' : 'fell'} ${c.changeDisplay.replace(/^[+−]/, '')}`;
}

/** The sentence at the top of a page, honest about incomplete records. */
export function messageFor(r: MetricResult, sentence: string): string {
  if (r.completeness?.warn) return `${r.completeness.label}, under 80%, so no conclusions are drawn from these figures.`;
  if (r.state !== 'ok') return `${r.def.name}: ${r.display}.`;
  return sentence;
}

export const people = (n: number) => `${fmtCount(n)} ${n === 1 ? 'person' : 'people'}`;
