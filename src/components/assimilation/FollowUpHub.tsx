import { DragEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Kanban,
  ListChecks,
  MessageCircle,
  Phone,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  ESCALATION_META,
  FollowUpAttempt,
  FollowUpColumnId,
  FollowUpMethod,
  FollowUpTask,
  LEAD_BOARD_COLUMNS,
  OUTREACH_TEAM,
} from '../../data/followUpData';
import { InfoTooltip } from '../ui/InfoTooltip';
import { StatusPill } from '../ui';
import { StagePill } from './AssimilationPrimitives';
import { FollowUpTaskDetailModal } from './FollowUpTaskDetailModal';
import { useSettings } from '../../context/SettingsContext';
import { followUpRules, scopeOfName } from '../../settings/processes';

interface FollowUpHubProps {
  tasks: FollowUpTask[];
  defaultView?: 'my' | 'board';
  branch: string;
  onLogAttempt: (
    taskId: string,
    attempt: Omit<FollowUpAttempt, 'slot' | 'date'>
  ) => void;
  onCloseTask: (taskId: string) => void;
  onHandOffHomecell: (taskId: string, cellName: string, leader: string) => void;
  onMoveColumn: (taskId: string, column: FollowUpColumnId) => void;
  onReassignTask: (taskId: string, memberName: string, initials: string) => void;
  onOpenPerson?: (personId: string) => void;
}

