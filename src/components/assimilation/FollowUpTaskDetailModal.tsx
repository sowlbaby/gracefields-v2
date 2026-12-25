import { useState } from 'react';
import {
  CheckCircle2,
  Home,
  Lock,
  MessageCircle,
  Phone,
  Send,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ESCALATION_META,
  FOLLOW_UP_METHODS,
  FollowUpAttempt,
  FollowUpMethod,
  FollowUpOutcome,
  FollowUpTask,
  HOMECELL_BY_LOCALITY,
  canCloseTask,
} from '../../data/followUpData';
import { Modal, StatusPill, inputBaseClasses } from '../ui';
import { StagePill } from './AssimilationPrimitives';
import { useFollowUpRules, useOutcomeNames } from '../../settings/useProcessRules';

interface FollowUpTaskDetailModalProps {
  task: FollowUpTask | null;
  onClose: () => void;
  onLogAttempt: (taskId: string, attempt: Omit<FollowUpAttempt, 'slot' | 'date'>) => void;
  onCloseTask: (taskId: string) => void;
  onHandOffHomecell: (taskId: string, cellName: string, leader: string) => void;
}

const METHOD_ICON: Record<FollowUpMethod, typeof Phone> = {
  Call: Phone,
  WhatsApp: MessageCircle,
  'Home visit': Home,
  'In church': Users,
};

