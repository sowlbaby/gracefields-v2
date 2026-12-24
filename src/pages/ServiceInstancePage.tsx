import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, Clock, ExternalLink, HandCoins, HeartHandshake, MapPin, Send, Share2, UserPlus, UserX, Users, Video, Wallet } from 'lucide-react';
import { ProgressRing } from '../components/ui';
import { PhaseChip, Restricted } from '../components/finance/financeUi';
import { financeAccess } from '../components/finance/financeAccess';
import { ApprovalPill, AssignDutyModal, CategoryPill, ServicesHeroCard, ServicesToast, TypeIcon, heroGhostButtonClass, heroPrimaryButtonClass, useServicesToast } from '../components/services/servicesUi';
import { ApprovalPanel, Initials, OrderBuilder, fmtStamp, shareWhatsApp } from '../components/services/orderOfService';
import { SessionsManager } from '../components/services/sessionsManager';
import { useAuthRole } from '../context/AuthRoleContext';
import { useServices } from '../context/ServicesContext';
import { useFinance } from '../context/FinanceContext';
import { LedgerId, SHEET_ROWS, fmtGhs, sheetTotal } from '../data/financeData';
import { SVC_TODAY, ServiceOccurrence, fmtLong, fmtTime, rosterStats, toMin, typeById } from '../data/servicesData';

type TabId = 'overview' | 'order' | 'sessions' | 'roster' | 'attendance' | 'visitors' | 'finance' | 'prayer' | 'media' | 'adherence' | 'history';
const cardClass = 'rounded-[16px] border border-[#DDE0E6] bg-white p-6';

function CardHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="-mx-6 mb-4 flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-6 pb-4">
      <h3 className="text-[16px] font-bold text-[#1B2A4E]">{title}</h3>
      {action}
    </div>
  );
}

const ledgerOf = (branch: string): LedgerId | null => (branch === 'Ahodwo (Main)' ? 'ahodwo' : branch.startsWith('Branch ') ? (`branch-${branch.slice(7)}` as LedgerId) : null);
const liveState = (s: ServiceOccurrence) => (s.date < SVC_TODAY ? 'Completed' : s.date === SVC_TODAY ? 'Today' : 'Upcoming');
/** Bible study and main service overlap: most Bible study attendees stay for the main service. */
function attendanceSplit(s: ServiceOccurrence) {
  const bs = s.sessions.find((x) => x.type === 'Bible study')?.present;
  const main = s.sessions.find((x) => x.type === 'Main service')?.present;
  if (bs === undefined || main === undefined) return null;
  const both = Math.round(bs * 0.86);
  return { bs, main, both, bsOnly: bs - both, mainOnly: main - both, unique: main + bs - both };
}

