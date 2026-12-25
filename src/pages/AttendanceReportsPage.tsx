import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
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
  BarChart3,
  Building2,
  FileDown,
  Gauge,
  Layers,
  PieChart as PieIcon,
  Printer,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { AttendanceHeroCard, heroGhostButtonClass } from '../components/attendance/AttendanceHeroCard';
import { downloadFile, toCsv } from '../components/attendance/csv';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { ATTENDANCE_WEEKS, METHOD_MIX_COLORS, RECENT_SERVICES } from '../data/attendanceData';
import { useChurch, useExportLog } from '../settings/useProcessRules';

type ReportId = 'service' | 'branch' | 'group' | 'demographic' | 'method' | 'participation' | 'absentees' | 'visitors';
type Range = '4' | '8' | '12';

const BRANCHES = ['Ahodwo (Main)', 'Branch 1', 'Branch 2', 'Branch 3', 'Branch 4', 'Branch 5', 'Branch 6', 'Branch 7', 'Branch 8'];
/** Share of church wide attendance per branch. */
const BRANCH_SHARE = [0.41, 0.09, 0.08, 0.07, 0.08, 0.07, 0.07, 0.06, 0.07];
const SERVICE_TYPES = ['All service types', 'Sunday', 'Midweek', 'Online'] as const;
const SERVICE_TYPE_SHARE: Record<(typeof SERVICE_TYPES)[number], number> = {
  'All service types': 1,
  Sunday: 1,
  Midweek: 0.38,
  Online: 0.11,
};
const CATEGORIES = ['All categories', 'Members', 'Visitors', 'Youth', 'Children'] as const;
const CATEGORY_SHARE: Record<(typeof CATEGORIES)[number], number> = {
  'All categories': 1,
  Members: 0.8,
  Visitors: 0.04,
  Youth: 0.16,
  Children: 0.1,
};
const GROUPS = [
  { name: 'Ahodwo Homecell A', members: 18, rate: 86 },
  { name: 'Santasi Homecell', members: 12, rate: 79 },
  { name: 'Choir', members: 64, rate: 91 },
  { name: 'Ushers', members: 42, rate: 88 },
  { name: 'Media', members: 23, rate: 83 },
  { name: 'Youth Ministry', members: 118, rate: 72 },
  { name: "Women's Fellowship", members: 146, rate: 77 },
  { name: "Men's Fellowship", members: 97, rate: 69 },
  { name: 'Prayer Warriors', members: 38, rate: 81 },
];
const PIE_COLORS = ['#1B2A4E', '#A6CE39', '#5B84D6', '#F0A23B', '#7A6FD6'];

interface ReportData {
  headline: string;
  headlineLabel: string;
  columns: string[];
  rows: (string | number)[][];
  chart: { kind: 'bar' | 'pie' | 'area'; data: Record<string, string | number>[]; keys: { key: string; label: string; color: string }[] };
}

const REPORTS: { id: ReportId; title: string; icon: typeof Users }[] = [
  { id: 'service', title: 'By service', icon: BarChart3 },
  { id: 'branch', title: 'By branch', icon: Building2 },
  { id: 'group', title: 'By group', icon: Layers },
  { id: 'demographic', title: 'By demographic', icon: Users },
  { id: 'method', title: 'Check in method mix', icon: PieIcon },
  { id: 'participation', title: 'Participation scores', icon: Gauge },
  { id: 'absentees', title: 'Absentee report', icon: UserX },
  { id: 'visitors', title: 'Visitor attendance', icon: UserPlus },
];

const fmt = (n: number) => Math.round(n).toLocaleString('en-GH');

