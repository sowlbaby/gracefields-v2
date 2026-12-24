import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, Bookmark, CalendarRange, CheckCircle2, ChevronLeft, ChevronRight, Copy, LayoutList, Search, Send, Sparkles, UserPlus, UserX, Users, X } from 'lucide-react';
import { Modal } from '../components/ui';
import { PhaseChip } from '../components/finance/financeUi';
import { ghostButton, primaryButton } from '../components/finance/financeForm';
import { ServicesHeroCard, ServicesToast, heroGhostButtonClass, heroPrimaryButtonClass, useServicesToast } from '../components/services/servicesUi';
import { Initials } from '../components/services/orderOfService';
import { useAuthRole } from '../context/AuthRoleContext';
import { useServices } from '../context/ServicesContext';
import { UserRoleId } from '../types';
import { BRANCHES, DEPARTMENT_MEMBERS, Duty, SVC_TODAY, Scope, ServiceOccurrence, UNAVAILABLE, branchPool, departmentOf, dutyConflicts, fmtDay, fmtLong, membersFor, rosterStats } from '../data/servicesData';

type View = 'grid' | 'service';
type Chip = 'all' | 'open' | 'pending' | 'declined' | 'swaps';
const CHIP_LABEL: Record<Chip, string> = { all: 'All duties', open: 'Open', pending: 'Awaiting reply', declined: 'Declined', swaps: 'Swaps' };
const TYPE_GROUPS: { id: string; label: string; types: string[] }[] = [
  { id: 'sunday', label: 'Sunday services', types: ['mgs', 'koinonia'] },
  { id: 'midweek', label: 'Midweek Service', types: ['midweek'] },
  { id: 'special', label: 'Sabbath and prayer', types: ['sabbath', 'three-day', 'all-night'] },
];
/** Department leaders see only their own department's rows. */
const ROLE_DEPTS: Partial<Record<UserRoleId, string[]>> = { hod: ['Media'], leader: ['Ushering'] };
const SWAP_APPROVERS: UserRoleId[] = ['pastor', 'leadership'];
const SAVED_KEY = 'gf-roster-view';
const addMonth = (m: string, n: number) => {
  const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
const monthLabel = (m: string) => fmtDay(`${m}-01`, { month: 'long', year: 'numeric' });

interface Slot {
  key: string;
  role: string;
  k: number;
}
const dutyAt = (s: ServiceOccurrence, slot: Slot): Duty | undefined => s.roster.filter((r) => r.role === slot.role)[slot.k];
const matches = (d: Duty | undefined, chip: Chip) =>
  chip === 'all' ? true : !d ? false : chip === 'open' ? !d.person : chip === 'pending' ? !!d.person && d.status === 'Pending' : chip === 'declined' ? d.status === 'Declined' : d.swap?.status === 'Requested';

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? '{}') as { branch?: Scope; group?: string; view?: View };
  } catch {
    return {};
  }
}

