import { HeroTitle } from '../layout/HeroTitle';
import { SectionTabs } from '../ui/SectionTabs';
import { ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Briefcase, CalendarDays, CheckCircle2, Church, ClipboardList, Clock, Cross, ExternalLink, Flame, Globe, Hash, HeartHandshake, Home, Layers, LucideIcon, MapPin, Moon, Music, PartyPopper, Plus, QrCode, Star, Sunrise, UserCheck, Users, Video } from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { Modal, ProgressRing, SampleDataBadge } from '../ui';
import { OfflineBanner } from '../finance/financeUi';
import { FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton } from '../finance/financeForm';
import { useAuthRole } from '../../context/AuthRoleContext';
import { UserRoleId } from '../../types';
import { ApprovalTarget, useServices } from '../../context/ServicesContext';
import { usePeople } from '../../context/PeopleContext';
import {
  APPROVAL_STEPS,
  Approval,
  AttendanceMethod,
  ApprovalStatus,
  BRANCHES,
  ChurchEvent,
  EventStatus,
  SVC_TODAY,
  Scope,
  ServiceOccurrence,
  ServiceType,
  fmtDay,
  fmtLong,
  fmtTime,
  rosterStats,
  stepDone,
  typeById,
} from '../../data/servicesData';
import { HeroArt } from '../layout/HeroArt';

export const heroGhostButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22 disabled:cursor-not-allowed disabled:opacity-50';
export const heroPrimaryButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]';

/* ---------------- hero ---------------- */

const ALL_ROLES: UserRoleId[] | 'all' = 'all';
const PLANNERS: UserRoleId[] = ['leadership', 'head-admin', 'pastor', 'admin'];
/** Which roles see each section. Members get the calendar and their duties. */
const SECTIONS: { label: string; path: string; icon: LucideIcon; roles: UserRoleId[] | 'all'; badge?: 'approvals' | 'duties' }[] = [
  { label: 'Home', path: '/services', icon: Home, roles: ['leadership', 'head-admin', 'pastor', 'admin', 'hod', 'leader'] },
  { label: 'Calendar', path: '/services/calendar', icon: CalendarDays, roles: ALL_ROLES },
  { label: 'Events', path: '/services/events', icon: PartyPopper, roles: ALL_ROLES },
  { label: 'Roster', path: '/services/roster', icon: Users, roles: [...PLANNERS, 'hod', 'leader'] },
  { label: 'My duties', path: '/services/my-duties', icon: UserCheck, roles: ALL_ROLES, badge: 'duties' },
  { label: 'Approvals', path: '/services/approvals', icon: ClipboardList, roles: PLANNERS, badge: 'approvals' },
  { label: 'Planning', path: '/services/planning', icon: Star, roles: PLANNERS },
  { label: 'Service types', path: '/services/types', icon: Layers, roles: PLANNERS },
];
export const sectionVisible = (path: string, roleId: UserRoleId) => {
  const s = SECTIONS.find((x) => x.path === path);
  return !s || s.roles === 'all' || s.roles.includes(roleId);
};

function ServicesSubNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { roleId, role } = useAuthRole();
  const { instances, plans, canAct } = useServices();
  const badges = {
    approvals: instances.filter((s) => s.approval.status === 'In review' && canAct({ kind: 'service', id: s.id }, roleId)).length + plans.filter((p) => canAct({ kind: 'plan', id: p.id }, roleId)).length,
    duties: instances.filter((s) => s.date >= SVC_TODAY && s.roster.some((r) => r.person === role.personaName && r.status === 'Pending')).length,
  };
  const shown = SECTIONS.filter((s) => s.roles === 'all' || s.roles.includes(roleId));
  // Home also covers service pages (/services/s/...).
  const active = shown.find((s) => s.path !== '/services' && pathname.startsWith(s.path))?.path ?? '/services';
  return (
    <SectionTabs
      label="Services sections"
      variant="hero"
      tabs={shown.map((s) => ({ id: s.path, label: s.label, icon: s.icon, count: s.badge ? badges[s.badge] : 0 }))}
      active={active}
      onSelect={navigate}
    />
  );
}

