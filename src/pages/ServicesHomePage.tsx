import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarDays, CalendarPlus, CheckCircle2, ChevronDown, ClipboardCheck, PartyPopper, Plus, UserX } from 'lucide-react';
import {
  ApprovalPill,
  AssignDutyModal,
  DateTile,
  EventPreview,
  EventStatusPill,
  NewServiceDrawer,
  RegistrationBar,
  ReviewModal,
  RosterMeter,
  ServicePreview,
  ServicesHeroCard,
  ServicesToast,
  SessionChips,
  heroGhostButtonClass,
  heroPrimaryButtonClass,
  inScope,
  shortStep,
  useDefaultScope,
  useServicesToast,
} from '../components/services/servicesUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { ApprovalTarget, EVENT_ROLES, useServices } from '../context/ServicesContext';
import { EventActions } from '../components/services/eventsUi';
import { APPROVAL_STEPS, ChurchEvent, SVC_TODAY, ServiceOccurrence, addDays, fmtDay, fmtTime, rosterStats, typeById, weekStart } from '../data/servicesData';

const APPROVAL_ORDER = ['Approved', 'In review', 'Returned', 'Draft'] as const;
const cardClass = 'rounded-[16px] border border-[#DDE0E6] bg-white p-6';
const linkButton = 'text-[13px] font-bold text-[#2B4373] hover:underline';

function CardHeader({ title, count, action }: { title: string; count?: number; action?: React.ReactNode }) {
  return (
    <div className="-mx-6 mb-4 flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-6 pb-4">
      <h3 className="flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]">
        {title}
        {count !== undefined && <span className="rounded-full bg-[#F2F4F8] px-2 py-0.5 text-[11.5px] font-bold tabular-nums text-[#5C636B]">{count}</span>}
      </h3>
      {action}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <CheckCircle2 className="h-8 w-8 text-[#A6CE39]" />
      <p className="text-[13px] font-semibold text-[#5C636B]">{text}</p>
    </div>
  );
}

/** Members have no planning home; their landing is My duties. */
export default function ServicesHomePage() {
  const { roleId } = useAuthRole();
  return roleId === 'member' ? <Navigate to="/services/my-duties" replace /> : <ServicesHome />;
}

