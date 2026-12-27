import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import {
  CalendarCheck,
  FileSpreadsheet,
  MapPin,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { UserRoleId } from '../../types';
import { DATE_RANGE_OPTIONS, DateRangeId, SparkPoint } from '../../data/leadershipData';
import { useDashboardAnalytics } from '../../analytics/useDashboardAnalytics';
import { STATE_TEXT } from '../../analytics/rules';
import { BRANCHES } from '../../data/mockData';
import { CardSkeleton } from './ZonePrimitives';

interface TodayZoneProps {
  roleId: UserRoleId;
  selectedBranchId: string;
  onBranchChange: (branchId: string) => void;
  periodId: DateRangeId;
  onPeriodChange: (periodId: DateRangeId) => void;
  metrics: {
    members: number;
    attendance: number;
    visitors: number;
    income: number;
    expenses: number;
    submittedReports: number;
    totalBranches: number;
  };
  loading: boolean;
  lastUpdated: string;
  onRefresh: () => void;
  onNavigate: (path: string) => void;
}

interface KpiDef {
  id: string;
  label: string;
  value: string;
  trend: string;
  /** Whether the change is good news; null when neutral or unchanged. */
  trendGood: boolean | null;
  icon: typeof Users;
  tileBg: string;
  tileColor: string;
  sparkColor: string;
  sparkData: SparkPoint[];
  path: string;
}

export function TodayZone({
  roleId,
  selectedBranchId,
  onBranchChange,
  periodId,
  onPeriodChange,
  loading,
  lastUpdated,
  onRefresh,
  onNavigate,
}: TodayZoneProps) {
  const activeBranch =
    BRANCHES.find((b) => b.id === selectedBranchId) ?? BRANCHES[0];

  // Every figure comes from the analytics service, so the dashboard and Analytics always agree.
  const a = useDashboardAnalytics(periodId, selectedBranchId);
  const card = (id: string, key: string, label: string, style: Omit<KpiDef, 'id' | 'label' | 'value' | 'trend' | 'trendGood' | 'sparkData' | 'path'>): KpiDef => {
    const r = a.metric(key);
    const c = r?.compare;
    const dir = c?.change ? Math.sign(c.change.abs) : 0;
    return {
      id,
      label,
      value: !r ? '' : r.state === 'ok' ? r.display.replace(/ (people|members|visitors|attendances)$/, '') : STATE_TEXT[r.state],
      trend: !c ? '' : c.state !== 'ok' || !c.change ? 'No history' : dir === 0 ? 'No change' : c.changeDisplay,
      trendGood: dir === 0 || !r || r.def.good === 'neutral' ? null : (dir > 0) === (r.def.good === 'up'),
      sparkData: a.weekly(key).map((p, i) => ({ i, v: p.v })),
      path: `/analytics/${r?.def.tab ?? 'summary'}${a.search}`,
      ...style,
    };
  };
  const kpiCards: KpiDef[] = a.loading
    ? []
    : roleId === 'treasurer'
      ? [
          card('income', 'finance.income', 'Total income', { icon: Wallet, tileBg: 'bg-[#1B2A4E]', tileColor: 'text-[#A6CE39]', sparkColor: '#3BA776' }),
          card('expenses', 'finance.expenses', 'Total expenses', { icon: TrendingDown, tileBg: 'bg-[#F0A23B]/[0.15]', tileColor: 'text-[#945B12]', sparkColor: '#F0A23B' }),
          card('net', 'finance.net', 'Net balance', { icon: TrendingUp, tileBg: 'bg-[#F1F8E0]', tileColor: 'text-[#3F5D0A]', sparkColor: '#7FA51F' }),
          card('reports', 'finance.reportsSubmitted', 'Reports submitted', { icon: FileSpreadsheet, tileBg: 'bg-[#E8ECF5]', tileColor: 'text-[#1B2A4E]', sparkColor: '#2B4373' }),
        ]
      : [
          card('members', 'people.members', 'Members', { icon: Users, tileBg: 'bg-[#E8ECF5]', tileColor: 'text-[#1B2A4E]', sparkColor: '#1B2A4E' }),
          card('attendance', 'attendance.avgSunday', 'Avg Sunday attendance', { icon: CalendarCheck, tileBg: 'bg-[#F1F8E0]', tileColor: 'text-[#1B2A4E]', sparkColor: '#7FA51F' }),
          card('visitors', 'visitors.firstTime', 'First time visitors', { icon: UserPlus, tileBg: 'bg-[#E8ECF5]', tileColor: 'text-[#2B4373]', sparkColor: '#2B4373' }),
          card('income', 'finance.income', 'Income', { icon: Wallet, tileBg: 'bg-[#1B2A4E]', tileColor: 'text-[#A6CE39]', sparkColor: '#3BA776' }),
        ];

  return (
    <div className="space-y-6">
      {/* Dark blue header band; the figure cards overlap its bottom like every other module */}
      <div className="gf-hero-gradient relative overflow-hidden rounded-[28px] px-6 pt-6 pb-16 text-white sm:px-8 sm:pt-7">
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center rounded-full bg-white/14 px-3 py-1 text-[11.5px] font-semibold text-white/90">
                Sample data
              </span>
              <span className="text-[12px] font-medium text-white/70">
                Updated {lastUpdated}
              </span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                aria-label="Refresh dashboard"
                title="Refresh"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-white/85 transition-colors hover:bg-white/22 hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>

            <p className="text-[20px] font-bold tracking-tight text-white sm:text-[22px]">
              {activeBranch.id === 'all'
                ? 'Ahodwo & 8 branches'
                : activeBranch.name}
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="today-branch-select"
                className="relative inline-flex items-center"
              >
                <span className="sr-only">Branch</span>
                <MapPin
                  className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#A6CE39]"
                  aria-hidden="true"
                />
                <select
                  id="today-branch-select"
                  value={selectedBranchId}
                  onChange={(e) => onBranchChange(e.target.value)}
                  className="gf-select-hero h-10 rounded-full border border-white/18 bg-white/12 pl-9 pr-9 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/18 focus:border-[#A6CE39] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/25"
                >
                  {BRANCHES.map((branch) => (
                    <option
                      key={branch.id}
                      value={branch.id}
                      className="text-[#1B2A4E]"
                    >
                      {branch.name}
                    </option>
                  ))}
                </select>
              </label>

              <div
                role="group"
                aria-label="Period"
                className="gf-no-scrollbar flex max-w-full items-center overflow-x-auto rounded-full bg-white/12 p-1"
              >
                {DATE_RANGE_OPTIONS.map((p) => {
                  const active = periodId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onPeriodChange(p.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
                        active
                          ? 'bg-[#A6CE39] text-[#1B2A4E]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="hidden shrink-0 lg:block">
            <img
              src="/src/assets/images/gracefields_welcome_illustration_1797956190365.jpg"
              alt="Gracefields Chapel community"
              className="h-[144px] w-[200px] rounded-[14px] border border-white/15 object-cover"
            />
          </div>
        </div>
      </div>

      {/* 4 figure cards, overlapping the hero by the same 40px as the module pages */}
      <div className="gf-metric-row grid grid-cols-1 gap-4 px-1 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
        {loading || a.loading
          ? [1, 2, 3, 4].map((idx) => (
              <CardSkeleton key={idx} className="h-[172px]" />
            ))
          : kpiCards.map((card) => {
              const Icon = card.icon;
              const gradId = `kpi-spark-${card.id}`;
              return (
                <article
                  key={card.id}
                  onClick={() => onNavigate(card.path)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNavigate(card.path);
                    }
                  }}
                  className="gf-dash-card gf-dash-card-hover flex cursor-pointer flex-col justify-between gap-4 p-6 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${card.tileBg} ${card.tileColor}`}
                      aria-hidden="true"
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    {card.trend && (
                      <span
                        title="Compared with the previous period"
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${card.trendGood === null ? 'bg-[#ECEEF2] text-[#5C636B]' : card.trendGood ? 'bg-[#3BA776]/[0.12] text-[#1F6B4A]' : 'bg-[#E5534B]/[0.12] text-[#A23B2C]'}`}
                      >
                        {card.trend.startsWith('−') ? <TrendingDown className="h-3 w-3" aria-hidden="true" /> : card.trend.startsWith('+') ? <TrendingUp className="h-3 w-3" aria-hidden="true" /> : null}
                        {card.trend}
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="tabular-nums text-[26px] font-extrabold leading-none tracking-tight text-[#1B2A4E]">
                      {card.value}
                    </p>
                    <p className="mt-1.5 text-[12.5px] font-semibold text-[#5C636B]">
                      {card.label}
                    </p>
                  </div>

                  <div className="h-[34px] w-full" aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={card.sparkData}
                        margin={{ top: 2, right: 0, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                            <stop
                              offset="0%"
                              stopColor={card.sparkColor}
                              stopOpacity={0.22}
                            />
                            <stop
                              offset="100%"
                              stopColor={card.sparkColor}
                              stopOpacity={0.01}
                            />
                          </linearGradient>
                        </defs>
                        <Area
                          type="monotone"
                          dataKey="v"
                          stroke={card.sparkColor}
                          strokeWidth={2}
                          fill={`url(#${gradId})`}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              );
            })}
      </div>
    </div>
  );
}
