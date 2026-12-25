import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Briefcase, CheckCircle2, Home, Layers, LayoutGrid, List, Search, Users, X } from 'lucide-react';
import { GroupCard, GroupCardAction } from '../components/groups/GroupCard';
import { GroupsHeroCard } from '../components/groups/GroupsHeroCard';
import { MessageGroupModal } from '../components/groups/MessageGroupModal';
import { themeOf, GroupIconBadge, GroupStatusPill, GroupTypePill, MemberAvatar, scheduleLabel } from '../components/groups/groupUi';
import { EmptyState } from '../components/ui';
import { useGroups } from '../context/GroupsContext';
import { GROUP_TOTALS, Group, GroupStatus, GroupType, MEETING_DAYS } from '../data/groupsData';
import { useGroupTypesHere, useTerms } from '../settings/useProcessRules';

const VIEW_KEY = 'gf-groups-view';

function readView(): 'grid' | 'list' {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function GroupsPage() {
  const groupTypes = useGroupTypesHere();
  const { term } = useTerms();
  const TABS: (GroupType | 'All')[] = ['All', ...groupTypes];
  const navigate = useNavigate();
  const { groups } = useGroups();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get('type') as GroupType) ? params.get('type') : 'All') as GroupType | 'All';

  const [query, setQuery] = useState('');
  const [branch, setBranch] = useState('All');
  const [status, setStatus] = useState<GroupStatus | 'All'>('All');
  const [day, setDay] = useState('All');
  const [locality, setLocality] = useState('All');
  const [view, setView] = useState<'grid' | 'list'>(readView);
  const [messaging, setMessaging] = useState<Group | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const setTab = (t: GroupType | 'All') => setParams(t === 'All' ? {} : { type: t }, { replace: true });
  const changeView = (v: 'grid' | 'list') => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* per-viewer convenience only */
    }
  };

  const branches = useMemo(() => [...new Set(groups.map((g) => g.branch))].sort(), [groups]);
  const localities = useMemo(() => [...new Set(groups.map((g) => g.locality))].sort(), [groups]);

  const q = query.trim().toLowerCase();
  const visible = groups.filter(
    (g) =>
      (tab === 'All' || g.type === tab) &&
      (branch === 'All' || g.branch === branch) &&
      (status === 'All' || g.status === status) &&
      (day === 'All' || g.day === day) &&
      (locality === 'All' || g.locality === locality) &&
      (!q ||
        g.name.toLowerCase().includes(q) ||
        g.leaders.some((l) => !l.end && l.name.toLowerCase().includes(q))),
  );
  const filtersOn = branch !== 'All' || status !== 'All' || day !== 'All' || locality !== 'All' || !!q;

  const open = (g: Group, action?: GroupCardAction) => {
    if (action === 'message') return setMessaging(g);
    if (action === 'attendance') return navigate(`/groups/${g.id}?tab=attendance`);
    if (action === 'settings') return navigate(`/groups/${g.id}?tab=settings`);
    navigate(`/groups/${g.id}`);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };

  const kpis = [
    { label: 'Total groups', value: GROUP_TOTALS.total, icon: Layers, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Homecells', value: GROUP_TOTALS.byType.Homecell, icon: Home, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Departments', value: GROUP_TOTALS.byType.Department, icon: Briefcase, tint: 'bg-[#E3EAF7] text-[#2B4373]' },
    { label: 'Members in a group', value: `${GROUP_TOTALS.membersInGroupPct}%`, icon: Users, tint: 'bg-[#FDF1E1] text-[#945B12]' },
  ];

  const selectClass =
    'h-11 min-w-0 rounded-[14px] border-0 bg-[#F2F4F8] pr-9 pl-4 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';

  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard
        title="Groups"
        subtitle={term('Homecells, departments, ministries, prayer groups, committees and classes')}
        tooltip="Every group has members, leaders, attendance and reports. A person can be in many groups but only one Homecell."
        overlapBelow
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${kpi.tint}`}>
              <kpi.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{kpi.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{kpi.label}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Type chips */}
      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Group type">
        {TABS.map((t) => {
          const on = tab === t;
          const count = t === 'All' ? GROUP_TOTALS.total : (GROUP_TOTALS.byType[t] ?? groups.filter((g) => g.type === t).length);
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition-colors ${
                on ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2] hover:ring-[#C3CCD9]'
              }`}
            >
              {t !== 'All' && <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: themeOf(t).cover }} />}
              {t === 'All' ? 'All' : term(themeOf(t).plural)}
              <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${on ? 'bg-white/20' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Filters + view toggle */}
      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search group or leader"
            aria-label="Search group or leader"
            className="h-11 w-full rounded-[14px] bg-[#F2F4F8] pr-4 pl-11 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
          <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)} className={selectClass}>
            <option value="All">All branches</option>
            {branches.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as GroupStatus | 'All')} className={selectClass}>
            <option value="All">Any status</option>
            <option>Active</option>
            <option>Paused</option>
            <option>Closed</option>
          </select>
          <select aria-label="Meeting day" value={day} onChange={(e) => setDay(e.target.value)} className={selectClass}>
            <option value="All">Any day</option>
            {MEETING_DAYS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select aria-label="Locality" value={locality} onChange={(e) => setLocality(e.target.value)} className={selectClass}>
            <option value="All">Any locality</option>
            {localities.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </div>
        <div className="flex shrink-0 rounded-[14px] bg-[#F2F4F8] p-1" role="group" aria-label="Layout">
          {(['grid', 'list'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              aria-label={v === 'grid' ? 'Grid view' : 'List view'}
              onClick={() => changeView(v)}
              className={`flex h-9 flex-1 items-center justify-center rounded-[10px] px-3 lg:flex-none ${view === v ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#8A919A]'}`}
            >
              {v === 'grid' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 px-1 text-[12.5px] font-semibold text-[#8A919A]">
        <span>
          Showing {visible.length} of {groups.length} sample groups
        </span>
        {filtersOn && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setBranch('All');
              setStatus('All');
              setDay('All');
              setLocality('All');
            }}
            className="inline-flex items-center gap-1 text-[#2B4373] hover:text-[#1B2A4E]"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={<Layers className="h-6 w-6" />} title="No groups match" description="Try another type or clear the filters." />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 wide:grid-cols-4">
          {visible.map((g) => (
            <GroupCard key={g.id} group={g} onOpen={open} />
          ))}
        </div>
      ) : (
        <section className="gf-card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F7F8FB] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                  {['Group', 'Type', 'Branch', 'Leader', 'Members', 'Meeting', 'Avg attendance', 'Status'].map((h) => (
                    <th key={h} className="px-4 py-3 first:pl-6 last:pr-6">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {visible.map((g) => {
                  const leader = g.leaders.find((l) => l.role === 'Leader' && !l.end);
                  return (
                    <tr
                      key={g.id}
                      tabIndex={0}
                      onClick={() => open(g)}
                      onKeyDown={(e) => e.key === 'Enter' && open(g)}
                      className="h-16 cursor-pointer hover:bg-[#F7F8FB] focus-visible:bg-[#F7F8FB] focus-visible:outline-none"
                    >
                      <td className="px-4 pl-6">
                        <span className="flex items-center gap-3">
                          <GroupIconBadge type={g.type} icon={g.icon} accent={g.accent} size={36} />
                          <span className="font-bold text-[#1B2A4E]">{g.name}</span>
                        </span>
                      </td>
                      <td className="px-4">
                        <GroupTypePill type={g.type} />
                      </td>
                      <td className="px-4 text-[#5C636B]">{g.branch}</td>
                      <td className="px-4">
                        {leader ? (
                          <span className="flex items-center gap-2">
                            <MemberAvatar name={leader.name} initials={leader.initials} size={26} />
                            <span className="text-[#363F48]">{leader.name}</span>
                          </span>
                        ) : (
                          <span className="text-[#945B12]">No leader</span>
                        )}
                      </td>
                      <td className="px-4 font-semibold tabular-nums text-[#1B2A4E]">{g.memberCount}</td>
                      <td className="px-4 whitespace-nowrap text-[#5C636B]">{scheduleLabel(g)}</td>
                      <td className="px-4 font-semibold tabular-nums text-[#1B2A4E]">{g.status === 'Paused' ? '—' : `${g.avgAttendance}%`}</td>
                      <td className="px-4 pr-6">
                        <GroupStatusPill status={g.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <MessageGroupModal group={messaging} onClose={() => setMessaging(null)} onSent={showToast} />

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