function ServicesHome() {
  const navigate = useNavigate();
  const { roleId } = useAuthRole();
  const { instances, events, plans, canAct } = useServices();
  const scope = useDefaultScope();
  const [toast, showToast] = useServicesToast();
  const [preview, setPreview] = useState<ServiceOccurrence | null>(null);
  const [eventPreview, setEventPreview] = useState<ChurchEvent | null>(null);
  const [review, setReview] = useState<{ target: ApprovalTarget; title: string } | null>(null);
  const [assign, setAssign] = useState<ServiceOccurrence | null>(null);
  const [creating, setCreating] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const monday = weekStart(SVC_TODAY);
  const sunday = addDays(monday, 6);
  const fortnight = addDays(SVC_TODAY, 14);
  const scoped = useMemo(() => instances.filter((s) => inScope(scope, s.branch)), [instances, scope]);
  // Worship services this week; homecell and department meetings live in Groups.
  const thisWeek = scoped.filter((s) => s.date >= monday && s.date <= sunday && typeById(s.typeId).category === 'Worship service');
  // Church wide, one row per service with its branches folded underneath.
  const weekRows = [...thisWeek.reduce((m, x) => {
    const k = scope === 'all' ? `${x.typeId}|${x.date}|${x.start}` : x.id;
    return m.set(k, [...(m.get(k) ?? []), x]);
  }, new Map<string, ServiceOccurrence[]>()).values()];
  const gaps = scoped
    .filter((s) => s.date >= SVC_TODAY && s.date <= fortnight)
    .flatMap((s) => s.roster.filter((r) => !r.person || r.status === 'Declined').map((r) => ({ s, r })))
    .sort((a, b) => Number(b.r.status === 'Declined') - Number(a.r.status === 'Declined') || a.s.date.localeCompare(b.s.date));
  const unconfirmed = scoped.filter((s) => s.date >= SVC_TODAY && s.date <= sunday).reduce((n, s) => n + s.roster.filter((r) => r.status !== 'Confirmed').length, 0);
  const upcoming = events.filter((e) => e.end >= SVC_TODAY);
  const regOpen = upcoming.filter((e) => e.status === 'Registration open').length;

  // Everything in review, with what waits on this role first.
  const approvals = [
    ...scoped.filter((s) => s.approval.status === 'In review' || s.approval.status === 'Returned').map((s) => ({
      target: { kind: 'service' as const, id: s.id },
      kind: 'Order of service',
      title: `${s.name} · ${fmtDay(s.date)}`,
      sub: s.branch,
      approval: s.approval,
      steps: APPROVAL_STEPS as readonly string[],
      service: s,
    })),
    ...plans.filter((p) => p.approval.status === 'In review' && inScope(scope, p.scope)).map((p) => ({ target: { kind: 'plan' as const, id: p.id }, kind: p.kind, title: p.title, sub: `${p.scope} · from ${p.submittedBy}`, approval: p.approval, steps: p.steps, service: undefined })),
  ]
    .map((a) => ({ ...a, mine: canAct(a.target, roleId) }))
    .sort((a, b) => Number(b.mine) - Number(a.mine));
  const mine = approvals.filter((a) => a.mine);
  const awaiting = approvals.filter((a) => a.approval.status === 'In review').length;

  const kpis = [
    { label: 'Services this week', value: thisWeek.length, icon: CalendarDays, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: mine.length ? `Awaiting approval · ${mine.length} on you` : 'Awaiting approval', value: awaiting, icon: ClipboardCheck, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Duties unconfirmed', value: unconfirmed, icon: UserX, tint: 'bg-[#FBE9E8] text-[#A42E27]' },
    { label: `Upcoming events · ${regOpen} open`, value: upcoming.length, icon: PartyPopper, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Services & Events"
        chip={`${thisWeek.length} this week`}
        subtitle={`${scope === 'all' ? 'All 9 locations' : scope} · week of ${fmtDay(monday, { day: 'numeric', month: 'short' })} to ${fmtDay(sunday, { day: 'numeric', month: 'short', year: 'numeric' })}`}
        tooltip="Plan services, rosters and events. Weekly schedules go Resident Pastor > Head of Administration > General Overseer."
        overlapBelow
        actions={
          <>
            <button type="button" onClick={() => navigate('/services/calendar')} className={heroGhostButtonClass}>
              <CalendarDays className="h-4 w-4" />
              Calendar
            </button>
            {EVENT_ROLES.includes(roleId) && (
              <button type="button" onClick={() => navigate('/services/events/new')} className={heroGhostButtonClass}>
                <CalendarPlus className="h-4 w-4" />
                New event
              </button>
            )}
            <button type="button" onClick={() => setCreating(true)} className={heroPrimaryButtonClass}>
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              New service
            </button>
          </>
        }
      />

      <section className="gf-metric-row grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}>
              <k.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-12 gap-6">
        <section className={`${cardClass} col-span-12 xl:col-span-8`} aria-labelledby="this-week">
          <CardHeader title="This week" count={weekRows.length} action={<button type="button" onClick={() => navigate('/services/calendar?view=week')} className={linkButton}>Week view</button>} />
          {thisWeek.length === 0 ? (
            <Empty text="No services this week" />
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {weekRows.map((items) => {
                const s = items[0];
                const t = typeById(s.typeId);
                const key = `${s.typeId}|${s.date}|${s.start}`;
                const group = items.length > 1;
                const open = expanded === key;
                const pct = Math.round(items.reduce((n, x) => n + rosterStats(x).pct, 0) / items.length);
                const tally = APPROVAL_ORDER.map((st) => [st, items.filter((x) => x.approval.status === st).length] as const).filter(([, n]) => n);
                return (
                  <li key={key} className={s.date < SVC_TODAY ? 'opacity-60' : ''}>
                    <div className="flex min-h-[72px] items-start gap-3 py-3 sm:items-center sm:gap-4">
                      <DateTile iso={s.date} color={t.color} />
                      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                        <div className="min-w-0 sm:flex-1">
                          <p className="text-[14px] font-bold leading-snug text-[#1B2A4E] sm:truncate">{s.name}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[#5C636B]">
                            <span className="tabular-nums">{fmtTime(s.start)} to {fmtTime(s.end)}</span>
                            <span>·</span>
                            <span>{group ? `${items.length} branches` : s.branch}</span>
                            <SessionChips s={s} />
                          </p>
                        </div>
                        <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_104px] items-center gap-x-4 gap-y-2.5 sm:mt-0 sm:grid-cols-[150px_84px_104px]">
                          {group && tally.length > 1 ? (
                            <span className="text-[11.5px] font-semibold col-span-2 leading-snug text-[#5C636B] sm:col-span-1 sm:justify-self-end sm:text-right">{tally.map(([st, n]) => `${n} ${st.toLowerCase()}`).join(' · ')}</span>
                          ) : (
                            <span className="col-span-2 min-w-0 sm:col-span-1 sm:justify-self-end">
                              <ApprovalPill approval={s.approval} />
                            </span>
                          )}
                          <RosterMeter pct={s.roster.length > 0 ? pct : null} />
                          {group ? (
                            <button type="button" onClick={() => setExpanded(open ? null : key)} aria-expanded={open} className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-full border border-[#DDE0E6] bg-white px-3 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]" aria-label={`${open ? 'Hide' : 'Show'} branches for ${s.name} ${fmtDay(s.date)}`}>
                              Branches
                              <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                            </button>
                          ) : (
                            <button type="button" onClick={() => navigate(`/services/s/${s.id}`)} className="h-9 w-full rounded-full border border-[#DDE0E6] bg-white px-3 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]" aria-label={`Open ${s.name} ${fmtDay(s.date)} ${s.branch}`}>
                              Open
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    {group && open && (
                      <ul className="mb-3 sm:ml-[72px] divide-y divide-[#EEF1F6] rounded-[12px] border border-[#DDE0E6]">
                        {items.map((x) => (
                          <li key={x.id} className="grid min-h-[56px] grid-cols-[minmax(0,1fr)_76px_auto] items-center gap-x-3 gap-y-1.5 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_76px_auto] sm:py-0">
                            <span className="col-span-3 truncate text-[13px] font-semibold text-[#1B2A4E] sm:col-span-1">{x.branch}</span>
                            <span className="min-w-0">
                              <ApprovalPill approval={x.approval} />
                            </span>
                            <RosterMeter pct={x.roster.length > 0 ? rosterStats(x).pct : null} />
                            <button type="button" onClick={() => navigate(`/services/s/${x.id}`)} className="h-8 rounded-full px-3 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F7F8FB]" aria-label={`Open ${x.name} ${fmtDay(x.date)} ${x.branch}`}>Open</button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={`${cardClass} col-span-12 xl:col-span-4`} aria-labelledby="approvals">
          <CardHeader title="Approvals" count={mine.length} action={<span className="text-[12px] font-semibold text-[#8A919A]">{approvals.length} in flow</span>} />
          {approvals.length === 0 ? (
            <Empty text="Nothing waiting" />
          ) : (
            <ul className="space-y-3">
              {approvals.slice(0, 7).map((a) => {
                const returned = a.approval.status === 'Returned';
                const comment = returned ? [...a.approval.history].reverse().find((h) => h.action === 'Returned')?.comment : undefined;
                return (
                  <li key={a.target.id} className={`rounded-xl border px-3.5 py-3 ${a.mine ? 'border-[#A6CE39] bg-[#A6CE39]/8' : 'border-[#DDE0E6]'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#8A919A]">{a.kind}</p>
                        <p className="text-[13px] font-bold leading-snug text-[#1B2A4E]">{a.title}</p>
                        <p className="truncate text-[12px] text-[#5C636B]">{a.sub}</p>
                      </div>
                      {a.mine ? (
                        <button type="button" onClick={() => setReview({ target: a.target, title: a.title })} className="h-9 shrink-0 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">Review</button>
                      ) : (
                        <ApprovalPill approval={a.approval} steps={a.steps} />
                      )}
                    </div>
                    {comment && <p className="mt-2 rounded-lg bg-[#E5534B]/8 px-2.5 py-1.5 text-[12px] text-[#A42E27]">{shortStep(a.steps[a.approval.step])}: “{comment}”</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={`${cardClass} col-span-12 xl:col-span-7`} aria-labelledby="events">
          <CardHeader title="Upcoming events" count={upcoming.length} action={<button type="button" onClick={() => navigate('/services/events')} className={linkButton}>All events</button>} />
          {upcoming.length === 0 ? (
            <Empty text="No upcoming events" />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => setEventPreview(e)} className="w-full overflow-hidden rounded-[14px] border border-[#DDE0E6] text-left transition-shadow hover:shadow-md">
                    <div className="h-14" style={{ background: `linear-gradient(135deg, ${e.color}, ${e.color}99)` }} aria-hidden="true" />
                    <div className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px] font-bold leading-tight text-[#1B2A4E]">{e.name}</p>
                        <EventStatusPill status={e.status} />
                      </div>
                      <p className="text-[12px] text-[#5C636B]">
                        {fmtDay(e.start, { day: 'numeric', month: 'short' })}
                        {e.end !== e.start ? ` to ${fmtDay(e.end, { day: 'numeric', month: 'short', year: 'numeric' })}` : `, ${e.start.slice(0, 4)}`} · {e.venue}
                      </p>
                      <RegistrationBar e={e} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${cardClass} col-span-12 xl:col-span-5`} aria-labelledby="gaps">
          <CardHeader title="Roster gaps" count={gaps.length} action={<span className="text-[12px] font-semibold text-[#8A919A]">Next 2 weeks</span>} />
          {gaps.length === 0 ? (
            <Empty text="Every duty is filled" />
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {gaps.slice(0, 8).map(({ s, r }) => (
                <li key={r.id} className="flex min-h-[56px] items-center gap-3 py-2">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${r.status === 'Declined' ? 'bg-[#E5534B]/12 text-[#A42E27]' : 'bg-[#F0A23B]/14 text-[#945B12]'}`}>
                    {r.status === 'Declined' ? <UserX className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold leading-snug text-[#1B2A4E] sm:truncate">{r.role}{r.status === 'Declined' ? ` · ${r.person} declined` : ' · unassigned'}</p>
                    <p className="text-[12px] leading-snug text-[#5C636B] sm:truncate">{s.name} · {fmtDay(s.date)} · {s.branch}{r.reason ? ` · “${r.reason}”` : ''}</p>
                  </div>
                  <button type="button" onClick={() => setAssign(s)} className="h-9 shrink-0 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">Assign</button>
                </li>
              ))}
            </ul>
          )}
          {gaps.length > 8 && <p className="mt-3 text-[12px] font-semibold text-[#8A919A]">+{gaps.length - 8} more</p>}
        </section>
      </div>

      <ServicePreview service={preview && (instances.find((s) => s.id === preview.id) ?? null)} onClose={() => setPreview(null)} onReview={(s) => setReview({ target: { kind: 'service', id: s.id }, title: `${s.name} · ${fmtDay(s.date)}` })} onAssign={(s) => setAssign(s)} />
      <EventPreview event={eventPreview && (events.find((e) => e.id === eventPreview.id) ?? null)} onClose={() => setEventPreview(null)} footer={eventPreview && <EventActions e={eventPreview} onPublished={showToast} />} />
      <ReviewModal target={review?.target ?? null} title={review?.title ?? ''} onClose={() => setReview(null)} onDone={showToast} />
      <AssignDutyModal service={assign && (instances.find((s) => s.id === assign.id) ?? null)} onClose={() => setAssign(null)} onDone={showToast} />
      <NewServiceDrawer open={creating} onClose={() => setCreating(false)} onCreated={(s) => { showToast(`${s.name} created as a draft for ${fmtDay(s.date)}`); setPreview(s); }} />
      <ServicesToast message={toast} />
    </div>
  );
}

