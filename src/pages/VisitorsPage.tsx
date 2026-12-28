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
import {
  CardAvatar,
  CardCover,
  CardStat,
  PersonStrip,
  TryDots,
  ViewToggle,
  cardShell,
  glassBadge,
  glassIcon,
  shortDate,
  stageTheme,
  useViewMode,
} from '../components/visitors/visitorCards';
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
  const [viewMode, setViewMode] = useViewMode('visitors');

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

          <div className="flex w-full items-center gap-2 lg:w-auto">
          <div className="relative min-w-0 flex-1 lg:w-[290px] lg:flex-none">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, area..."
              className={`${inputBaseClasses} pl-10`}
            />
          </div>
          <ViewToggle mode={viewMode} onChange={setViewMode} label="Visitor view" />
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
        (() => {
          const rows: VisitorViewProps[] = filtered.map((task) => ({
            task,
            meta: metaByTaskId[task.id],
            onOpen: () => navigate(`/visitors/${task.id}`),
            onContact: (method) => {
              if (task.column !== 'closed' && task.attempts.length < 3) {
                logAttempt(task.id, { method, outcome: 'Reached', note: `${method} tapped from Visitors list.` }, role.personaName);
              }
            },
          }));
          return viewMode === 'list' ? (
            <VisitorList rows={rows} />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {rows.map((r) => (
                <VisitorCard key={r.task.id} {...r} />
              ))}
            </div>
          );
        })()
      )}
    </div>
  );
}


type VisitorMeta = ReturnType<typeof useVisitors>['metaByTaskId'][string];

interface VisitorViewProps {
  task: FollowUpTask;
  meta: VisitorMeta | undefined;
  onOpen: () => void;
  onContact: (method: 'Call' | 'WhatsApp') => void;
}

function dueVariant(task: FollowUpTask) {
  return task.column === 'closed' ? 'active' : task.isOverdue ? 'danger' : 'warning';
}

/** Same shape as the Directory cards: a cover in the stage colour, the visitor's initials on its edge, visits and follow up below. */
function VisitorCard({ task, meta, onOpen, onContact }: VisitorViewProps) {
  const theme = stageTheme(task.stage);
  const visits = meta?.visitCount ?? 1;
  return (
    <article
      tabIndex={0}
      aria-label={`${task.name}, open visitor`}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen()}
      className={`${cardShell} cursor-pointer`}
    >
      <CardCover
        id={task.id}
        theme={theme}
        alert={task.isOverdue && task.column !== 'closed'}
        left={<span className={glassBadge(theme)}>{theme.label}</span>}
        right={<ContactLinks task={task} onContact={onContact} className={glassIcon(theme)} />}
      />
      <CardAvatar initials={task.initials} />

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
          <StatusPill label={task.dueLabel} variant={dueVariant(task)} className="px-2.5 py-[5px] text-[11px]" />
          {meta?.howHeard && (
            <span className="rounded-full border border-[#C9D2E0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2B4373]">
              {meta.howHeard}
            </span>
          )}
        </div>

        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E8EBF1] pt-3">
          <CardStat value={String(visits)} label={visits === 1 ? 'Visit' : 'Visits'} />
          <CardStat value={shortDate(meta?.firstVisitDate)} label="First visit" />
          <CardStat value={shortDate(meta?.lastVisitDate)} label="Last visit" />
        </dl>

        <div className="mt-auto pt-3">
          <PersonStrip
            initials={task.assignedInitials}
            caption="Follow up by"
            name={task.assignedTo}
            figure={`${Math.min(task.attempts.length, 3)}/3`}
            figureLabel="tries"
            title="Follow up tries, out of 3"
          />
        </div>
      </div>
    </article>
  );
}

function ContactLinks({ task, onContact, className }: { task: FollowUpTask; onContact: VisitorViewProps['onContact']; className: string }) {
  return (
    <>
      <a href={toTelHref(task.phone)} onClick={(e) => { e.stopPropagation(); onContact('Call'); }} aria-label={`Call ${task.name}`} title="Call" className={className}>
        <Phone className="h-3.5 w-3.5" />
      </a>
      <a
        href={toWhatsAppHref(task.phone)}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => { e.stopPropagation(); onContact('WhatsApp'); }}
        aria-label={`WhatsApp ${task.name}`}
        title="WhatsApp"
        className={className}
      >
        <MessageCircle className="h-3.5 w-3.5" />
      </a>
    </>
  );
}

/** One row per visitor. On phones the table turns into stacked rows by itself (index.css). */
function VisitorList({ rows }: { rows: VisitorViewProps[] }) {
  return (
    <div className="overflow-x-auto rounded-[20px] border border-[#DDE0E6] bg-white">
      <table className="w-full text-left text-[12.5px]">
        <thead className="bg-[#F7F8FB] text-[11px] font-bold uppercase tracking-wide text-[#8A919A]">
          <tr>
            <th className="px-4 py-3">Visitor</th>
            <th className="px-3 py-3">Stage</th>
            <th className="px-3 py-3">Visits</th>
            <th className="px-3 py-3">Last visit</th>
            <th className="px-3 py-3">Follow up</th>
            <th className="px-3 py-3">By</th>
            <th className="px-3 py-3">Tries</th>
            <th className="px-4 py-3 text-right">Contact</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF1F5]">
          {rows.map(({ task, meta, onOpen, onContact }) => {
            const theme = stageTheme(task.stage);
            return (
              <tr key={task.id} onClick={onOpen} className="cursor-pointer transition-colors hover:bg-[#F7F8FB]">
                <td className="px-4 py-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF4CC] text-[11.5px] font-bold text-[#3F5D0A]">{task.initials}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-[#1B2A4E]">{task.name}</span>
                      <span className="block truncate text-[11.5px] text-[#8A919A]">{task.branch} · {task.locality}</span>
                    </span>
                  </span>
                </td>
                <td className="px-3 py-3">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-[#363F48]">
                    <span className={`h-2 w-2 rounded-full ${theme.dot}`} />
                    {theme.label}
                  </span>
                </td>
                <td className="px-3 py-3 font-bold tabular-nums text-[#1B2A4E]">{meta?.visitCount ?? 1}</td>
                <td className="whitespace-nowrap px-3 py-3 tabular-nums text-[#363F48]">{shortDate(meta?.lastVisitDate)}</td>
                <td className="px-3 py-3">
                  <StatusPill label={task.dueLabel} variant={dueVariant(task)} className="px-2.5 py-[5px] text-[11px]" />
                </td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#363F48]">{task.assignedTo}</td>
                <td className="px-3 py-3">
                  <TryDots done={Math.min(task.attempts.length, 3)} of={3} />
                </td>
                <td className="px-4 py-3">
                  <span className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <ContactLinks
                      task={task}
                      onContact={onContact}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F8] text-[#1B2A4E] transition-colors hover:bg-[#A6CE39]"
                    />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
