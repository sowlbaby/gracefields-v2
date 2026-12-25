import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, BarChart3, Crown, FileDown, Layers, Printer, TrendingUp, UserX } from 'lucide-react';
import { downloadFile, toCsv } from '../components/attendance/csv';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { GroupsHeroCard, heroGhostButtonClass } from '../components/groups/GroupsHeroCard';
import { GROUP_TYPE_THEME } from '../components/groups/groupUi';
import { useGroups } from '../context/GroupsContext';
import { usePeople } from '../context/PeopleContext';
import { BRANCH_OPTIONS, Group, GroupType } from '../data/groupsData';
import { useChurch, useExportLog, useGroupTypesHere } from '../settings/useProcessRules';

type ReportId = 'membership' | 'attendance' | 'growth' | 'inactive' | 'leaders' | 'ungrouped';

const REPORTS: { id: ReportId; title: string; icon: typeof Layers }[] = [
  { id: 'membership', title: 'Membership by type', icon: Layers },
  { id: 'attendance', title: 'Attendance by group', icon: BarChart3 },
  { id: 'growth', title: 'Group growth', icon: TrendingUp },
  { id: 'inactive', title: 'Inactive groups', icon: Activity },
  { id: 'leaders', title: 'Leaders', icon: Crown },
  { id: 'ungrouped', title: 'Not in any group', icon: UserX },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const GROWTH_MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A group is inactive when nothing has been recorded since this date (4 weeks before 23 Dec 2026). */
const INACTIVE_CUTOFF = new Date(2026, 10, 25);

/** Meeting dates are stored as "16 Dec" or "23 Dec 2026". */
const parseMeetingDate = (d: string) => {
  const [day, mon, year] = d.split(' ');
  return new Date(Number(year ?? 2026), MONTHS.indexOf(mon), Number(day));
};

interface ReportData {
  headline: string;
  headlineLabel: string;
  columns: string[];
  rows: (string | number)[][];
  chart?: { kind: 'bar' | 'area'; data: { name: string; value: number; color?: string }[]; label: string; suffix?: string };
}

export function GroupsReportsPage() {
  const groupTypes = useGroupTypesHere();
  const church = useChurch();
  const logExport = useExportLog();
  const { groups } = useGroups();
  const { people } = usePeople();
  const [active, setActive] = useState<ReportId>('membership');
  const [branch, setBranch] = useState('All branches');
  const [type, setType] = useState<GroupType | 'All types'>('All types');
  const [status, setStatus] = useState<'Open' | 'Active' | 'Paused' | 'Closed' | 'All'>('Open');

  const filtered = groups.filter(
    (g) =>
      (branch === 'All branches' || g.branch === branch) &&
      (type === 'All types' || g.type === type) &&
      (status === 'All' || (status === 'Open' ? g.status !== 'Closed' : g.status === status)),
  );

  const data = useMemo<Record<ReportId, ReportData>>(() => {
    const leaderOf = (g: Group) => g.leaders.find((l) => l.role === 'Leader' && !l.end)?.name ?? 'Vacant';
    const types = groupTypes.filter((t) => filtered.some((g) => g.type === t));
    const totalMembers = filtered.reduce((n, g) => n + g.memberCount, 0);

    const withMeetings = filtered.filter((g) => g.meetings.length).sort((a, b) => b.avgAttendance - a.avgAttendance);
    const avgAtt = withMeetings.length ? Math.round(withMeetings.reduce((n, g) => n + g.avgAttendance, 0) / withMeetings.length) : 0;

    // Month-end membership, walking back each group's new joiners over the quarter.
    const growth = GROWTH_MONTHS.map((m, i) => ({
      name: m,
      value: filtered.reduce((n, g) => n + Math.max(0, g.memberCount - Math.round((g.newThisQuarter * Math.max(0, 5 - i)) / 3)), 0),
    }));
    const growthPct = growth[0].value ? Math.round(((growth[5].value - growth[0].value) / growth[0].value) * 100) : 0;

    const inactive = filtered.filter((g) => g.status !== 'Closed' && (g.meetings.length === 0 || parseMeetingDate(g.meetings[0].date) < INACTIVE_CUTOFF));

    const leaders = filtered.flatMap((g) => g.leaders.filter((l) => !l.end).map((l) => ({ l, g })));

    const grouped = new Set(groups.filter((g) => g.status !== 'Closed').flatMap((g) => g.members.map((m) => m.name)));
    const ungrouped = people.filter(
      (p) => !p.categories.includes('Child') && !['Contact', 'First time visitor'].includes(p.membershipStatus) && !grouped.has(p.fullName) && (branch === 'All branches' || p.branchName === branch),
    );

    return {
      membership: {
        headline: totalMembers.toLocaleString('en-GH'),
        headlineLabel: `members across ${filtered.length} groups`,
        columns: ['Type', 'Groups', 'Members', 'Average size'],
        rows: types.map((t) => {
          const gs = filtered.filter((g) => g.type === t);
          const m = gs.reduce((n, g) => n + g.memberCount, 0);
          return [t, gs.length, m.toLocaleString('en-GH'), Math.round(m / gs.length)];
        }),
        chart: { kind: 'bar', label: 'Members', data: types.map((t) => ({ name: t, value: filtered.filter((g) => g.type === t).reduce((n, g) => n + g.memberCount, 0), color: GROUP_TYPE_THEME[t].cover })) },
      },
      attendance: {
        headline: `${avgAtt}%`,
        headlineLabel: 'average attendance across groups that met',
        columns: ['Group', 'Type', 'Meetings', 'Last meeting', 'Avg attendance'],
        rows: withMeetings.map((g) => [g.name, g.type, g.meetings.length, g.lastMeeting, `${g.avgAttendance}%`]),
        chart: {
          kind: 'bar',
          label: 'Avg attendance',
          suffix: '%',
          data: withMeetings.slice(0, 10).map((g) => ({ name: g.name.replace(' Homecell', '').replace(' Committee', ''), value: g.avgAttendance, color: g.avgAttendance >= 75 ? '#3BA776' : g.avgAttendance >= 60 ? '#F0A23B' : '#E5534B' })),
        },
      },
      growth: {
        headline: `${growthPct >= 0 ? '+' : ''}${growthPct}%`,
        headlineLabel: 'growth in group membership since July',
        columns: ['Group', 'Type', 'Members', 'New this quarter', 'Quarter growth'],
        rows: [...filtered]
          .sort((a, b) => b.newThisQuarter - a.newThisQuarter)
          .map((g) => [g.name, g.type, g.memberCount, g.newThisQuarter, `${Math.round((g.newThisQuarter / Math.max(1, g.memberCount - g.newThisQuarter)) * 100)}%`]),
        chart: { kind: 'area', label: 'Members in groups', data: growth },
      },
      inactive: {
        headline: String(inactive.length),
        headlineLabel: 'groups with no meeting recorded in the last 4 weeks',
        columns: ['Group', 'Type', 'Status', 'Leader', 'Last meeting'],
        rows: inactive.map((g) => [g.name, g.type, g.status, leaderOf(g), g.meetings[0] ? g.lastMeeting : 'Never']),
      },
      leaders: {
        headline: String(leaders.length),
        headlineLabel: 'current appointments',
        columns: ['Name', 'Role', 'Group', 'Branch', 'Appointed'],
        rows: leaders.sort((a, b) => a.g.name.localeCompare(b.g.name)).map(({ l, g }) => [l.name, l.role, g.name, g.branch, l.start]),
      },
      ungrouped: {
        headline: String(ungrouped.length),
        headlineLabel: 'members and regular visitors not in any group',
        columns: ['Name', 'Status', 'Branch', 'Phone'],
        rows: ungrouped.map((p) => [p.fullName, p.membershipStatus, p.branchName, p.phone]),
      },
    };
  }, [filtered, groups, people, branch]);

  const report = data[active];
  const meta = REPORTS.find((r) => r.id === active)!;
  const filterLabel = `${branch} · ${type} · ${status === 'Open' ? 'Active and paused' : status}`;

  const exportExcel = () => {
    logExport(`Groups · ${meta.title}`, report.rows.length);
    const csv = `${church.name} · Groups · ${meta.title}\nFilters: ${filterLabel}\nAs of 23 Dec 2026\n\n${toCsv(report.columns, report.rows)}`;
    downloadFile(`groups-${active}-report.csv`, csv);
  };

  const selectClass =
    'h-11 min-w-0 rounded-[14px] border-0 bg-[#F2F4F8] pr-9 pl-4 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';

  return (
    <div className="space-y-6 pb-10">
      <div className="gf-no-print">
        <GroupsHeroCard
          title="Groups reports"
          subtitle="As of 23 Dec 2026"
          tooltip="Inactive means no meeting recorded since 25 Nov 2026. Members not in any group excludes contacts and first time visitors."
          hideStandardActions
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

      <div className="gf-no-print grid grid-cols-1 gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] sm:grid-cols-3">
        <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)} className={selectClass}>
          <option>All branches</option>
          {BRANCH_OPTIONS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select aria-label="Group type" value={type} onChange={(e) => setType(e.target.value as GroupType | 'All types')} className={selectClass}>
          <option>All types</option>
          {groupTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={selectClass}>
          <option value="Open">Active and paused</option>
          <option>Active</option>
          <option>Paused</option>
          <option>Closed</option>
          <option value="All">All statuses</option>
        </select>
      </div>

      <div className="gf-no-print grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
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
                <span className={`block text-[20px] font-extrabold leading-tight tabular-nums ${on ? 'text-white' : 'text-[#1B2A4E]'}`}>{data[r.id].headline}</span>
                <span className={`block text-[12.5px] font-semibold ${on ? 'text-white/75' : 'text-[#5C636B]'}`}>{r.title}</span>
              </span>
            </button>
          );
        })}
      </div>

      <section className="gf-card p-4 sm:p-6">
        <CardHeader title={meta.title} action={<span className="text-[12px] font-semibold text-[#8A919A]">Sample data</span>} />
        <p className="mb-4 text-[13px] text-[#5C636B]">
          <span className="text-[22px] font-extrabold tabular-nums text-[#1B2A4E]">{report.headline}</span> {report.headlineLabel}
        </p>
        <p className="mb-4 hidden text-[12px] text-[#5C636B] print:block">Filters: {filterLabel}</p>

        {report.chart && report.chart.data.length > 0 && (
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              {report.chart.kind === 'area' ? (
                <AreaChart data={report.chart.data} margin={{ top: 10, right: 12, left: -6, bottom: 2 }}>
                  <defs>
                    <linearGradient id="grpGrowthFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#A6CE39" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#A6CE39" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E6EAF2" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} dy={8} />
                  <YAxis tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} width={48} domain={['dataMin - 20', 'dataMax + 10']} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E6EAF2', fontSize: 12 }} formatter={(v) => [Number(v).toLocaleString('en-GH'), report.chart!.label]} />
                  <Area type="monotone" dataKey="value" stroke="#1B2A4E" strokeWidth={2.5} fill="url(#grpGrowthFill)" animationDuration={600} />
                </AreaChart>
              ) : (
                <BarChart data={report.chart.data} margin={{ top: 10, right: 12, left: -6, bottom: 2 }}>
                  <CartesianGrid stroke="#E6EAF2" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#8A919A', fontSize: 11 }} axisLine={false} tickLine={false} dy={8} interval={0} />
                  <YAxis tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip
                    cursor={{ fill: 'rgba(27,42,78,0.05)' }}
                    contentStyle={{ borderRadius: 12, border: '1px solid #E6EAF2', fontSize: 12 }}
                    formatter={(v) => [`${Number(v).toLocaleString('en-GH')}${report.chart!.suffix ?? ''}`, report.chart!.label]}
                  />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={48} animationDuration={600}>
                    {report.chart.data.map((d) => (
                      <Cell key={d.name} fill={d.color ?? '#1B2A4E'} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[13px]">
            <thead>
              <tr className="bg-[#F7F8FB] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                {report.columns.map((c, i) => (
                  <th key={c} className={`px-3 py-2.5 ${i === 0 ? 'rounded-l-[10px]' : ''} ${i === report.columns.length - 1 ? 'rounded-r-[10px] text-right' : ''}`}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6]">
              {report.rows.length === 0 ? (
                <tr>
                  <td colSpan={report.columns.length} className="py-10 text-center text-[#8A919A]">
                    {active === 'inactive' ? 'Every group has met in the last 4 weeks' : 'Nothing matches these filters'}
                  </td>
                </tr>
              ) : (
                report.rows.map((row, ri) => (
                  <tr key={ri} className="h-12">
                    {row.map((v, ci) => (
                      <td key={ci} className={`px-3 tabular-nums ${ci === 0 ? 'font-bold text-[#1B2A4E]' : 'text-[#5C636B]'} ${ci === row.length - 1 ? 'text-right' : ''}`}>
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