export function AttendanceReportsPage() {
  const { absentees } = useAttendanceOps();
  const [active, setActive] = useState<ReportId>('service');
  const [range, setRange] = useState<Range>('12');
  const [branch, setBranch] = useState('All branches');
  const [serviceType, setServiceType] = useState<(typeof SERVICE_TYPES)[number]>('All service types');
  const [group, setGroup] = useState('All groups');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All categories');

  const weeks = ATTENDANCE_WEEKS.slice(-Number(range));
  const avgWorship = weeks.reduce((a, w) => a + w.worship, 0) / weeks.length;
  const branchFactor = branch === 'All branches' ? 1 : BRANCH_SHARE[BRANCHES.indexOf(branch)];
  const factor = branchFactor * SERVICE_TYPE_SHARE[serviceType] * CATEGORY_SHARE[category];
  const rangeLabel = `${weeks[0].week} to ${weeks[weeks.length - 1].week} 2026`;

  const church = useChurch();
  const logExport = useExportLog();
  const data = useMemo<Record<ReportId, ReportData>>(() => {
    const services = [
      { name: 'Sunday First Service', share: 0.42, expected: 860, type: 'Sunday' },
      { name: 'Sunday Second Service', share: 0.58, expected: 1180, type: 'Sunday' },
      { name: 'Midweek Service', share: 0.38, expected: 720, type: 'Midweek' },
      { name: 'GEM Online Prayer', share: 0.11, expected: 260, type: 'Online' },
    ].filter((s) => serviceType === 'All service types' || s.type === serviceType);
    const svcFactor = branchFactor * CATEGORY_SHARE[category];
    const serviceRows = services.map((s) => {
      const avg = avgWorship * s.share * svcFactor;
      const exp = s.expected * svcFactor;
      return [s.name, fmt(avg), fmt(exp), `${Math.min(99, Math.round((avg / exp) * 100))}%`];
    });

    const branchRows = BRANCHES.filter((b) => branch === 'All branches' || b === branch).map((b) => {
      const share = BRANCH_SHARE[BRANCHES.indexOf(b)];
      const avg = avgWorship * share * SERVICE_TYPE_SHARE[serviceType] * CATEGORY_SHARE[category];
      return [b, fmt(avg), `${84 + (b.length % 9)}%`];
    });

    const groupRows = GROUPS.filter((g) => group === 'All groups' || g.name === group).map((g) => [
      g.name,
      g.members,
      fmt((g.members * g.rate) / 100),
      `${g.rate}%`,
    ]);

    const demo = [
      ['Men', 0.29],
      ['Women', 0.41],
      ['Youth', 0.16],
      ['Children', 0.1],
      ['Visitors', 0.04],
    ] as const;
    const demoTotal = avgWorship * branchFactor * SERVICE_TYPE_SHARE[serviceType];

    const mixTotals = RECENT_SERVICES.reduce(
      (acc, s) => {
        (Object.keys(acc) as (keyof typeof acc)[]).forEach((k) => {
          acc[k] += (s.mix[k] / 100) * s.present;
        });
        return acc;
      },
      { self: 0, usher: 0, roll: 0, headcount: 0, import: 0 },
    );
    const mixSum = Object.values(mixTotals).reduce((a, b) => a + b, 0);

    const bands = [
      ['75% and above', 0.52],
      ['50% to 74%', 0.27],
      ['25% to 49%', 0.13],
      ['Below 25%', 0.08],
    ] as const;
    const people = 2840 * branchFactor * CATEGORY_SHARE[category];

    const openAbsentees = absentees.filter(
      (a) => (branch === 'All branches' || a.branch === branch) && (group === 'All groups' || a.group === group),
    );
    const byGroup = Object.entries(
      openAbsentees.reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.group]: (acc[a.group] ?? 0) + 1 }), {}),
    ).sort((a, b) => b[1] - a[1]);

    const visitorWeeks = weeks.map((w, i) => {
      const total = w.worship * 0.04 * branchFactor * SERVICE_TYPE_SHARE[serviceType];
      const firstTime = Math.round(total * (0.55 + ((i * 7) % 10) / 100));
      return { week: w.week, firstTime, returning: Math.round(total) - firstTime };
    });

    return {
      service: {
        headline: fmt(services.reduce((a, s) => a + avgWorship * s.share * svcFactor, 0)),
        headlineLabel: 'average per week across services',
        columns: ['Service', 'Average present', 'Expected', 'Rate'],
        rows: serviceRows,
        chart: {
          kind: 'bar',
          data: services.map((s) => ({ name: s.name.replace(' Service', ''), value: Math.round(avgWorship * s.share * svcFactor) })),
          keys: [{ key: 'value', label: 'Average present', color: '#1B2A4E' }],
        },
      },
      branch: {
        headline: String(branchRows.length),
        headlineLabel: branch === 'All branches' ? 'locations reporting' : 'location selected',
        columns: ['Branch', 'Average present', 'Check in rate'],
        rows: branchRows,
        chart: {
          kind: 'bar',
          data: branchRows.map((r) => ({ name: String(r[0]).replace('Ahodwo (Main)', 'Ahodwo'), value: Number(String(r[1]).replace(/,/g, '')) })),
          keys: [{ key: 'value', label: 'Average present', color: '#5B84D6' }],
        },
      },
      group: {
        headline: `${Math.round(GROUPS.reduce((a, g) => a + g.rate, 0) / GROUPS.length)}%`,
        headlineLabel: 'average group attendance',
        columns: ['Group', 'Members', 'Average present', 'Rate'],
        rows: groupRows,
        chart: {
          kind: 'bar',
          data: groupRows.map((r) => ({ name: String(r[0]).replace(' Homecell', ' HC'), value: Number(String(r[3]).replace('%', '')) })),
          keys: [{ key: 'value', label: 'Rate %', color: '#A6CE39' }],
        },
      },
      demographic: {
        headline: fmt(demoTotal),
        headlineLabel: 'average weekly attendance',
        columns: ['Demographic', 'Average present', 'Share'],
        rows: demo.map(([label, share]) => [label, fmt(demoTotal * share), `${Math.round(share * 100)}%`]),
        chart: {
          kind: 'pie',
          data: demo.map(([label, share]) => ({ name: label, value: Math.round(demoTotal * share) })),
          keys: [],
        },
      },
      method: {
        headline: `${Math.round((mixTotals.self / mixSum) * 100)}%`,
        headlineLabel: 'self check in across recent services',
        columns: ['Method', 'Records', 'Share'],
        rows: (Object.keys(mixTotals) as (keyof typeof mixTotals)[]).map((k) => [
          METHOD_MIX_COLORS[k].label,
          fmt(mixTotals[k] * factor),
          `${Math.round((mixTotals[k] / mixSum) * 100)}%`,
        ]),
        chart: {
          kind: 'pie',
          data: (Object.keys(mixTotals) as (keyof typeof mixTotals)[]).map((k) => ({
            name: METHOD_MIX_COLORS[k].label,
            value: Math.round(mixTotals[k]),
            color: METHOD_MIX_COLORS[k].color,
          })),
          keys: [],
        },
      },
      participation: {
        headline: '71',
        headlineLabel: 'median participation score',
        columns: ['Score band', 'People', 'Share'],
        rows: bands.map(([label, share]) => [label, fmt(people * share), `${Math.round(share * 100)}%`]),
        chart: {
          kind: 'bar',
          data: bands.map(([label, share]) => ({ name: label, value: Math.round(people * share) })),
          keys: [{ key: 'value', label: 'People', color: '#A6CE39' }],
        },
      },
      absentees: {
        headline: String(openAbsentees.length),
        headlineLabel: 'people flagged',
        columns: ['Name', 'Type', 'Group', 'Branch', 'Weeks missed', 'Follow up'],
        rows: openAbsentees.map((a) => [a.name, a.type, a.group, a.branch, a.weeksMissed, a.followUp]),
        chart: {
          kind: 'bar',
          data: byGroup.map(([name, value]) => ({ name, value })),
          keys: [{ key: 'value', label: 'Flagged', color: '#E5534B' }],
        },
      },
      visitors: {
        headline: fmt(visitorWeeks.reduce((a, w) => a + w.firstTime, 0)),
        headlineLabel: 'first time visitors in range',
        columns: ['Week', 'First time', 'Returning', 'Total'],
        rows: visitorWeeks.map((w) => [w.week, w.firstTime, w.returning, w.firstTime + w.returning]),
        chart: {
          kind: 'area',
          data: visitorWeeks,
          keys: [
            { key: 'firstTime', label: 'First time', color: '#7A6FD6' },
            { key: 'returning', label: 'Returning', color: '#A6CE39' },
          ],
        },
      },
    };
  }, [absentees, avgWorship, branch, branchFactor, category, factor, group, serviceType, weeks]);

  const report = data[active];
  const meta = REPORTS.find((r) => r.id === active)!;

  const exportExcel = () => {
    const filters = `Range: ${rangeLabel}; ${branch}; ${serviceType}; ${group}; ${category}`;
    logExport(`Attendance · ${meta.title}`, report.rows.length);
    const csv = `${church.name} · ${meta.title}\n${filters}\n\n${toCsv(report.columns, report.rows)}`;
    downloadFile(`attendance-${active}-report.csv`, csv);
  };

  const selectClass =
    'h-11 min-w-0 rounded-[14px] border-0 bg-[#F2F4F8] pr-9 pl-4 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';

  return (
    <div className="space-y-6 pb-10">
      <div className="gf-no-print">
        <AttendanceHeroCard
          title="Attendance reports"
          subtitle={rangeLabel}
          tooltip="Headcount records appear in totals but never in participation scores or absentee reports."
          extraActions={
            <>
              <button type="button" onClick={() => window.print()} className={heroGhostButtonClass}>
                <Printer className="h-4 w-4" />
                PDF
              </button>
              <button type="button" onClick={exportExcel} className={heroGhostButtonClass}>
                <FileDown className="h-4 w-4" />
                Excel
              </button>
            </>
          }
        />
      </div>

      {/* Filters */}
      <div className="gf-no-print grid grid-cols-2 gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] md:grid-cols-3 xl:grid-cols-5">
        <select aria-label="Date range" value={range} onChange={(e) => setRange(e.target.value as Range)} className={selectClass}>
          <option value="4">Last 4 weeks</option>
          <option value="8">Last 8 weeks</option>
          <option value="12">Last 12 weeks</option>
        </select>
        <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)} className={selectClass}>
          <option>All branches</option>
          {BRANCHES.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select
          aria-label="Service type"
          value={serviceType}
          onChange={(e) => setServiceType(e.target.value as (typeof SERVICE_TYPES)[number])}
          className={selectClass}
        >
          {SERVICE_TYPES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Group" value={group} onChange={(e) => setGroup(e.target.value)} className={selectClass}>
          <option>All groups</option>
          {GROUPS.map((g) => (
            <option key={g.name}>{g.name}</option>
          ))}
        </select>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])}
          className={`${selectClass} col-span-2 md:col-span-1`}
        >
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Report cards */}
      <div className="gf-no-print grid grid-cols-2 gap-3 md:grid-cols-4">
        {REPORTS.map((r) => {
          const on = r.id === active;
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={on}
              onClick={() => setActive(r.id)}
              className={`flex min-h-[112px] flex-col justify-between rounded-[18px] p-4 text-left transition-all ${
                on ? 'bg-[#1B2A4E] text-white shadow-[0_14px_30px_rgba(27,42,78,0.25)]' : 'gf-card gf-card-hover'
              }`}
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${on ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#E8ECF5] text-[#1B2A4E]'}`}>
                <r.icon className="h-[18px] w-[18px]" />
              </span>
              <span>
                <span className={`block text-[20px] font-extrabold leading-tight tabular-nums ${on ? 'text-white' : 'text-[#1B2A4E]'}`}>
                  {data[r.id].headline}
                </span>
                <span className={`block text-[12.5px] font-semibold ${on ? 'text-white/75' : 'text-[#5C636B]'}`}>{r.title}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected report */}
      <section className="gf-card p-4 sm:p-6">
        <CardHeader title={meta.title} action={<span className="text-[12px] font-semibold text-[#8A919A]">{rangeLabel}</span>} />
        <p className="mb-4 text-[13px] text-[#5C636B]">
          <span className="text-[22px] font-extrabold tabular-nums text-[#1B2A4E]">{report.headline}</span> {report.headlineLabel}
        </p>
        <p className="mb-4 hidden text-[12px] text-[#5C636B] print:block">
          Filters: {branch} · {serviceType} · {group} · {category}
        </p>

        {report.chart.data.length > 0 && (
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              {report.chart.kind === 'pie' ? (
                <PieChart>
                  <Pie data={report.chart.data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} animationDuration={600}>
                    {report.chart.data.map((d, i) => (
                      <Cell key={String(d.name)} fill={(d.color as string) ?? PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E6EAF2', fontSize: 12 }} formatter={(v) => Number(v).toLocaleString('en-GH')} />
                </PieChart>
              ) : report.chart.kind === 'area' ? (
                <AreaChart data={report.chart.data} margin={{ top: 10, right: 12, left: -10, bottom: 2 }}>
                  <CartesianGrid stroke="#E6EAF2" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="week" tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} dy={8} />
                  <YAxis tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E6EAF2', fontSize: 12 }} />
                  {report.chart.keys.map((k) => (
                    <Area key={k.key} type="monotone" dataKey={k.key} name={k.label} stackId="1" stroke={k.color} fill={k.color} fillOpacity={0.35} strokeWidth={2} />
                  ))}
                </AreaChart>
              ) : (
                <BarChart data={report.chart.data} margin={{ top: 10, right: 12, left: -6, bottom: 2 }}>
                  <CartesianGrid stroke="#E6EAF2" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#8A919A', fontSize: 11 }} axisLine={false} tickLine={false} dy={8} interval={0} />
                  <YAxis
                    tick={{ fill: '#8A919A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tickFormatter={(v: number) => Math.round(v).toLocaleString('en-GH')}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(27,42,78,0.05)' }}
                    contentStyle={{ borderRadius: 12, border: '1px solid #E6EAF2', fontSize: 12 }}
                    formatter={(v) => [Number(v).toLocaleString('en-GH'), report.chart.keys[0]?.label]}
                  />
                  <Bar dataKey="value" fill={report.chart.keys[0]?.color} radius={[8, 8, 0, 0]} maxBarSize={48} animationDuration={600} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}

        {report.chart.kind === 'pie' && (
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
            {report.chart.data.map((d, i) => (
              <span key={String(d.name)} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#5C636B]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: (d.color as string) ?? PIE_COLORS[i % PIE_COLORS.length] }} />
                {d.name}
              </span>
            ))}
          </div>
        )}

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-[13px]">
            <thead>
              <tr className="bg-[#F7F8FB] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                {report.columns.map((c, i) => (
                  <th
                    key={c}
                    className={`px-3 py-2.5 ${i === 0 ? 'rounded-l-[10px]' : ''} ${i === report.columns.length - 1 ? 'rounded-r-[10px] text-right' : ''}`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6]">
              {report.rows.length === 0 ? (
                <tr>
                  <td colSpan={report.columns.length} className="py-10 text-center text-[#8A919A]">
                    Nothing matches these filters
                  </td>
                </tr>
              ) : (
                report.rows.map((row, ri) => (
                  <tr key={ri} className="h-12">
                    {row.map((v, ci) => (
                      <td
                        key={ci}
                        className={`px-3 tabular-nums ${ci === 0 ? 'font-bold text-[#1B2A4E]' : 'text-[#5C636B]'} ${ci === row.length - 1 ? 'text-right' : ''}`}
                      >
                        {v}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
