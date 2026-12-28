import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  MessageCircle,
  Phone,
  Repeat,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useVisitors } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { ASSIM_BRANCHES } from '../data/assimilationData';
import { SERVICE_QR_OPTIONS } from '../data/akwaabaData';
import { OUTREACH_TEAM } from '../data/followUpData';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { toTelHref, toWhatsAppHref } from '../components/people/personVisuals';
import { coverSquares } from '../components/people/PersonCard';
import type { FollowUpTask } from '../data/followUpData';
import { EmptyState, StatusPill, inputBaseClasses } from '../components/ui';
import { useSettingValue } from '../settings/useProcessRules';

type VisitorTab = 'all' | 'new_week' | 'regular' | 'unassigned';

export function VisitorsPage() {
  const localities = useSettingValue<string[]>('lists.localities');
  const referrals = useSettingValue<string[]>('lists.referral');
  const navigate = useNavigate();
  const { tasks, metaByTaskId, logAttempt } = useVisitors();
  const { role } = useAuthRole();

  const [tab, setTab] = useState<VisitorTab>('all');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('All branches');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [heardFilter, setHeardFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [localityFilter, setLocalityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const kpis = useMemo(() => {
    const firstTime = tasks.filter((t) => (metaByTaskId[t.id]?.visitCount ?? 1) === 1).length;
    const returning = tasks.filter((t) => (metaByTaskId[t.id]?.visitCount ?? 1) === 2).length;
    const regular = tasks.filter((t) => t.stage === 'regular' || t.stage === 'nmc').length;
    const overdue = tasks.filter((t) => t.isOverdue && t.column !== 'closed').length;
    return { firstTime, returning, regular, overdue };
  }, [tasks, metaByTaskId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const meta = metaByTaskId[t.id];
      if (tab === 'new_week' && (meta?.visitCount ?? 1) > 1) return false;
      if (tab === 'regular' && t.stage !== 'regular' && t.stage !== 'nmc') return false;
      if (tab === 'unassigned' && t.assignedTo && t.assignedTo !== 'Unassigned') return false;

      if (branchFilter !== 'All branches' && t.branch !== branchFilter) return false;
      if (serviceFilter !== 'all' && meta?.serviceAttended !== serviceFilter) return false;
      if (heardFilter !== 'all' && meta?.howHeard !== heardFilter) return false;
      if (ownerFilter !== 'all' && t.assignedTo !== ownerFilter) return false;
      if (localityFilter !== 'all' && t.locality !== localityFilter) return false;
      if (statusFilter === 'overdue' && !(t.isOverdue && t.column !== 'closed')) return false;
      if (statusFilter === 'open' && t.column === 'closed') return false;
      if (statusFilter === 'closed' && t.column !== 'closed') return false;

      if (q) {
        const hit =
          t.name.toLowerCase().includes(q) ||
          t.phone.toLowerCase().includes(q) ||
          t.locality.toLowerCase().includes(q) ||
          t.branch.toLowerCase().includes(q) ||
          t.assignedTo.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [tasks, metaByTaskId, tab, search, branchFilter, serviceFilter, heardFilter, ownerFilter, localityFilter, statusFilter]);

  const tabCounts = useMemo(
    () => ({
      all: tasks.length,
      new_week: tasks.filter((t) => (metaByTaskId[t.id]?.visitCount ?? 1) === 1).length,
      regular: tasks.filter((t) => t.stage === 'regular' || t.stage === 'nmc').length,
      unassigned: tasks.filter((t) => !t.assignedTo || t.assignedTo === 'Unassigned').length,
    }),
    [tasks, metaByTaskId],
  );

  return (
    <div className="space-y-6 pb-10">
      <VisitorsHeroCard overlapBelow />

      {/* 4 KPI cards, overlapping the hero band */}
      <section className="gf-metric-row grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        <div className="gf-card gf-card-float flex items-center gap-3.5 p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E]">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
              {kpis.firstTime}
            </p>
            <p className="mt-1 text-[12px] font-semibold text-[#8A919A]">First time</p>
          </div>
        </div>

        <div className="gf-card gf-card-float flex items-center gap-3.5 p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#F0A23B]/15 text-[#945B12]">
            <Repeat className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
              {kpis.returning}
            </p>
            <p className="mt-1 text-[12px] font-semibold text-[#8A919A]">Returning</p>
          </div>
        </div>

        <div className="gf-card gf-card-float flex items-center gap-3.5 p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#F1F8E0] text-[#3F5D0A]">
            <UserCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
              {kpis.regular}
            </p>
            <p className="mt-1 text-[12px] font-semibold text-[#8A919A]">Converted regular</p>
          </div>
        </div>

        <div className="gf-card gf-card-float flex items-center gap-3.5 p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#E5534B]/12 text-[#A42E27]">
            <AlertCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#A42E27]">
              {kpis.overdue}
            </p>
            <p className="mt-1 text-[12px] font-semibold text-[#8A919A]">Follow ups overdue</p>
          </div>
        </div>
      </section>

      {/* Tabs + Search + Filter pills */}
      <section className="gf-card space-y-4 p-5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All visitors'],
                ['new_week', 'New this week'],
                ['regular', 'Regular visitors'],
                ['unassigned', 'Unassigned'],
              ] as [VisitorTab, string][]
            ).map(([id, label]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                    active
                      ? 'bg-[#1B2A4E] text-white'
                      : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] tabular-nums ${
                      active ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-white text-[#5C636B]'
                    }`}
                  >
                    {tabCounts[id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-[290px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, area..."
              className={`${inputBaseClasses} pl-10`}
            />
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <select
            aria-label="Filter by branch"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="gf-input min-h-[38px] py-1.5 text-[12.5px] font-semibold"
          >
            {ASSIM_BRANCHES.map((b) => (
              <option key={b} value={b}>
                {b === 'All branches' ? 'All branches' : b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by service"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="gf-input min-h-[38px] py-1.5 text-[12.5px] font-semibold"
          >
            <option value="all">All services</option>
            {SERVICE_QR_OPTIONS.map((s) => (
              <option key={s.id} value={s.label}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="gf-input min-h-[38px] py-1.5 text-[12.5px] font-semibold"
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="overdue">Overdue</option>
            <option value="closed">Closed</option>
          </select>

          <select
            aria-label="Filter by assigned Outreach"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="gf-input min-h-[38px] py-1.5 text-[12.5px] font-semibold"
          >
            <option value="all">All outreach</option>
            {OUTREACH_TEAM.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by how heard"
            value={heardFilter}
            onChange={(e) => setHeardFilter(e.target.value)}
            className="gf-input min-h-[38px] py-1.5 text-[12.5px] font-semibold"
          >
            <option value="all">How heard</option>
            {referrals.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by locality"
            value={localityFilter}
            onChange={(e) => setLocalityFilter(e.target.value)}
            className="gf-input min-h-[38px] py-1.5 text-[12.5px] font-semibold"
          >
            <option value="all">All localities</option>
            {localities.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Visitor Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No visitors match"
          description="Adjust your filters or register a new visitor."
          action={
            <button
              type="button"
              onClick={() => navigate('/visitors/register')}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Register visitor
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((task) => (
            <VisitorCard
              key={task.id}
              task={task}
              meta={metaByTaskId[task.id]}
              onOpen={() => navigate(`/visitors/${task.id}`)}
              onContact={(method) => {
                if (task.column !== 'closed' && task.attempts.length < 3) {
                  logAttempt(
                    task.id,
                    { method, outcome: 'Reached', note: `${method} tapped from Visitors list.` },
                    role.personaName,
                  );
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

type VisitorMeta = ReturnType<typeof useVisitors>['metaByTaskId'][string];

interface StageTheme {
  label: string;
  cover: string;
  /** Text and icons on the cover. */
  ink: string;
  /** Glass badges and buttons on the cover. */
  glass: string;
  view: string;
}

/** Cover colour follows the visitor's stage: lemon first time, blue regular, navy in New Members Class. */
function stageTheme(stage: FollowUpTask['stage']): StageTheme {
  if (stage === 'nmc')
    return { label: 'New Members Class', cover: 'bg-[#1B2A4E]', ink: 'text-white', glass: 'bg-white/20 hover:bg-white/30', view: 'bg-[#A6CE39] text-[#1B2A4E] group-hover:bg-[#B6DC4A]' };
  if (stage === 'regular')
    return { label: 'Regular visitor', cover: 'bg-[#2B4373]', ink: 'text-white', glass: 'bg-white/20 hover:bg-white/30', view: 'bg-[#A6CE39] text-[#1B2A4E] group-hover:bg-[#B6DC4A]' };
  return { label: 'First time', cover: 'bg-[#A6CE39]', ink: 'text-[#1B2A4E]', glass: 'bg-white/35 hover:bg-white/50', view: 'bg-[#1B2A4E] text-white group-hover:bg-[#2B4373]' };
}

/** Same shape as the Directory cards: a cover in the stage colour, the visitor's initials on its edge, visits and follow up below. */
function VisitorCard({
  task,
  meta,
  onOpen,
  onContact,
}: {
  task: FollowUpTask;
  meta: VisitorMeta | undefined;
  onOpen: () => void;
  onContact: (method: 'Call' | 'WhatsApp') => void;
}) {
  const theme = stageTheme(task.stage);
  const visits = meta?.visitCount ?? 1;
  const isClosed = task.column === 'closed';
  const tries = Math.min(task.attempts.length, 3);
  return (
    <article
      tabIndex={0}
      aria-label={`${task.name}, open visitor`}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen()}
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-[#DDE0E6] bg-[#F5F7FB] shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_10px_24px_rgba(27,42,78,0.10)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#A6CE39] focus-visible:ring-offset-2"
    >
      <div className={`relative h-20 shrink-0 overflow-hidden ${theme.cover}`}>
        {task.isOverdue && !isClosed && <span className="absolute inset-x-0 top-0 h-[3px] bg-[#E5534B]" />}
        {coverSquares(task.id).map((sq, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="absolute transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:translate-x-1"
            style={{ left: `${sq.left}%`, top: sq.top }}
          >
            <span
              className="block rounded-[8px] bg-white"
              style={{ width: sq.size, height: sq.size, opacity: sq.opacity * 1.4, transform: `rotate(${sq.rotate}deg)` }}
            />
          </span>
        ))}
        <span className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${theme.glass} ${theme.ink}`}>
          {theme.label}
        </span>
        <div className="absolute right-2.5 top-2.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <a
            href={toTelHref(task.phone)}
            onClick={() => onContact('Call')}
            aria-label={`Call ${task.name}`}
            title="Call"
            className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${theme.glass} ${theme.ink}`}
          >
            <Phone className="h-3.5 w-3.5" />
          </a>
          <a
            href={toWhatsAppHref(task.phone)}
            target="_blank"
            rel="noreferrer"
            onClick={() => onContact('WhatsApp')}
            aria-label={`WhatsApp ${task.name}`}
            title="WhatsApp"
            className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${theme.glass} ${theme.ink}`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <span className="absolute left-4 top-[50px] flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#EAF4CC] text-[19px] font-bold text-[#3F5D0A] ring-[3px] ring-white shadow-[0_4px_12px_rgba(27,42,78,0.16)]">
        {task.initials}
      </span>

      <div className="flex flex-1 flex-col px-4 pb-3.5 pt-10">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-bold leading-tight text-[#1B2A4E]">{task.name}</h3>
            <p className="mt-0.5 truncate text-[12px] font-medium text-[#5C636B]">
              {task.branch} · {task.locality}
            </p>
          </div>
          <span className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-[12px] font-bold transition-colors ${theme.view}`}>
            View
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <StatusPill
            label={task.dueLabel}
            variant={isClosed ? 'active' : task.isOverdue ? 'danger' : 'warning'}
            className="px-2.5 py-[5px] text-[11px]"
          />
          {meta?.howHeard && (
            <span className="rounded-full border border-[#C9D2E0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2B4373]">
              {meta.howHeard}
            </span>
          )}
        </div>

        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E8EBF1] pt-3">
          <VisitorStat value={String(visits)} label={visits === 1 ? 'Visit' : 'Visits'} />
          <VisitorStat value={shortDate(meta?.firstVisitDate)} label="First visit" />
          <VisitorStat value={shortDate(meta?.lastVisitDate)} label="Last visit" />
        </dl>

        {/* Who is following up, and how many tries so far. */}
        <div className="mt-auto pt-3">
          <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E3E8F1] bg-white p-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8ECF5] text-[11px] font-bold text-[#1B2A4E]">
              {task.assignedInitials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#8A919A]">Follow up by</span>
              <span className="block truncate text-[12.5px] font-bold text-[#1B2A4E]">{task.assignedTo}</span>
            </span>
            <span className="shrink-0 text-right" title="Follow up tries, out of 3">
              <span className="block text-[14px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{tries}/3</span>
              <span className="block text-[10.5px] font-medium text-[#5C636B]">tries</span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** '20 Dec 2026' -> '20 Dec'. */
function shortDate(value?: string) {
  if (!value) return '—';
  const [d, m] = value.split(' ');
  return m ? `${Number(d)} ${m}` : value;
}

function VisitorStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <dt className="sr-only">{label}</dt>
      <dd className="truncate text-[14px] font-extrabold leading-tight tabular-nums text-[#1B2A4E]">{value}</dd>
      <dd aria-hidden="true" className="truncate text-[11px] font-medium text-[#5C636B]">{label}</dd>
    </div>
  );
}