export default function RosterPlannerPage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { instances, assignDuty, clearDuty, decideSwap, publishRoster, copyRoster } = useServices();
  const [toast, showToast] = useServicesToast();
  const saved = useMemo(readSaved, []);
  const [branch, setBranch] = useState<Scope>(saved.branch ?? 'Ahodwo (Main)');
  const [group, setGroup] = useState(saved.group ?? 'sunday');
  const [month, setMonth] = useState('2027-01');
  const [view, setView] = useState<View>(saved.view ?? 'grid');
  const [chip, setChip] = useState<Chip>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [cell, setCell] = useState<{ s: ServiceOccurrence; d: Duty } | null>(null);
  const [pending, setPending] = useState<{ s: ServiceOccurrence; d: Duty; person: string; warnings: string[] } | null>(null);
  const [confirm, setConfirm] = useState<'copy' | 'publish' | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const depts = ROLE_DEPTS[roleId];
  const types = TYPE_GROUPS.find((g) => g.id === group)!.types;
  const columns = instances.filter((s) => s.branch === branch && types.includes(s.typeId) && s.date.startsWith(month) && s.roster.length).sort((a, b) => a.date.localeCompare(b.date));
  const prevColumns = instances.filter((s) => s.branch === branch && types.includes(s.typeId) && s.date.startsWith(addMonth(month, -1)) && s.roster.length).sort((a, b) => a.date.localeCompare(b.date));
  const current = columns.find((c) => c.id === selected) ?? columns.find((c) => c.date >= SVC_TODAY) ?? columns[0];

  // One row per role slot, as many as the busiest service needs.
  const slots: Slot[] = useMemo(() => {
    const out: Slot[] = [];
    const order: string[] = [];
    columns.forEach((c) => c.roster.forEach((r) => !order.includes(r.role) && order.push(r.role)));
    order
      .filter((r) => !depts || depts.includes(departmentOf(r)))
      .forEach((r) => {
        const n = Math.max(...columns.map((c) => c.roster.filter((x) => x.role === r).length));
        for (let k = 0; k < n; k++) out.push({ key: `${r}#${k}`, role: r, k });
      });
    return out;
  }, [columns, depts]);

  const cells = columns.flatMap((c) => slots.map((sl) => dutyAt(c, sl)).filter((d): d is Duty => !!d));
  const counts: Record<Chip, number> = { all: cells.length, open: cells.filter((d) => matches(d, 'open')).length, pending: cells.filter((d) => matches(d, 'pending')).length, declined: cells.filter((d) => matches(d, 'declined')).length, swaps: cells.filter((d) => matches(d, 'swaps')).length };
  const visibleSlots = chip === 'all' ? slots : slots.filter((sl) => columns.some((c) => matches(dutyAt(c, sl), chip)));
  const future = columns.filter((c) => c.date >= SVC_TODAY);
  const q = query.trim().toLowerCase();
  const swaps = columns.flatMap((s) => s.roster.filter((d) => d.swap?.status === 'Requested' && (!depts || depts.includes(departmentOf(d.role)))).map((d) => ({ s, d })));
  const declines = columns.filter((s) => s.date >= SVC_TODAY).flatMap((s) => s.roster.filter((d) => d.status === 'Declined' && (!depts || depts.includes(departmentOf(d.role)))).map((d) => ({ s, d })));
  const filledPct = cells.length ? Math.round((cells.filter((d) => d.person && d.status !== 'Declined').length / cells.length) * 100) : 0;
  const notifyCount = new Set(future.flatMap((c) => c.roster.filter((r) => r.person && r.status !== 'Declined' && (!depts || depts.includes(departmentOf(r.role)))).map((r) => r.person))).size;

  const tryAssign = (s: ServiceOccurrence, d: Duty, person: string) => {
    if (s.date < SVC_TODAY) return showToast('Past services are read only');
    const warnings = dutyConflicts(instances, s, person, d.role, d.id);
    if (warnings.length) return setPending({ s, d, person, warnings });
    assignDuty(s.id, d.id, person, role.personaName);
    showToast(`${person} assigned as ${d.role} on ${fmtDay(s.date)}`);
  };
  const saveView = () => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify({ branch, group, view }));
      showToast('View saved');
    } catch {
      showToast('Could not save the view on this device');
    }
  };
  const copyPairs = (): [string, string][] => {
    // Pair services by type and order in the month (first Sunday with first Sunday, Koinonia with Koinonia).
    const pairs: [string, string][] = [];
    types.forEach((t) => {
      const to = future.filter((c) => c.typeId === t);
      const from = prevColumns.filter((c) => c.typeId === t);
      to.forEach((c, i) => from[i] && pairs.push([from[i].id, c.id]));
    });
    return pairs;
  };
  const kpis = [
    { label: 'Duties this month', value: cells.length, icon: Users, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Filled', value: `${filledPct}%`, icon: CheckCircle2, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Awaiting reply', value: counts.pending, icon: CalendarRange, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Declined or swap asked', value: counts.declined + counts.swaps, icon: UserX, tint: 'bg-[#FBE9E8] text-[#A42E27]' },
  ];
  const selectClass = 'h-11 rounded-[14px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]';

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Roster planner"
        chip={monthLabel(month)}
        subtitle={`${branch} · ${TYPE_GROUPS.find((g) => g.id === group)!.label}${depts ? ` · ${depts.join(', ')} rows only` : ''}`}
        tooltip="Assign people to duties, then publish. Each person gets an in-app and SMS notice to confirm or decline."
        overlapBelow
        actions={
          <>
            <button type="button" disabled title="Rotates fairly among department members" className={heroGhostButtonClass}><Sparkles className="h-4 w-4" />Auto fill <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold">Phase 2</span></button>
            <button type="button" disabled={!copyPairs().length} onClick={() => setConfirm('copy')} className={heroGhostButtonClass}><Copy className="h-4 w-4" />Copy from last month</button>
            <button type="button" disabled={!future.length} onClick={() => setConfirm('publish')} className={heroPrimaryButtonClass}><Send className="h-4 w-4" />Publish roster</button>
          </>
        }
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}><k.icon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Duty status">
        {(Object.keys(CHIP_LABEL) as Chip[]).map((c) => (
          <button key={c} type="button" role="tab" aria-selected={chip === c} onClick={() => setChip(c)} className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold ${chip === c ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2]'}`}>
            {CHIP_LABEL[c]}
            <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${chip === c ? 'bg-white/20' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{counts[c]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] xl:flex-row xl:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Find a person</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a person on the roster" className="h-11 w-full rounded-full bg-[#F2F4F8] pr-4 pl-11 text-[13px] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value as Scope)} className={selectClass}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
          <select aria-label="Services" value={group} onChange={(e) => setGroup(e.target.value)} className={selectClass}>{TYPE_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
          <div className="flex items-center rounded-full border border-[#DDE0E6]">
            <button type="button" aria-label="Previous month" onClick={() => setMonth(addMonth(month, -1))} className="flex h-10 w-10 items-center justify-center"><ChevronLeft className="h-4 w-4" /></button>
            <span className="w-28 text-center text-[13px] font-bold text-[#1B2A4E]">{monthLabel(month)}</span>
            <button type="button" aria-label="Next month" onClick={() => setMonth(addMonth(month, 1))} className="flex h-10 w-10 items-center justify-center"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <button type="button" onClick={saveView} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><Bookmark className="h-4 w-4" />Save view</button>
          <div className="flex rounded-full bg-[#F2F4F8] p-1" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold ${view === 'grid' ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}><CalendarRange className="h-4 w-4" />Month grid</button>
            <button type="button" aria-pressed={view === 'service'} onClick={() => setView('service')} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold ${view === 'service' ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}><LayoutList className="h-4 w-4" />Service view</button>
          </div>
        </div>
      </div>

      {columns.length === 0 ? (
        <section className="flex flex-col items-center gap-2 rounded-[16px] border border-[#DDE0E6] bg-white py-14 text-center">
          <CalendarRange className="h-9 w-9 text-[#C3CCD9]" />
          <p className="text-[14px] font-bold text-[#1B2A4E]">No services with a roster</p>
          <p className="max-w-sm text-[12.5px] text-[#5C636B]">{month > '2027-02' ? 'This month is generated when its monthly calendar is approved in Planning.' : 'Try another month, branch or service.'}</p>
        </section>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          <section className="col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-4 sm:p-6 xl:col-span-9" aria-label={view === 'grid' ? 'Month grid' : 'Service roster'}>
            {view === 'grid' ? (
              <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table className="w-full border-separate border-spacing-0 text-[12.5px]" style={{ minWidth: 190 + columns.length * 150 }}>
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-10 w-[190px] bg-white pb-3 text-left text-[11.5px] font-bold uppercase text-[#8A919A]">Role</th>
                      {columns.map((c) => {
                        const st = rosterStats(c);
                        return (
                          <th key={c.id} className="px-1 pb-3 text-left align-bottom">
                            <button type="button" onClick={() => { setSelected(c.id); setView('service'); }} className="w-full rounded-[10px] px-2 py-1.5 text-left hover:bg-[#F7F8FB]">
                              <span className="block text-[13px] font-bold text-[#1B2A4E]">{fmtDay(c.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                              <span className="block truncate text-[11.5px] font-semibold text-[#5C636B]">{c.name.replace(' Service', '')}</span>
                              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10.5px] font-bold ${c.rosterPublished ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{c.rosterPublished ? 'Published' : 'Not published'} · {st.pct}%</span>
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSlots.map((sl, i) => (
                      <tr key={sl.key}>
                        <td className={`sticky left-0 z-10 bg-white py-1 pr-2 ${sl.k === 0 && i > 0 ? 'border-t border-[#EEF1F6]' : ''}`}>
                          {sl.k === 0 ? <span className="font-bold text-[#1B2A4E]">{sl.role}</span> : <span className="pl-3 text-[#8A919A]">{sl.role} {sl.k + 1}</span>}
                          {sl.k === 0 && <span className="block text-[11px] text-[#8A919A]">{departmentOf(sl.role)}</span>}
                        </td>
                        {columns.map((c) => {
                          const d = dutyAt(c, sl);
                          if (!d) return <td key={c.id} className={`px-1 py-1 ${sl.k === 0 && i > 0 ? 'border-t border-[#EEF1F6]' : ''}`}><span className="block h-12 rounded-[10px] bg-[#FAFBFC]" /></td>;
                          const warn = d.person && d.status !== 'Declined' ? dutyConflicts(instances, c, d.person, d.role, d.id) : [];
                          const hit = q && d.person?.toLowerCase().includes(q);
                          const past = c.date < SVC_TODAY;
                          const dim = chip !== 'all' && !matches(d, chip);
                          return (
                            <td key={c.id} className={`px-1 py-1 ${sl.k === 0 && i > 0 ? 'border-t border-[#EEF1F6]' : ''}`}>
                              <button
                                type="button"
                                disabled={past}
                                onClick={() => setCell({ s: c, d })}
                                onDragOver={(e) => !past && dragging && e.preventDefault()}
                                onDrop={() => { if (dragging) tryAssign(c, d, dragging); setDragging(null); }}
                                aria-label={`${d.role} on ${fmtDay(c.date)}: ${d.person ?? 'open'}${d.person ? `, ${d.status}` : ''}`}
                                className={`flex h-12 w-full items-center gap-1.5 rounded-[10px] px-2 text-left transition-colors disabled:cursor-default ${dim ? 'opacity-30' : ''} ${hit ? 'ring-2 ring-[#A6CE39]' : ''} ${
                                  !d.person ? 'border border-dashed border-[#C3CCD9] text-[#8A919A] hover:bg-[#F7F8FB]' : d.status === 'Declined' ? 'bg-[#E5534B]/10' : d.status === 'Confirmed' || d.status === 'Swapped' ? 'bg-[#3BA776]/8' : 'bg-[#F0A23B]/10'
                                }`}
                              >
                                {d.person ? (
                                  <>
                                    <Initials name={d.person} size={24} tone={d.status === 'Declined' ? 'red' : d.status === 'Pending' ? 'amber' : 'green'} />
                                    <span className="min-w-0 flex-1">
                                      <span className={`block truncate text-[12px] font-semibold text-[#1B2A4E] ${d.status === 'Declined' ? 'line-through' : ''}`}>{d.person.replace(/^(Rev\. Mrs\.|Rev\.|Pastor|Elder|Deaconess|Bro\.|Sis\.|Mrs\.) /, '')}</span>
                                      <span className="block text-[10.5px] text-[#5C636B]">{d.swap?.status === 'Requested' ? 'Swap asked' : d.status}</span>
                                    </span>
                                    {warn.length > 0 && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D9822B]" aria-label={warn.join('; ')} />}
                                    {d.swap?.status === 'Requested' && <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-[#2B4373]" />}
                                  </>
                                ) : (
                                  <span className="flex items-center gap-1 text-[11.5px] font-semibold"><UserPlus className="h-3.5 w-3.5" />{past ? 'Not filled' : 'Assign'}</span>
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {visibleSlots.length === 0 && <p className="py-10 text-center text-[13px] text-[#5C636B]">Nothing matches this filter.</p>}
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#5C636B]">
                  <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#3BA776]" />Confirmed or swapped</span>
                  <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#F0A23B]" />Awaiting reply</span>
                  <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#E5534B]" />Declined</span>
                  <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3 text-[#D9822B]" />Conflict</span>
                  <span>Drag a name from the right onto a cell, or click a cell.</span>
                </p>
              </div>
            ) : (
              current && (
                <ServiceRoster
                  s={current}
                  columns={columns}
                  depts={depts}
                  onSelect={setSelected}
                  onCell={(d) => setCell({ s: current, d })}
                  onClear={(d) => { clearDuty(current.id, d.id, role.personaName); showToast(`${d.role} cleared`); }}
                  onOpen={() => navigate(`/services/s/${current.id}?tab=roster`)}
                />
              )
            )}
          </section>

          <aside className="col-span-12 space-y-6 xl:col-span-3">
            <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-5" aria-labelledby="swaps-title">
              <h3 id="swaps-title" className="mb-3 text-[15px] font-bold text-[#1B2A4E]">Swaps and declines</h3>
              {swaps.length + declines.length === 0 && <p className="text-[12.5px] text-[#5C636B]">Nothing to sort out.</p>}
              <ul className="space-y-3">
                {swaps.map(({ s, d }) => (
                  <li key={d.id} className="rounded-[12px] border border-[#DDE0E6] p-3 text-[12.5px]">
                    <p className="font-bold text-[#1B2A4E]">{d.person} → {d.swap!.with}</p>
                    <p className="text-[#5C636B]">{d.role} · {fmtDay(s.date)}</p>
                    <p className="mt-1 text-[#363F48]">“{d.swap!.reason}”</p>
                    {SWAP_APPROVERS.includes(roleId) ? (
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => { decideSwap(s.id, d.id, false, role.personaName); showToast('Swap rejected'); }} className="h-9 flex-1 rounded-full border border-[#DDE0E6] text-[12px] font-bold text-[#1B2A4E]">Reject</button>
                        <button type="button" onClick={() => { decideSwap(s.id, d.id, true, role.personaName); showToast(`${d.swap!.with} is now ${d.role}`); }} className="h-9 flex-1 rounded-full bg-[#A6CE39] text-[12px] font-bold text-[#1B2A4E]">Approve</button>
                      </div>
                    ) : (
                      <p className="mt-1 font-semibold text-[#945B12]">Waiting on the pastor</p>
                    )}
                  </li>
                ))}
                {declines.map(({ s, d }) => (
                  <li key={d.id} className="rounded-[12px] border border-[#E5534B]/30 bg-[#E5534B]/5 p-3 text-[12.5px]">
                    <p className="font-bold text-[#1B2A4E]">{d.person} declined</p>
                    <p className="text-[#5C636B]">{d.role} · {fmtDay(s.date)}</p>
                    {d.reason && <p className="mt-1 text-[#363F48]">“{d.reason}”</p>}
                    <button type="button" onClick={() => setCell({ s, d })} className="mt-2 h-9 w-full rounded-full border border-[#DDE0E6] bg-white text-[12px] font-bold text-[#1B2A4E]">Reassign</button>
                  </li>
                ))}
              </ul>
            </section>
            {view === 'grid' && (
              <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-5" aria-labelledby="people-title">
                <h3 id="people-title" className="text-[15px] font-bold text-[#1B2A4E]">People</h3>
                <p className="mb-3 text-[12px] text-[#5C636B]">Drag onto a cell</p>
                <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
                  {(branch === 'Ahodwo (Main)' ? Object.entries(DEPARTMENT_MEMBERS) : [[`${branch} team`, branchPool(branch)] as [string, string[]]])
                    .filter(([dept]) => branch !== 'Ahodwo (Main)' || ((!depts || depts.includes(dept)) && slots.some((sl) => departmentOf(sl.role) === dept)))
                    .map(([dept, names]) => (
                      <div key={dept}>
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#8A919A]">{dept}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {names.filter((n) => !q || n.toLowerCase().includes(q)).map((n) => (
                            <span key={n} draggable onDragStart={() => setDragging(n)} onDragEnd={() => setDragging(null)} title={UNAVAILABLE[n]} className={`cursor-grab rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${UNAVAILABLE[n] ? 'bg-[#F2F4F8] text-[#8A919A] line-through' : 'bg-[#E8ECF5] text-[#1B2A4E]'}`}>
                              {n.replace(/^(Rev\. Mrs\.|Rev\.|Pastor|Elder|Deaconess|Bro\.|Sis\.|Mrs\.) /, '')}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}
          </aside>
        </div>
      )}

      <CellModal target={cell} onClose={() => setCell(null)} onPick={(person) => { const t = cell!; setCell(null); tryAssign(t.s, t.d, person); }} onClear={() => { const t = cell!; clearDuty(t.s.id, t.d.id, role.personaName); setCell(null); showToast(`${t.d.role} cleared`); }} />
      <Modal
        open={!!pending}
        onClose={() => setPending(null)}
        title="Check before assigning"
        description={pending ? `${pending.person} as ${pending.d.role} on ${fmtLong(pending.s.date)}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPending(null)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={() => { const p = pending!; assignDuty(p.s.id, p.d.id, p.person, role.personaName); showToast(`${p.person} assigned as ${p.d.role}`); setPending(null); }} className={primaryButton}>Assign anyway</button>
          </div>
        }
      >
        <ul className="space-y-1.5">
          {pending?.warnings.map((w) => <li key={w} className="flex items-start gap-2 text-[13px] font-semibold text-[#945B12]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</li>)}
        </ul>
      </Modal>
      <Modal
        open={confirm === 'copy'}
        onClose={() => setConfirm(null)}
        title={`Copy from ${monthLabel(addMonth(month, -1))}?`}
        description={`Fills empty slots in ${copyPairs().length} upcoming services, matching each service with the same one last month. Filled slots are left alone.`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(null)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={() => { const n = copyRoster(copyPairs(), role.personaName); showToast(n ? `${n} duties copied. They wait for confirmation.` : 'No empty slots to fill'); setConfirm(null); }} className={primaryButton}>Copy</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">Copied people start as awaiting reply. Conflicts show on the grid.</p>
      </Modal>
      <Modal
        open={confirm === 'publish'}
        onClose={() => setConfirm(null)}
        title="Publish roster?"
        description={`${future.length} upcoming services in ${monthLabel(month)}`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(null)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={() => { const n = publishRoster(future.map((c) => c.id), role.personaName); showToast(`Roster published · ${n} people notified in app and by SMS`); setConfirm(null); }} className={primaryButton}>Publish</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">{notifyCount} people get an in-app notice and an SMS (where they have consented) to confirm or decline.{counts.open ? ` ${counts.open} duties are still open.` : ''}</p>
      </Modal>
      <ServicesToast message={toast} />
    </div>
  );
}

function ServiceRoster({ s, columns, depts, onSelect, onCell, onClear, onOpen }: { s: ServiceOccurrence; columns: ServiceOccurrence[]; depts?: string[]; onSelect: (id: string) => void; onCell: (d: Duty) => void; onClear: (d: Duty) => void; onOpen: () => void }) {
  const { instances } = useServices();
  const past = s.date < SVC_TODAY;
  const rows = s.roster.filter((d) => !depts || depts.includes(departmentOf(d.role)));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select aria-label="Service" value={s.id} onChange={(e) => onSelect(e.target.value)} className="h-11 rounded-[14px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">
          {columns.map((c) => <option key={c.id} value={c.id}>{fmtDay(c.date)} · {c.name}</option>)}
        </select>
        <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${s.rosterPublished ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{s.rosterPublished ? 'Published' : 'Not published'}</span>
        <button type="button" onClick={onOpen} className="ml-auto text-[13px] font-bold text-[#2B4373] hover:underline">Open service</button>
      </div>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-[13px]">
          <thead className="border-b border-[#EEF1F6] text-[11.5px] font-bold uppercase text-[#8A919A]"><tr><th className="py-2">Role</th><th>Person</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-[#EEF1F6]">
            {rows.map((d) => {
              const warn = d.person && d.status !== 'Declined' ? dutyConflicts(instances, s, d.person, d.role, d.id) : [];
              return (
                <tr key={d.id} className="h-14">
                  <td className="text-[#5C636B]">{d.role}</td>
                  <td>
                    <span className="flex items-center gap-2">
                      <Initials name={d.person ?? '?'} tone={d.person ? 'navy' : 'grey'} />
                      <span className={`font-semibold ${d.person ? 'text-[#1B2A4E]' : 'text-[#8A919A]'}`}>{d.person ?? 'Open'}</span>
                      {warn.length > 0 && <span title={warn.join('; ')} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#945B12]"><AlertTriangle className="h-3.5 w-3.5" />{warn[0]}</span>}
                    </span>
                  </td>
                  <td>
                    {d.person && <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${d.status === 'Confirmed' || d.status === 'Swapped' ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : d.status === 'Declined' ? 'bg-[#E5534B]/[0.12] text-[#A42E27]' : 'bg-[#F0A23B]/[0.14] text-[#945B12]'}`}>{d.status}</span>}
                    {d.reason && <span className="ml-2 text-[12px] text-[#5C636B]">“{d.reason}”</span>}
                    {d.swap?.status === 'Requested' && <span className="ml-2 text-[12px] font-semibold text-[#2B4373]">Swap with {d.swap.with} asked</span>}
                  </td>
                  <td className="text-right">
                    {!past && (
                      <span className="inline-flex gap-1">
                        <button type="button" onClick={() => onCell(d)} className="h-9 rounded-full border border-[#DDE0E6] bg-white px-3 text-[12px] font-bold text-[#1B2A4E]">{d.person ? 'Change' : 'Assign'}</button>
                        {d.person && <button type="button" onClick={() => onClear(d)} aria-label={`Clear ${d.role}`} className="flex h-9 w-9 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><X className="h-4 w-4" /></button>}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CellModal({ target, onClose, onPick, onClear }: { target: { s: ServiceOccurrence; d: Duty } | null; onClose: () => void; onPick: (p: string) => void; onClear: () => void }) {
  const { instances } = useServices();
  const [q, setQ] = useState('');
  if (!target) return null;
  const { s, d } = target;
  const dept = s.branch === 'Ahodwo (Main)' ? departmentOf(d.role) : `${s.branch} team`;
  const names = membersFor(d.role, s.branch).filter((n) => n.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Modal open onClose={() => { setQ(''); onClose(); }} title={`${d.role} · ${fmtDay(s.date)}`} description={`${s.name} · ${s.branch} · ${dept}`} size="sm" footer={d.person ? <div className="flex justify-between gap-2"><span className="self-center text-[12.5px] text-[#5C636B]">Now: {d.person} ({d.status})</span><button type="button" onClick={onClear} className="h-10 rounded-full px-4 text-[13px] font-bold text-[#A42E27] hover:bg-[#FBE9E8]">Clear</button></div> : undefined}>
      <input aria-label="Search department" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${dept}`} className="h-10 w-full rounded-full bg-[#F2F4F8] px-4 text-[13px] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
      <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto" aria-label="Department members">
        {names.map((n) => {
          const warn = dutyConflicts(instances, s, n, d.role, d.id);
          return (
            <li key={n}>
              <button type="button" onClick={() => { setQ(''); onPick(n); }} disabled={n === d.person} className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-[#F7F8FB] disabled:opacity-40">
                <Initials name={n} size={30} tone={warn.length ? 'amber' : 'navy'} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-[#1B2A4E]">{n}</span>
                  {warn.length > 0 && <span className="block truncate text-[11.5px] font-semibold text-[#945B12]">{warn.join(' · ')}</span>}
                </span>
              </button>
            </li>
          );
        })}
        {names.length === 0 && <li className="px-3 py-4 text-[13px] text-[#5C636B]">No one in {dept} matches.</li>}
      </ul>
      <p className="mt-3 flex items-center gap-1 text-[11.5px] text-[#8A919A]">Fair rotation suggestions <PhaseChip phase={2} /></p>
    </Modal>
  );
}
