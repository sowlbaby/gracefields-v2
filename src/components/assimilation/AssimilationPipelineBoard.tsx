import { DragEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  GripVertical,
  LayoutGrid,
  List,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  ASSIM_BRANCHES,
  ASSIM_COHORTS,
  ASSIM_STAGES,
  ASSIM_STAGE_MAP,
  AssimPersonCard,
  AssimStageId,
} from '../../data/assimilationData';
import { Modal, ProgressRing, StatusPill, inputBaseClasses } from '../ui';
import { StageIconTile, StagePill } from './AssimilationPrimitives';
import { useSettings } from '../../context/SettingsContext';
import { TryDots } from '../visitors/visitorCards';
import { pathwayStages, scopeOfName } from '../../settings/processes';

interface AssimilationPipelineBoardProps {
  people: AssimPersonCard[];
  onMovePerson: (personId: string, nextStage: AssimStageId) => void;
  onRequestException: (personId: string, targetStage: AssimStageId, reason: string) => void;
  onSelectPerson?: (personId: string) => void;
  globalBranch: string;
  onlyStalled: boolean;
  onToggleStalled: (val: boolean) => void;
  defaultAssignee?: string;
  /** A stage chosen on the funnel: scrolled to and briefly highlighted. */
  focusStage?: AssimStageId | null;
  onFocused?: () => void;
}

