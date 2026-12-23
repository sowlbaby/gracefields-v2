import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, Home, List, Map as MapIcon, MapPin, Search, UserPlus, Users, X } from 'lucide-react';
import { GroupsHeroCard } from '../components/groups/GroupsHeroCard';
import { GroupsMap, MapPin as Pin } from '../components/groups/GroupsMap';
import { GroupCover, GroupIconBadge, GroupStatusPill, MemberAvatar, scheduleLabel } from '../components/groups/groupUi';
import { EmptyState } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useGroups } from '../context/GroupsContext';
import { GROUP_TOTALS, Group, LOCALITIES, MEETING_DAYS, UNPLACED_MEMBERS, ZONES, groupPin, zoneOf } from '../data/groupsData';

const selectClass = 'h-11 min-w-0 rounded-[14px] bg-[#F2F4F8] px-3 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';

const distance = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function HomecellsPage() {
  const navigate = useNavigate();
  const { groups, addMembers } = useGroups();
  const { role, roleId } = useAuthRole();
  const canManage = roleId !== 'member';

  const [view, setView] = useState<'map' | 'list'>('map');
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState('All');
  const [day, setDay] = useState('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [unplaced, setUnplaced] = useState(UNPLACED_MEMBERS);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  const homecells = useMemo(() => groups.filter((g) => g.type === 'Homecell' && g.status !== 'Closed'), [groups]);
  const q = query.trim().toLowerCase();
  const shown = homecells.filter(
    (g) =>
      (zone === 'All' || zoneOf(g.locality) === zone) &&
      (day === 'All' || g.day === day) &&
      (!q || g.name.toLowerCase().includes(q) || g.locality.toLowerCase().includes(q) || leaderOf(g)?.name.toLowerCase().includes(q)),
  );
  const selected = shown.find((g) => g.id === selectedId) ?? null;

  const pins = useMemo<Pin[]>(() => {
    const used: [number, number][] = [];
    return shown.map((g) => {
      let c = groupPin(g);
      // Nudge cells that share a locality centre so both pins stay clickable.
      while (used.some((u) => distance(u, c) < 0.0015)) c = [c[0] + 0.0022, c[1] + 0.0018];
      used.push(c);
      return { id: g.id, coords: c, badge: String(g.memberCount), label: g.name, tone: g.status === 'Paused' ? 'paused' : 'cell' };
    });
  }, [shown]);
  const fitKey = shown.map((g) => g.id).join(',');

  const active = homecells.filter((g) => g.status === 'Active');
  const sampleMembers = homecells.reduce((n, g) => n + g.memberCount, 0);
  const avg = active.length ? Math.round(active.reduce((n, g) => n + g.avgAttendance, 0) / active.length) : 0;

  const suggestFor = (locality: string) => {
    const here = LOCALITIES[locality]?.coords;
    const sameLocality = active.find((g) => g.locality === locality);
    if (sameLocality || !here) return sameLocality ?? active[0];
    return [...active].sort((a, b) => distance(groupPin(a), here) - distance(groupPin(b), here))[0];
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };

  const assign = (personId: string) => {
    const p = unplaced.find((x) => x.id === personId);
    const target = homecells.find((g) => g.id === (choice[personId] ?? suggestFor(p!.locality)?.id));
    if (!p || !target) return;
    addMembers(target.id, [{ name: p.name, phone: p.phone }], role.personaName);
    setUnplaced((list) => list.filter((x) => x.id !== personId));
    showToast(`${p.name} added to ${target.name}`);
  };

  const kpis = [
    { label: 'Homecells', value: String(GROUP_TOTALS.byType.Homecell), icon: Home, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Zones', value: String(ZONES.length), icon: MapPin, tint: 'bg-[#E3EAF7] text-[#2B4373]' },
    { label: 'Avg attendance', value: `${avg}%`, icon: CheckCircle2, tint: 'bg-[#3BA776]/12 text-[#246E4C]' },
    { label: 'Without a Homecell', value: String(unplaced.length), icon: UserPlus, tint: 'bg-[#FDF1E1] text-[#945B12]' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard
        title="Homecells"
        subtitle={`Neighbourhood fellowships across ${ZONES.length} zones in Kumasi`}
        tooltip="Pins sit at each Homecell's meeting place, or the centre of its locality when no exact pin has been dropped."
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

      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Homecell, locality or leader"
            aria-label="Search Homecells"
            className="h-11 w-full rounded-[14px] bg-[#F2F4F8] pr-4 pl-11 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 lg:flex">
          <select aria-label="Zone" value={zone} onChange={(e) => setZone(e.target.value)} className={selectClass}>
            <option value="All">All zones</option>
            {ZONES.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
          <select aria-label="Meeting day" value={day} onChange={(e) => setDay(e.target.value)} className={selectClass}>
            <option value="All">Any day</option>
            {MEETING_DAYS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="flex shrink-0 rounded-[14px] bg-[#F2F4F8] p-1" role="group" aria-label="View">
          {(
            [
              ['map', 'Map', MapIcon],
              ['list', 'List', List],
            ] as const
          ).map(([v, labelText, Icon]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[12.5px] font-bold ${
                view === v ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {labelText}
            </button>
          ))}
        </div>
      </div>

      <p className="px-1 text-[12px] font-semibold text-[#8A919A]">
        Showing {shown.length} of {homecells.length} sample Homecells
      </p>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          {shown.length === 0 ? (
            <EmptyState icon={<Home className="h-6 w-6" />} title="No Homecells match" description="Try another zone, day or search." />
          ) : view === 'map' ? (
            <section className="gf-card relative overflow-hidden p-0">
              <GroupsMap pins={pins} selectedId={selectedId} onSelect={setSelectedId} fitKey={fitKey} className="h-[420px] sm:h-[540px]" />
              {selected && <MiniCard group={selected} onClose={() => setSelectedId(null)} onOpen={() => navigate(`/groups/${selected.id}`)} />}
              {!selected && (
                <p className="pointer-events-none absolute top-3 left-3 z-[500] rounded-full bg-white/95 px-3 py-1.5 text-[11.5px] font-semibold text-[#5C636B] shadow">
                  Tap a pin to see the Homecell
                </p>
              )}
            </section>
          ) : (
            <div className="space-y-6">
              {[...ZONES, 'Other' as const]
                .map((z) => ({ z, cells: shown.filter((g) => zoneOf(g.locality) === z) }))
                .filter((x) => x.cells.length)
                .map(({ z, cells }) => (
                  <section key={z} className="gf-card p-4 sm:p-6">
                    <header className="mb-3 flex items-center justify-between">
                      <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">{z}</h3>
                      <span className="text-[12px] font-semibold text-[#8A919A]">
                        {cells.length} {cells.length === 1 ? 'Homecell' : 'Homecells'} · {cells.reduce((n, g) => n + g.memberCount, 0)} members
                      </span>
                    </header>
                    <ul className="divide-y divide-[#EEF1F6]">
                      {cells.map((g) => {
                        const leader = leaderOf(g);
                        return (
                          <li key={g.id}>
                            <button
                              type="button"
                              onClick={() => navigate(`/groups/${g.id}`)}
                              className="flex w-full flex-wrap items-center gap-3 py-3 text-left hover:bg-[#F7F8FB] sm:flex-nowrap sm:px-2"
                            >
                              <GroupIconBadge type={g.type} icon={g.icon} accent={g.accent} size={40} />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">
                                  {g.name}
                                  {g.status !== 'Active' && <GroupStatusPill status={g.status} />}
                                </span>
                                <span className="block text-[12px] text-[#5C636B]">
                                  {g.locality} · {scheduleLabel(g)}
                                  {leader && ` · ${leader.name}`}
                                </span>
                              </span>
                              <span className="flex items-center gap-5 pl-[52px] text-[12px] sm:pl-0">
                                <span>
                                  <span className="block font-extrabold tabular-nums text-[#1B2A4E]">{g.memberCount}</span>
                                  <span className="text-[#8A919A]">Members</span>
                                </span>
                                <span>
                                  <span className="block font-extrabold tabular-nums text-[#1B2A4E]">{g.meetings.length ? `${g.avgAttendance}%` : '—'}</span>
                                  <span className="text-[#8A919A]">Attendance</span>
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
            </div>
          )}
        </div>

        <section className="gf-card h-fit p-5 sm:p-6 xl:col-span-4">
          <header className="mb-1 flex items-center justify-between gap-2">
            <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">Members without a Homecell</h3>
            <span className="rounded-full bg-[#FDF1E1] px-2 py-0.5 text-[11.5px] font-bold text-[#945B12] tabular-nums">{unplaced.length}</span>
          </header>
          <p className="mb-4 text-[12px] text-[#5C636B]">
            Suggestions match by locality <span className="rounded-full bg-[#F0A23B]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#945B12]">Phase 2</span>. Pick
            another Homecell if it fits better.
          </p>
          {unplaced.length === 0 ? (
            <p className="py-8 text-center text-[13px] font-semibold text-[#246E4C]">Everyone has a Homecell.</p>
          ) : (
            <ul className="space-y-3">
              {unplaced.map((p) => {
                const suggested = suggestFor(p.locality);
                return (
                  <li key={p.id} className="rounded-[14px] bg-[#F7F8FB] p-3">
                    <div className="flex items-center gap-3">
                      <MemberAvatar name={p.name} initials={p.initials} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{p.name}</span>
                        <span className="block text-[11.5px] text-[#5C636B]">
                          {p.locality} · member since {p.since}
                        </span>
                      </span>
                    </div>
                    {canManage && (
                      <div className="mt-2.5 flex gap-2">
                        <select
                          aria-label={`Homecell for ${p.name}`}
                          value={choice[p.id] ?? suggested?.id ?? ''}
                          onChange={(e) => setChoice((c) => ({ ...c, [p.id]: e.target.value }))}
                          className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#DDE0E6] bg-white px-2.5 text-[12.5px] font-semibold text-[#1B2A4E] outline-none focus:border-[#A6CE39]"
                        >
                          {active.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                              {g.id === suggested?.id ? ' (suggested)' : ''}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => assign(p.id)}
                          className="min-h-[40px] shrink-0 rounded-full bg-[#1B2A4E] px-4 text-[12.5px] font-bold text-white hover:bg-[#2B4373]"
                        >
                          Assign
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-[11.5px] text-[#8A919A]">
            {sampleMembers} members across the {homecells.length} sample Homecells.
          </p>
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

function leaderOf(g: Group) {
  return g.leaders.find((l) => l.role === 'Leader' && !l.end);
}

function MiniCard({ group, onClose, onOpen }: { group: Group; onClose: () => void; onOpen: () => void }) {
  const leader = leaderOf(group);
  return (
    <div className="gf-feed-in absolute right-3 bottom-3 left-3 z-[500] overflow-hidden rounded-[18px] bg-white shadow-[0_14px_32px_rgba(27,42,78,0.22)] sm:right-auto sm:w-[320px]">
      <GroupCover id={group.id} type={group.type} accent={group.accent} className="h-10" />
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#1B2A4E] hover:bg-white"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="p-4 pt-3">
        <p className="text-[15px] font-bold text-[#1B2A4E]">{group.name}</p>
        <p className="text-[12px] text-[#5C636B]">
          {group.locality} · {group.branch}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
          <span className="inline-flex items-center gap-1.5 text-[#363F48]">
            <Users className="h-4 w-4 text-[#2B4373]" />
            {group.memberCount} members
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#363F48]">
            <Clock className="h-4 w-4 text-[#2B4373]" />
            {scheduleLabel(group)}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-[#EEF1F6] pt-3">
          {leader && (
            <>
              <MemberAvatar name={leader.name} initials={leader.initials} size={28} />
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-[#1B2A4E]">{leader.name}</span>
            </>
          )}
          <button type="button" onClick={onOpen} className="ml-auto min-h-[36px] rounded-full bg-[#1B2A4E] px-4 text-[12px] font-bold text-white hover:bg-[#2B4373]">
            View
          </button>
        </div>
      </div>
    </div>
  );
}