export default function ServiceInstancePage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { instances, audit, canDraft, submitInstance } = useServices();
  const [toast, showToast] = useServicesToast();
  const [assigning, setAssigning] = useState(false);
  const s = instances.find((x) => x.id === id);
  const tab = (params.get('tab') as TabId) || 'overview';
  const setTab = (t: TabId) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  if (!s) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title="Service not found" subtitle="It may have been removed or the link is wrong" actions={<button type="button" onClick={() => navigate('/services')} className={heroGhostButtonClass}><ArrowLeft className="h-4 w-4" />Services</button>} />
      </div>
    );
  }

  const t = typeById(s.typeId);
  const st = rosterStats(s);
  const state = liveState(s);
  const gaps = s.roster.filter((r) => !r.person || r.status === 'Declined').length;
  const fin = financeAccess(roleId);
  const ledger = ledgerOf(s.branch);
  const seesFinance = !!fin && !fin.statusOnly && !fin.countOnly && !fin.requisitionsOnly && !fin.consolidatedOnly && !!ledger && fin.views.includes(ledger);
  const canSubmit = canDraft(s, roleId) && (s.approval.status === 'Draft' || s.approval.status === 'Returned');
  const history = [
    ...s.approval.history.map((h) => ({ at: h.at, by: h.by, action: h.action === 'Submitted' ? 'Submitted for approval' : `${h.action}${h.step ? ` · ${h.step}` : ''}`, detail: h.comment ? `“${h.comment}”` : '' })),
    ...audit.filter((a) => a.ref === s.id && !['Submitted', 'Resubmitted', 'Approved', 'Approved (final)', 'Returned'].includes(a.action)).map((a) => ({ at: a.at, by: a.by, action: a.action, detail: a.detail })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const tabs: { id: TabId; label: string; count?: number; tag?: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'order', label: 'Order of service', count: s.order.length },
    { id: 'sessions', label: 'Sessions', count: s.sessions.length },
    { id: 'roster', label: 'Roster', count: gaps || undefined },
    { id: 'attendance', label: 'Attendance' },
    { id: 'visitors', label: 'Visitors' },
    { id: 'finance', label: 'Finance' },
    { id: 'prayer', label: 'Prayer' },
    { id: 'media', label: 'Media', tag: 'Phase 2' },
    { id: 'adherence', label: 'Time adherence', tag: 'Phase 2' },
    { id: 'history', label: 'History' },
  ];

  const submit = () => {
    const err = submitInstance(s.id, roleId, role.personaName);
    if (err) {
      setTab('order');
      return showToast(err);
    }
    showToast('Submitted for approval');
  };
  const startAttendance = () => (s.attendanceId ? navigate(`/attendance/services/${s.attendanceId}`) : navigate('/attendance'));
  const keyPeople = ['Preacher', 'MC', 'P&W leader', 'Prayer leader'].map((r) => s.roster.find((d) => d.role === r)).filter((d): d is NonNullable<typeof d> => !!d);
  const span = Math.max(...s.sessions.map((x) => toMin(x.end) + (toMin(x.end) < toMin(x.start) ? 1440 : 0))) - Math.min(...s.sessions.map((x) => toMin(x.start)));
  const first = Math.min(...s.sessions.map((x) => toMin(x.start)));

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title={s.name}
        subtitle={`${fmtLong(s.date)} · ${fmtTime(s.start)} to ${fmtTime(s.end)} · ${s.branch}`}
        overlapBelow
        actions={
          <>
            <button type="button" onClick={() => navigate(-1)} className={heroGhostButtonClass}><ArrowLeft className="h-4 w-4" />Back</button>
            <button type="button" onClick={() => shareWhatsApp(s)} className={heroGhostButtonClass}><Share2 className="h-4 w-4" />WhatsApp</button>
            {seesFinance && <button type="button" onClick={() => setTab('finance')} className={heroGhostButtonClass}><Wallet className="h-4 w-4" />Collection sheet</button>}
            <button type="button" onClick={startAttendance} disabled={state === 'Upcoming'} title={state === 'Upcoming' ? `Check in opens ${t.checkIn.before} min before the start` : undefined} className={heroGhostButtonClass}>
              <CalendarCheck className="h-4 w-4" />
              {state === 'Completed' ? 'Attendance' : 'Start attendance'}
            </button>
            {canSubmit && (
              <button type="button" onClick={submit} className={heroPrimaryButtonClass}>
                <Send className="h-4 w-4" />
                {s.approval.status === 'Returned' ? 'Resubmit' : 'Submit for approval'}
              </button>
            )}
          </>
        }
      />

      {/* Identity band in the type colour, overlapping the hero */}
      <section className="relative z-10 -mt-12 mx-1 overflow-hidden rounded-[22px] border border-[#DDE0E6] bg-white shadow-[0_14px_32px_rgba(27,42,78,0.12)] sm:mx-4">
        <div className="h-16" style={{ background: `linear-gradient(120deg, ${t.color}, ${t.color}aa)` }} aria-hidden="true" />
        <div className="flex flex-col gap-4 px-5 pb-5 lg:flex-row lg:items-end">
          <div className="-mt-8 flex min-w-0 flex-1 items-start gap-4">
            <span className="rounded-[16px] border-4 border-white"><TypeIcon t={t} size={60} /></span>
            <div className="min-w-0 pt-10">
              <div className="flex flex-wrap items-center gap-1.5">
                <CategoryPill category={t.category} />
                <ApprovalPill approval={s.approval} />
                <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${state === 'Completed' ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : state === 'Today' ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#E8ECF5] text-[#2B4373]'}`}>{state === 'Today' ? 'Live today' : state}</span>
                <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5C636B]">Version {s.version}</span>
              </div>
              <p className="mt-1.5 text-[13px] text-[#5C636B]">{s.sessions.map((x) => `${x.name} ${fmtTime(x.start)}`).join(' · ')}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-[12.5px] text-[#5C636B]">
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-[#2B4373]" />{fmtTime(s.start)} to {fmtTime(s.end)}</span>
            <span className="inline-flex items-center gap-1.5">{s.online ? <Video className="h-4 w-4 text-[#2B4373]" /> : <MapPin className="h-4 w-4 text-[#2B4373]" />}{s.online ?? `${s.venue}, ${s.branch}`}</span>
            {keyPeople[0]?.person && <span className="inline-flex items-center gap-2"><Initials name={keyPeople[0].person} /><span className="font-semibold text-[#1B2A4E]">{keyPeople[0].person}</span></span>}
          </div>
        </div>
      </section>

      <div className="gf-no-scrollbar overflow-x-auto">
        <div className="inline-flex gap-1 rounded-full bg-white p-1.5 ring-1 ring-[#E6EAF2]" role="tablist" aria-label="Service sections">
          {tabs.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-bold transition-colors ${tab === x.id ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:bg-[#F2F4F8]'}`}>
              {x.label}
              {!!x.count && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${x.id === 'roster' ? 'bg-[#F0A23B] text-[#1B2A4E]' : tab === x.id ? 'bg-white/20' : 'bg-[#F2F4F8]'}`}>{x.count}</span>}
              {x.tag && <span className={`text-[10px] font-bold ${tab === x.id ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{x.tag}</span>}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 space-y-6 xl:col-span-8">
            <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: 'Expected', value: s.expected.toLocaleString() },
                { label: 'Present', value: s.present !== undefined ? s.present.toLocaleString() : '–' },
                { label: 'Visitors', value: s.visitors !== undefined ? String(s.visitors) : '–' },
                { label: 'Roster filled', value: s.roster.length ? `${st.pct}%` : 'No roster' },
              ].map((k) => (
                <div key={k.label} className="rounded-[16px] border border-[#DDE0E6] bg-white p-5">
                  <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
                  <p className="mt-1.5 text-[12px] font-semibold text-[#8A919A]">{k.label}</p>
                </div>
              ))}
            </section>
            <section className={cardClass}>
              <CardHeader title="Sessions" action={<button type="button" onClick={() => setTab('sessions')} className="text-[13px] font-bold text-[#2B4373] hover:underline">Details</button>} />
              <div className="relative h-16 rounded-[12px] bg-[#F7F8FB]" aria-label="Sessions timeline">
                {s.sessions.map((x) => {
                  const left = ((toMin(x.start) - first) / span) * 100;
                  const width = ((toMin(x.end) - toMin(x.start) + (toMin(x.end) < toMin(x.start) ? 1440 : 0)) / span) * 100;
                  return (
                    <div key={x.id} className="absolute top-2 bottom-2 overflow-hidden rounded-[10px] px-3 py-1.5 text-white" style={{ left: `${left}%`, width: `calc(${width}% - 4px)`, backgroundColor: x.type === 'Main service' ? t.color : `${t.color}bb` }}>
                      <p className="truncate text-[12.5px] font-bold">{x.name}</p>
                      <p className="truncate text-[11px] opacity-85">{fmtTime(x.start)} to {fmtTime(x.end)}</p>
                    </div>
                  );
                })}
              </div>
            </section>
            {s.notes && (
              <section className={cardClass}>
                <CardHeader title="Notes" />
                <p className="text-[13px] text-[#363F48]">{s.notes}</p>
              </section>
            )}
          </div>
          <div className="col-span-12 space-y-6 xl:col-span-4">
            <section className={cardClass}>
              <CardHeader title="Key people" action={<button type="button" onClick={() => setTab('roster')} className="text-[13px] font-bold text-[#2B4373] hover:underline">Roster</button>} />
              {keyPeople.length === 0 ? (
                <p className="text-[13px] text-[#5C636B]">No roster for this type.</p>
              ) : (
                <ul className="space-y-3">
                  {keyPeople.map((d) => (
                    <li key={d.id} className="flex items-center gap-3">
                      <Initials name={d.person ?? '?'} size={36} tone={!d.person ? 'grey' : d.status === 'Declined' ? 'red' : 'navy'} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-[#1B2A4E]">{d.person ?? 'Unassigned'}</p>
                        <p className="text-[12px] text-[#5C636B]">{d.role}{d.status !== 'Confirmed' && d.person ? ` · ${d.status.toLowerCase()}` : ''}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <ApprovalPanel service={s} onToast={showToast} />
          </div>
        </div>
      )}

      {tab === 'order' && (
        <div className="grid grid-cols-12 gap-6">
          <section className={`${cardClass} col-span-12 xl:col-span-8`}>
            <CardHeader title="Order of service" action={<span className="text-[12px] font-semibold text-[#8A919A]">Version {s.version}</span>} />
            <OrderBuilder service={s} onToast={showToast} />
          </section>
          <div className="col-span-12 xl:col-span-4"><ApprovalPanel service={s} onToast={showToast} /></div>
        </div>
      )}

      {tab === 'sessions' && (
        <section className={cardClass}>
          <CardHeader title="Sessions" action={<span className="text-[12px] font-semibold text-[#8A919A]">Each session keeps its own attendance</span>} />
          <SessionsManager service={s} onToast={showToast} />
        </section>
      )}

      {tab === 'roster' && (
        <section className={cardClass}>
          <CardHeader title="Roster" action={gaps > 0 && s.date >= SVC_TODAY ? <button type="button" onClick={() => setAssigning(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E]"><UserPlus className="h-4 w-4" />Fill {gaps} gap{gaps === 1 ? '' : 's'}</button> : undefined} />
          {s.roster.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">This type has no roster.</p>
          ) : (
            <>
              <div className="mb-4 flex items-center gap-3">
                <ProgressRing value={st.pct} size={48} label="Roster filled" />
                <p className="text-[13px] text-[#363F48]">{st.filled} of {st.total} filled · {st.confirmed} confirmed{st.declined ? ` · ${st.declined} declined` : ''}{st.open ? ` · ${st.open} open` : ''}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead className="border-b border-[#EEF1F6] text-[11.5px] font-bold uppercase text-[#8A919A]"><tr><th className="py-2">Role</th><th>Person</th><th>Status</th></tr></thead>
                  <tbody className="divide-y divide-[#EEF1F6]">
                    {s.roster.map((d) => (
                      <tr key={d.id} className="h-14">
                        <td className="text-[#5C636B]">{d.role}</td>
                        <td>
                          <span className="flex items-center gap-2">
                            <Initials name={d.person ?? '?'} tone={d.person ? 'navy' : 'grey'} />
                            <span className={`font-semibold ${d.person ? 'text-[#1B2A4E]' : 'text-[#8A919A]'}`}>{d.person ?? 'Unassigned'}</span>
                          </span>
                        </td>
                        <td>
                          <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${d.status === 'Confirmed' ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : d.status === 'Declined' ? 'bg-[#E5534B]/[0.12] text-[#A42E27]' : 'bg-[#F0A23B]/[0.14] text-[#945B12]'}`}>{d.person ? d.status : 'Open'}</span>
                          {d.reason && <span className="ml-2 text-[12px] text-[#5C636B]">“{d.reason}”</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <p className="mt-4 text-[12px] text-[#5C636B]">
            {s.rosterPublished ? 'Published. People confirm or decline from My duties.' : 'Not published yet.'}{' '}
            <button type="button" onClick={() => navigate('/services/roster')} className="font-bold text-[#2B4373] hover:underline">Open the roster planner</button>
          </p>
        </section>
      )}

      {tab === 'attendance' && <AttendanceTab s={s} onStart={startAttendance} />}

      {tab === 'visitors' && (
        <LinkCard icon={Users} title="Visitors" value={s.visitors !== undefined ? `${s.visitors} first timers` : 'None yet'} text={s.visitors !== undefined ? 'Captured at this service. They are in the follow up engine.' : 'Visitors captured at this service appear here and go into follow up.'} action="Open Visitors" onClick={() => navigate('/visitors')} />
      )}

      {tab === 'finance' && (
        <FinanceTab s={s} allowed={seesFinance} ledger={ledger} summaryOnly={!!fin?.summaryOnly} onOpen={(sid) => navigate(sid ? `/finance/collections/${sid}` : '/finance/collections')} />
      )}

      {tab === 'prayer' && (
        <LinkCard icon={HeartHandshake} title="Prayer requests" value={s.date < SVC_TODAY ? `${Math.max(1, Math.round(s.expected * 0.008))} requests` : 'None yet'} text="Requests captured at this service. Confidential requests show only to the pastoral team." action="Open Prayer" onClick={() => navigate('/prayer')} />
      )}

      {(tab === 'media' || tab === 'adherence') && (
        <section className={`${cardClass} text-center`}>
          <p className="flex items-center justify-center gap-2 text-[15px] font-bold text-[#1B2A4E]">{tab === 'media' ? 'Media' : 'Time adherence'} <PhaseChip phase={2} /></p>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-[#5C636B]">{tab === 'media' ? 'Audio and video links for this service.' : 'Actual start and end per segment, compared with the order of service, with the variance.'}</p>
        </section>
      )}

      {tab === 'history' && (
        <section className={cardClass}>
          <CardHeader title="History" action={<span className="text-[12px] font-semibold text-[#8A919A]">Version {s.version}</span>} />
          {history.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">No changes yet. Approvals and edits appear here.</p>
          ) : (
            <ol className="space-y-4">
              {history.map((h, i) => (
                <li key={i} className="flex gap-3">
                  <Initials name={h.by} size={32} />
                  <div className="min-w-0">
                    <p className="text-[13px] text-[#1B2A4E]"><span className="font-bold">{h.by}</span> · {h.action}</p>
                    {h.detail && <p className="text-[12.5px] text-[#5C636B]">{h.detail}</p>}
                    <p className="text-[11.5px] text-[#8A919A]">{fmtStamp(h.at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <AssignDutyModal service={assigning ? s : null} onClose={() => setAssigning(false)} onDone={showToast} />
      <ServicesToast message={toast} />
    </div>
  );
}

function LinkCard({ icon: Icon, title, value, text, action, onClick }: { icon: typeof Users; title: string; value: string; text: string; action: string; onClick: () => void }) {
  return (
    <section className={cardClass}>
      <CardHeader title={title} action={<button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2B4373] hover:underline">{action}<ExternalLink className="h-3.5 w-3.5" /></button>} />
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#2B4373]"><Icon className="h-5 w-5" /></span>
        <div>
          <p className="text-[20px] font-extrabold text-[#1B2A4E]">{value}</p>
          <p className="text-[13px] text-[#5C636B]">{text}</p>
        </div>
      </div>
    </section>
  );
}

function AttendanceTab({ s, onStart }: { s: ServiceOccurrence; onStart: () => void }) {
  const t = typeById(s.typeId);
  const split = attendanceSplit(s);
  const done = s.date < SVC_TODAY;
  return (
    <div className="grid grid-cols-12 gap-6">
      <section className={`${cardClass} col-span-12 xl:col-span-8`}>
        <CardHeader title="By session" action={<button type="button" onClick={onStart} disabled={!done && s.date !== SVC_TODAY} className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2B4373] hover:underline disabled:text-[#8A919A] disabled:no-underline">{s.attendanceId ? 'Live attendance page' : 'Attendance module'}<ExternalLink className="h-3.5 w-3.5" /></button>} />
        <ul className="divide-y divide-[#EEF1F6]">
          {s.sessions.map((x) => (
            <li key={x.id} className="py-3">
              <div className="flex min-h-[40px] items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-bold text-[#1B2A4E]">{x.name}</p>
                  <p className="text-[12.5px] text-[#5C636B]">{fmtTime(x.start)} · {x.method}{x.classes ? ` · ${x.classes.length} classes` : ''}</p>
                </div>
                <p className="text-[20px] font-extrabold tabular-nums text-[#1B2A4E]">{x.present !== undefined ? x.present.toLocaleString() : '–'}</p>
              </div>
              {x.classes && x.present !== undefined && (
                <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {x.classes.map((c) => (
                    <div key={c.name} className="rounded-[10px] bg-[#F7F8FB] px-3 py-2">
                      <p className="truncate text-[12px] font-bold text-[#1B2A4E]">{c.name}</p>
                      <p className="text-[12px] tabular-nums text-[#5C636B]">{c.present ?? 0} of {c.members.length} · {c.teacher.split(' ').slice(-1)[0]}{c.roll ? ' · roll' : ''}</p>
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        {!done && <p className="mt-3 text-[12.5px] text-[#5C636B]">Check in opens {t.checkIn.before} min before each session and closes {t.checkIn.after} min after it starts.</p>}
        <PersonLookup s={s} />
      </section>
      <section className={`${cardClass} col-span-12 xl:col-span-4`}>
        <CardHeader title="Combined" />
        {split ? (
          <div className="space-y-3">
            <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{split.unique.toLocaleString()}<span className="ml-2 text-[12.5px] font-semibold text-[#8A919A]">unique people</span></p>
            {[
              ['Both', split.both, '#2B4373'],
              ['Main service only', split.mainOnly, '#A6CE39'],
              ['Bible study only', split.bsOnly, '#F0A23B'],
            ].map(([label, n, c]) => (
              <div key={label as string}>
                <div className="flex justify-between text-[12.5px]"><span className="font-semibold text-[#363F48]">{label}</span><span className="tabular-nums text-[#5C636B]">{(n as number).toLocaleString()}</span></div>
                <div className="mt-1 h-2 rounded-full bg-[#EEF1F6]"><div className="h-full rounded-full" style={{ width: `${((n as number) / split.unique) * 100}%`, backgroundColor: c as string }} /></div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-[#5C636B]">{done ? 'One session, so no split.' : 'Shows Bible study only, main only and both once attendance is taken.'}</p>
        )}
      </section>
    </div>
  );
}

function FinanceTab({ s, allowed, ledger, summaryOnly, onOpen }: { s: ServiceOccurrence; allowed: boolean; ledger: LedgerId | null; summaryOnly: boolean; onOpen: (id?: string) => void }) {
  const { sheets } = useFinance();
  if (!allowed) {
    return (
      <section className={cardClass}>
        <CardHeader title="Collection sheet" />
        <div className="flex items-center gap-3"><Restricted label="Treasurer and leadership only" /></div>
      </section>
    );
  }
  const found = sheets.filter((x) => x.ledgerId === ledger && x.date === s.date);
  return (
    <section className={cardClass}>
      <CardHeader title="Collection sheet" action={<button type="button" onClick={() => onOpen(found[0]?.id)} className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2B4373] hover:underline">{found.length ? 'Open sheet' : 'Collections'}<ExternalLink className="h-3.5 w-3.5" /></button>} />
      {found.length === 0 ? (
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#F2F4F8] text-[#5C636B]"><HandCoins className="h-5 w-5" /></span>
          <p className="text-[13px] text-[#5C636B]">{s.date < SVC_TODAY ? 'No collection sheet was recorded for this service.' : 'The counters open the sheet after the service.'}</p>
        </div>
      ) : (
        found.map((sheet) => (
          <div key={sheet.id} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="font-bold text-[#1B2A4E]">{sheet.service}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${sheet.status === 'Posted' ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : 'bg-[#F0A23B]/[0.14] text-[#945B12]'}`}>{sheet.status}</span>
              <span className="ml-auto text-[18px] font-extrabold tabular-nums text-[#1B2A4E]">{fmtGhs(sheetTotal(sheet.grid))}</span>
            </div>
            {!summaryOnly && (
              <ul className="divide-y divide-[#EEF1F6]">
                {SHEET_ROWS.filter((r) => Object.values(sheet.grid[r] ?? {}).some(Boolean)).map((r) => (
                  <li key={r} className="flex h-14 items-center justify-between text-[13px]">
                    <span className="text-[#363F48]">{r}</span>
                    <span className="font-semibold tabular-nums text-[#1B2A4E]">{fmtGhs(Object.values(sheet.grid[r] ?? {}).reduce((a, v) => a + (v ?? 0), 0))}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))
      )}
      <p className="mt-4 flex items-center gap-1.5 text-[12px] text-[#8A919A]"><UserX className="h-3.5 w-3.5" />Giver names are never shown here.</p>
    </section>
  );
}

/** F4: Bible study and the main service are recorded separately for each person. */
function PersonLookup({ s }: { s: ServiceOccurrence }) {
  const [q, setQ] = useState('');
  const bs = s.sessions.find((x) => x.classes?.some((c) => c.roll));
  if (!bs) return null;
  const query = q.trim().toLowerCase();
  const hits = query.length < 2 ? [] : bs.classes!.flatMap((c) => c.members.filter((m) => m.toLowerCase().includes(query)).map((m) => ({ m, c, here: !!c.roll?.includes(m), taken: !!c.roll }))).slice(0, 5);
  return (
    <div className="mt-5 border-t border-[#EEF1F6] pt-4">
      <label htmlFor="pl-q" className="text-[12.5px] font-bold text-[#1B2A4E]">Look up a person</label>
      <input id="pl-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name on a class list" className="mt-1 h-10 w-full rounded-full bg-[#F2F4F8] px-4 text-[13px] outline-none focus:ring-2 focus:ring-[#A6CE39] sm:max-w-sm" />
      <ul className="mt-2 space-y-1">
        {hits.map(({ m, c, here, taken }) => (
          <li key={m + c.name} className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="font-semibold text-[#1B2A4E]">{m}</span>
            <span className={`rounded-full px-2 py-0.5 font-bold ${!taken ? 'bg-[#F2F4F8] text-[#5C636B]' : here ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : 'bg-[#E5534B]/[0.12] text-[#A42E27]'}`}>{bs.name} ({c.name}): {!taken ? 'roll not taken' : here ? 'present' : 'absent'}</span>
            <span className="rounded-full bg-[#F2F4F8] px-2 py-0.5 font-bold text-[#5C636B]">Main service: from the Attendance module</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