export function AssimilationPipelineBoard({
  people,
  onMovePerson,
  onRequestException,
  onSelectPerson,
  globalBranch,
  onlyStalled,
  onToggleStalled,
  defaultAssignee = 'All',
  focusStage,
  onFocused,
}: AssimilationPipelineBoardProps) {
  const { state: settingsState } = useSettings();
  const liveStages = pathwayStages(settingsState, scopeOfName(globalBranch));
  const [flash, setFlash] = useState<AssimStageId | null>(null);
  useEffect(() => {
    if (!focusStage) return;
    setFlash(focusStage);
    document.querySelector(`[data-stage-col="${focusStage}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    onFocused?.();
  }, [focusStage, onFocused]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 1800);
    return () => window.clearTimeout(t);
  }, [flash]);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState(globalBranch);
  const [assigneeFilter, setAssigneeFilter] = useState(defaultAssignee);
  const [cohortFilter, setCohortFilter] = useState('All cohorts');
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [hoverStageId, setHoverStageId] = useState<AssimStageId | null>(null);

  // Rule violation exception modal state
  const [blockedMove, setBlockedMove] = useState<{
    person: AssimPersonCard;
    targetStage: AssimStageId;
  } | null>(null);
  const [exceptionReason, setExceptionReason] = useState('');

  const assignees = useMemo(() => {
    const names = Array.from(new Set(people.map((p) => p.assignedTo))).sort();
    return ['All', ...names];
  }, [people]);

  const effectiveBranch = globalBranch !== 'All branches' ? globalBranch : branchFilter;

  const filteredPeople = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people.filter((p) => {
      const stageCfg = ASSIM_STAGE_MAP[p.stage];
      const isStalled = p.daysInStage > (p.stallLimit ?? stageCfg.stallLimitDays);
      if (effectiveBranch !== 'All branches' && p.branch !== effectiveBranch) return false;
      if (assigneeFilter !== 'All' && p.assignedTo !== assigneeFilter) return false;
      if (cohortFilter !== 'All cohorts' && p.cohort !== cohortFilter) return false;
      if (onlyStalled && !isStalled) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.branch.toLowerCase().includes(q) ||
        p.assignedTo.toLowerCase().includes(q) ||
        p.locality.toLowerCase().includes(q)
      );
    });
  }, [people, effectiveBranch, assigneeFilter, cohortFilter, onlyStalled, search]);

  const stalledTotal = useMemo(
    () =>
      people.filter((p) => p.daysInStage > (p.stallLimit ?? ASSIM_STAGE_MAP[p.stage].stallLimitDays))
        .length,
    [people]
  );

  const attemptMove = (personId: string, targetStage: AssimStageId) => {
    const person = people.find((p) => p.id === personId);
    if (!person || person.stage === targetStage) return;

    const fromIdx = ASSIM_STAGES.findIndex((s) => s.id === person.stage);
    const toIdx = ASSIM_STAGES.findIndex((s) => s.id === targetStage);

    // Block forward jumps if missing requirement is present
    if (toIdx > fromIdx && person.missingRequirement) {
      setExceptionReason('');
      setBlockedMove({ person, targetStage });
      return;
    }

    onMovePerson(personId, targetStage);
  };

  return (
    <div className="space-y-5">
      {/* === Filters & View Switcher Toolbar === */}
      <div className="gf-card flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input
              type="search"
              placeholder="Search people..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="gf-input min-h-[40px] rounded-full py-1.5 pl-10 pr-4 text-[13px]"
            />
          </div>

          <select
            aria-label="Filter by branch"
            value={effectiveBranch}
            disabled={globalBranch !== 'All branches'}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="gf-input min-h-[40px] w-auto rounded-full py-1.5 pl-4 pr-9 text-xs font-bold"
          >
            {ASSIM_BRANCHES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assigned person"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="gf-input min-h-[40px] w-auto rounded-full py-1.5 pl-4 pr-9 text-xs font-bold"
          >
            {assignees.map((name) => (
              <option key={name} value={name}>
                {name === 'All' ? 'All owners' : name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by cohort"
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value)}
            className="gf-input min-h-[40px] w-auto rounded-full py-1.5 pl-4 pr-9 text-xs font-bold"
          >
            {ASSIM_COHORTS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onToggleStalled(!onlyStalled)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors ${
              onlyStalled
                ? 'bg-[#E5534B] text-white'
                : 'bg-[#E5534B]/10 text-[#B42318] hover:bg-[#E5534B]/18'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Stalled only ({stalledTotal})
          </button>
        </div>

        {/* Board / List segmented toggle */}
        <div className="inline-flex shrink-0 rounded-full bg-[#F2F4F8] p-1">
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
              viewMode === 'board'
                ? 'bg-[#1B2A4E] text-white'
                : 'text-[#5C636B] hover:text-[#1B2A4E]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
              viewMode === 'list'
                ? 'bg-[#1B2A4E] text-white'
                : 'text-[#5C636B] hover:text-[#1B2A4E]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
        </div>
      </div>

      {/* === Empty State === */}
      {filteredPeople.length === 0 ? (
        <div className="gf-card flex flex-col items-center justify-center py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E8ECF5] text-[#1B2A4E]">
            <Search className="h-6 w-6" />
          </span>
          <p className="mt-4 text-[16px] font-bold text-[#1B2A4E]">
            No matching people
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setBranchFilter('All branches');
              setAssigneeFilter('All');
              setCohortFilter('All cohorts');
              onToggleStalled(false);
            }}
            className="mt-4 rounded-full bg-[#A6CE39] px-5 py-2 text-[13px] font-bold text-[#1B2A4E]"
          >
            Reset filters
          </button>
        </div>
      ) : viewMode === 'board' ? (
        /* === Pipeline board, in the same style as the Visitors lead board: columns wrap, no sideways scroll === */
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ASSIM_STAGES.map((stage, stageIdx) => {
            const items = filteredPeople.filter((p) => p.stage === stage.id);
            const isDropHover = hoverStageId === stage.id;
            const next = ASSIM_STAGES[stageIdx + 1];
            return (
              <section
                key={stage.id}
                data-stage-col={stage.id}
                onDragOver={(e: DragEvent<HTMLElement>) => {
                  e.preventDefault();
                  setHoverStageId(stage.id);
                }}
                onDragLeave={() => setHoverStageId(null)}
                onDrop={() => {
                  if (draggedId) attemptMove(draggedId, stage.id);
                  setDraggedId(null);
                  setHoverStageId(null);
                }}
                className={`relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border p-2.5 pt-3.5 transition-all ${
                  isDropHover || flash === stage.id ? 'border-[#A6CE39] bg-[#F1F8E0] ring-2 ring-[#A6CE39]' : 'border-[#C9D2E0] bg-[#F5F7FB]'
                }`}
              >
                <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: stage.color }} />
                <div className="-mx-2.5 mb-2.5 flex items-center justify-between gap-2 border-b border-[#D6DCE8] px-4 pb-2.5">
                  <h3
                    className="flex min-w-0 items-center gap-2 text-[13px] font-bold text-[#1B2A4E]"
                    title={`Time limit ${liveStages[stageIdx].stallLimitDays} days`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stage.color }} />
                    <span className="truncate">{stage.label}</span>
                  </h3>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[#1B2A4E] ring-1 ring-[#E3E8F1]">
                    {items.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {items.length === 0 ? (
                    <div className="rounded-[14px] border border-dashed border-[#CBD4E4] py-6 text-center text-[11.5px] font-semibold text-[#8A919A]">
                      Drop here
                    </div>
                  ) : (
                    items.map((person) => {
                      const isStalled = person.daysInStage > (person.stallLimit ?? stage.stallLimitDays);
                      const total = Math.max(1, person.progressTotal);
                      return (
                        <article
                          key={person.id}
                          draggable
                          onDragStart={() => setDraggedId(person.id)}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setHoverStageId(null);
                          }}
                          onClick={() => onSelectPerson?.(person.id)}
                          className={`group cursor-grab rounded-[16px] border border-[#D3DAE6] bg-white p-3 shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(27,42,78,0.10)] active:cursor-grabbing ${
                            draggedId === person.id ? 'opacity-45' : ''
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF4CC] text-[10.5px] font-bold text-[#3F5D0A]">
                              {person.initials}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-bold leading-tight text-[#1B2A4E]">{person.name}</p>
                              <p className="mt-0.5 truncate text-[11px] text-[#5C636B]">
                                {person.progressLabel} · {person.branch}
                              </p>
                            </div>
                            <GripVertical className="h-4 w-4 shrink-0 text-[#CBD4E4] transition-colors group-hover:text-[#8A919A]" aria-hidden="true" />
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${
                                isStalled ? 'bg-[#E5534B] text-white' : 'bg-[#F2F4F8] text-[#2B4373]'
                              }`}
                            >
                              {isStalled ? `Stalled ${person.daysInStage}d` : `${person.daysInStage}d in stage`}
                            </span>
                            {person.exceptionRequested && (
                              <span className="rounded-full bg-[#F0A23B]/18 px-2 py-0.5 text-[10.5px] font-bold text-[#9A5B06]">Exception</span>
                            )}
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#DDE3EC] pt-2.5" onClick={(e) => e.stopPropagation()}>
                            <span title={person.progressLabel}>
                              <TryDots done={Math.min(person.progressDone, total)} of={total} />
                            </span>
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className="flex min-w-0 items-center gap-1.5 rounded-full bg-[#F5F7FB] py-0.5 pl-0.5 pr-2 ring-1 ring-[#E3E8F1]"
                                title={`Owner: ${person.assignedTo}`}
                              >
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[8.5px] font-bold text-white">
                                  {person.assignedInitials}
                                </span>
                                <span className="max-w-[90px] truncate text-[11px] font-bold text-[#1B2A4E]">{person.assignedTo}</span>
                              </span>
                              {next && (
                                <button
                                  type="button"
                                  aria-label={`Move ${person.name} to ${next.label}`}
                                  title={`Move to ${next.label}`}
                                  onClick={() => attemptMove(person.id, next.id)}
                                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
                            </span>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* === List View === */
        <section className="gf-card overflow-x-auto p-6">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                <th className="pb-3 font-semibold">Person</th>
                <th className="pb-3 font-semibold">Stage</th>
                <th className="pb-3 font-semibold">Progress</th>
                <th className="pb-3 font-semibold">Owner</th>
                <th className="pb-3 text-right font-semibold">Days</th>
                <th className="pb-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6DCE8]">
              {filteredPeople.map((person) => {
                const idx = ASSIM_STAGES.findIndex((s) => s.id === person.stage);
                const stageCfg = ASSIM_STAGE_MAP[person.stage];
                const isStalled = person.daysInStage > (person.stallLimit ?? stageCfg.stallLimitDays);
                return (
                  <tr key={person.id} className="hover:bg-[#F8F9FC]">
                    <td className="py-3.5">
                      <button
                        type="button"
                        onClick={() => onSelectPerson?.(person.id)}
                        className="flex items-center gap-2.5 text-left group"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-bold text-white">
                          {person.initials}
                        </span>
                        <div>
                          <p className="font-bold text-[#1B2A4E] group-hover:text-[#2B4373] group-hover:underline">
                            {person.name}
                          </p>
                          <p className="text-[11px] text-[#8A919A]">
                            {person.branch} · {person.locality}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="py-3.5">
                      <StagePill stageId={person.stage} />
                    </td>
                    <td className="py-3.5">
                      <span className="rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[11.5px] font-bold text-[#2B4373]">
                        {person.progressLabel}
                      </span>
                    </td>
                    <td className="py-3.5 text-[#363F48]">
                      {person.assignedTo}
                    </td>
                    <td className="py-3.5 text-right">
                      {isStalled ? (
                        <StatusPill
                          label={`Stalled ${person.daysInStage}d`}
                          variant="danger"
                        />
                      ) : (
                        <span className="font-semibold tabular-nums text-[#5C636B]">
                          {person.daysInStage}d
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 text-right">
                      {idx < ASSIM_STAGES.length - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            attemptMove(person.id, ASSIM_STAGES[idx + 1].id)
                          }
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#A6CE39] px-3.5 text-[11.5px] font-bold text-[#1B2A4E]"
                        >
                          Move
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ) : (
                        <StatusPill label="Complete" variant="active" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* === Missing Requirement / Exception Modal === */}
      <Modal
        open={Boolean(blockedMove)}
        onClose={() => setBlockedMove(null)}
        eyebrow="Completion Rule"
        title="Missing requirement"
        icon={<ShieldAlert className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setBlockedMove(null)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Keep in stage
            </button>
            <button
              type="button"
              disabled={exceptionReason.trim().length < 3}
              onClick={() => {
                if (blockedMove) {
                  onRequestException(
                    blockedMove.person.id,
                    blockedMove.targetStage,
                    exceptionReason.trim()
                  );
                }
                setBlockedMove(null);
              }}
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] disabled:opacity-45"
            >
              Request exception
            </button>
          </>
        }
      >
        {blockedMove && (
          <div className="space-y-4">
            <div className="rounded-[14px] bg-[#E5534B]/10 p-4">
              <p className="text-[13.5px] font-bold text-[#8E1C16]">
                {blockedMove.person.name} cannot move to{' '}
                {ASSIM_STAGE_MAP[blockedMove.targetStage].label} yet.
              </p>
              <p className="mt-1 text-[12.5px] text-[#8E1C16]/90">
                Missing: {blockedMove.person.missingRequirement}
              </p>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="exc-reason"
                className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#2B4373]"
              >
                Exception reason (General Overseer review)
              </label>
              <textarea
                id="exc-reason"
                placeholder="e.g. Returning former member verified by Branch Pastor..."
                value={exceptionReason}
                onChange={(e) => setExceptionReason(e.target.value)}
                className={inputBaseClasses}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
