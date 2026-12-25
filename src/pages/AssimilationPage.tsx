import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  GitMerge,
  Kanban,
  LayoutDashboard,
  MapPin,
  PhoneCall,
  Route,
  Settings,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  ASSIM_BRANCHES,
  ASSIM_ROLES,
  ASSIM_STAGE_MAP,
  AssimPersonCard,
  AssimRoleId,
  AssimStageId,
  INITIAL_ASSIM_PEOPLE,
} from '../data/assimilationData';
import { AkwaabaSubmission, makeInitials } from '../data/akwaabaData';
import {
  FollowUpAttempt,
  FollowUpColumnId,
  FollowUpTask,
  INITIAL_FOLLOW_UP_TASKS,
} from '../data/followUpData';
import { AssimilationOverview } from '../components/assimilation/AssimilationOverview';
import { AssimilationPipelineBoard } from '../components/assimilation/AssimilationPipelineBoard';
import { StageIconTile } from '../components/assimilation/AssimilationPrimitives';
import { PersonJourneyView } from '../components/assimilation/PersonJourneyView';
import { AkwaabaHub } from '../components/assimilation/AkwaabaHub';
import { FollowUpHub } from '../components/assimilation/FollowUpHub';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import { Modal } from '../components/ui';
import { useSettings } from '../context/SettingsContext';
import { usePathway } from '../settings/useProcessRules';
import { completionRuleText, followUpRules, followUpTiming, isStalled, scopeOfName } from '../settings/processes';
import { getSetting } from '../settings/resolver';

type AssimTab = 'overview' | 'board' | 'journey' | 'akwaaba' | 'followup';
type AssimPeriod = 'month' | 'quarter' | 'year';

