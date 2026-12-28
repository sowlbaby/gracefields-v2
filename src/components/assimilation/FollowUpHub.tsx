import { DragEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  GripVertical,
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
import { FollowUpTaskDetailModal } from './FollowUpTaskDetailModal';
import { useSettings } from '../../context/SettingsContext';
import {
  CardAvatar,
  CardCover,
  TryDots,
  ViewToggle,
  cardShell,
  glassBadge,
  stageTheme,
  useViewMode,
} from '../visitors/visitorCards';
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
  const [listMode, setListMode] = useViewMode('follow-ups');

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

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[#2B4373]">
            <span className="h-2 w-2 rounded-full bg-[#A6CE39]" />
            Fish Model · 3 attempts within 72h SLA
            <InfoTooltip text="Tasks escalate automatically from Assignee to Team lead, then Resident Pastor when overdue." />
          </div>
          {view === 'my' && <ViewToggle mode={listMode} onChange={setListMode} label="Task view" />}
        </div>
      </div>

      {view === 'my' ? (
        listMode === 'list' ? (
          <TaskList
            tasks={visibleTasks}
            attemptsFor={attemptsFor}
            onOpen={(t) => setActiveTaskId(t.id)}
            onQuick={quickAutoLog}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                attempts={attemptsFor(task)}
                onOpen={() => setActiveTaskId(task.id)}
                onOpenPerson={onOpenPerson ? () => onOpenPerson(task.personId) : undefined}
                onQuick={(m) => quickAutoLog(task, m)}
              />
            ))}
          </div>
        )
      ) : (
        /* === OUTREACH LEAD BOARD === */
        <div className="space-y-4">
          {/* Drop a card on a person to hand it to them. */}
          <div className="flex flex-wrap items-center gap-2 rounded-[20px] border border-[#DDE0E6] bg-white p-3.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#5C636B]">
              <UserCheck className="h-4 w-4 text-[#5E8A12]" />
              Drag a card onto a person to reassign
            </span>
            {OUTREACH_TEAM.map((member) => {
              const count = visibleTasks.filter((t) => t.assignedTo === member.name && t.column !== 'closed').length;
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
                    if (draggedTaskId) onReassignTask(draggedTaskId, member.name, member.initials);
                    setDraggedTaskId(null);
                    setHoverMember(null);
                  }}
                  className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-[12px] font-bold transition-all ${
                    isHover ? 'bg-[#A6CE39] text-[#1B2A4E] ring-2 ring-[#1B2A4E]' : 'bg-[#F5F7FB] text-[#1B2A4E] ring-1 ring-[#E3E8F1]'
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B2A4E] text-[9.5px] font-bold text-white">{member.initials}</span>
                  {member.name}
                  <span className="text-[11px] font-extrabold tabular-nums text-[#8A919A]">{count}</span>
                </div>
              );
            })}
          </div>

          {/* Columns wrap onto new rows instead of scrolling sideways. */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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
                  className={`relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border p-2.5 pt-3.5 transition-all ${
                    isDropHover ? 'border-[#A6CE39] bg-[#F1F8E0] ring-2 ring-[#A6CE39]' : 'border-[#C9D2E0] bg-[#F5F7FB]'
                  }`}
                >
                  <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: col.color }} />
                  <div className="-mx-2.5 mb-2.5 flex items-center justify-between gap-2 border-b border-[#D6DCE8] px-4 pb-2.5">
                    <h3 className="flex items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col.color }} />
                      {col.label}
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
                      items.map((task) => (
                        <BoardCard
                          key={task.id}
                          task={task}
                          attempts={attemptsFor(task)}
                          dragging={draggedTaskId === task.id}
                          onDragStart={() => setDraggedTaskId(task.id)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setHoverCol(null);
                            setHoverMember(null);
                          }}
                          onOpen={() => setActiveTaskId(task.id)}
                          onReassign={(name, initials) => onReassignTask(task.id, name, initials)}
                        />
                      ))
                    )}
                  </div>
                </section>
              );
            })}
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

function dueChip(task: FollowUpTask) {
  if (task.column === 'closed') return 'bg-[#3BA776] text-white';
  if (task.isOverdue) return 'bg-[#E5534B] text-white';
  return '';
}

