import { useMemo } from 'react';
import { branchesFor } from '../../analytics/access';
import { forecastFor } from '../../analytics/explore8';
import { FORECAST_MIN_WEEKS, FORECAST_WEEKS } from '../../analytics/forecast';
import { fmtCount, fmtGhs } from '../../analytics/rules';
import { Ctx } from '../../analytics/service';
import { fmtDay } from '../../analytics/time';
import { ChartCard, ForecastChart } from '../../components/analytics/AnalyticsCharts';

/** The next 8 weeks as a range, under the trend it continues. Shown whatever period is chosen: a forecast always starts from today. */
export function ForecastCard({ ctx, search, measure, accent }: { ctx: Ctx; search: string; measure: 'attendance' | 'income'; accent: string }) {
  const f = useMemo(() => forecastFor(ctx, branchesFor(ctx.viewer, ctx.filters.branch), measure), [ctx, measure]);
  // Money is held in pesewas; the chart reads in cedis.
  const scale = (n: number) => (measure === 'income' ? Math.round(n / 100) : n);
  const fmt = (n: number) => (measure === 'income' ? fmtGhs(n * 100) : fmtCount(n));
  const noun = measure === 'income' ? 'Weekly income' : 'Sunday attendance';
  const first = f.points[0];
  const title = !f.ok ? `${noun}: not enough history to forecast` : `${noun} in the next ${FORECAST_WEEKS} weeks: likely ${fmt(scale(first.low))} to ${fmt(scale(first.high))} on ${fmtDay(first.date)}`;
  const leftNote = f.left.length ? `${f.left.map((l) => l.name).join(', ')} ${f.left.length === 1 ? 'is' : 'are'} left out: ${f.left[0].reason.replace('Not enough history: a', 'a')}` : '';
  return (
    <ChartCard
      accent={accent}
      title={title}
      unit={measure === 'income' ? 'GHS per week' : 'People per Sunday'}
      period={`From ${fmtDay(f.points[0]?.date ?? ctx.idx.ds.today)}`}
      search={search}
      summary={f.ok ? `Forecast range for each coming week: ${f.points.map((p) => `${fmtDay(p.date)} ${fmt(scale(p.low))} to ${fmt(scale(p.high))}`).join('; ')}.` : f.reason ?? ''}
      table={{ headers: ['Week', 'Low', 'Middle', 'High'], rows: f.points.map((p) => [fmtDay(p.date), scale(p.low), scale(p.mid), scale(p.high)]) }}
      note={
        <div className="space-y-1" data-forecast-note>
          {f.ok && <p>A guide for planning, not a promise. The range is how far this method missed in past weeks: about 8 weeks in 10 landed inside it. It follows each branch’s recent weeks and the same weeks last year, so Christmas and Easter show; it cannot know about a new event or a change of plan.</p>}
          {f.ok && leftNote && <p className="font-semibold text-[#945B12]">{leftNote}</p>}
          <p>Needs {FORECAST_MIN_WEEKS} weeks of complete records for each branch{measure === 'income' ? ' and HQ Central' : ''}.</p>
        </div>
      }
    >
      {f.ok ? (
        <ForecastChart recent={f.recent.map((r) => ({ date: r.date, value: r.value === null ? null : scale(r.value) }))} points={f.points.map((p) => ({ date: p.date, low: scale(p.low), mid: scale(p.mid), high: scale(p.high) }))} unit={measure === 'income' ? 'GHS' : 'people'} format={fmt} />
      ) : (
        <p className="rounded-[12px] bg-[#F7F8FB] p-6 text-center text-[13.5px] text-[#363F48]" data-forecast-none>{f.reason}</p>
      )}
    </ChartCard>
  );
}