const PERIOD_OPTIONS: { id: AssimPeriod; label: string }[] = [
  { id: 'month', label: 'Month' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
];

export function AssimilationPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AssimTab>('overview');
  const [roleId, setRoleId] = useState<AssimRoleId>('general-overseer');
  const [branch, setBranch] = useState<string>('All branches');
  const [period, setPeriod] = useState<AssimPeriod>('quarter');
  const [people, setPeople] = useState<AssimPersonCard[]>(INITIAL_ASSIM_PEOPLE);
  const [followUpTasks, setFollowUpTasks] = useState<FollowUpTask[]>(
    INITIAL_FOLLOW_UP_TASKS
  );
  const [selectedPersonId, setSelectedPersonId] = useState<string>('p8');
  const [onlyStalled, setOnlyStalled] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { state: settingsState } = useSettings();
  // Stage owners, rules, time limits and next actions come from Settings > Assimilation pathway.
  const { stages, cards, details } = usePathway(people, branch);
  const timedTasks = useMemo(
    () => followUpTasks.map((t) => ({ ...t, ...followUpTiming(t, followUpRules(settingsState, scopeOfName(t.branch))) })),
    [followUpTasks, settingsState]
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeRole = useMemo(
    () => ASSIM_ROLES.find((r) => r.id === roleId) ?? ASSIM_ROLES[0],
    [roleId]
  );

  const pendingExceptionsCount = useMemo(
    () => people.filter((p) => p.exceptionRequested).length,
    [people]
  );

  const stalledCount = useMemo(
    () =>
      cards.filter((p) => {
        if (branch !== 'All branches' && p.branch !== branch) return false;
        return isStalled(p);
      }).length,
    [cards, branch]
  );

  const handleMovePerson = (personId: string, nextStage: AssimStageId) => {
    const person = people.find((p) => p.id === personId);
    if (!person) return;

    const stageCfg = ASSIM_STAGE_MAP[nextStage];
    const automationNote = details[nextStage].nextAction || 'Stage updated';
    const message = details[nextStage].message;

    setPeople((prev) =>
      prev.map((p) =>
        p.id === personId
          ? {
              ...p,
              stage: nextStage,
              daysInStage: 0,
              automationChip: automationNote,
            }
          : p
      )
    );
    setToast(`${person.name} moved to ${stageCfg.label}${message ? `. ${message} sent` : ''}`);
  };

  const handleRequestException = (
    personId: string,
    targetStage: AssimStageId,
    reason: string
  ) => {
    const person = people.find((p) => p.id === personId);
    if (!person) return;

    setPeople((prev) =>
      prev.map((p) =>
        p.id === personId
          ? {
              ...p,
              exceptionRequested: true,
              automationChip: `Exception: ${ASSIM_STAGE_MAP[targetStage].shortLabel}`,
            }
          : p
      )
    );
    setToast(
      `Exception sent for ${person.name} (${reason.slice(0, 32)}${reason.length > 32 ? '…' : ''})`
    );
  };

  const handleReviewStalled = () => {
    setOnlyStalled(true);
    setActiveTab('board');
  };

  const handleSelectPerson = (personId: string) => {
    setSelectedPersonId(personId);
    setActiveTab('journey');
  };

  const selectedPerson = useMemo(
    () => cards.find((p) => p.id === selectedPersonId) ?? cards[0],
    [cards, selectedPersonId]
  );

  const handleJourneyPrimaryAction = (
    person: AssimPersonCard,
    targetStage?: AssimStageId
  ) => {
    if (targetStage) {
      handleMovePerson(person.id, targetStage);
    } else {
      setToast(`${person.name} pathway complete · Certificate queued`);
    }
  };

  const applyAkwaabaSubmissions = (submissions: AkwaabaSubmission[]) => {
    setPeople((prev) => {
      const next = [...prev];
      submissions.forEach((sub, idx) => {
        if (sub.mode === 'returning' && sub.existingId) {
          const pos = next.findIndex((p) => p.id === sub.existingId);
          if (pos !== -1) {
            const existing = next[pos];
            const promoted =
              existing.stage === 'first' && sub.nextVisitCount >= 3;
            next[pos] = {
              ...existing,
              stage: promoted ? 'regular' : existing.stage,
              daysInStage: 0,
              progressDone: Math.min(3, sub.nextVisitCount),
              progressTotal: 3,
              progressLabel: `${Math.min(3, sub.nextVisitCount)}/3 visits`,
              automationChip: promoted
                ? 'Offer NMC'
                : `Visit ${sub.nextVisitCount} logged`,
              missingRequirement: promoted
                ? 'Not yet enrolled in NMC cohort'
                : sub.nextVisitCount >= 3
                  ? existing.missingRequirement
                  : `Needs ${3 - sub.nextVisitCount} more visit${3 - sub.nextVisitCount === 1 ? '' : 's'} within 8 weeks`,
            };
          }
        } else {
          const newCard: AssimPersonCard = {
            id: `ak-${Date.now()}-${idx}`,
            name: sub.name,
            initials: makeInitials(sub.name),
            branch: sub.branch,
            locality: sub.locality,
            phone: sub.phone,
            stage: 'first',
            daysInStage: 0,
            assignedTo: sub.assignedTo,
            assignedInitials: sub.assignedInitials,
            progressDone: 1,
            progressTotal: 3,
            progressLabel: '1/3 visits',
            automationChip: 'Welcome SMS sent',
            missingRequirement: 'Needs 2 more visits within 8 weeks',
          };
          next.unshift(newCard);
        }
      });
      return next;
    });
  };

  const handleAkwaabaSubmit = (sub: AkwaabaSubmission) => {
    applyAkwaabaSubmissions([sub]);
    setToast(
      sub.mode === 'returning'
        ? `${sub.name} · Visit ${sub.nextVisitCount} updated`
        : `${sub.name} registered · Welcome SMS sent`
    );
  };

  const handleAkwaabaBulkSave = (subs: AkwaabaSubmission[]) => {
    applyAkwaabaSubmissions(subs);
    const returningCount = subs.filter((s) => s.mode === 'returning').length;
    const newCount = subs.length - returningCount;
    setToast(
      `Saved ${newCount} new${returningCount > 0 ? ` · ${returningCount} returning updated` : ''}`
    );
  };

  const handleLogFollowUpAttempt = (
    taskId: string,
    attempt: Omit<FollowUpAttempt, 'slot' | 'date'>
  ) => {
    setFollowUpTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId || t.attempts.length >= 3) return t;
        const slot = (t.attempts.length + 1) as 1 | 2 | 3;
        return {
          ...t,
          column: t.column === 'new' ? 'contacted' : t.column === 'overdue' ? 'in-progress' : t.column,
          isOverdue: false,
          dueLabel: 'Logged today',
          attempts: [...t.attempts, { slot, date: '15 Dec', ...attempt }],
        };
      })
    );
    setToast(`${attempt.method} logged (${attempt.outcome})`);
  };

  const handleCloseFollowUpTask = (taskId: string) => {
    setFollowUpTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const closing = t.attempts[t.attempts.length - 1]?.outcome;
        return {
          ...t,
          column: 'closed',
          isOverdue: false,
          dueLabel: 'Closed',
          closedOutcome: closing,
        };
      })
    );
    setToast('Follow-up task closed');
  };

  const handleHandOffHomecell = (
    taskId: string,
    cellName: string,
    leader: string
  ) => {
    setFollowUpTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, homecellHandedOff: true } : t))
    );
    setToast(`Handed off to ${cellName} (${leader})`);
  };

  const handleMoveFollowUpColumn = (
    taskId: string,
    column: FollowUpColumnId
  ) => {
    setFollowUpTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              column,
              isOverdue: column === 'overdue',
              dueLabel: column === 'closed' ? 'Closed' : column === 'overdue' ? 'Overdue' : t.dueLabel,
            }
          : t
      )
    );
    setToast(`Task moved to ${column.replace('-', ' ')}`);
  };

  const handleReassignFollowUp = (
    taskId: string,
    memberName: string,
    initials: string
  ) => {
    setFollowUpTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, assignedTo: memberName, assignedInitials: initials }
          : t
      )
    );
    setToast(`Reassigned to ${memberName}`);
  };

  const overdueFollowUpsCount = useMemo(
    () =>
      timedTasks.filter((t) => t.isOverdue && t.column !== 'closed').length,
    [timedTasks]
  );

  const defaultAssignee =
    roleId === 'outreach-member' ? activeRole.persona : 'All';

  return (
    <div className="space-y-6">
      {/* === Hero Band === */}
      <section
        className={`gf-hero-gradient rounded-[28px] px-6 text-white sm:px-8 ${
          activeTab === 'overview' ? 'pt-7 pb-16' : 'py-7'
        }`}
      >
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          {/* Left: Icon, Title, Role context */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
                <GitMerge className="h-5 w-5" />
              </span>
              <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
                Assimilation
              </h2>
              <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/85">
                Sample data
              </span>
              <InfoTooltip text="Visitor-to-member pathway across all 8 stages with role preview and rule checks." />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-white/75">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold text-white">
                <UserCheck className="h-3.5 w-3.5 text-[#A6CE39]" />
                {activeRole.label}
              </span>
              <span className="text-white/60">·</span>
              <span className="font-medium text-white/80">
                {activeRole.persona} — {activeRole.focus}
              </span>
            </div>
          </div>

          {/* Right: Role Switcher, Branch, Period, Gear */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Role Switcher */}
            <label className="relative flex items-center">
              <span className="sr-only">Preview role</span>
              <select
                aria-label="Preview assimilation role"
                value={roleId}
                onChange={(e) => setRoleId(e.target.value as AssimRoleId)}
                className="gf-select-hero min-h-[40px] rounded-full border border-white/18 bg-white/12 pl-4 pr-9 text-[12.5px] font-bold text-white transition-colors hover:bg-white/18 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
              >
                {ASSIM_ROLES.map((r) => (
                  <option
                    key={r.id}
                    value={r.id}
                    className="bg-[#1B2A4E] text-white"
                  >
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Branch Selector Pill */}
            <label className="relative flex items-center">
              <span className="sr-only">Select branch</span>
              <MapPin className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#A6CE39]" />
              <select
                aria-label="Select branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="gf-select-hero min-h-[40px] rounded-full border border-white/18 bg-white/12 pl-9 pr-9 text-[12.5px] font-bold text-white transition-colors hover:bg-white/18 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
              >
                {ASSIM_BRANCHES.map((b) => (
                  <option
                    key={b}
                    value={b}
                    className="bg-[#1B2A4E] text-white"
                  >
                    {b}
                  </option>
                ))}
              </select>
            </label>

            {/* Period Toggle (Overview only) */}
            {activeTab === 'overview' && (
              <div className="inline-flex rounded-full bg-white/10 p-1">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPeriod(opt.id)}
                    className={`h-8 rounded-full px-3 text-[12px] font-bold transition-colors ${
                      period === opt.id
                        ? 'bg-[#A6CE39] text-[#1B2A4E]'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Pathway Settings Gear */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Pathway settings"
              title="Pathway settings"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/18 bg-white/12 text-white transition-colors hover:bg-white/20"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* === Tab Bar & Role Signal === */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                activeTab === 'overview'
                  ? 'bg-white text-[#1B2A4E]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                activeTab === 'board'
                  ? 'bg-white text-[#1B2A4E]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <Kanban className="h-4 w-4" />
              Pipeline board
              {stalledCount > 0 && (
                <span className="rounded-full bg-[#E5534B] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white tabular-nums">
                  {stalledCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('journey')}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                activeTab === 'journey'
                  ? 'bg-white text-[#1B2A4E]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <Route className="h-4 w-4" />
              Journey
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('akwaaba')}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                activeTab === 'akwaaba'
                  ? 'bg-white text-[#1B2A4E]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Akwaaba
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('followup')}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                activeTab === 'followup'
                  ? 'bg-white text-[#1B2A4E]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <PhoneCall className="h-4 w-4" />
              Follow up
              {overdueFollowUpsCount > 0 && (
                <span className="rounded-full bg-[#E5534B] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white tabular-nums">
                  {overdueFollowUpsCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeRole.canApproveExceptions && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#A6CE39]/18 px-3 py-1 text-[11.5px] font-bold text-[#D9F097]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Exceptions: {pendingExceptionsCount} pending
              </span>
            )}
            {roleId === 'outreach-member' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11.5px] font-semibold text-white">
                Filtered: My assigned
              </span>
            )}
          </div>
        </div>
      </section>

      {/* === Active Screen === */}
      {activeTab === 'overview' ? (
        <AssimilationOverview
          period={period}
          branch={branch}
          people={cards}
          onReviewStalled={handleReviewStalled}
          onSelectPerson={handleSelectPerson}
        />
      ) : activeTab === 'board' ? (
        <AssimilationPipelineBoard
          key={roleId}
          people={cards}
          onMovePerson={handleMovePerson}
          onRequestException={handleRequestException}
          onSelectPerson={handleSelectPerson}
          globalBranch={branch}
          onlyStalled={onlyStalled}
          onToggleStalled={setOnlyStalled}
          defaultAssignee={defaultAssignee}
        />
      ) : activeTab === 'journey' ? (
        selectedPerson && (
          <PersonJourneyView
            person={selectedPerson}
            allPeople={cards}
            onSelectPerson={setSelectedPersonId}
            onBack={() => setActiveTab('board')}
            onPrimaryAction={handleJourneyPrimaryAction}
          />
        )
      ) : activeTab === 'akwaaba' ? (
        <AkwaabaHub
          branch={branch}
          people={people}
          onSubmitVisitor={handleAkwaabaSubmit}
          onSaveBulk={handleAkwaabaBulkSave}
        />
      ) : (
        <FollowUpHub
          key={roleId}
          tasks={timedTasks}
          defaultView={roleId === 'outreach-lead' ? 'board' : 'my'}
          branch={branch}
          onLogAttempt={handleLogFollowUpAttempt}
          onCloseTask={handleCloseFollowUpTask}
          onHandOffHomecell={handleHandOffHomecell}
          onMoveColumn={handleMoveFollowUpColumn}
          onReassignTask={handleReassignFollowUp}
          onOpenPerson={handleSelectPerson}
        />
      )}

      {/* === Pathway Settings Quick Modal === */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        eyebrow="Assimilation"
        title="Pathway settings"
        icon={<Settings className="h-5 w-5" />}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                navigate('/settings/pathway');
              }}
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              Open full Settings
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Undecided rules strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: 'Regular visitor rule', value: completionRuleText(settingsState, 'first') },
              { label: 'Completion criteria', value: `${getSetting(settingsState, 'pathway.nmcPass').value}/7 NMC · ${getSetting(settingsState, 'pathway.threshingPass').value}/6 TF` },
              { label: 'Assignment rule', value: String(getSetting(settingsState, 'followUp.assignment', scopeOfName(branch)).value) },
            ].map((rule) => (
              <div
                key={rule.label}
                className="rounded-[14px] bg-[#F6F8FC] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                    {rule.label}
                  </span>
                </div>
                <p className="mt-1 text-[13px] font-bold text-[#1B2A4E]">
                  {rule.value}
                </p>
                <span className="mt-2 inline-flex rounded-full bg-[#F0A23B]/18 px-2 py-0.5 text-[10px] font-bold text-[#9A5B06]">
                  To confirm
                </span>
              </div>
            ))}
          </div>

          {/* 8 Stages list */}
          <div className="space-y-2">
            {stages.map((stage, idx) => (
              <div
                key={stage.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F6F8FC] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-5 text-center text-[11px] font-extrabold tabular-nums text-[#8A919A]">
                    {idx + 1}
                  </span>
                  <StageIconTile stageId={stage.id} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[13px] font-bold text-[#1B2A4E]">
                        {stage.label}
                      </p>
                      {stage.toConfirm && (
                        <span className="rounded-full bg-[#F0A23B]/18 px-2 py-0.5 text-[10px] font-bold text-[#9A5B06]">
                          To confirm
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-[#8A919A]">
                      {stage.owner} · {stage.completionRule}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#2B4373] shadow-sm">
                  Stall {stage.stallLimitDays}d
                </span>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* === Toast Confirmation === */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