/** Navy hero shared by every Services page (same pattern as Groups, Attendance and Finance). */
export function ServicesHeroCard({ title, subtitle, chip, tooltip, actions, toolbar, overlapBelow = false }: { title: string; subtitle: string; chip?: string; tooltip?: string; actions?: ReactNode; toolbar?: ReactNode; overlapBelow?: boolean }) {
  return (
    <>
      <OfflineBanner />
      <section className={`gf-hero-gradient gf-hero-has-art rounded-[28px] px-6 pt-7 text-white sm:px-8 ${overlapBelow ? 'pb-16' : 'pb-7'}`}>
        <div className="gf-hero-art-row flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <HeroArt />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <HeroTitle title={title} />
              {chip && <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">{chip}</span>}
              <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
              {tooltip && <InfoTooltip text={tooltip} />}
            </div>
            <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
            {toolbar && <div className="pt-3">{toolbar}</div>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
        </div>
        <div className="mt-6">
          <ServicesSubNav />
        </div>
      </section>
    </>
  );
}

/* ---------------- pills and tiles ---------------- */

const APPROVAL_STYLE: Record<ApprovalStatus, string> = {
  Draft: 'bg-[#F2F4F8] text-[#5C636B]',
  'In review': 'bg-[#F0A23B]/[0.14] text-[#945B12]',
  Returned: 'bg-[#E5534B]/[0.12] text-[#A42E27]',
  Approved: 'bg-[#3BA776]/[0.12] text-[#246E4C]',
  'Not needed': 'bg-[#E8ECF5] text-[#5C636B]',
};
export function ApprovalPill({ approval, steps = APPROVAL_STEPS as readonly string[] }: { approval: Approval; steps?: readonly string[] }) {
  const label = approval.status === 'In review' ? `With ${shortStep(steps[approval.step])}` : approval.status === 'Not needed' ? 'No approval needed' : approval.status;
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${APPROVAL_STYLE[approval.status]}`}>{label}</span>;
}
export const shortStep = (s: string) => ({ 'Resident Pastor': 'Pastor', 'Head of Administration': 'Head of Admin', 'General Overseer': 'GO' })[s] ?? s;

const EVENT_STYLE: Record<EventStatus, string> = {
  Draft: 'bg-[#F2F4F8] text-[#5C636B]',
  Scheduled: 'bg-[#E8ECF5] text-[#1B2A4E]',
  'Registration open': 'bg-[#A6CE39]/30 text-[#3F5410]',
  Full: 'bg-[#F0A23B]/[0.14] text-[#945B12]',
  Closed: 'bg-[#F2F4F8] text-[#5C636B]',
  Ongoing: 'bg-[#2B4373]/10 text-[#2B4373]',
  Completed: 'bg-[#3BA776]/[0.12] text-[#246E4C]',
};
export function EventStatusPill({ status }: { status: EventStatus }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${EVENT_STYLE[status]}`}>{status}</span>;
}

export function DateTile({ iso, color = '#1B2A4E' }: { iso: string; color?: string }) {
  return (
    <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[14px] text-white" style={{ backgroundColor: color }}>
      <span className="text-[10.5px] font-bold uppercase leading-none opacity-85">{fmtDay(iso, { weekday: 'short' })}</span>
      <span className="mt-0.5 text-[20px] font-extrabold leading-none tabular-nums">{fmtDay(iso, { day: 'numeric' })}</span>
    </span>
  );
}

/** How full a service's roster is: a short labelled bar that lines up from row to row. */
export function RosterMeter({ pct, className = '' }: { pct: number | null; className?: string }) {
  if (pct === null) return <span className={`text-[11.5px] font-semibold text-[#8A919A] ${className}`}>No duties</span>;
  const fill = pct >= 100 ? 'bg-[#A6CE39]' : pct >= 60 ? 'bg-[#2B4373]' : 'bg-[#F0A23B]';
  return (
    <span className={`block ${className}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Roster filled">
      <span className="flex items-baseline justify-between text-[11px] leading-none">
        <span className="font-semibold text-[#8A919A]">Roster</span>
        <span className="font-bold tabular-nums text-[#1B2A4E]">{pct}%</span>
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#EEF1F6]">
        <span className={`block h-full rounded-full ${fill}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </span>
    </span>
  );
}

export function SessionChips({ s }: { s: ServiceOccurrence }) {
  if (s.sessions.length < 2) return null;
  return <span className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[11px] font-bold text-[#2B4373]">{s.sessions.map((x) => (x.type === 'Main service' ? 'Main' : x.name)).join(' + ')}</span>;
}

export function RegistrationBar({ e }: { e: ChurchEvent }) {
  if (!e.registration) return <p className="text-[12px] font-semibold text-[#8A919A]">No registration</p>;
  const r = e.registration;
  const pct = Math.min(100, Math.round((r.registered / r.capacity) * 100));
  return (
    <div>
      <div className="flex justify-between text-[12px] font-semibold text-[#363F48]">
        <span className="tabular-nums">{r.registered} of {r.capacity}</span>
        <span>{r.waitlist ? `${r.waitlist} waitlist` : r.registered === 0 ? `Opens ${fmtDay(r.opens, { day: 'numeric', month: 'short' })}` : `${pct}%`}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${e.name} registrations`}>
        <div className={`h-full rounded-full ${pct >= 100 ? 'bg-[#F0A23B]' : 'bg-[#A6CE39]'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ---------------- scope ---------------- */

/** Branch staff start on their branch; GO and Head of Admin start church wide. */
export function useDefaultScope(): Scope | 'all' {
  const { role } = useAuthRole();
  return role.branchScope.startsWith('All') || role.branchScope.startsWith('HQ') ? 'all' : 'Ahodwo (Main)';
}
export const inScope = (scope: Scope | 'all', s: Scope) => scope === 'all' || s === scope || s === 'Church wide';

/* ---------------- toast ---------------- */

export function useServicesToast() {
  const [toast, setToast] = useState<string | null>(null);
  const show = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };
  return [toast, show] as const;
}
export function ServicesToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="status" className="fixed bottom-24 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A6CE39]" />
      <span className="truncate">{message}</span>
    </div>
  );
}

/* ---------------- approval review ---------------- */

/** Approve or return at the step waiting on this role. */
export function ReviewModal({ target, title, onClose, onDone }: { target: ApprovalTarget | null; title: string; onClose: () => void; onDone: (msg: string) => void }) {
  const { roleId, role } = useAuthRole();
  const { actOnApproval } = useServices();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setComment('');
    setError('');
  }, [target?.id]);
  const act = (action: 'approve' | 'return') => {
    const err = actOnApproval(target!, action, roleId, role.personaName, comment);
    if (err) return setError(err);
    onDone(action === 'approve' ? `${title} approved` : `${title} returned with your comment`);
    onClose();
  };
  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title="Review"
      description={title}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => act('return')} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">Return</button>
          <button type="button" onClick={() => act('approve')} className={primaryButton}>Approve</button>
        </div>
      }
    >
      <label htmlFor="rv-comment" className={labelClass}>Comment <span className="font-medium text-[#8A919A]">(needed to return)</span></label>
      <textarea id="rv-comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
      {error && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
    </Modal>
  );
}

