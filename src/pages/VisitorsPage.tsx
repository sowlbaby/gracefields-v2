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
      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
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
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 gf-no-scrollbar">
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
          {filtered.map((task) => {
            const meta = metaByTaskId[task.id];
            const visits = meta?.visitCount ?? 1;
            const isClosed = task.column === 'closed';
            return (
              <article
                key={task.id}
                onClick={() => navigate(`/visitors/${task.id}`)}
                className="gf-card gf-card-hover flex cursor-pointer flex-col justify-between gap-4 p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[13px] font-bold text-white">
                        {task.initials}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[15.5px] font-bold text-[#1B2A4E]">
                          {task.name}
                        </h3>
                        <p className="truncate text-[12px] text-[#8A919A]">
                          {task.branch} · {task.locality}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-[#F1F8E0] px-2.5 py-1 text-[11px] font-extrabold tabular-nums text-[#3F5D0A]">
                      Visit {visits}
                    </span>
                  </div>

                  {/* Chips row */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusPill
                      label={
                        task.stage === 'nmc'
                          ? 'NMC enrolled'
                          : task.stage === 'regular'
                            ? 'Regular visitor'
                            : 'First time'
                      }
                      variant={
                        task.stage === 'nmc'
                          ? 'active'
                          : task.stage === 'regular'
                            ? 'accent'
                            : 'info'
                      }
                    />
                    <StatusPill
                      label={task.dueLabel}
                      variant={
                        isClosed ? 'active' : task.isOverdue ? 'danger' : 'warning'
                      }
                    />
                    {meta?.howHeard && (
                      <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#2B4373]">
                        {meta.howHeard}
                      </span>
                    )}
                  </div>

                  {/* First / Last visit */}
                  <div className="grid grid-cols-2 gap-2 rounded-[14px] bg-[#F4F6FA] px-3.5 py-2.5 text-[11.5px]">
                    <div>
                      <p className="font-semibold text-[#8A919A]">First visit</p>
                      <p className="font-bold tabular-nums text-[#1B2A4E]">
                        {meta?.firstVisitDate ?? '—'}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#8A919A]">Last visit</p>
                      <p className="font-bold tabular-nums text-[#1B2A4E]">
                        {meta?.lastVisitDate ?? '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Footer: assigned Outreach + quick Call / WhatsApp */}
                <div
                  className="flex items-center justify-between border-t border-[#F2F4F8] pt-3.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8ECF5] text-[10px] font-bold text-[#1B2A4E]">
                      {task.assignedInitials}
                    </span>
                    <span className="truncate text-[12px] font-semibold text-[#363F48]">
                      {task.assignedTo}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={toTelHref(task.phone)}
                      onClick={() => {
                        if (!isClosed && task.attempts.length < 3) {
                          logAttempt(
                            task.id,
                            { method: 'Call', outcome: 'Reached', note: 'Call tapped from Visitors list.' },
                            role.personaName,
                          );
                        }
                      }}
                      aria-label={`Call ${task.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F4F8] text-[#1B2A4E] hover:bg-[#A6CE39]"
                    >
                      <Phone className="h-4 w-4" />
                    </a>
                    <a
                      href={toWhatsAppHref(task.phone)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        if (!isClosed && task.attempts.length < 3) {
                          logAttempt(
                            task.id,
                            { method: 'WhatsApp', outcome: 'Reached', note: 'WhatsApp tapped from Visitors list.' },
                            role.personaName,
                          );
                        }
                      }}
                      aria-label={`WhatsApp ${task.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F4F8] text-[#246E4C] hover:bg-[#3BA776]/20"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