export function FollowUpTaskDetailModal({
  task,
  onClose,
  onLogAttempt,
  onCloseTask,
  onHandOffHomecell,
}: FollowUpTaskDetailModalProps) {
  const [method, setMethod] = useState<FollowUpMethod>('Call');
  const [outcome, setOutcome] = useState<FollowUpOutcome>('Reached');
  const [note, setNote] = useState('');
  const rules = useFollowUpRules(task?.branch);
  const outcomeNames = useOutcomeNames();

  if (!task) return null;

  const esc = ESCALATION_META[task.escalation];
  const closure = canCloseTask(task, rules);
  const nextSlot = task.attempts.length + 1;
  const isFull = task.attempts.length >= rules.attempts;
  const homecell =
    HOMECELL_BY_LOCALITY[task.locality] ?? HOMECELL_BY_LOCALITY.Ahodwo;

  const handleAddAttempt = () => {
    if (isFull || task.column === 'closed') return;
    onLogAttempt(task.id, {
      method,
      outcome,
      note: note.trim() || `${method} contact logged.`,
    });
    setNote('');
  };

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      eyebrow="Fish Model Follow-up"
      title={task.name}
      icon={<Phone className="h-5 w-5" />}
      size="lg"
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold">
            {closure.allowed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#3BA776]/14 px-3 py-1 text-[#1F6B4A]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {closure.reason}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A23B]/15 px-3 py-1 text-[#9A5B06]">
                <Lock className="h-3.5 w-3.5" />
                Closure rule locked
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Done
            </button>
            <button
              type="button"
              disabled={!closure.allowed || task.column === 'closed'}
              onClick={() => {
                onCloseTask(task.id);
                onClose();
              }}
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40"
            >
              {task.column === 'closed' ? 'Closed' : 'Close task'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Top meta bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[#F6F8FC] p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <StagePill stageId={task.stage} />
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${esc.bg} ${esc.text}`}
            >
              Level: {task.escalationLabel ?? esc.label}
            </span>
            <StatusPill
              label={task.dueLabel}
              variant={task.isOverdue ? 'danger' : task.column === 'closed' ? 'active' : 'info'}
            />
          </div>
          <span className="text-[12px] font-bold tabular-nums text-[#2B4373]">
            {task.phone} · {task.locality}
          </span>
        </div>

        {/* 3 Attempt Slots */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
              Contact attempts ({task.attempts.length} of {rules.attempts})
            </h4>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: rules.attempts }, (_, i) => i + 1).map((slot) => {
              const recorded = task.attempts.find((a) => a.slot === slot);
              if (recorded) {
                const Icon = METHOD_ICON[recorded.method];
                return (
                  <div
                    key={slot}
                    className="rounded-[16px] bg-[#F6F8FC] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-[#1B2A4E]">
                        Attempt {slot}
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#8A919A]">
                        {recorded.date}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#2B4373]">
                      <Icon className="h-3.5 w-3.5" />
                      {recorded.method}
                    </div>
                    <StatusPill
                      label={recorded.outcome}
                      variant={
                        recorded.outcome === 'Reached' ||
                        recorded.outcome === 'Interested in membership' ||
                        recorded.outcome === 'Enrolled'
                          ? 'active'
                          : recorded.outcome === 'Not reachable' ||
                              recorded.outcome === 'Wrong number'
                            ? 'danger'
                            : 'warning'
                      }
                    />
                    <p className="text-[11.5px] text-[#5C636B] leading-snug">
                      {recorded.note}
                    </p>
                  </div>
                );
              }

              return (
                <div
                  key={slot}
                  className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[#CBD4E4] bg-white p-4 text-center"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F8] text-[12px] font-bold text-[#8A919A]">
                    {slot}
                  </span>
                  <p className="mt-2 text-[12px] font-semibold text-[#8A919A]">
                    {slot === nextSlot && task.column !== 'closed'
                      ? 'Next slot'
                      : 'Open slot'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Log next attempt form */}
        {!isFull && task.column !== 'closed' && (
          <div className="space-y-3 rounded-[18px] bg-[#F6F8FC] p-4">
            <p className="text-[12.5px] font-bold text-[#1B2A4E]">
              Record attempt {nextSlot}
            </p>

            {/* Method chips */}
            <div className="flex flex-wrap gap-1.5">
              {FOLLOW_UP_METHODS.map((m) => {
                const Icon = METHOD_ICON[m];
                const active = method === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                      active
                        ? 'bg-[#1B2A4E] text-white'
                        : 'bg-white text-[#363F48] hover:bg-[#E8ECF5]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m}
                  </button>
                );
              })}
            </div>

            {/* Outcome chips */}
            <div className="flex flex-wrap gap-1.5">
              {outcomeNames.map((o) => {
                const active = outcome === o;
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOutcome(o)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[#A6CE39] text-[#1B2A4E]'
                        : 'bg-white text-[#5C636B] hover:bg-[#E8ECF5]'
                    }`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                placeholder="Short note..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={`${inputBaseClasses} flex-1 min-h-[40px] py-1.5 text-[13px]`}
              />
              <button
                type="button"
                onClick={handleAddAttempt}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1B2A4E] px-5 text-[12.5px] font-bold text-white hover:bg-[#2B4373]"
              >
                <Send className="h-3.5 w-3.5" />
                Log attempt
              </button>
            </div>
          </div>
        )}

        {/* Hand off to Homecell leader */}
        <div className="flex flex-col justify-between gap-3 rounded-[16px] bg-[#F1F8E0]/85 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#A6CE39] text-[#1B2A4E]">
              <Home className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#3F5D0A]">
                Homecell by locality ({task.locality})
              </p>
              <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                {homecell.cellName} · {homecell.leader}
              </p>
              <p className="text-[11.5px] font-semibold tabular-nums text-[#3F5D0A]">
                {homecell.phone}
              </p>
            </div>
          </div>

          {task.homecellHandedOff ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#3BA776]/18 px-3.5 py-2 text-[12px] font-bold text-[#1F6B4A]">
              <UserCheck className="h-4 w-4" />
              Handed off
            </span>
          ) : (
            <button
              type="button"
              onClick={() =>
                onHandOffHomecell(task.id, homecell.cellName, homecell.leader)
              }
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1B2A4E] px-4 text-[12px] font-bold text-white hover:bg-[#2B4373]"
            >
              Hand off
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
