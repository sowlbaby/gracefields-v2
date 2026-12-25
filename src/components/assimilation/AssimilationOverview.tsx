import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  Repeat,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import {
  ASSIM_STAGES,
  ASSIM_STAGE_MAP,
  AssimPersonCard,
  BRANCH_COMPARISON,
  FUNNEL_METRICS_BY_PERIOD,
  UPCOMING_SCHEDULE,
} from '../../data/assimilationData';
import { InfoTooltip } from '../ui/InfoTooltip';
import { StatusPill } from '../ui';
import {
  AutomationStrip,
  STAGE_ICON_MAP,
  StageIconTile,
} from './AssimilationPrimitives';
import { useSettings } from '../../context/SettingsContext';
import { processesOf } from '../../settings/processes';

interface AssimilationOverviewProps {
  period: 'month' | 'quarter' | 'year';
  branch: string;
  people: AssimPersonCard[];
  onReviewStalled: () => void;
  onSelectPerson?: (personId: string) => void;
}

export function AssimilationOverview({
  period,
  branch,
  people,
  onReviewStalled,
  onSelectPerson,
}: AssimilationOverviewProps) {
  const { state: settingsState } = useSettings();
  const ownerOf: Partial<Record<string, string>> = Object.fromEntries(Object.entries(processesOf(settingsState).stages).map(([id, d]) => [id, d.owner]));
  const periodData = FUNNEL_METRICS_BY_PERIOD[period];

  // Scale overview numbers softly when a single branch is chosen
  const scale = useMemo(() => {
    if (branch === 'All branches') return 1;
    const row = BRANCH_COMPARISON.find((b) => b.branch === branch);
    return row ? Math.max(0.12, row.visitors / 215) : 0.25;
  }, [branch]);

  const kpiCards = [
    {
      label: 'First time visitors',
      value: Math.round(periodData.kpis.firstTime * scale),
      trend: periodData.kpis.firstTrend,
      icon: UserPlus,
      tint: 'bg-[#F0A23B]/14 text-[#9A5B06]',
    },
    {
      label: 'Regular visitors',
      value: Math.round(periodData.kpis.regular * scale),
      trend: periodData.kpis.regularTrend,
      icon: Repeat,
      tint: 'bg-[#2B4373]/12 text-[#2B4373]',
    },
    {
      label: 'In New Members Class',
      value: Math.round(periodData.kpis.inNmc * scale),
      trend: periodData.kpis.nmcTrend,
      icon: BookOpen,
      tint: 'bg-[#5B8DEF]/14 text-[#2250A8]',
    },
    {
      label: 'Passed out',
      value: Math.round(periodData.kpis.passedOut * scale),
      trend: periodData.kpis.passedTrend,
      icon: Award,
      tint: 'bg-[#3BA776]/14 text-[#1F6B4A]',
    },
  ];

  const maxFunnel = Math.max(
    1,
    Math.round(periodData.funnel[0].count * scale)
  );

  // Group stalled people by stage
  const stalledGroups = useMemo(() => {
    const filtered = people.filter((p) => {
      if (branch !== 'All branches' && p.branch !== branch) return false;
      const cfg = ASSIM_STAGE_MAP[p.stage];
      return p.daysInStage > (p.stallLimit ?? cfg.stallLimitDays);
    });

    return ASSIM_STAGES.map((stage) => ({
      stage,
      items: filtered.filter((p) => p.stage === stage.id),
    })).filter((g) => g.items.length > 0);
  }, [people, branch]);

  const totalStalled = stalledGroups.reduce((s, g) => s + g.items.length, 0);

  const visibleBranches = useMemo(
    () =>
      branch === 'All branches'
        ? BRANCH_COMPARISON
        : BRANCH_COMPARISON.filter((b) => b.branch === branch),
    [branch]
  );

  return (
    <div className="space-y-6">
      {/* === Overlapping KPI Row === */}
      <div className="relative z-10 -mt-12 grid grid-cols-1 gap-4 px-1 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.label} className="gf-card gf-card-float gf-card-hover p-5">
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${card.tint}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F8E0] px-2.5 py-1 text-[11px] font-bold text-[#3F5D0A] tabular-nums">
                  <TrendingUp className="h-3 w-3" />
                  {card.trend}
                </span>
              </div>
              <p className="mt-4 text-[30px] font-extrabold leading-none tracking-tight tabular-nums text-[#1B2A4E]">
                {card.value.toLocaleString('en-GH')}
              </p>
              <p className="mt-1.5 text-[12.5px] font-semibold text-[#8A919A]">
                {card.label}
              </p>
            </article>
          );
        })}
      </div>

      {/* === Automation Status Chips === */}
      <AutomationStrip />

      {/* === Large Horizontal 8-Stage Funnel === */}
      <section className="gf-card p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[17px] font-bold text-[#1B2A4E]">
              Assimilation funnel
            </h3>
            <InfoTooltip text="Counts and conversion rates from one stage to the next." />
          </div>
          <span className="rounded-full bg-[#E8ECF5] px-3 py-1 text-[11.5px] font-bold text-[#2B4373]">
            {branch === 'All branches' ? 'All 9 locations' : branch}
          </span>
        </div>

        <div className="overflow-x-auto pb-2 gf-scroll">
          <div className="flex min-w-[920px] items-end gap-2">
            {periodData.funnel.map((metric, idx) => {
              const stage = ASSIM_STAGE_MAP[metric.stageId];
              const Icon = STAGE_ICON_MAP[stage.icon];
              const count = Math.max(0, Math.round(metric.count * scale));
              const pctHeight = Math.max(20, Math.round((count / maxFunnel) * 100));

              return (
                <div key={stage.id} className="flex flex-1 items-end gap-2">
                  {/* Stage Column */}
                  <div className="flex flex-1 flex-col items-center">
                    <span className="mb-2 text-[19px] font-extrabold tabular-nums text-[#1B2A4E]">
                      {count}
                    </span>

                    <div className="relative flex h-[170px] w-full items-end rounded-[16px] bg-[#F4F6FA] p-1.5">
                      <div
                        className="flex w-full items-start justify-center rounded-[12px] pt-2.5 transition-all duration-300"
                        style={{
                          height: `${pctHeight}%`,
                          backgroundColor: stage.color,
                        }}
                      >
                        <Icon
                          className={`h-4 w-4 ${
                            stage.id === 'threshing'
                              ? 'text-[#1B2A4E]'
                              : 'text-white'
                          }`}
                        />
                      </div>
                    </div>

                    <p className="mt-2.5 text-center text-[11.5px] font-bold leading-tight text-[#1B2A4E]">
                      {stage.shortLabel}
                    </p>
                    <p className="mt-0.5 text-center text-[10px] font-medium text-[#8A919A]">
                      {(ownerOf[stage.id] ?? stage.owner).split('/')[0].trim()}
                    </p>
                  </div>

                  {/* Conversion % Pill between stages */}
                  {idx < periodData.funnel.length - 1 && (
                    <div className="mb-[76px] flex shrink-0 flex-col items-center">
                      <span className="rounded-full bg-[#F1F8E0] px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-[#1B2A4E]">
                        {periodData.funnel[idx + 1].conversionPct}%
                      </span>
                      <ArrowRight className="mt-0.5 h-3 w-3 text-[#8A919A]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* === Stalled & Upcoming Cards === */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Stalled Card */}
        <section className="gf-card p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E5534B]/12 text-[#B42318]">
                <AlertCircle className="h-5 w-5" />
              </span>
              <div className="flex items-center gap-1.5">
                <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                  Stalled ({totalStalled})
                </h3>
                <InfoTooltip text="People staying longer than the stage day limit." />
              </div>
            </div>
            <button
              type="button"
              onClick={onReviewStalled}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              Review
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {stalledGroups.length === 0 ? (
            <div className="rounded-[16px] bg-[#F2F4F8] py-10 text-center text-[13px] font-semibold text-[#8A919A]">
              No stalled records
            </div>
          ) : (
            <div className="space-y-3">
              {stalledGroups.map(({ stage, items }) => (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => items[0] && onSelectPerson?.(items[0].id)}
                  className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-[#F6F8FC] p-3.5 text-left transition-colors hover:bg-[#ECEFF6]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <StageIconTile stageId={stage.id} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                        {stage.label}
                      </p>
                      <p className="truncate text-xs text-[#8A919A]">
                        {items.map((i) => i.name).join(', ')}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-[#E5534B]/12 px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#B42318]">
                      {items.length} stuck
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Card */}
        <section className="gf-card p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
                <CalendarClock className="h-5 w-5" />
              </span>
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">Upcoming</h3>
            </div>
            <StatusPill label="Dec 2027" variant="info" />
          </div>

          <div className="space-y-3">
            {UPCOMING_SCHEDULE.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-[16px] bg-[#F6F8FC] p-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <StageIconTile stageId={item.stageId} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-[#8A919A]">
                      {item.branch} · {item.meta}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#2B4373] shadow-sm">
                  {item.dateLabel}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* === Branch Comparison Table === */}
      <section className="gf-card overflow-x-auto p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-bold text-[#1B2A4E]">
              Branch comparison
            </h3>
            <InfoTooltip text="Visitors, member conversion, average days, and follow-up SLA." />
          </div>
          <span className="rounded-full bg-[#F1F8E0] px-3 py-1 text-[11px] font-bold text-[#1B2A4E]">
            {visibleBranches.length} branch{visibleBranches.length === 1 ? '' : 'es'}
          </span>
        </div>

        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
              <th className="pb-3 font-semibold">Branch</th>
              <th className="pb-3 text-right font-semibold">Visitors</th>
              <th className="pb-3 text-right font-semibold">Conversion</th>
              <th className="pb-3 text-right font-semibold">Avg days</th>
              <th className="pb-3 text-right font-semibold">Follow-up on time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D6DCE8]">
            {visibleBranches.map((row) => (
              <tr key={row.branch} className="hover:bg-[#F8F9FC]">
                <td className="py-3.5 font-bold text-[#1B2A4E]">
                  {row.branch}
                </td>
                <td className="py-3.5 text-right font-bold tabular-nums text-[#1B2A4E]">
                  {row.visitors}
                </td>
                <td className="py-3.5 text-right">
                  <span className="rounded-full bg-[#E8ECF5] px-2.5 py-1 text-[11.5px] font-bold tabular-nums text-[#2B4373]">
                    {row.conversionPct}%
                  </span>
                </td>
                <td className="py-3.5 text-right font-semibold tabular-nums text-[#5C636B]">
                  {row.avgDays}d
                </td>
                <td className="py-3.5">
                  <div className="flex items-center justify-end gap-2.5">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-[#F2F4F8]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${row.followUpOnTimePct}%`,
                          backgroundColor:
                            row.followUpOnTimePct >= 90
                              ? '#3BA776'
                              : row.followUpOnTimePct >= 80
                                ? '#F0A23B'
                                : '#E5534B',
                        }}
                      />
                    </div>
                    <span className="min-w-[36px] text-right font-bold tabular-nums text-[#1B2A4E]">
                      {row.followUpOnTimePct}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