function EscalationChip({ task, small }: { task: FollowUpTask; small?: boolean }) {
  const esc = ESCALATION_META[task.escalation];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-bold ${small ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11px]'} ${esc.bg} ${esc.text}`}>
      {task.escalation === 'resident-pastor' && <ShieldAlert className="h-3 w-3" />}
      {task.escalationLabel ?? esc.label}
    </span>
  );
}

/** My tasks: the same card shape as Visitors, with tries and the two quick contact buttons. */
function TaskCard({
  task,
  attempts,
  onOpen,
  onOpenPerson,
  onQuick,
}: {
  task: FollowUpTask;
  attempts: number;
  onOpen: () => void;
  onOpenPerson?: () => void;
  onQuick: (m: FollowUpMethod) => void;
}) {
  const theme = stageTheme(task.stage);
  const isClosed = task.column === 'closed';
  const done = Math.min(task.attempts.length, attempts);
  return (
    <article className={cardShell}>
      <CardCover
        id={task.id}
        theme={theme}
        alert={task.isOverdue && !isClosed}
        left={<span className={glassBadge(theme)}>{theme.label}</span>}
        right={
          <span className={dueChip(task) ? `inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${dueChip(task)}` : glassBadge(theme)}>
            <Clock className="h-3 w-3" aria-hidden="true" />
            {task.dueLabel}
          </span>
        }
      />
      <CardAvatar initials={task.initials} />

      <div className="flex flex-1 flex-col px-4 pb-3.5 pt-10">
        <div className="flex items-start justify-between gap-3">
          <button type="button" onClick={onOpenPerson ?? onOpen} className="min-w-0 text-left">
            <h3 className="truncate text-[15px] font-bold leading-tight text-[#1B2A4E] hover:underline">{task.name}</h3>
            <p className="mt-0.5 truncate text-[12px] font-medium text-[#5C636B]">
              {task.branch} · {task.locality}
            </p>
          </button>
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Details for ${task.name}`}
            className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3.5 text-[12px] font-bold transition-colors ${theme.view}`}
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <EscalationChip task={task} />
          {task.homecellHandedOff && <StatusPill label="Homecell" variant="accent" className="px-2.5 py-[5px] text-[11px]" />}
          {task.closedOutcome && <StatusPill label={task.closedOutcome} variant="active" className="px-2.5 py-[5px] text-[11px]" />}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#E8EBF1] pt-3">
          <span className="text-[11px] font-medium text-[#5C636B]">Tries</span>
          <span className="flex items-center gap-2">
            <TryDots done={done} of={attempts} />
            <span className="text-[12.5px] font-extrabold tabular-nums text-[#1B2A4E]">
              {done} of {attempts}
            </span>
          </span>
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
          <button
            type="button"
            disabled={isClosed}
            onClick={() => onQuick('Call')}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#1B2A4E] text-[12.5px] font-bold text-white transition-colors hover:bg-[#2B4373] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Phone className="h-4 w-4" />
            Call
          </button>
          <button
            type="button"
            disabled={isClosed}
            onClick={() => onQuick('WhatsApp')}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#3BA776] text-[12.5px] font-bold text-white transition-colors hover:bg-[#2f8d62] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </button>
        </div>
      </div>
    </article>
  );
}

