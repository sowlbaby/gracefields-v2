import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BRANCH_PERFORMANCE,
  DateRangeOption,
  getFinanceSeries,
} from '../../data/leadershipData';
import {
  GIVING_PERCENT_BREAKDOWN,
  PLEDGES_CAMPAIGNS,
} from '../../data/operationsData';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

interface FinanceZoneProps {
  selectedBranchId: string;
  activeRange: DateRangeOption;
  loading: boolean;
  onBranchSelect: (branchId: string) => void;
  onNavigate: (path: string) => void;
}

function formatGhs(amount: number): string {
  return `GHS ${amount.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;
}

function formatCompact(amount: number): string {
  if (amount >= 1000) return `${Math.round(amount / 1000)}k`;
  return `${amount}`;
}

export function FinanceZone({
  selectedBranchId,
  activeRange,
  loading,
  onBranchSelect,
  onNavigate,
}: FinanceZoneProps) {
  const series = useMemo(
    () => getFinanceSeries(selectedBranchId, activeRange),
    [activeRange, selectedBranchId],
  );

  const { totalIncome, netBalance, givingSlices } = useMemo(() => {
    const scoped =
      selectedBranchId === 'all'
        ? BRANCH_PERFORMANCE
        : BRANCH_PERFORMANCE.filter((b) => b.id === selectedBranchId);
    const inc = scoped.reduce((s, b) => s + b.monthlyIncomeGhs, 0);
    const exp = scoped.reduce((s, b) => s + b.monthlyExpensesGhs, 0);

    const slices = GIVING_PERCENT_BREAKDOWN.map((sl) => ({
      ...sl,
      value: Math.round((inc * sl.pct) / 100),
    }));

    return {
      totalIncome: inc,
      netBalance: inc - exp,
      givingSlices: slices,
    };
  }, [selectedBranchId]);

  return (
    <div className="space-y-6">
      {/* Row 1: Income vs Expenses (8/12) + Dark Giving breakdown card (4/12) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {loading ? (
          <CardSkeleton className="h-[380px] lg:col-span-8" />
        ) : (
          <section className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-8">
            <CardHeader
              title="Income vs expenses"
              action={
                <div className="flex flex-wrap items-center gap-4">
                  <div className="hidden items-center gap-4 text-[12px] font-semibold text-[#5C636B] sm:flex">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1B2A4E]" />
                      Income
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#A6CE39]" />
                      Expenses
                    </span>
                  </div>

                  <span className="inline-flex items-center rounded-full bg-[#3BA776]/14 px-3 py-1 text-[12px] font-bold tabular-nums text-[#1F6B4A]">
                    Net +{formatGhs(netBalance)}
                  </span>
                </div>
              }
            />

            <div className="mb-3 flex items-center gap-4 text-[12px] font-semibold text-[#5C636B] sm:hidden">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1B2A4E]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#A6CE39]" />
                Expenses
              </span>
            </div>

            <div className="h-[265px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={series}
                  margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
                  barGap={6}
                >
                  <CartesianGrid
                    stroke="#D6DCE8"
                    strokeDasharray="4 4"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="period"
                    tick={{ fill: '#8A919A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#8A919A', fontSize: 12 }}
                    tickFormatter={(v) => formatCompact(Number(v))}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(v) => formatGhs(Number(v ?? 0))}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #C3CCD9',
                      borderRadius: '12px',
                      boxShadow: '0 4px 12px rgba(27,42,78,0.08)',
                      fontSize: '12.5px',
                      color: '#1B2A4E',
                    }}
                  />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="#1B2A4E"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses"
                    fill="#A6CE39"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Dark feature card: Giving breakdown */}
        {loading ? (
          <CardSkeleton className="h-[380px] lg:col-span-4" />
        ) : (
          <section id="card-giving-breakdown" className="gf-hero-gradient flex flex-col justify-between rounded-[16px] border border-[#1B2A4E] p-6 text-white lg:col-span-4">
            <CardHeader
              dark
              title="Giving breakdown"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('/finance')}
                  className="rounded-full bg-white/14 px-3 py-1 text-[11px] font-bold text-[#A6CE39] hover:bg-white/22"
                >
                  See all
                </button>
              }
            />

            <div className="relative mx-auto my-2 h-[168px] w-[168px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={givingSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={78}
                    paddingAngle={3}
                    strokeWidth={0}
                    cornerRadius={6}
                  >
                    {givingSlices.map((sl) => (
                      <Cell key={sl.name} fill={sl.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatGhs(Number(v ?? 0))}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #C3CCD9',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#1B2A4E',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold text-white/65">
                  GHS
                </span>
                <span className="text-[22px] font-extrabold leading-tight tabular-nums text-white">
                  {formatCompact(totalIncome)}
                </span>
              </div>
            </div>

            <ul className="divide-y divide-white/10 pt-2">
              {givingSlices.map((sl) => (
                <li
                  key={sl.name}
                  className="flex items-center justify-between py-2 text-[12px]"
                >
                  <span className="flex items-center gap-2 font-medium text-white/85">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: sl.color }}
                    />
                    {sl.name}
                  </span>
                  <span className="font-bold tabular-nums text-white">
                    {sl.pct}%
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Row 2: Branch reports + Pledges & campaigns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section id="card-branch-reports" className="gf-dash-card p-6 lg:col-span-6">
          <CardHeader
            title="Branch reports"
            action={
              <div className="flex items-center gap-3 text-[11px] font-semibold text-[#5C636B]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#3BA776]" />
                  Submitted
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#F0A23B]" />
                  Due today
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#E5534B]" />
                  Late
                </span>
              </div>
            }
          />

          <div className="flex flex-wrap gap-2.5">
            {BRANCH_PERFORMANCE.map((br) => {
              const statusClass =
                br.reportStatus === 'Submitted'
                  ? 'border-[#3BA776]/30 bg-[#3BA776]/10 text-[#1F6B4A] hover:bg-[#3BA776]/18'
                  : br.reportStatus === 'Pending'
                    ? 'border-[#F0A23B]/35 bg-[#F0A23B]/12 text-[#945B12] hover:bg-[#F0A23B]/20'
                    : 'border-[#E5534B]/30 bg-[#E5534B]/10 text-[#B42318] hover:bg-[#E5534B]/18';
              const active = selectedBranchId === br.id;
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => onBranchSelect(active ? 'all' : br.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-semibold transition-colors ${statusClass} ${
                    active ? 'ring-2 ring-[#1B2A4E]' : ''
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      br.reportStatus === 'Submitted'
                        ? 'bg-[#3BA776]'
                        : br.reportStatus === 'Pending'
                          ? 'bg-[#F0A23B]'
                          : 'bg-[#E5534B]'
                    }`}
                  />
                  {br.name}
                </button>
              );
            })}
          </div>
        </section>

        <section className="gf-dash-card p-6 lg:col-span-6">
          <CardHeader
            title="Pledges & campaigns"
            action={
              <button
                type="button"
                onClick={() => onNavigate('/finance')}
                className="text-[12.5px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
              >
                See all
              </button>
            }
          />

          <ul className="divide-y divide-[#D6DCE8]">
            {PLEDGES_CAMPAIGNS.map((cmp) => {
              const pct = Math.min(
                100,
                Math.round((cmp.raised / cmp.target) * 100),
              );
              return (
                <li key={cmp.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                    <span className="font-semibold text-[#1B2A4E]">{cmp.title}</span>
                    <span className="font-bold tabular-nums text-[#363F48]">
                      {formatGhs(cmp.raised)}{' '}
                      <span className="font-medium text-[#8A919A]">
                        / {formatCompact(cmp.target)}
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F6]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: cmp.color }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
