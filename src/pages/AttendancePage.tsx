import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  MoreVertical,
  Pencil,
  Percent,
  TrendingUp,
  UserX,
  Users,
} from 'lucide-react';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import {
  Avatar,
  MethodIcons,
  MethodMixBar,
  ServiceStatusPill,
  SkeletonRows,
} from '../components/attendance/attendanceUi';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import {
  ATTENDANCE_KPIS,
  ATTENDANCE_WEEKS,
  METHOD_MIX_COLORS,
  RECENT_SERVICES,
  RecentService,
  SERVICE_INSTANCES,
  TOP_ABSENTEES,
  TREND_BREAKDOWNS,
  TrendBreakdown,
  TrendSeries,
  trendValue,
} from '../data/attendanceData';
import { useSettingValue } from '../settings/useProcessRules';

const KPI_ICONS = {
  'last-sunday': { icon: Users, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
  'avg-quarter': { icon: TrendingUp, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
  'checkin-rate': { icon: Percent, tint: 'bg-[#E3F4F2] text-[#1D6E66]' },
  absentees: { icon: UserX, tint: 'bg-[#E5534B]/12 text-[#A42E27]' },
} as const;

const SERIES: TrendSeries[] = ['Worship', 'Small groups', 'Combined'];

function RecentServiceMenu({ service, onToast }: { service: RecentService; onToast: (msg: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const items = [
    { label: 'View', icon: Eye, msg: `Opening ${service.name} · ${service.date}` },
    { label: 'Edit marks', icon: Pencil, msg: 'Corrections arrive in Phase 4' },
    { label: 'Export', icon: Download, msg: `Exported ${service.name} (${service.date})` },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={`Actions for ${service.name}, ${service.date}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-9 items-center justify-center rounded-full text-[#5C636B] hover:bg-[#F2F4F8]"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-44 rounded-[14px] border border-[#E6EAF2] bg-white p-1.5"
          style={{ boxShadow: '0 12px 28px rgba(27,42,78,0.14)' }}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onToast(item.msg);
              }}
              className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13px] font-semibold text-[#363F48] hover:bg-[#F2F4F8]"
            >
              <item.icon className="h-4 w-4 text-[#2B4373]" />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AttendancePage() {
  const navigate = useNavigate();
  const checkInBefore = useSettingValue<number>('attendance.checkInBefore');
  const checkInAfter = useSettingValue<number>('attendance.checkInAfter');
  const openAbsentees = useAttendanceOps().absentees.filter((a) => a.followUp !== 'Resolved').length;
  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState<TrendSeries>('Worship');
  const [breakdown, setBreakdown] = useState<TrendBreakdown>('All');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setLoading(false), 450);
    return () => window.clearTimeout(t);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const chartData = ATTENDANCE_WEEKS.map((w) => ({ week: w.week, value: trendValue(w, series, breakdown) }));
  const checkInPct = (s: RecentService) => Math.round((s.present / s.expected) * 100);

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title="Attendance"
        badge={`${SERVICE_INSTANCES.length} services this week`}
        subtitle="Individual records first · headcount only when needed"
        tooltip={`Check in window defaults to ${checkInBefore} minutes before and ${checkInAfter} minutes after the start time. One check in per person per service.`}
        overlapBelow
      />

      {/* KPI cards overlapping the hero */}
      <section className="gf-metric-row grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {ATTENDANCE_KPIS.map((kpi) => {
          const { icon: Icon, tint } = KPI_ICONS[kpi.id as keyof typeof KPI_ICONS];
          const TrendIcon = kpi.trend.startsWith('+') ? ArrowUpRight : ArrowDownRight;
          return (
            <div key={kpi.id} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
              <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${tint}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{kpi.value}</p>
                <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{kpi.label}</p>
              </div>
              <span
                className={`absolute right-3 top-3 hidden items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums sm:inline-flex ${
                  kpi.trendGood ? 'bg-[#3BA776]/12 text-[#246E4C]' : 'bg-[#E5534B]/12 text-[#A42E27]'
                }`}
              >
                <TrendIcon className="h-3 w-3" />
                {kpi.trend}
              </span>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Today and upcoming */}
        <section className="gf-card p-6 lg:col-span-5">
          <CardHeader
            title="Today and upcoming"
            action={
              <span className="text-[12px] font-semibold text-[#8A919A]">Wed 23 Dec</span>
            }
          />
          {loading ? (
            <SkeletonRows rows={5} />
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {SERVICE_INSTANCES.map((svc) => (
                <li key={svc.id} className="flex min-h-[64px] items-center gap-3 py-2.5">
                  <span
                    className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[12px] border text-center leading-none ${
                      svc.status === 'Open'
                        ? 'border-[#A6CE39] bg-[#F1F8E0] text-[#4A6114]'
                        : 'border-[#E8EBF1] bg-[#F7F8FB] text-[#1B2A4E]'
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase">{svc.dayLabel}</span>
                    <span className="mt-0.5 text-[15px] font-extrabold tabular-nums">{svc.date.slice(0, 2)}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{svc.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium text-[#5C636B]">
                      <span className="tabular-nums">{svc.startTime}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{svc.branch}</span>
                      <MethodIcons methods={svc.methods} />
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <ServiceStatusPill status={svc.status} />
                    {svc.status === 'Open' ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/attendance/services/${svc.id}`)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#A6CE39] px-3.5 text-[12px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                      >
                        Start
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    ) : svc.status === 'Closed' ? (
                      <button
                        type="button"
                        onClick={() => showToast(`${svc.name} closed · ${svc.date}`)}
                        className="text-[12px] font-semibold text-[#2B4373] hover:underline"
                      >
                        View
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Attendance trend */}
        <section className="gf-card p-6 lg:col-span-7">
          <CardHeader
            title="Attendance trend"
            action={
              <div className="inline-flex rounded-full bg-[#F2F4F8] p-1" role="tablist" aria-label="Series">
                {SERIES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={series === s}
                    onClick={() => setSeries(s)}
                    className={`rounded-full px-3 py-1 text-[12px] font-bold transition-colors ${
                      series === s ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:text-[#1B2A4E]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            }
          />
          <div className="mb-4 flex flex-wrap gap-1.5" aria-label="Breakdown">
            {TREND_BREAKDOWNS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBreakdown(b)}
                aria-pressed={breakdown === b}
                className={`min-h-[30px] rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                  breakdown === b
                    ? 'border-[#A6CE39] bg-[#F1F8E0] text-[#1B2A4E]'
                    : 'border-[#E6EAF2] bg-white text-[#5C636B] hover:border-[#C3CCD9]'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -6, bottom: 2 }}>
                <defs>
                  <linearGradient id="attTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A6CE39" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#A6CE39" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E6EAF2" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="week" tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} dy={8} />
                <YAxis
                  tick={{ fill: '#8A919A', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                  domain={['dataMin - 80', 'dataMax + 60']}
                  tickFormatter={(v: number) => Math.round(v).toLocaleString('en-GH')}
                />
                <Tooltip
                  cursor={{ stroke: '#C3CCD9', strokeDasharray: '4 4' }}
                  contentStyle={{ borderRadius: 12, border: '1px solid #E6EAF2', fontSize: 12 }}
                  formatter={(v) => [Number(v).toLocaleString('en-GH'), breakdown === 'All' ? series : `${series} · ${breakdown}`]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#1B2A4E"
                  strokeWidth={2.5}
                  fill="url(#attTrendFill)"
                  activeDot={{ r: 5, fill: '#A6CE39', stroke: '#1B2A4E', strokeWidth: 2 }}
                  animationDuration={700}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Recent services */}
        <section className="gf-card p-6 lg:col-span-8">
          <CardHeader
            title="Recent services"
            action={
              <div className="hidden flex-wrap items-center gap-3 sm:flex">
                {(Object.keys(METHOD_MIX_COLORS) as (keyof typeof METHOD_MIX_COLORS)[]).map((k) => (
                  <span key={k} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C636B]">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: METHOD_MIX_COLORS[k].color }} />
                    {METHOD_MIX_COLORS[k].label}
                  </span>
                ))}
              </div>
            }
          />
          {loading ? (
            <SkeletonRows rows={6} />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="bg-[#F7F8FB] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                      <th className="rounded-l-[10px] px-3 py-2.5">Service</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Branch</th>
                      <th className="px-3 py-2.5 text-right">Present</th>
                      <th className="px-3 py-2.5 text-right">Visitors</th>
                      <th className="px-3 py-2.5">Method mix</th>
                      <th className="px-3 py-2.5 text-right">Check in</th>
                      <th className="rounded-r-[10px] px-1 py-2.5" aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F6]">
                    {RECENT_SERVICES.map((s) => (
                      <tr key={s.id} className="h-14 transition-colors hover:bg-[#F7F8FB]">
                        <td className="px-3 font-bold text-[#1B2A4E]">
                          {s.name}
                          {s.mix.headcount === 100 && (
                            <span className="ml-2 rounded-full bg-[#F0A23B]/14 px-2 py-0.5 text-[10.5px] font-bold text-[#945B12]">
                              Headcount
                            </span>
                          )}
                        </td>
                        <td className="px-3 whitespace-nowrap tabular-nums text-[#5C636B]">{s.date}</td>
                        <td className="px-3 whitespace-nowrap text-[#5C636B]">{s.branch}</td>
                        <td className="px-3 text-right font-bold tabular-nums text-[#1B2A4E]">{s.present.toLocaleString('en-GH')}</td>
                        <td className="px-3 text-right tabular-nums text-[#5C636B]">{s.visitors}</td>
                        <td className="px-3">
                          <MethodMixBar mix={s.mix} />
                        </td>
                        <td className="px-3 text-right font-bold tabular-nums text-[#1B2A4E]">{checkInPct(s)}%</td>
                        <td className="px-1">
                          <RecentServiceMenu service={s} onToast={showToast} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="space-y-3 md:hidden">
                {RECENT_SERVICES.map((s) => (
                  <li key={s.id} className="rounded-[12px] border border-[#E8EBF1] bg-[#F7F8FB] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{s.name}</p>
                        <p className="text-[12px] text-[#5C636B]">
                          {s.date} · {s.branch}
                        </p>
                      </div>
                      <RecentServiceMenu service={s} onToast={showToast} />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 text-[12px] text-[#5C636B]">
                      <span>
                        <strong className="tabular-nums text-[#1B2A4E]">{s.present.toLocaleString('en-GH')}</strong> present ·{' '}
                        {s.visitors} visitors
                      </span>
                      <span className="font-bold tabular-nums text-[#1B2A4E]">{checkInPct(s)}%</span>
                    </div>
                    <div className="mt-2">
                      <MethodMixBar mix={s.mix} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Absentees */}
        <section className="gf-card p-6 lg:col-span-4">
          <CardHeader
            title="Absentees"
            action={
              <button
                type="button"
                onClick={() => navigate('/attendance/absentees')}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-[#2B4373] hover:bg-[#E8ECF5]"
              >
                See all {openAbsentees}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          {loading ? (
            <SkeletonRows rows={5} />
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {TOP_ABSENTEES.map((a) => (
                <li key={a.id} className="flex h-14 items-center gap-3">
                  <Avatar initials={a.initials} name={a.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{a.name}</p>
                    <p className="truncate text-[11.5px] text-[#5C636B]">
                      {a.type} · {a.leader}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                      a.weeksMissed >= 3 ? 'bg-[#E5534B]/12 text-[#A42E27]' : 'bg-[#F0A23B]/14 text-[#945B12]'
                    }`}
                  >
                    {a.weeksMissed} wks
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => navigate('/attendance/absentees')}
            className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-[#DDE0E6] bg-white text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
          >
            <CalendarDays className="h-4 w-4 text-[#2B4373]" />
            Review follow ups
          </button>
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
