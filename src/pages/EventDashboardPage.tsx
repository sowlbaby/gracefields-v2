import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BedDouble, CheckCircle2, Download, ExternalLink, FileText, ListOrdered, MessageSquare, Pencil, QrCode, Ticket, Users, Wallet } from 'lucide-react';
import { ServicesHeroCard, ServicesToast, heroGhostButtonClass, heroPrimaryButtonClass, useServicesToast } from '../components/services/servicesUi';
import { EventApprovalNote, eventDates } from '../components/services/eventsUi';
import { PAYMENT_ROLES, RegistrationDrawer, RegistrationsTable, SmsModal, WaitlistPanel, exportCsv } from '../components/services/eventRegistrations';
import { useAuthRole } from '../context/AuthRoleContext';
import { EVENT_ROLES, useServices } from '../context/ServicesContext';
import { useEventRegs } from '../context/EventRegContext';
import { UserRoleId } from '../types';
import { ChurchEvent, SVC_TODAY, addDays, daysBetween, eventSetup, fmtDay } from '../data/servicesData';
import { Registration, VOLUNTEERS_FILLED, balanceOf, holdsPlace, paidOf, payStatus } from '../data/eventRegData';
import { useSettingValue } from '../settings/useProcessRules';
import { bandFor, sortBands } from '../settings/modules';

type Tab = 'overview' | 'registrations' | 'waitlist';
const TABS: { id: Tab | string; label: string; soon?: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'registrations', label: 'Registrations' },
  { id: 'waitlist', label: 'Waitlist' },
  { id: 'allocations', label: 'Allocations', soon: 'Next build step' },
  { id: 'checkin', label: 'Check in', soon: 'Next build step' },
  { id: 'sessions', label: 'Session attendance', soon: 'Next build step' },
  { id: 'finance', label: 'Finance', soon: 'Later build step' },
];
const FINANCE_VIEW: UserRoleId[] = ['leadership', 'head-admin', 'treasurer', 'church-treasurer', 'hq-finance'];
const cardClass = 'rounded-[16px] border border-[#DDE0E6] bg-white p-6';
const tick = { fontSize: 11.5, fill: '#5C636B' };
const COLORS = ['#1B2A4E', '#A6CE39', '#2B4373', '#F0A23B', '#6A5FC8', '#1F8A80'];
const TEAM_COLORS: Record<string, string> = { Red: '#E5534B', Blue: '#2B6CC4', Green: '#3BA776', Gold: '#D9A21B' };

function CardHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="-mx-6 mb-4 flex items-center justify-between gap-2 border-b border-[#EEF1F6] px-6 pb-4">
      <h3 className="text-[15px] font-bold text-[#1B2A4E]">{title}</h3>
      {action}
    </div>
  );
}
function Meter({ label, value, max, color = '#A6CE39', note }: { label: string; value: number; max: number; color?: string; note?: string }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-[12.5px]"><span className="font-semibold text-[#1B2A4E]">{label}</span><span className="tabular-nums text-[#5C636B]">{value} / {max}{note ? ` · ${note}` : ''}</span></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: pct > 100 ? '#E5534B' : color }} /></div>
    </div>
  );
}