export function FollowUpHub({
  tasks,
  defaultView = 'my',
  branch,
  onLogAttempt,
  onCloseTask,
  onHandOffHomecell,
  onMoveColumn,
  onReassignTask,
  onOpenPerson,
}: FollowUpHubProps) {
  const [view, setView] = useState<'my' | 'board'>(defaultView);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [hoverCol, setHoverCol] = useState<FollowUpColumnId | null>(null);
  const [hoverMember, setHoverMember] = useState<string | null>(null);

  const { state: settingsState } = useSettings();
  const attemptsFor = (t: FollowUpTask) => followUpRules(settingsState, scopeOfName(t.branch)).attempts;

  const visibleTasks = useMemo(
    () =>
      branch === 'All branches'
        ? tasks
        : tasks.filter((t) => t.branch === branch),
    [tasks, branch]
  );

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) ?? null,
    [tasks, activeTaskId]
  );

  const stats = useMemo(() => {
    const open = visibleTasks.filter((t) => t.column !== 'closed').length;
    const overdue = visibleTasks.filter((t) => t.isOverdue && t.column !== 'closed').length;
    const closed = visibleTasks.filter((t) => t.column === 'closed').length;
    const onTimePct =
      visibleTasks.length === 0
        ? 100
        : Math.round(((visibleTasks.length - overdue) / visibleTasks.length) * 100);
    return { open, overdue, closed, onTimePct };
  }, [visibleTasks]);

  const quickAutoLog = (task: FollowUpTask, method: FollowUpMethod) => {
    if (task.attempts.length >= attemptsFor(task) || task.column === 'closed') {
      setActiveTaskId(task.id);
      return;
    }
    onLogAttempt(task.id, {
      method,
      outcome: 'Reached',
      note: `Quick ${method} logged from task card.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Open tasks', value: stats.open, icon: ListChecks, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
          { label: 'Overdue', value: stats.overdue, icon: AlertCircle, tint: 'bg-[#E5534B]/12 text-[#B42318]' },
          { label: 'Closed', value: stats.closed, icon: CheckCircle2, tint: 'bg-[#3BA776]/14 text-[#1F6B4A]' },
          { label: 'On-time SLA', value: `${stats.onTimePct}%`, icon: Clock, tint: 'bg-[#F1F8E0] text-[#3F5D0A]' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="flex items-center gap-3.5 rounded-[20px] border border-[#D8E0EC] bg-white p-5 shadow-[0_6px_18px_rgba(27,42,78,0.08)]"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${k.tint}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                  {k.value}
                </p>
                <p className="mt-1 text-[12px] font-semibold text-[#8A919A]">
                  {k.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#D8E0EC] bg-white p-4 shadow-[0_6px_18px_rgba(27,42,78,0.07)]">
        <div className="inline-flex rounded-full bg-[#F2F4F8] p-1">
          <button
            type="button"
            onClick={() => setView('my')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
              view === 'my'
                ? 'bg-[#1B2A4E] text-white'
                : 'text-[#5C636B] hover:text-[#1B2A4E]'
            }`}
          >
            <ListChecks className="h-4 w-4" />
            My tasks
          </button>
          <button
            type="button"
            onClick={() => setView('board')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
              view === 'board'
                ? 'bg-[#1B2A4E] text-white'
                : 'text-[#5C636B] hover:text-[#1B2A4E]'
            }`}
          >
            <Kanban className="h-4 w-4" />
            Outreach lead board
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[#2B4373]">
          <span className="h-2 w-2 rounded-full bg-[#A6CE39]" />
          Fish Model · 3 attempts within 72h SLA
          <InfoTooltip text="Tasks escalate automatically from Assignee to Team lead, then Resident Pastor when overdue." />
        </div>
      </div>

      {view === 'my' ? (
        /* === MY TASKS GRID (mobile & desktop) === */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleTasks.map((task) => {
            const esc = ESCALATION_META[task.escalation];
            const isClosed = task.column === 'closed';
            return (
              <article
                key={task.id}
                className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#D8E0EC] bg-white p-5 shadow-[0_6px_20px_rgba(27,42,78,0.08)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#BFCADF] hover:shadow-[0_14px_30px_rgba(27,42,78,0.13)]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPerson ? onOpenPerson(task.personId) : setActiveTaskId(task.id)
                      }
                      className="flex min-w-0 items-center gap-3 text-left group"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[11.5px] font-bold text-white">
                        {task.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-bold text-[#1B2A4E] group-hover:underline">
                          {task.name}
                        </p>
                        <p className="truncate text-[11.5px] text-[#8A919A]">
                          {task.branch} · {task.locality}
                        </p>
                      </div>
                    </button>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold tabular-nums ${
                        isClosed
                          ? 'bg-[#3BA776]/14 text-[#1F6B4A]'
                          : task.isOverdue
                            ? 'bg-[#E5534B] text-white'
                            : 'bg-[#E8ECF5] text-[#2B4373]'
                      }`}
                    >
                      {task.dueLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <StagePill stageId={task.stage} />
                    <span className="rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
                      {task.attempts.length} of {attemptsFor(task)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold ${esc.bg} ${esc.text}`}
                    >
                      {task.escalation === 'resident-pastor' && (
                        <ShieldAlert className="h-3 w-3" />
                      )}
                      {task.escalationLabel ?? esc.label}
                    </span>
                    {task.homecellHandedOff && (
                      <StatusPill label="Homecell" variant="accent" />
                    )}
                  </div>
                </div>

                {/* Minimal icon-only Call, WhatsApp & Details actions */}
                <div className="flex items-center justify-between border-t border-[#E6EAF2] pt-3.5">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isClosed}
                      onClick={() => quickAutoLog(task, 'Call')}
                      aria-label={`Call ${task.name}`}
                      title="Call"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1B2A4E] text-white shadow-[0_4px_10px_rgba(27,42,78,0.22)] transition-colors hover:bg-[#2B4373] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Phone className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isClosed}
                      onClick={() => quickAutoLog(task, 'WhatsApp')}
                      aria-label={`WhatsApp ${task.name}`}
                      title="WhatsApp"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#3BA776] text-white shadow-[0_4px_10px_rgba(59,167,118,0.28)] transition-colors hover:bg-[#2f8d62] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTaskId(task.id)}
                    aria-label={`View details for ${task.name}`}
                    title="Details"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D8E0EC] bg-[#F2F4F8] text-[#1B2A4E] shadow-[0_2px_6px_rgba(27,42,78,0.06)] transition-colors hover:border-[#BFCADF] hover:bg-[#E8ECF5]"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* === OUTREACH LEAD BOARD === */
        <div className="space-y-4">
          {/* Drag-to-reassign team member drop bar */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-[20px] border border-[#D8E0EC] bg-white p-4 shadow-[0_6px_18px_rgba(27,42,78,0.07)]">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#8A919A]">
              <UserCheck className="h-4 w-4 text-[#A6CE39]" />
              Drop card to reassign
            </span>
            {OUTREACH_TEAM.map((member) => {
              const count = visibleTasks.filter(
                (t) => t.assignedTo === member.name && t.column !== 'closed'
              ).length;
              const isHover = hoverMember === member.name;
              return (
                <div
                  key={member.name}
                  onDragOver={(e: DragEvent<HTMLDivElement>) => {
                    e.preventDefault();
                    setHoverMember(member.name);
                  }}
                  onDragLeave={() => setHoverMember(null)}
                  onDrop={() => {
                    if (draggedTaskId) {
                      onReassignTask(draggedTaskId, member.name, member.initials);
                    }
                    setDraggedTaskId(null);
                    setHoverMember(null);
                  }}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-bold transition-all ${
                    isHover
                      ? 'border-[#1B2A4E] bg-[#A6CE39] text-[#1B2A4E] ring-2 ring-[#1B2A4E]'
                      : 'border-[#E3E8F2] bg-[#F2F4F8] text-[#1B2A4E]'
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B2A4E] text-[9.5px] font-bold text-white">
                    {member.initials}
                  </span>
                  {member.name}
                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-[#2B4373]">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 5 Columns */}
          <div className="pb-4 gf-scroll sm:overflow-x-auto">
            <div className="flex flex-col gap-4 sm:min-w-max sm:flex-row">
              {LEAD_BOARD_COLUMNS.map((col) => {
                const items = visibleTasks.filter((t) => t.column === col.id);
                const isDropHover = hoverCol === col.id;
                return (
                  <section
                    key={col.id}
                    onDragOver={(e: DragEvent<HTMLElement>) => {
                      e.preventDefault();
                      setHoverCol(col.id);
                    }}
                    onDragLeave={() => setHoverCol(null)}
                    onDrop={() => {
                      if (draggedTaskId) onMoveColumn(draggedTaskId, col.id);
                      setDraggedTaskId(null);
                      setHoverCol(null);
                    }}
                    className={`flex w-full flex-col rounded-[22px] border p-3 sm:w-[264px] sm:shrink-0 transition-all ${
                      isDropHover
                        ? 'border-[#A6CE39] bg-[#F1F8E0] ring-2 ring-[#A6CE39]'
                        : 'border-[#DCE3EF] bg-[#ECEFF5]/85 shadow-[inset_0_1px_2px_rgba(27,42,78,0.04)]'
                    }`}
                  >
                    <div
                      className="mb-3 h-1.5 w-full rounded-full"
                      style={{ backgroundColor: col.color }}
                    />
                    <div className="mb-3 flex items-center justify-between px-1">
                      <h3 className="text-[13.5px] font-bold text-[#1B2A4E]">
                        {col.label}
                      </h3>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[#1B2A4E] shadow-sm">
                        {items.length}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {items.length === 0 ? (
                        <div className="rounded-[16px] border border-dashed border-[#CBD4E4] py-8 text-center text-[11.5px] font-semibold text-[#8A919A]">
                          Drop here
                        </div>
                      ) : (
                        items.map((task) => {
                          const esc = ESCALATION_META[task.escalation];
                          return (
                            <article
                              key={task.id}
                              draggable
                              onDragStart={() => setDraggedTaskId(task.id)}
                              onDragEnd={() => {
                                setDraggedTaskId(null);
                                setHoverCol(null);
                                setHoverMember(null);
                              }}
                              onClick={() => setActiveTaskId(task.id)}
                              className={`cursor-grab space-y-2.5 rounded-[18px] border border-[#D8E0EC] bg-white p-4 shadow-[0_6px_16px_rgba(27,42,78,0.08)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#BFCADF] hover:shadow-[0_12px_26px_rgba(27,42,78,0.12)] active:cursor-grabbing ${
                                draggedTaskId === task.id ? 'opacity-45' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                                    {task.name}
                                  </p>
                                  <p className="truncate text-[11px] text-[#8A919A]">
                                    {task.branch} · {task.attempts.length}/{attemptsFor(task)}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    task.isOverdue && task.column !== 'closed'
                                      ? 'bg-[#E5534B] text-white'
                                      : 'bg-[#F2F4F8] text-[#5C636B]'
                                  }`}
                                >
                                  {task.dueLabel}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${esc.bg} ${esc.text}`}
                                >
                                  {task.escalationLabel ?? esc.label}
                                </span>
                                {task.closedOutcome && (
                                  <StatusPill
                                    label={task.closedOutcome}
                                    variant="active"
                                  />
                                )}
                              </div>

                              <div
                                className="flex items-center justify-between border-t border-[#E6EAF2] pt-2.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B2A4E] text-[9.5px] font-bold text-white">
                                  {task.assignedInitials}
                                </span>
                                <select
                                  aria-label={`Reassign ${task.name}`}
                                  value={task.assignedTo}
                                  onChange={(e) => {
                                    const m = OUTREACH_TEAM.find(
                                      (o) => o.name === e.target.value
                                    );
                                    if (m) {
                                      onReassignTask(task.id, m.name, m.initials);
                                    }
                                  }}
                                  className="rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[10.5px] font-bold text-[#1B2A4E] focus:outline-none"
                                >
                                  {OUTREACH_TEAM.map((m) => (
                                    <option key={m.name} value={m.name}>
                                      {m.name}
                                    </option>
                                  ))}
                                </select>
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
        </div>
      )}

      <FollowUpTaskDetailModal
        task={activeTask}
        onClose={() => setActiveTaskId(null)}
        onLogAttempt={onLogAttempt}
        onCloseTask={onCloseTask}
        onHandOffHomecell={onHandOffHomecell}
      />
    </div>
  );
}
