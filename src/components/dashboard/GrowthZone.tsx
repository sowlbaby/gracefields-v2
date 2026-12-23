import { useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  ChevronRight,
  Layers,
  UserCheck,
} from 'lucide-react';
import { BRANCH_PERFORMANCE, DateRangeId } from '../../data/leadershipData';
import { GROWTH_FUNNEL_BASE } from '../../data/growthPeopleData';
import { ProgressRing } from '../ui';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

interface GrowthZoneProps {
  selectedBranchId: string;
  periodId: DateRangeId;
  loading: boolean;
  onNavigate: (path: string) => void;
}

export function GrowthZone({
  selectedBranchId,
  periodId,
  loading,
  onNavigate,
}: GrowthZoneProps) {
  const { stages, stalledTotal, newMembers, passedOut, deptPlacements, targets } =
    useMemo(() => {
      const scoped =
        selectedBranchId === 'all'
          ? BRANCH_PERFORMANCE
          : BRANCH_PERFORMANCE.filter((b) => b.id === selectedBranchId);
      const totalVisitors = BRANCH_PERFORMANCE.reduce(
        (s, b) => s + b.firstTimeVisitors,
        0,
      );
      const scopedVisitors = scoped.reduce((s, b) => s + b.firstTimeVisitors, 0);
      const branchRatio =
        selectedBranchId === 'all' ? 1 : scopedVisitors / Math.max(1, totalVisitors);
      const periodRatio =
        periodId === 'week'
          ? 0.25
          : periodId === 'ytd'
            ? 3.2
            : periodId === 'quarter'
              ? 1.15
              : 1;
      const scale = branchRatio * periodRatio;

      const computedStages = GROWTH_FUNNEL_BASE.map((st) => ({
        ...st,
        count: Math.max(1, Math.round(st.count * scale)),
        stalled: Math.round(st.stalled * branchRatio),
      }));

      const stalled =
        selectedBranchId === 'all'
          ? 14
          : Math.max(
              1,
              computedStages.reduce((s, st) => s + st.stalled, 0),
            );

      const followUpAvg =
        selectedBranchId === 'all'
          ? 81
          : Math.round(
              scoped.reduce((s, b) => s + b.followUpCompletion, 0) /
                Math.max(1, scoped.length),
            );
      const activeAvg =
        selectedBranchId === 'all'
          ? 74
          : Math.round(
              scoped.reduce((s, b) => s + b.activeRate, 0) /
                Math.max(1, scoped.length),
            );
      const submittedCount = scoped.filter(
        (b) => b.reportStatus === 'Submitted',
      ).length;
      const financePct =
        selectedBranchId === 'all'
          ? 67
          : Math.round((submittedCount / Math.max(1, scoped.length)) * 100);
      const checkInPct = selectedBranchId === 'all' ? 92 : Math.min(98, activeAvg + 15);

      return {
        stages: computedStages,
        stalledTotal: stalled,
        newMembers: Math.max(1, Math.round(65 * branchRatio)),
        passedOut: Math.max(1, Math.round(22 * branchRatio)),
        deptPlacements: Math.max(1, Math.round(18 * branchRatio)),
        targets: [
          { label: 'Follow up 72h', value: followUpAvg, target: '90%', color: '#A6CE39', path: '/visitors' },
          { label: 'Sunday check in', value: checkInPct, target: '95%', color: '#1B2A4E', path: '/attendance' },
          { label: 'Finance on time', value: financePct, target: '100%', color: '#F0A23B', path: '/finance' },
          { label: 'Active members', value: activeAvg, target: '80%', color: '#3BA776', path: '/people' },
        ],
      };
    }, [periodId, selectedBranchId]);

  const maxCount = stages[0]?.count || 1;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Assimilation Funnel */}
        {loading ? (
          <CardSkeleton className="h-[340px] lg:col-span-8" />
        ) : (
          <section className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-8">
            <div>
              <CardHeader
                title="Assimilation"
                action={
                  <button
                    type="button"
                    onClick={() => onNavigate('/assimilation')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F0A23B]/30 bg-[#F0A23B]/[0.12] px-3 py-1 text-[11.5px] font-bold text-[#945B12] transition-colors hover:bg-[#F0A23B]/[0.2]"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Stalled {stalledTotal}
                  </button>
                }
              />

              <div className="gf-no-scrollbar overflow-x-auto pb-2">
                <div className="flex min-w-[660px] items-end gap-1.5">
                  {stages.map((stage, idx) => {
                    const pctHeight = Math.max(
                      26,
                      Math.round((stage.count / maxCount) * 100),
                    );
                    const prev = idx > 0 ? stages[idx - 1] : null;
                    const conversion = prev
                      ? Math.round((stage.count / Math.max(1, prev.count)) * 100)
                      : null;

                    return (
                      <div key={stage.id} className="flex flex-1 items-end gap-1.5">
                        {conversion !== null && (
                          <div className="flex shrink-0 flex-col items-center pb-14">
                            <span className="rounded-full border border-[#C9D2E0] bg-[#F7F8FB] px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums text-[#2B4373]">
                              {conversion}%
                            </span>
                            <ChevronRight
                              className="mt-0.5 h-3.5 w-3.5 text-[#CBD4E4]"
                              aria-hidden="true"
                            />
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onNavigate(stage.path)}
                          className="group flex flex-1 flex-col items-center gap-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
                        >
                          <span className="text-[18px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                            {stage.count}
                          </span>
                          <div className="gf-dash-tile flex h-[132px] w-full items-end p-1">
                            <div
                              className="w-full rounded-[8px] transition-all duration-300 group-hover:opacity-90"
                              style={{
                                height: `${pctHeight}%`,
                                backgroundColor: stage.barColor,
                              }}
                            />
                          </div>
                          <span className="min-h-[28px] text-[10.5px] font-semibold leading-tight text-[#5C636B] group-hover:text-[#1B2A4E]">
                            {stage.shortLabel}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#D6DCE8] pt-3 text-[12px]">
              <span className="font-medium text-[#8A919A]">
                Overall conversion:{' '}
                <strong className="tabular-nums text-[#1B2A4E]">
                  {Math.round(
                    ((stages[stages.length - 1]?.count ?? 0) / maxCount) * 100,
                  )}
                  %
                </strong>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/assimilation')}
                className="inline-flex items-center gap-1 font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
              >
                Open board
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

        {/* Key targets */}
        {loading ? (
          <CardSkeleton className="h-[340px] lg:col-span-4" />
        ) : (
          <section className="gf-dash-card p-6 lg:col-span-4">
            <CardHeader title="Key targets" />

            <div className="grid grid-cols-2 gap-3">
              {targets.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => onNavigate(t.path)}
                  className="gf-dash-tile flex flex-col items-center justify-center gap-2 px-2.5 py-4 text-center transition-colors hover:border-[#93A3BC] hover:bg-[#EFF2F8]"
                >
                  <ProgressRing
                    value={t.value}
                    size={54}
                    strokeWidth={6}
                    progressColor={t.color}
                    label={t.label}
                  />
                  <div>
                    <p className="text-[17px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                      {t.value}%
                    </p>
                    <p className="mt-1 text-[11px] font-semibold leading-tight text-[#5C636B]">
                      {t.label}
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-[#8A919A]">
                      Target {t.target}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* 3 separate bordered mini KPI cards (no nested wrapper) */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {[
          {
            label: 'New members this month',
            value: newMembers,
            icon: UserCheck,
            bg: 'bg-[#E8ECF5]',
            color: 'text-[#1B2A4E]',
            path: '/people',
          },
          {
            label: 'Passed out this month',
            value: passedOut,
            icon: Award,
            bg: 'bg-[#F1F8E0]',
            color: 'text-[#3F5D0A]',
            path: '/assimilation',
          },
          {
            label: 'Department placements',
            value: deptPlacements,
            icon: Layers,
            bg: 'bg-[#1B2A4E]',
            color: 'text-[#A6CE39]',
            path: '/groups',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return loading ? (
            <CardSkeleton key={stat.label} className="h-[104px]" />
          ) : (
            <button
              key={stat.label}
              type="button"
              onClick={() => onNavigate(stat.path)}
              className="gf-dash-card gf-dash-card-hover flex items-center gap-4 p-6 text-left transition-colors"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${stat.bg} ${stat.color}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                  {stat.value}
                </p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#5C636B]">
                  {stat.label}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