export default function EventDashboardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { roleId } = useAuthRole();
  const { events } = useServices();
  const { regs } = useEventRegs();
  const [toast, showToast] = useServicesToast();
  const [sms, setSms] = useState<{ ids: string[]; audience: string } | null>(null);
  const e = events.find((v) => v.id === id);
  const list = useMemo(() => regs.filter((r) => r.eventId === id), [regs, id]);
  const tab = (['overview', 'registrations', 'waitlist'].includes(params.get('tab') ?? '') ? params.get('tab') : 'overview') as Tab;

  if (!e || !(EVENT_ROLES.includes(roleId) || PAYMENT_ROLES.includes(roleId))) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title={e ? e.name : 'Event not found'} subtitle={e ? 'Only coordinators and the event team see the dashboard' : 'It may have been removed or the link is wrong'} actions={e && <button type="button" onClick={() => navigate(`/services/events/${e.id}/register`)} className={heroPrimaryButtonClass}>Open registration page</button>} />
      </div>
    );
  }
  const x = eventSetup(e);
  const live = list.filter(holdsPlace);
  const paid = live.filter((r) => ['Paid', 'Waived', 'Free'].includes(payStatus(r))).length;
  const waitlist = list.filter((r) => r.status === 'Waitlist').length;
  const kpis = [
    { label: `Registered of ${x.reg.capacity}`, value: live.length, icon: Users, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: x.paid ? 'Paid in full' : 'Confirmed', value: x.paid ? paid : live.filter((r) => r.status === 'Confirmed').length, icon: Wallet, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Checked in', value: live.filter((r) => r.checkedIn).length, icon: CheckCircle2, tint: 'bg-[#E3EAF7] text-[#2B4373]' },
    { label: 'Waitlist', value: waitlist, icon: ListOrdered, tint: 'bg-[#EEEBFA] text-[#4F45A8]' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title={e.name}
        chip={e.status}
        subtitle={`${eventDates(e)} · ${e.venue} · ${e.scope}`}
        overlapBelow
        actions={
          <>
            <button type="button" disabled title="The check in desk is the next build step" className={heroGhostButtonClass}><QrCode className="h-4 w-4" />Check in desk</button>
            <button type="button" disabled={!list.length} onClick={() => setSms({ ids: [], audience: '' })} className={heroGhostButtonClass}><MessageSquare className="h-4 w-4" />Message registrants</button>
            <button type="button" disabled={!list.length} onClick={() => exportCsv(e, list)} className={heroGhostButtonClass}><Download className="h-4 w-4" />Export</button>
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

      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Event sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} disabled={!!t.soon} title={t.soon} onClick={() => setParams(t.id === 'overview' ? {} : { tab: t.id }, { replace: true })} className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold disabled:cursor-not-allowed ${tab === t.id ? 'bg-[#1B2A4E] text-white' : t.soon ? 'bg-white text-[#8A919A] ring-1 ring-[#E6EAF2]' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2]'}`}>
            {t.label}
            {t.id === 'registrations' && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${tab === t.id ? 'bg-white/20' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{live.length}</span>}
            {t.id === 'waitlist' && waitlist > 0 && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${tab === t.id ? 'bg-white/20' : 'bg-[#EEEBFA] text-[#4F45A8]'}`}>{waitlist}</span>}
            {t.soon && <span className="text-[10px] font-bold">Soon</span>}
          </button>
        ))}
      </div>

      {tab === 'overview' && <Overview e={e} list={list} onToast={showToast} onSms={setSms} financeView={FINANCE_VIEW.includes(roleId)} />}
      {tab === 'registrations' && <RegistrationsTable e={e} regs={list} onToast={showToast} onSms={(ids, audience) => setSms({ ids, audience })} />}
      {tab === 'waitlist' && <WaitlistPanel e={e} regs={list} onToast={showToast} />}

      <SmsModal e={e} regs={list} preset={sms} onClose={() => setSms(null)} onToast={showToast} />
      <ServicesToast message={toast} />
    </div>
  );
}

function Overview({ e, list, onToast, onSms, financeView }: { e: ChurchEvent; list: Registration[]; onToast: (m: string) => void; onSms: (s: { ids: string[]; audience: string }) => void; financeView: boolean }) {
  const ageBands = useSettingValue<string[]>('people.ageBands');
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { decide } = useEventRegs();
  const [open, setOpen] = useState<string | null>(null);
  const x = eventSetup(e);
  const live = list.filter(holdsPlace);

  const overTime = useMemo(() => {
    if (!list.length) return [];
    const first = list.reduce((m, r) => (r.registeredAt < m ? r.registeredAt : m), list[0].registeredAt).slice(0, 10);
    const last = e.end < SVC_TODAY ? x.reg.closes : SVC_TODAY;
    const days = Math.max(1, daysBetween(first, last));
    const step = Math.max(1, Math.ceil(days / 30));
    const out: { day: string; Registrations: number }[] = [];
    for (let d = 0; d <= days; d += step) {
      const at = addDays(first, d);
      out.push({ day: fmtDay(at, { day: 'numeric', month: 'short' }), Registrations: list.filter((r) => r.status !== 'Cancelled' && r.registeredAt.slice(0, 10) <= at).length });
    }
    return out;
  }, [list, e, x.reg.closes]);
  const byTicket = x.paid ? x.tickets.map((t) => ({ name: t.name, People: live.filter((r) => r.ticketId === t.id).length })).filter((t) => t.People) : [];
  const branchCounts = new Map<string, number>();
  live.forEach((r) => branchCounts.set(r.branch, (branchCounts.get(r.branch) ?? 0) + 1));
  const byBranch = [...branchCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, People]) => ({ name: name.replace(' (Main)', ''), People }));
  const byAge = sortBands(ageBands).map((band) => ({ band, Female: live.filter((r) => bandFor(r.age, ageBands) === band && r.gender === 'Female').length, Male: live.filter((r) => bandFor(r.age, ageBands) === band && r.gender === 'Male').length })).filter((b) => b.Female + b.Male);
  const expected = live.reduce((n, r) => n + r.amount, 0);
  const collected = live.reduce((n, r) => n + paidOf(r), 0);
  const owing = live.filter((r) => balanceOf(r) > 0).sort((a, b) => balanceOf(b) - balanceOf(a));
  const approvals = live.filter((r) => r.approval === 'Pending');
  const filled = VOLUNTEERS_FILLED[e.id] ?? {};
  const canPay = PAYMENT_ROLES.includes(roleId);

  return (
    <>
      <EventApprovalNote e={e} />
      {list.length === 0 ? (
        <section className={`${cardClass} flex flex-col items-center gap-2 py-14 text-center`}>
          <Ticket className="h-9 w-9 text-[#C3CCD9]" />
          <p className="text-[14px] font-bold text-[#1B2A4E]">{x.reg.required ? 'No registrations yet' : 'This event has no registration'}</p>
          <p className="max-w-sm text-[12.5px] text-[#5C636B]">{x.reg.required ? `Registration ${x.reg.opens > SVC_TODAY ? `opens ${fmtDay(x.reg.opens, { day: 'numeric', month: 'long' })}` : 'is open'}. Share the registration page link.` : 'Turn registration on in the event settings to take sign ups.'}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => navigate(`/services/events/${e.id}/register`)} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"><ExternalLink className="h-4 w-4" />Registration page</button>
            <button type="button" onClick={() => navigate(`/services/events/${e.id}/edit`)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-bold text-[#1B2A4E]"><Pencil className="h-4 w-4" />Edit event</button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          {financeView && x.paid && (
            <section className={`${cardClass} col-span-12`} aria-label="Amount collected">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">Collected vs expected</p>
                  <p className="mt-1 text-[26px] font-extrabold tabular-nums text-[#1B2A4E]">GHS {collected.toLocaleString()} <span className="text-[15px] font-semibold text-[#5C636B]">of {expected.toLocaleString()}</span></p>
                </div>
                <p className="text-[13px] text-[#5C636B]">{owing.length} owe GHS {owing.reduce((n, r) => n + balanceOf(r), 0).toLocaleString()} · posts to the {x.incomeCategory.toLowerCase()} line</p>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#EEF1F6]"><div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${expected ? Math.round((collected / expected) * 100) : 0}%` }} /></div>
            </section>
          )}
          <section className={`${cardClass} col-span-12 xl:col-span-8`} aria-label="Registrations over time">
            <CardHeader title="Registrations over time" action={<span className="text-[12px] font-semibold text-[#8A919A]">Opened {fmtDay(x.reg.opens, { day: 'numeric', month: 'short' })} · closes {fmtDay(x.reg.closes, { day: 'numeric', month: 'short' })}</span>} />
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overTime} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="regFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#A6CE39" stopOpacity={0.45} /><stop offset="100%" stopColor="#A6CE39" stopOpacity={0.02} /></linearGradient></defs>
                  <CartesianGrid stroke="#EEF1F6" vertical={false} />
                  <XAxis dataKey="day" tick={tick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="Registrations" stroke="#6E8F1C" strokeWidth={2} fill="url(#regFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-4`} aria-label="By ticket type">
            <CardHeader title={x.paid ? 'By ticket' : 'By branch'} />
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={x.paid ? byTicket : byBranch} layout="vertical" margin={{ top: 0, right: 36, left: 8, bottom: 0 }}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={tick} axisLine={false} tickLine={false} width={96} />
                  <Tooltip cursor={{ fill: '#F7F8FB' }} />
                  <Bar dataKey="People" fill="#1B2A4E" radius={[0, 6, 6, 0]} barSize={18} label={{ position: 'right', fontSize: 11.5, fill: '#363F48' }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          {x.paid && (
            <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-5`} aria-label="By branch">
              <CardHeader title="By branch" />
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byBranch} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="#EEF1F6" vertical={false} />
                    <XAxis dataKey="name" tick={tick} axisLine={false} tickLine={false} interval={0} angle={-25} textAnchor="end" height={44} />
                    <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: '#F7F8FB' }} />
                    <Bar dataKey="People" fill="#2B4373" radius={[6, 6, 0, 0]} barSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
          <section className={`${cardClass} col-span-12 ${x.paid ? 'xl:col-span-7' : 'xl:col-span-12'}`} aria-label="By gender and age">
            <CardHeader title="By gender and age band" action={<span className="text-[12px] font-semibold text-[#8A919A]">{live.filter((r) => r.gender === 'Female').length} women and girls · {live.filter((r) => r.gender === 'Male').length} men and boys</span>} />
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byAge} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#EEF1F6" vertical={false} />
                  <XAxis dataKey="band" tick={tick} axisLine={false} tickLine={false} />
                  <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip cursor={{ fill: '#F7F8FB' }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Female" stackId="g" fill={COLORS[4]} barSize={28} />
                  <Bar dataKey="Male" stackId="g" fill={COLORS[0]} radius={[6, 6, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {x.logistics.accommodation.on && (
            <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-4`} aria-label="Capacity by room">
              <CardHeader title="Capacity by room" action={<span className="text-[12px] font-semibold text-[#8A919A]">{live.filter((r) => !r.room).length} without a room</span>} />
              <div className="space-y-3">
                {x.logistics.accommodation.rooms.map((rm) => <Meter key={rm.name} label={`${rm.name} · ${rm.gender}`} value={live.filter((r) => r.room === rm.name).length} max={rm.capacity} color="#2B4373" />)}
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-[12px] text-[#5C636B]"><BedDouble className="h-3.5 w-3.5" />Drag and drop allocation comes with the Allocations tab.</p>
            </section>
          )}
          {x.logistics.teams.on && (
            <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-4`} aria-label="Teams balance">
              <CardHeader title="Teams balance" action={<span className="text-[12px] font-semibold text-[#8A919A]">{live.filter((r) => !r.team).length} unassigned</span>} />
              <ul className="space-y-3">
                {x.logistics.teams.names.map((t) => {
                  const m = live.filter((r) => r.team === t);
                  const women = m.filter((r) => r.gender === 'Female').length;
                  const target = Math.round(live.length / x.logistics.teams.names.length);
                  return (
                    <li key={t}>
                      <div className="flex justify-between text-[12.5px]">
                        <span className="flex items-center gap-1.5 font-semibold text-[#1B2A4E]"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TEAM_COLORS[t] ?? '#8A919A' }} />{t}</span>
                        <span className="tabular-nums text-[#5C636B]">{m.length} · {women}F {m.length - women}M</span>
                      </div>
                      <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-[#EEF1F6]">
                        <div style={{ width: `${Math.min(100, (women / Math.max(target, 1)) * 100)}%`, backgroundColor: COLORS[4] }} />
                        <div style={{ width: `${Math.min(100, ((m.length - women) / Math.max(target, 1)) * 100)}%`, backgroundColor: COLORS[0] }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-[12px] text-[#5C636B]">Bars fill to an even share of {Math.round(live.length / x.logistics.teams.names.length)} each.</p>
            </section>
          )}
          {x.paid && (
            <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-4`} aria-label="Payments outstanding">
              <CardHeader title="Payments outstanding" action={owing.length > 0 && <button type="button" onClick={() => onSms({ ids: owing.map((r) => r.id), audience: `${owing.length} with a balance` })} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Remind all</button>} />
              {owing.length === 0 ? <p className="text-[13px] text-[#5C636B]">Everyone has paid.</p> : (
                <>
                  <p className="text-[22px] font-extrabold tabular-nums text-[#A42E27]">GHS {owing.reduce((n, r) => n + balanceOf(r), 0).toLocaleString()}</p>
                  <p className="mb-3 text-[12px] text-[#5C636B]">{owing.length} people · {owing.filter((r) => r.claimedRef).length} sent a reference to check</p>
                  <ul className="divide-y divide-[#EEF1F6]">
                    {owing.slice(0, 5).map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-[12.5px]">
                        <span className="min-w-0"><span className="block truncate font-bold text-[#1B2A4E]">{r.name}</span><span className="text-[#8A919A]">{r.regNo} · {payStatus(r)}</span></span>
                        <span className="flex items-center gap-2"><span className="font-bold tabular-nums text-[#A42E27]">{balanceOf(r)}</span>{canPay && <button type="button" onClick={() => setOpen(r.id)} className="h-8 rounded-full border border-[#DDE0E6] px-3 text-[12px] font-bold text-[#1B2A4E]">Record</button>}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
          {x.reg.approval && (
            <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-4`} aria-label="Approvals pending">
              <CardHeader title={`Approvals pending · ${approvals.length}`} action={approvals.length > 1 && <button type="button" onClick={() => onToast(`${decide(approvals.map((r) => r.id), true, role.personaName)} approved`)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Approve all</button>} />
              {approvals.length === 0 ? <p className="text-[13px] text-[#5C636B]">Nothing waiting.</p> : (
                <ul className="divide-y divide-[#EEF1F6]">
                  {approvals.slice(0, 6).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-[12.5px]">
                      <button type="button" onClick={() => setOpen(r.id)} className="min-w-0 text-left"><span className="block truncate font-bold text-[#1B2A4E]">{r.name}</span><span className="text-[#8A919A]">{r.branch} · {r.age} yrs</span></button>
                      <span className="flex gap-1">
                        <button type="button" onClick={() => { decide([r.id], false, role.personaName); onToast(`${r.name} rejected`); }} className="h-8 rounded-full border border-[#DDE0E6] px-3 text-[12px] font-bold text-[#1B2A4E]">Reject</button>
                        <button type="button" onClick={() => { decide([r.id], true, role.personaName); onToast(`${r.name} approved`); }} className="h-8 rounded-full bg-[#A6CE39] px-3 text-[12px] font-bold text-[#1B2A4E]">Approve</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {x.logistics.volunteers.length > 0 && (
            <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-4`} aria-label="Volunteers filled">
              <CardHeader title="Volunteers filled" />
              <div className="space-y-3">
                {x.logistics.volunteers.map(([r, n]) => <Meter key={r} label={r} value={filled[r] ?? 0} max={n} color={(filled[r] ?? 0) >= n ? '#3BA776' : '#F0A23B'} />)}
              </div>
            </section>
          )}
          <section className={`${cardClass} col-span-12 md:col-span-6 xl:col-span-4`} aria-label="Event setup">
            <CardHeader title="Setup" action={<button type="button" onClick={() => navigate(`/services/events/${e.id}/edit`)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Edit</button>} />
            <dl className="space-y-1.5 text-[12.5px]">
              {([['Visibility', x.visibility], ['Programme', `${x.programme.length} sessions`], ['Who can register', x.reg.who], ['Tickets', x.paid ? x.tickets.map((t) => `${t.name} ${t.price}`).join(', ') : 'Free'], ['Coordinators', x.coordinators.join(', ')]] as const).map(([k, v]) => (
                <div key={k} className="flex gap-3"><dt className="w-28 shrink-0 text-[#5C636B]">{k}</dt><dd className="min-w-0 font-semibold text-[#1B2A4E]">{v}</dd></div>
              ))}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => navigate(`/services/events/${e.id}/form`)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDE0E6] px-3.5 text-[12.5px] font-bold text-[#1B2A4E]"><FileText className="h-4 w-4" />Form</button>
              <button type="button" onClick={() => navigate(`/services/events/${e.id}/register`)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDE0E6] px-3.5 text-[12.5px] font-bold text-[#1B2A4E]"><ExternalLink className="h-4 w-4" />Registration page</button>
            </div>
          </section>
        </div>
      )}
      <RegistrationDrawer e={e} r={open ? list.find((r) => r.id === open) ?? null : null} onClose={() => setOpen(null)} onToast={onToast} />
    </>
  );
}