/* ---------------- preview drawer ---------------- */

export function ApprovalSteps({ approval, steps = APPROVAL_STEPS as readonly string[], parallel = false }: { approval: Approval; steps?: readonly string[]; parallel?: boolean }) {
  if (approval.status === 'Not needed') return <p className="text-[12.5px] text-[#5C636B]">No approval needed for this type.</p>;
  return (
    <ol className="space-y-2">
      {steps.map((st, i) => {
        const done = approval.status === 'Approved' || stepDone(approval, st);
        const current = !done && (approval.status === 'Returned' ? i === approval.step : approval.status === 'In review' && (parallel || i === approval.step));
        const ev = [...approval.history].reverse().find((h) => h.step === st);
        return (
          <li key={st} className="flex items-start gap-2.5 text-[12.5px]">
            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${done ? 'bg-[#3BA776] text-white' : current ? (approval.status === 'Returned' ? 'bg-[#E5534B] text-white' : 'bg-[#F0A23B] text-white') : 'bg-[#ECEEF2] text-[#8A919A]'}`}>{done ? '✓' : i + 1}</span>
            <div className="min-w-0">
              <p className="font-bold text-[#1B2A4E]">{st}</p>
              {ev && <p className="text-[#5C636B]">{ev.action} by {ev.by}</p>}
              {current && approval.status === 'Returned' && ev?.comment && <p className="mt-0.5 rounded-lg bg-[#E5534B]/8 px-2 py-1 text-[#A42E27]">“{ev.comment}”</p>}
              {current && approval.status === 'In review' && <p className="text-[#945B12]">Waiting</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function ServicePreview({ service, onClose, onReview, onAssign }: { service: ServiceOccurrence | null; onClose: () => void; onReview?: (s: ServiceOccurrence) => void; onAssign?: (s: ServiceOccurrence) => void }) {
  const navigate = useNavigate();
  const { roleId } = useAuthRole();
  const { canAct, approvalMode } = useServices();
  if (!service) return null;
  const t = typeById(service.typeId);
  const st = rosterStats(service);
  const key = ['Preacher', 'MC', 'P&W leader'].map((r) => service.roster.find((d) => d.role === r)).filter(Boolean);
  return (
    <FinanceDrawer open onClose={onClose} title={service.name} subtitle={`${fmtLong(service.date)} · ${service.branch}`} footer={
      <>
        {service.attendanceId && roleId !== 'member' && (
          <button type="button" onClick={() => navigate(`/attendance/services/${service.attendanceId}`)} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
            <ExternalLink className="h-4 w-4" />
            Live attendance
          </button>
        )}
        {onReview && canAct({ kind: 'service', id: service.id }, roleId) && <button type="button" onClick={() => onReview(service)} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">Review</button>}
        {/* Service pages hold staff notes and approvals: members see this preview only. */}
        {roleId !== 'member' && (
          <button type="button" onClick={() => navigate(`/services/s/${service.id}`)} className={`${primaryButton} inline-flex items-center gap-1.5`}>
            Open
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </>
    }>
      <div className="flex flex-wrap items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.color }} />
        <span className="text-[12.5px] font-semibold text-[#5C636B]">{t.category}</span>
        <ApprovalPill approval={service.approval} />
      </div>
      <dl className="space-y-2 text-[13px]">
        <div className="flex items-center gap-2 text-[#363F48]"><Clock className="h-4 w-4 text-[#2B4373]" />{fmtTime(service.start)} to {fmtTime(service.end)}{service.endDate !== service.date ? ' (next day)' : ''}</div>
        <div className="flex items-center gap-2 text-[#363F48]">{service.online ? <Video className="h-4 w-4 text-[#2B4373]" /> : <MapPin className="h-4 w-4 text-[#2B4373]" />}{service.online ?? service.venue}</div>
        <div className="flex items-center gap-2 text-[#363F48]"><Users className="h-4 w-4 text-[#2B4373]" />Expected {service.expected.toLocaleString()}{service.present !== undefined ? ` · present ${service.present.toLocaleString()}` : ''}</div>
      </dl>

      <div>
        <h4 className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Sessions</h4>
        <ul className="space-y-2">
          {service.sessions.map((x) => (
            <li key={x.id} className="rounded-xl border border-[#DDE0E6] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#1B2A4E]">{x.name}</span>
                <span className="text-[12px] tabular-nums text-[#5C636B]">{fmtTime(x.start)} to {fmtTime(x.end)}</span>
              </div>
              <p className="text-[12px] text-[#5C636B]">{x.venue}{x.classes ? ` · ${x.classes.length} classes` : ''} · {x.method}{x.present !== undefined ? ` · ${x.present.toLocaleString()} present` : ''}</p>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Approval</h4>
        <ApprovalSteps approval={service.approval} parallel={approvalMode === 'parallel'} />
      </div>

      {service.roster.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[#1B2A4E]">Roster</h4>
            {onAssign && (st.open > 0 || st.declined > 0) && service.date >= SVC_TODAY && (
              <button type="button" onClick={() => onAssign(service)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Fill gaps</button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <ProgressRing value={st.pct} size={48} label="Roster filled" />
            <p className="text-[12.5px] text-[#363F48]">{st.filled} of {st.total} filled · {st.confirmed} confirmed{st.declined ? ` · ${st.declined} declined` : ''}{st.open ? ` · ${st.open} open` : ''}</p>
          </div>
          <ul className="mt-3 space-y-1.5">
            {key.map((d) => (
              <li key={d!.id} className="flex justify-between text-[12.5px]"><span className="text-[#5C636B]">{d!.role}</span><span className={`font-semibold ${d!.status === 'Declined' ? 'text-[#A42E27]' : 'text-[#1B2A4E]'}`}>{d!.person ?? 'Unassigned'}{d!.status === 'Declined' ? ' (declined)' : ''}</span></li>
            ))}
          </ul>
        </div>
      )}
      {service.notes && <p className="rounded-xl bg-[#F7F8FB] px-3.5 py-2.5 text-[12.5px] text-[#363F48]">{service.notes}</p>}
    </FinanceDrawer>
  );
}

export function EventPreview({ event, onClose, footer, children }: { event: ChurchEvent | null; onClose: () => void; footer?: ReactNode; children?: ReactNode }) {
  if (!event) return null;
  return (
    <FinanceDrawer open onClose={onClose} title={event.name} subtitle={`${event.type} · ${event.scope}`} footer={footer}>
      <EventCover e={event} className="h-24 rounded-2xl" />
      <EventStatusPill status={event.status} />
      <dl className="space-y-2 text-[13px] text-[#363F48]">
        <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-[#2B4373]" />{fmtDay(event.start, { weekday: 'short', day: 'numeric', month: 'short' })}{event.end !== event.start ? ` to ${fmtLong(event.end)}` : `, ${event.start.slice(0, 4)}`} · {fmtTime(event.startTime)}</div>
        <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#2B4373]" />{event.venue}</div>
        <div className="flex items-center gap-2"><Users className="h-4 w-4 text-[#2B4373]" />Coordinator {event.coordinator}</div>
      </dl>
      <p className="text-[13px] text-[#363F48]">{event.blurb}</p>
      <RegistrationBar e={event} />
      {event.registration && <p className="text-[12.5px] text-[#5C636B]">Fee {event.registration.fee} · closes {fmtLong(event.registration.closes)}{event.registration.unpaid ? ` · ${event.registration.unpaid} unpaid` : ''}</p>}
      {children}
    </FinanceDrawer>
  );
}

/** Uploaded banner, or the event colour as a gradient. */
export function EventCover({ e, className = '' }: { e: Pick<ChurchEvent, 'color' | 'banner'>; className?: string }) {
  return e.banner ? (
    <img src={e.banner} alt="" className={`w-full object-cover ${className}`} />
  ) : (
    <div className={className} style={{ background: `linear-gradient(135deg, ${e.color}, ${e.color}99)` }} aria-hidden="true" />
  );
}

/* ---------------- create and assign ---------------- */

export function NewServiceDrawer({ open, onClose, preset, onCreated }: { open: boolean; onClose: () => void; preset?: { date?: string; start?: string; branch?: Scope }; onCreated: (s: ServiceOccurrence) => void }) {
  const { role } = useAuthRole();
  const { createInstance, types } = useServices();
  const active = types.filter((x) => x.status === 'Active');
  const [typeId, setTypeId] = useState(active[0].id);
  const [date, setDate] = useState(SVC_TODAY);
  const [start, setStart] = useState(active[0].start);
  const [branch, setBranch] = useState<Scope>('Ahodwo (Main)');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setDate(preset?.date ?? SVC_TODAY);
    setBranch(preset?.branch ?? 'Ahodwo (Main)');
    setStart(preset?.start ?? typeById(typeId).start);
    setError('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = typeById(typeId);
  const save = () => {
    if (date < SVC_TODAY) return setError('Pick today or a later date');
    const res = createInstance(typeId, date, t.branches.includes('Church wide') ? 'Church wide' : branch, start, role.personaName);
    if (typeof res === 'string') return setError(res);
    onCreated(res);
    onClose();
  };
  return (
    <FinanceDrawer open={open} onClose={onClose} title="New service" subtitle="Created as a draft with the type's sessions and roster roles" footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton}>Create draft</button></>}>
      <div>
        <label htmlFor="ns-type" className={labelClass}>Service type</label>
        <select id="ns-type" value={typeId} onChange={(e) => { setTypeId(e.target.value); if (!preset?.start) setStart(typeById(e.target.value).start); }} className={inputClass}>
          {(['Worship service', 'Small group meeting'] as const).map((c) => (
            <optgroup key={c} label={c}>
              {active.filter((x) => x.category === c).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="ns-date" className={labelClass}>Date</label>
          <input id="ns-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="ns-start" className={labelClass}>Start</label>
          <input id="ns-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="ns-branch" className={labelClass}>Branch</label>
        {t.branches.includes('Church wide') ? (
          <p className="rounded-xl bg-[#F7F8FB] px-3.5 py-2.5 text-[13px] text-[#363F48]">Church wide · {t.online ?? t.venue}</p>
        ) : (
          <select id="ns-branch" value={branch} onChange={(e) => setBranch(e.target.value as Scope)} className={inputClass}>
            {BRANCHES.map((b) => <option key={b}>{b}</option>)}
          </select>
        )}
      </div>
      <div className="rounded-2xl border border-[#DDE0E6] p-4 text-[12.5px] text-[#363F48]">
        <p className="font-bold text-[#1B2A4E]">From the type</p>
        <p className="mt-1">{t.sessions.map((s) => s.name).join(' + ')} · {t.duration} min · {t.methods.join(', ')}</p>
        <p>{t.approval ? 'Needs Pastor > Head of Admin > GO approval' : 'No approval needed'}</p>
      </div>
      {errorText(error)}
    </FinanceDrawer>
  );
}

/** Fill unassigned or declined duties on one service. */
export function AssignDutyModal({ service, onClose, onDone }: { service: ServiceOccurrence | null; onClose: () => void; onDone: (msg: string) => void }) {
  const { role } = useAuthRole();
  const { assignDuty } = useServices();
  const { people } = usePeople();
  const gaps = service?.roster.filter((r) => !r.person || r.status === 'Declined') ?? [];
  const [dutyId, setDutyId] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    setDutyId(gaps[0]?.id ?? '');
    setQuery('');
  }, [service?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = query.trim().toLowerCase();
  const busy = new Set(service?.roster.filter((r) => r.person && r.status !== 'Declined').map((r) => r.person));
  const matches = q.length < 2 ? [] : people.filter((p) => p.membershipStatus !== 'Deceased' && !p.categories.includes('Child') && p.fullName.toLowerCase().includes(q)).slice(0, 6);
  const pick = (name: string) => {
    const d = gaps.find((g) => g.id === dutyId);
    if (!service || !d) return;
    assignDuty(service.id, d.id, name, role.personaName);
    onDone(`${name} assigned as ${d.role} · waiting for confirmation`);
    onClose();
  };
  return (
    <Modal open={!!service} onClose={onClose} title="Assign duty" description={service ? `${service.name} · ${fmtLong(service.date)} · ${service.branch}` : ''} size="sm">
      <label htmlFor="ad-duty" className={labelClass}>Duty</label>
      <select id="ad-duty" value={dutyId} onChange={(e) => setDutyId(e.target.value)} className={inputClass}>
        {gaps.map((g) => <option key={g.id} value={g.id}>{g.role}{g.status === 'Declined' ? ` (declined by ${g.person}: ${g.reason})` : ' (unassigned)'}</option>)}
      </select>
      <label htmlFor="ad-person" className={`${labelClass} mt-4`}>Person</label>
      <input id="ad-person" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name" className={inputClass} autoComplete="off" />
      <ul className="mt-2 space-y-1" aria-label="People">
        {matches.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => pick(p.fullName)} disabled={busy.has(p.fullName)} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] hover:bg-[#F7F8FB] disabled:opacity-50">
              <span className="font-semibold text-[#1B2A4E]">{p.fullName}</span>
              <span className="text-[12px] text-[#5C636B]">{busy.has(p.fullName) ? 'Already on this service' : p.branchName}</span>
            </button>
          </li>
        ))}
      </ul>
      {q.length >= 2 && matches.length === 0 && <p className="mt-2 text-[12.5px] text-[#5C636B]">No one matches.</p>}
      <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-[#8A919A]"><Plus className="h-3.5 w-3.5" />They get an in-app and SMS notice to confirm or decline.</p>
    </Modal>
  );
}

/* ---------------- type icons ---------------- */

export const SERVICE_ICONS: Record<string, LucideIcon> = { Church, Users, Sunrise, BookOpen, Video, Flame, Moon, HeartHandshake, Home, Briefcase, Music, Star, Cross, Globe };
export const TYPE_COLORS = ['#2B4373', '#6A5FC8', '#1F8A80', '#5B6B8C', '#B5471B', '#A3245A', '#1B2A4E', '#8A5A12', '#4A6114', '#1F6FB2', '#E5534B', '#A6CE39'];
const METHOD_ICON: Record<AttendanceMethod, LucideIcon> = { 'Roll call': ClipboardList, 'Self check in': QrCode, 'Usher desk': UserCheck, Headcount: Hash };

export function TypeIcon({ t, size = 40 }: { t: Pick<ServiceType, 'icon' | 'color'>; size?: number }) {
  const Icon = SERVICE_ICONS[t.icon] ?? Church;
  return (
    <span className="flex shrink-0 items-center justify-center rounded-[12px] text-white" style={{ width: size, height: size, backgroundColor: t.color }}>
      <Icon style={{ width: size * 0.45, height: size * 0.45 }} />
    </span>
  );
}

export function MethodIcons({ methods }: { methods: AttendanceMethod[] }) {
  return (
    <span className="flex items-center gap-1">
      {methods.map((m) => {
        const Icon = METHOD_ICON[m];
        return (
          <span key={m} title={m} aria-label={m} className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] text-[#2B4373]">
            <Icon className="h-3.5 w-3.5" />
          </span>
        );
      })}
    </span>
  );
}

export function CategoryPill({ category }: { category: ServiceType['category'] }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${category === 'Worship service' ? 'bg-[#E8ECF5] text-[#2B4373]' : 'bg-[#F1F8E0] text-[#4A6114]'}`}>
      {category === 'Worship service' ? 'Worship' : 'Small group'}
    </span>
  );
}