/** My tasks as rows. On phones the table turns into stacked rows by itself (index.css). */
function TaskList({
  tasks,
  attemptsFor,
  onOpen,
  onQuick,
}: {
  tasks: FollowUpTask[];
  attemptsFor: (t: FollowUpTask) => number;
  onOpen: (t: FollowUpTask) => void;
  onQuick: (t: FollowUpTask, m: FollowUpMethod) => void;
}) {
  const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="overflow-x-auto rounded-[20px] border border-[#DDE0E6] bg-white">
      <table className="w-full text-left text-[12.5px]">
        <thead className="bg-[#F7F8FB] text-[11px] font-bold uppercase tracking-wide text-[#8A919A]">
          <tr>
            <th className="px-4 py-3">Visitor</th>
            <th className="px-3 py-3">Stage</th>
            <th className="px-3 py-3">Due</th>
            <th className="px-3 py-3">Tries</th>
            <th className="px-3 py-3">Escalation</th>
            <th className="px-3 py-3">By</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF1F5]">
          {tasks.map((task) => {
            const theme = stageTheme(task.stage);
            const of = attemptsFor(task);
            const isClosed = task.column === 'closed';
            return (
              <tr key={task.id} onClick={() => onOpen(task)} className="cursor-pointer transition-colors hover:bg-[#F7F8FB]">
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
                <td className="px-3 py-3">
                  <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${dueChip(task) || 'bg-[#F2F4F8] text-[#2B4373]'}`}>{task.dueLabel}</span>
                </td>
                <td className="px-3 py-3">
                  <span className="flex items-center gap-2">
                    <TryDots done={Math.min(task.attempts.length, of)} of={of} />
                    <span className="font-bold tabular-nums text-[#1B2A4E]">{Math.min(task.attempts.length, of)}/{of}</span>
                  </span>
                </td>
                <td className="px-3 py-3"><EscalationChip task={task} small /></td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#363F48]">{task.assignedTo}</td>
                <td className="px-4 py-3">
                  <span className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button type="button" disabled={isClosed} onClick={() => onQuick(task, 'Call')} aria-label={`Call ${task.name}`} title="Call" className={`${iconBtn} bg-[#1B2A4E] text-white hover:bg-[#2B4373]`}>
                      <Phone className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={isClosed} onClick={() => onQuick(task, 'WhatsApp')} aria-label={`WhatsApp ${task.name}`} title="WhatsApp" className={`${iconBtn} bg-[#3BA776] text-white hover:bg-[#2f8d62]`}>
                      <MessageCircle className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => onOpen(task)} aria-label={`Details for ${task.name}`} title="Details" className={`${iconBtn} bg-[#F2F4F8] text-[#1B2A4E] hover:bg-[#E8ECF5]`}>
                      <Eye className="h-3.5 w-3.5" />
                    </button>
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

/** A compact card on the lead board: who, when, how far, and who has it. */
function BoardCard({
  task,
  attempts,
  dragging,
  onDragStart,
  onDragEnd,
  onOpen,
  onReassign,
}: {
  task: FollowUpTask;
  attempts: number;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onOpen: () => void;
  onReassign: (name: string, initials: string) => void;
}) {
  const theme = stageTheme(task.stage);
  const done = Math.min(task.attempts.length, attempts);
  return (
    <article
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      className={`group cursor-grab rounded-[16px] border border-[#D3DAE6] bg-white p-3 shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(27,42,78,0.10)] active:cursor-grabbing ${
        dragging ? 'opacity-45' : ''
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF4CC] text-[10.5px] font-bold text-[#3F5D0A]">{task.initials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold leading-tight text-[#1B2A4E]">{task.name}</p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-[#5C636B]">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${theme.dot}`} />
            <span className="truncate">{theme.label} · {task.branch}</span>
          </p>
        </div>
        <GripVertical className="h-4 w-4 shrink-0 text-[#CBD4E4] transition-colors group-hover:text-[#8A919A]" aria-hidden="true" />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${dueChip(task) || 'bg-[#F2F4F8] text-[#2B4373]'}`}>{task.dueLabel}</span>
        {task.escalation !== 'assignee' && <EscalationChip task={task} small />}
        {task.closedOutcome && <span className="rounded-full bg-[#3BA776]/14 px-2 py-0.5 text-[10.5px] font-bold text-[#1F6B4A]">{task.closedOutcome}</span>}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#DDE3EC] pt-2.5" onClick={(e) => e.stopPropagation()}>
        <span className="flex items-center gap-1.5" title={`${done} of ${attempts} tries`}>
          <TryDots done={done} of={attempts} />
        </span>
        <label className="flex min-w-0 items-center gap-1.5 rounded-full bg-[#F5F7FB] py-0.5 pl-0.5 pr-1 ring-1 ring-[#E3E8F1]">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[8.5px] font-bold text-white">{task.assignedInitials}</span>
          <select
            aria-label={`Reassign ${task.name}`}
            value={task.assignedTo}
            onChange={(e) => {
              const m = OUTREACH_TEAM.find((o) => o.name === e.target.value);
              if (m) onReassign(m.name, m.initials);
            }}
            className="min-w-0 max-w-[110px] truncate bg-transparent text-[11px] font-bold text-[#1B2A4E] focus:outline-none"
          >
            {OUTREACH_TEAM.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </article>
  );
}
