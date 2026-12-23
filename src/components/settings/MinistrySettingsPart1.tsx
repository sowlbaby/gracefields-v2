import { Dispatch, DragEvent, FormEvent, SetStateAction, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  GripVertical,
  Pencil,
  Plus,
  QrCode,
  X,
} from 'lucide-react';
import {
  AssimilationStage,
  PhaseESettingsState,
} from '../../data/ministrySettingsData';
import { GfSegmented, GfToggle, Modal, StatusPill, inputBaseClasses } from '../ui';
import { SettingField, SettingsCard } from './SettingsPrimitives';

interface Part1Props {
  draft: PhaseESettingsState;
  setDraft: Dispatch<SetStateAction<PhaseESettingsState>>;
}

/* === 1. ASSIMILATION PATHWAY === */
export function AssimilationSubTab({ draft, setDraft }: Part1Props) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AssimilationStage | null>(null);

  const reorder = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setDraft((prev) => {
      const list = [...prev.assimilation];
      const fromIdx = list.findIndex((i) => i.id === fromId);
      const toIdx = list.findIndex((i) => i.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, assimilation: list };
    });
  };

  const stepMove = (id: string, delta: -1 | 1) => {
    setDraft((prev) => {
      const list = [...prev.assimilation];
      const idx = list.findIndex((i) => i.id === id);
      const to = idx + delta;
      if (idx === -1 || to < 0 || to >= list.length) return prev;
      const [moved] = list.splice(idx, 1);
      list.splice(to, 0, moved);
      return { ...prev, assimilation: list };
    });
  };

  const saveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setDraft((prev) => ({
      ...prev,
      assimilation: prev.assimilation.map((st) =>
        st.id === editing.id ? editing : st
      ),
    }));
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <SettingsCard
        title="Assimilation stages"
        tooltip="Drag cards to reorder the visitor-to-leader pathway. Click Edit to adjust timing and teams."
        action={
          <StatusPill
            label={`${draft.assimilation.length} stages`}
            variant="info"
          />
        }
      >
        <div className="space-y-3">
          {draft.assimilation.map((stage, idx) => (
            <div
              key={stage.id}
              draggable
              onDragStart={() => setDraggedId(stage.id)}
              onDragOver={(e: DragEvent<HTMLDivElement>) => e.preventDefault()}
              onDrop={() => {
                if (draggedId) reorder(draggedId, stage.id);
                setDraggedId(null);
              }}
              onDragEnd={() => setDraggedId(null)}
              className={`flex flex-wrap items-center justify-between gap-4 rounded-[18px] bg-[#F6F8FC] p-4 transition-all ${
                draggedId === stage.id
                  ? 'opacity-50 ring-2 ring-[#A6CE39]'
                  : 'hover:bg-[#E8ECF5]/70'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="cursor-grab text-[#8A919A] active:cursor-grabbing">
                  <GripVertical className="h-4 w-4" />
                </span>
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={idx === 0}
                    onClick={() => stepMove(stage.id, -1)}
                    className="text-[#8A919A] hover:text-[#1B2A4E] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={idx === draft.assimilation.length - 1}
                    onClick={() => stepMove(stage.id, 1)}
                    className="text-[#8A919A] hover:text-[#1B2A4E] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#1B2A4E] text-[12px] font-extrabold text-[#A6CE39] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-bold text-[#1B2A4E]">
                    {stage.name}
                  </p>
                  <p className="truncate text-xs text-[#8A919A]">
                    {stage.requirements} · {stage.team}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#2B4373] tabular-nums">
                  {stage.expectedDays}d target
                </span>
                <span className="rounded-full bg-[#F0A23B]/15 px-2.5 py-1 text-[11px] font-bold text-[#9A5B06] tabular-nums">
                  Stall {stage.stalledAfterDays}d
                </span>
                <button
                  type="button"
                  onClick={() => setEditing({ ...stage })}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[11.5px] font-bold text-[#1B2A4E] shadow-sm hover:bg-[#1B2A4E] hover:text-white"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      </SettingsCard>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        eyebrow="Pathway Stage"
        title={editing?.name ?? 'Edit stage'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="stage-edit-form"
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Update stage
            </button>
          </>
        }
      >
        {editing && (
          <form id="stage-edit-form" onSubmit={saveEdit} className="space-y-4">
            <SettingField id="st-req" label="Requirements">
              <input
                id="st-req"
                type="text"
                value={editing.requirements}
                onChange={(e) =>
                  setEditing({ ...editing, requirements: e.target.value })
                }
                className={inputBaseClasses}
              />
            </SettingField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SettingField id="st-exp" label="Expected days">
                <input
                  id="st-exp"
                  type="number"
                  min={1}
                  value={editing.expectedDays}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      expectedDays: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="st-stall" label="Stalled after (days)">
                <input
                  id="st-stall"
                  type="number"
                  min={1}
                  value={editing.stalledAfterDays}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      stalledAfterDays: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="st-team" label="Auto assign team">
                <input
                  id="st-team"
                  type="text"
                  value={editing.team}
                  onChange={(e) =>
                    setEditing({ ...editing, team: e.target.value })
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="st-act" label="Completion action">
                <input
                  id="st-act"
                  type="text"
                  value={editing.completionAction}
                  onChange={(e) =>
                    setEditing({ ...editing, completionAction: e.target.value })
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* === 2. CLASSES === */
export function ClassesSubTab({ draft, setDraft }: Part1Props) {
  const previewClass = draft.classes[0];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {draft.classes.map((cls) => (
          <SettingsCard
            key={cls.id}
            title={cls.name}
            tooltip="Configure session count, passing attendance, and certificate wording."
            action={
              <StatusPill
                label={cls.active ? 'Active' : 'Paused'}
                variant={cls.active ? 'active' : 'neutral'}
              />
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[14px] bg-[#F2F4F8] p-3 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                    Sessions
                  </p>
                  <div className="mt-2 inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          classes: p.classes.map((c) =>
                            c.id === cls.id
                              ? { ...c, sessions: Math.max(1, c.sessions - 1) }
                              : c
                          ),
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E]"
                    >
                      −
                    </button>
                    <span className="min-w-[24px] font-extrabold tabular-nums text-[#1B2A4E]">
                      {cls.sessions}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          classes: p.classes.map((c) =>
                            c.id === cls.id
                              ? { ...c, sessions: Math.min(20, c.sessions + 1) }
                              : c
                          ),
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E]"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="rounded-[14px] bg-[#F2F4F8] p-3 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                    Pass %
                  </p>
                  <div className="mt-2 inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          classes: p.classes.map((c) =>
                            c.id === cls.id
                              ? {
                                  ...c,
                                  passAttendancePct: Math.max(
                                    50,
                                    c.passAttendancePct - 5
                                  ),
                                }
                              : c
                          ),
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E]"
                    >
                      −
                    </button>
                    <span className="min-w-[38px] font-extrabold tabular-nums text-[#1B2A4E]">
                      {cls.passAttendancePct}%
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          classes: p.classes.map((c) =>
                            c.id === cls.id
                              ? {
                                  ...c,
                                  passAttendancePct: Math.min(
                                    100,
                                    c.passAttendancePct + 5
                                  ),
                                }
                              : c
                          ),
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <SettingField id={`fac-${cls.id}`} label="Facilitators">
                <input
                  id={`fac-${cls.id}`}
                  type="text"
                  value={cls.facilitators}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      classes: p.classes.map((c) =>
                        c.id === cls.id
                          ? { ...c, facilitators: e.target.value }
                          : c
                      ),
                    }))
                  }
                  className={inputBaseClasses}
                />
              </SettingField>

              <SettingField id={`cert-${cls.id}`} label="Certificate title">
                <input
                  id={`cert-${cls.id}`}
                  type="text"
                  value={cls.certificateTitle}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      classes: p.classes.map((c) =>
                        c.id === cls.id
                          ? { ...c, certificateTitle: e.target.value }
                          : c
                      ),
                    }))
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
            </div>
          </SettingsCard>
        ))}
      </div>

      {/* Live Certificate Preview */}
      {previewClass && (
        <SettingsCard title="Certificate preview">
          <div className="rounded-[20px] border-2 border-dashed border-[#CBD4E4] bg-[#F6F8FC] p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1B2A4E] text-[#A6CE39]">
              <Award className="h-6 w-6" />
            </span>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2B4373]">
              Gracefields Chapel · Ahodwo
            </p>
            <h4 className="mt-1 text-[20px] font-extrabold text-[#1B2A4E]">
              {previewClass.certificateTitle}
            </h4>
            <p className="mt-2 text-[13px] text-[#8A919A]">
              Awarded to <strong className="text-[#1B2A4E]">Kofi Mensah</strong> ·{' '}
              {previewClass.sessions} sessions · {previewClass.passAttendancePct}% required
            </p>
          </div>
        </SettingsCard>
      )}
    </div>
  );
}

/* === 3. VISITORS & FOLLOW UP === */
export function FollowUpSubTab({ draft, setDraft }: Part1Props) {
  const [newOutcome, setNewOutcome] = useState('');

  const addOutcome = (e: FormEvent) => {
    e.preventDefault();
    if (!newOutcome.trim()) return;
    setDraft((p) => ({
      ...p,
      followUp: {
        ...p.followUp,
        outcomes: [...p.followUp.outcomes, newOutcome.trim()],
      },
    }));
    setNewOutcome('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SettingsCard
          title="Visitor form fields"
          tooltip="Choose fields shown on the Akwaaba capture card."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                ['fullName', 'Full name'],
                ['phone', 'Phone number'],
                ['email', 'Email address'],
                ['area', 'Residence area'],
                ['howHeard', 'How heard'],
                ['prayerNeed', 'Prayer request'],
                ['visitConsent', 'Visit consent'],
              ] as const
            ).map(([k, label]) => (
              <GfToggle
                key={k}
                checked={draft.followUp.formFields[k]}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    followUp: {
                      ...p.followUp,
                      formFields: { ...p.followUp.formFields, [k]: v },
                    },
                  }))
                }
                label={label}
              />
            ))}
          </div>
        </SettingsCard>

        <SettingsCard
          title="SLA & assignment"
          tooltip="Controls how fast visitors are contacted and who receives them."
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
              <span className="text-[13px] font-semibold text-[#1B2A4E]">
                Follow-up deadline (hrs)
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      followUp: {
                        ...p.followUp,
                        deadlineHours: Math.max(12, p.followUp.deadlineHours - 12),
                      },
                    }))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                >
                  −
                </button>
                <span className="min-w-[44px] text-center text-[15px] font-extrabold tabular-nums text-[#1B2A4E]">
                  {draft.followUp.deadlineHours}h
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      followUp: {
                        ...p.followUp,
                        deadlineHours: Math.min(168, p.followUp.deadlineHours + 12),
                      },
                    }))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                Assignment rule
              </p>
              <GfSegmented
                options={['Round robin', 'By branch', 'By area', 'Manual'] as const}
                value={draft.followUp.assignmentRule}
                onChange={(next) =>
                  setDraft((p) => ({
                    ...p,
                    followUp: { ...p.followUp, assignmentRule: next },
                  }))
                }
                columns={2}
                size="sm"
              />
            </div>

            <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
              <span className="text-[13px] font-semibold text-[#1B2A4E]">
                Reminder before (hrs)
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      followUp: {
                        ...p.followUp,
                        reminderHoursBefore: Math.max(
                          2,
                          p.followUp.reminderHoursBefore - 2
                        ),
                      },
                    }))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                >
                  −
                </button>
                <span className="min-w-[44px] text-center text-[15px] font-extrabold tabular-nums text-[#1B2A4E]">
                  {draft.followUp.reminderHoursBefore}h
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      followUp: {
                        ...p.followUp,
                        reminderHoursBefore: Math.min(
                          48,
                          p.followUp.reminderHoursBefore + 2
                        ),
                      },
                    }))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                >
                  +
                </button>
              </div>
            </div>

            <GfToggle
              checked={draft.followUp.escalateAfterMissed}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  followUp: { ...p.followUp, escalateAfterMissed: v },
                }))
              }
              label="Escalate missed deadline"
            />
          </div>
        </SettingsCard>
      </div>

      <SettingsCard title="Follow-up outcomes">
        <div className="flex flex-wrap gap-2">
          {draft.followUp.outcomes.map((o) => (
            <span
              key={o}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F4F8] px-3.5 py-1.5 text-[12.5px] font-bold text-[#1B2A4E]"
            >
              {o}
              <button
                type="button"
                aria-label={`Remove ${o}`}
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    followUp: {
                      ...p.followUp,
                      outcomes: p.followUp.outcomes.filter((x) => x !== o),
                    },
                  }))
                }
                className="text-[#8A919A] hover:text-[#E5534B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        <form onSubmit={addOutcome} className="mt-4 flex max-w-md gap-2">
          <input
            type="text"
            placeholder="Add outcome..."
            value={newOutcome}
            onChange={(e) => setNewOutcome(e.target.value)}
            className={inputBaseClasses}
          />
          <button
            type="submit"
            className="inline-flex min-h-[46px] shrink-0 items-center gap-1 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add
          </button>
        </form>
      </SettingsCard>
    </div>
  );
}

/* === 4. ATTENDANCE === */
export function AttendanceSubTab({ draft, setDraft }: Part1Props) {
  const [newServiceType, setNewServiceType] = useState('');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-6">
          <SettingsCard
            title="Check-in methods"
            tooltip="Enable ways members and ushers record attendance."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <GfToggle
                checked={draft.attendance.methods.qrCode}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    attendance: {
                      ...p.attendance,
                      methods: { ...p.attendance.methods, qrCode: v },
                    },
                  }))
                }
                label="QR code scan"
              />
              <GfToggle
                checked={draft.attendance.methods.selfCheckIn}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    attendance: {
                      ...p.attendance,
                      methods: { ...p.attendance.methods, selfCheckIn: v },
                    },
                  }))
                }
                label="Self check-in"
              />
              <GfToggle
                checked={draft.attendance.methods.usherRollCall}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    attendance: {
                      ...p.attendance,
                      methods: { ...p.attendance.methods, usherRollCall: v },
                    },
                  }))
                }
                label="Usher roll call"
              />
              <GfToggle
                checked={draft.attendance.methods.headcount}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    attendance: {
                      ...p.attendance,
                      methods: { ...p.attendance.methods, headcount: v },
                    },
                  }))
                }
                label="Total headcount"
              />
            </div>
          </SettingsCard>

          <SettingsCard
            title="Window & alerts"
            tooltip="Minutes before and after service start when check-in stays open."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SettingField id="att-before" label="Open before (min)">
                <input
                  id="att-before"
                  type="number"
                  min={5}
                  value={draft.attendance.windowBeforeMin}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      attendance: {
                        ...p.attendance,
                        windowBeforeMin: Math.max(5, Number(e.target.value) || 5),
                      },
                    }))
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="att-after" label="Close after (min)">
                <input
                  id="att-after"
                  type="number"
                  min={5}
                  value={draft.attendance.windowAfterMin}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      attendance: {
                        ...p.attendance,
                        windowAfterMin: Math.max(5, Number(e.target.value) || 5),
                      },
                    }))
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="att-abs" label="Absentee alert (wks)">
                <input
                  id="att-abs"
                  type="number"
                  min={1}
                  max={12}
                  value={draft.attendance.absenteeAlertWeeks}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      attendance: {
                        ...p.attendance,
                        absenteeAlertWeeks: Math.max(
                          1,
                          Number(e.target.value) || 3
                        ),
                      },
                    }))
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <GfToggle
                checked={draft.attendance.locationCheck}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    attendance: { ...p.attendance, locationCheck: v },
                  }))
                }
                label="Location check"
              />
              <GfToggle
                checked={draft.attendance.childrenPickupCode}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    attendance: { ...p.attendance, childrenPickupCode: v },
                  }))
                }
                label="Children pickup code"
              />
            </div>
          </SettingsCard>
        </div>

        {/* Live Check-in QR Preview */}
        <SettingsCard title="Check-in QR preview">
          <div className="flex flex-col items-center rounded-[18px] bg-[#1B2A4E] p-6 text-center text-white">
            <span className="rounded-full bg-[#A6CE39] px-3 py-0.5 text-[10.5px] font-extrabold text-[#1B2A4E]">
              Ahodwo (Main)
            </span>
            <div className="mt-4 flex h-36 w-36 items-center justify-center rounded-[18px] bg-white p-3 text-[#1B2A4E]">
              <QrCode className="h-28 w-28" strokeWidth={1.6} />
            </div>
            <p className="mt-4 text-[13px] font-bold">
              {draft.attendance.serviceTypes[0] ?? 'Sunday Service'}
            </p>
            <p className="mt-0.5 text-[11px] text-white/70 tabular-nums">
              Open {draft.attendance.windowBeforeMin}m before ·{' '}
              {draft.attendance.windowAfterMin}m after
            </p>
            <p className="mt-2 rounded-full bg-white/12 px-3 py-1 text-[10.5px] font-semibold">
              {draft.attendance.locationCheck
                ? 'GPS verified'
                : 'Any location'}
            </p>
          </div>
        </SettingsCard>
      </div>

      <SettingsCard title="Service types">
        <div className="flex flex-wrap gap-2">
          {draft.attendance.serviceTypes.map((st) => (
            <span
              key={st}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F4F8] px-3.5 py-1.5 text-[12.5px] font-bold text-[#1B2A4E]"
            >
              {st}
              <button
                type="button"
                aria-label={`Remove ${st}`}
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    attendance: {
                      ...p.attendance,
                      serviceTypes: p.attendance.serviceTypes.filter(
                        (x) => x !== st
                      ),
                    },
                  }))
                }
                className="text-[#8A919A] hover:text-[#E5534B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newServiceType.trim()) return;
            setDraft((p) => ({
              ...p,
              attendance: {
                ...p.attendance,
                serviceTypes: [
                  ...p.attendance.serviceTypes,
                  newServiceType.trim(),
                ],
              },
            }));
            setNewServiceType('');
          }}
          className="mt-4 flex max-w-md gap-2"
        >
          <input
            type="text"
            placeholder="Add service type..."
            value={newServiceType}
            onChange={(e) => setNewServiceType(e.target.value)}
            className={inputBaseClasses}
          />
          <button
            type="submit"
            className="inline-flex min-h-[46px] shrink-0 items-center gap-1 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add
          </button>
        </form>
      </SettingsCard>
    </div>
  );
}
