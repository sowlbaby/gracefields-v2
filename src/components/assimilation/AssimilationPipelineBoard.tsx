import { DragEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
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
}: AssimilationPipelineBoardProps) {
  const { state: settingsState } = useSettings();
  const liveStages = pathwayStages(settingsState, scopeOfName(globalBranch));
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
        /* === Pipeline board: a stage strip, then columns that wrap (no sideways scroll) === */
        <div className="space-y-4">
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8" aria-label="Stages">
            {ASSIM_STAGES.map((stage) => {
              const items = filteredPeople.filter((p) => p.stage === stage.id);
              const stalled = items.filter((p) => p.daysInStage > (p.stallLimit ?? stage.stallLimitDays)).length;
              return (
                <li key={stage.id}>
                  <a
                    href={`#stage-${stage.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(`stage-${stage.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="relative flex items-center gap-2 overflow-hidden rounded-[14px] border border-[#E3E8F1] bg-white px-2.5 py-2 transition-colors hover:border-[#C9D2E0] hover:bg-[#F7F8FB]"
                  >
                    <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: stage.color }} />
                    <StageIconTile stageId={stage.id} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-bold text-[#1B2A4E]">{stage.shortLabel}</span>
                      <span className={`block text-[10.5px] font-semibold ${stalled ? 'text-[#B42318]' : 'text-[#8A919A]'}`}>
                        {stalled ? `${stalled} stalled` : 'On track'}
                      </span>
                    </span>
                    <span className="text-[16px] font-extrabold tabular-nums text-[#1B2A4E]">{items.length}</span>
                  </a>
                </li>
              );
            })}
          </ol>

          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {ASSIM_STAGES.map((stage, stageIdx) => {
              const items = filteredPeople.filter((p) => p.stage === stage.id);
              const isDropHover = hoverStageId === stage.id;
              const next = ASSIM_STAGES[stageIdx + 1];
              return (
                <section
                  key={stage.id}
                  id={`stage-${stage.id}`}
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
                  className={`relative flex min-w-0 scroll-mt-24 flex-col overflow-hidden rounded-[20px] border p-2.5 pt-3.5 transition-all ${
                    isDropHover ? 'border-[#A6CE39] bg-[#F1F8E0] ring-2 ring-[#A6CE39]' : 'border-[#DDE0E6] bg-[#F5F7FB]'
                  }`}
                >
                  <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: stage.color }} />
                  <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <StageIconTile stageId={stage.id} size="sm" />
                      <div className="min-w-0">
                        <h3 className="truncate text-[13px] font-bold leading-tight text-[#1B2A4E]">{stage.label}</h3>
                        <p className="text-[10.5px] font-medium text-[#8A919A]">Time limit {liveStages[stageIdx].stallLimitDays} days</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[#1B2A4E] ring-1 ring-[#E3E8F1]">
                      {items.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {items.length === 0 ? (
                      <div className="rounded-[14px] border border-dashed border-[#CBD4E4] py-5 text-center text-[11.5px] font-semibold text-[#8A919A]">
                        Drop someone here
                      </div>
                    ) : (
                      items.map((person) => {
                        const isStalled = person.daysInStage > (person.stallLimit ?? stage.stallLimitDays);
                        const pct = Math.round((person.progressDone / Math.max(1, person.progressTotal)) * 100);
                        return (
                          <article
                            key={person.id}
                            draggable
                            onDragStart={() => setDraggedId(person.id)}
                            onDragEnd={() => {
                              setDraggedId(null);
                              setHoverStageId(null);
                            }}
                            className={`group relative cursor-grab overflow-hidden rounded-[16px] border bg-white p-3 shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(27,42,78,0.10)] active:cursor-grabbing ${
                              isStalled ? 'border-[#F4C7C3]' : 'border-[#E3E8F1]'
                            } ${draggedId === person.id ? 'opacity-45' : ''}`}
                          >
                            {isStalled && <span className="absolute inset-y-0 left-0 w-[3px] bg-[#E5534B]" />}
                            <div className="flex items-start gap-2.5">
                              <button
                                type="button"
                                onClick={() => onSelectPerson?.(person.id)}
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF4CC] text-[10.5px] font-bold text-[#3F5D0A]">
                                  {person.initials}
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate text-[13px] font-bold leading-tight text-[#1B2A4E] group-hover:underline">{person.name}</span>
                                  <span className="mt-0.5 block truncate text-[11px] text-[#5C636B]">{person.branch}</span>
                                </span>
                              </button>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${
                                  isStalled ? 'bg-[#E5534B] text-white' : 'bg-[#F2F4F8] text-[#5C636B]'
                                }`}
                                title={isStalled ? 'Past the time limit for this stage' : 'Days in this stage'}
                              >
                                {isStalled ? `Stalled ${person.daysInStage}d` : `${person.daysInStage}d`}
                              </span>
                            </div>

                            {/* Progress in this stage */}
                            <div className="mt-2.5">
                              <div className="flex items-center justify-between text-[10.5px] font-semibold">
                                <span className="text-[#2B4373]">{person.progressLabel}</span>
                                <span className="tabular-nums text-[#8A919A]">{pct}%</span>
                              </div>
                              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EEF1F5]">
                                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: stage.color }} />
                              </div>
                            </div>

                            {(person.automationChip || person.exceptionRequested) && (
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                {person.automationChip && (
                                  <span className="inline-flex min-w-0 items-center gap-1 text-[10.5px] font-semibold text-[#2B4373]">
                                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#A6CE39]" />
                                    <span className="truncate">{person.automationChip}</span>
                                  </span>
                                )}
                                {person.exceptionRequested && (
                                  <span className="rounded-full bg-[#F0A23B]/18 px-2 py-0.5 text-[10px] font-bold text-[#9A5B06]">Exception asked</span>
                                )}
                              </div>
                            )}

                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#EEF1F5] pt-2.5">
                              <span className="flex min-w-0 items-center gap-1.5" title={`Owner: ${person.assignedTo}`}>
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[8.5px] font-bold text-white">
                                  {person.assignedInitials}
                                </span>
                                <span className="truncate text-[11px] font-semibold text-[#5C636B]">{person.assignedTo}</span>
                              </span>
                              {next && (
                                <button
                                  type="button"
                                  aria-label={`Move ${person.name} to ${next.label}`}
                                  title={`Move to ${next.label}`}
                                  onClick={() => attemptMove(person.id, next.id)}
                                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-[#A6CE39] pl-2.5 pr-2 text-[10.5px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
                                >
                                  {next.shortLabel}
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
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
