import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  HeartHandshake,
  Home,
  MessageCircle,
  Phone,
  Send,
  UserCheck,
} from 'lucide-react';
import { useVisitors } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  ESCALATION_META,
  FOLLOW_UP_METHODS,
  FollowUpMethod,
  FollowUpOutcome,
  HOMECELL_BY_LOCALITY,
  canCloseTask,
} from '../data/followUpData';
import { toTelHref, toWhatsAppHref } from '../components/people/personVisuals';
import { EmptyState, Modal, SampleDataBadge, StatusPill, inputBaseClasses } from '../components/ui';
import { useFollowUpRules, useOutcomeNames } from '../settings/useProcessRules';

export function VisitorProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    getTaskById,
    metaByTaskId,
    logAttempt,
    closeTask,
    handOffHomecell,
    markRegularVisitor,
    enrolInNmc,
  } = useVisitors();
  const { role } = useAuthRole();

  const task = id ? getTaskById(id) : undefined;
  const meta = id ? metaByTaskId[id] : undefined;

  const [logOpen, setLogOpen] = useState(false);
  const [method, setMethod] = useState<FollowUpMethod>('Call');
  const [outcome, setOutcome] = useState<FollowUpOutcome>('Reached');
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const rules = useFollowUpRules(task?.branch);
  const outcomeNames = useOutcomeNames();

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  if (!task) {
    return (
      <EmptyState
        title="Visitor not found"
        description="This visitor record may have moved or closed."
        action={
          <button
            type="button"
            onClick={() => navigate('/visitors')}
            className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
          >
            Back to Visitors
          </button>
        }
      />
    );
  }

  const visits = meta?.visitCount ?? 1;
  const esc = ESCALATION_META[task.escalation];
  const closure = canCloseTask(task, rules);
  const homecell = HOMECELL_BY_LOCALITY[task.locality] ?? HOMECELL_BY_LOCALITY.Ahodwo;
  const isClosed = task.column === 'closed';

  const primaryAction =
    task.stage === 'first' && visits >= 2
      ? {
          label: 'Mark regular visitor',
          onClick: () => {
            markRegularVisitor(task.id, role.personaName);
            showToast('Promoted to Regular visitor');
          },
        }
      : task.stage === 'regular'
        ? {
            label: 'Enrol in New Members Class',
            onClick: () => {
              enrolInNmc(task.id, role.personaName);
              showToast('Enrolled in New Members Class');
            },
          }
        : {
            label: 'Log contact',
            onClick: () => setLogOpen(true),
          };

  const pathwaySteps = [
    { label: 'First time visitor', done: true, current: task.stage === 'first' },
    { label: 'Regular visitor', done: task.stage === 'regular' || task.stage === 'nmc', current: task.stage === 'regular' },
    { label: 'New Members Class', done: task.stage === 'nmc', current: task.stage === 'nmc' },
    { label: 'Member', done: false, current: false },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header card */}
      <section className="gf-card overflow-hidden">
        <div className="gf-hero-gradient flex items-center justify-between px-6 pt-5 pb-14 sm:px-8">
          <button
            type="button"
            onClick={() => navigate('/visitors')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/22"
          >
            <ArrowLeft className="h-4 w-4" />
            Visitors
          </button>
          <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
        </div>

        <div className="px-6 pb-6 sm:px-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <span className="-mt-12 flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-2xl font-bold text-white ring-4 ring-white shadow-lg">
                {task.initials}
              </span>
              <div className="pb-1">
                <h2 className="text-[24px] font-bold text-[#1B2A4E]">{task.name}</h2>
                <p className="mt-0.5 text-[13px] font-medium tabular-nums text-[#8A919A]">
                  {task.phone} · {task.branch} · {task.locality}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[#3F5D0A]">
                    Visit {visits}
                  </span>
                  <StatusPill
                    label={
                      task.stage === 'nmc'
                        ? 'NMC enrolled'
                        : task.stage === 'regular'
                          ? 'Regular visitor'
                          : 'First time'
                    }
                    variant={task.stage === 'nmc' ? 'active' : task.stage === 'regular' ? 'accent' : 'info'}
                  />
                  <StatusPill
                    label={task.dueLabel}
                    variant={isClosed ? 'active' : task.isOverdue ? 'danger' : 'warning'}
                  />
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${esc.bg} ${esc.text}`}>
                    {task.escalationLabel ?? esc.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={toTelHref(task.phone)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-semibold text-[#1B2A4E]"
              >
                <Phone className="h-4 w-4 text-[#2B4373]" />
                Call
              </a>
              <a
                href={toWhatsAppHref(task.phone)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-semibold text-[#246E4C]"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
              {!isClosed && (
                <button
                  type="button"
                  onClick={primaryAction.onClick}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                >
                  {primaryAction.label}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Pathway stepper */}
          <section className="gf-card p-6">
            <h3 className="text-[16px] font-bold text-[#1B2A4E]">Pathway</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {pathwaySteps.map((step, idx) => (
                <div
                  key={step.label}
                  className={`rounded-[16px] p-3.5 ${
                    step.current
                      ? 'bg-[#1B2A4E] text-white'
                      : step.done
                        ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                        : 'bg-[#F4F6FA] text-[#8A919A]'
                  }`}
                >
                  <p className="text-[11px] font-bold opacity-75">Step {idx + 1}</p>
                  <p className="mt-1 text-[13px] font-bold leading-snug">{step.label}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Fish Model 3-slot follow up attempts */}
          <section className="gf-card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                Follow up attempts ({task.attempts.length} of {rules.attempts})
              </h3>
              <div className="flex items-center gap-2">
                {!isClosed && task.attempts.length < rules.attempts && (
                  <button
                    type="button"
                    onClick={() => setLogOpen(true)}
                    className="min-h-[38px] rounded-full bg-[#1B2A4E] px-4 text-[12px] font-bold text-white"
                  >
                    Log contact
                  </button>
                )}
                {!isClosed && closure.allowed && (
                  <button
                    type="button"
                    onClick={() => {
                      if (closeTask(task.id, role.personaName)) {
                        showToast('Follow up task closed');
                      }
                    }}
                    className="min-h-[38px] rounded-full bg-[#A6CE39] px-4 text-[12px] font-bold text-[#1B2A4E]"
                  >
                    Close task
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {Array.from({ length: rules.attempts }, (_, i) => i + 1).map((slot) => {
                const a = task.attempts.find((item) => item.slot === slot);
                return a ? (
                  <div key={slot} className="space-y-2 rounded-[16px] bg-[#F4F6FA] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-bold text-[#1B2A4E]">Attempt {slot}</span>
                      <span className="text-[11px] font-semibold text-[#8A919A]">{a.date}</span>
                    </div>
                    <p className="text-[12.5px] font-bold text-[#2B4373]">{a.method}</p>
                    <StatusPill
                      label={a.outcome}
                      variant={
                        a.outcome === 'Reached' || a.outcome === 'Enrolled' || a.outcome === 'Interested in membership'
                          ? 'active'
                          : a.outcome === 'Not reachable' || a.outcome === 'Wrong number'
                            ? 'danger'
                            : 'warning'
                      }
                    />
                    <p className="text-[12px] text-[#5C636B]">{a.note}</p>
                  </div>
                ) : (
                  <div
                    key={slot}
                    className="flex min-h-[120px] flex-col items-center justify-center rounded-[16px] border border-dashed border-[#CBD4E4] text-center"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F8] text-[12px] font-bold text-[#8A919A]">
                      {slot}
                    </span>
                    <p className="mt-2 text-[12px] font-semibold text-[#8A919A]">Open slot</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Visit History */}
          <section className="gf-card space-y-3 p-6">
            <h3 className="text-[16px] font-bold text-[#1B2A4E]">Visit history</h3>
            <div className="space-y-2.5">
              {(meta?.visitDates ?? [{ date: 'Recent', service: 'Sunday service' }]).map((v, idx) => (
                <div
                  key={`${v.date}-${idx}`}
                  className="flex items-center justify-between rounded-[14px] bg-[#F4F6FA] px-4 py-3 text-[13px]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white font-bold tabular-nums text-[#1B2A4E]">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-[#1B2A4E]">{v.service}</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tabular-nums text-[#8A919A]">
                    <Calendar className="h-3.5 w-3.5" />
                    {v.date}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right rail */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Assigned Outreach */}
          <section className="gf-card space-y-3 p-5">
            <h3 className="text-[15px] font-bold text-[#1B2A4E]">Assigned Outreach</h3>
            <div className="flex items-center gap-3 rounded-[14px] bg-[#F4F6FA] p-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B2A4E] text-[12px] font-bold text-white">
                {task.assignedInitials}
              </span>
              <div>
                <p className="text-[13.5px] font-bold text-[#1B2A4E]">{task.assignedTo}</p>
                <p className="text-[11.5px] text-[#8A919A]">
                  How heard: {meta?.howHeard ?? 'Walk-in'}
                </p>
              </div>
            </div>
            {meta?.invitedBy && (
              <p className="text-[12.5px] text-[#5C636B]">
                Invited by <strong className="text-[#1B2A4E]">{meta.invitedBy}</strong>
              </p>
            )}
          </section>

          {/* Homecell hand off card */}
          <section className="gf-card space-y-3 p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#F1F8E0] text-[#3F5D0A]">
                <Home className="h-4 w-4" />
              </span>
              <h3 className="text-[15px] font-bold text-[#1B2A4E]">Homecell hand off</h3>
            </div>
            <div className="rounded-[14px] bg-[#F4F6FA] p-3.5 text-[13px]">
              <p className="font-bold text-[#1B2A4E]">{homecell.cellName}</p>
              <p className="text-[12px] text-[#5C636B]">{homecell.leader}</p>
              <p className="mt-1 text-[11.5px] font-semibold tabular-nums text-[#8A919A]">
                {homecell.phone}
              </p>
            </div>
            {task.homecellHandedOff ? (
              <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#3BA776]/14 py-2.5 text-[12.5px] font-bold text-[#1F6B4A]">
                <UserCheck className="h-4 w-4" />
                {meta?.homecellStatus ?? 'Handed off'}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handOffHomecell(task.id, homecell.cellName, homecell.leader, role.personaName);
                  showToast(`Handed off to ${homecell.cellName}`);
                }}
                className="min-h-[42px] w-full rounded-full bg-[#1B2A4E] text-[13px] font-bold text-white hover:bg-[#2B4373]"
              >
                Hand off to Homecell
              </button>
            )}
          </section>

          {/* Prayer request link */}
          {meta?.prayerRequest && (
            <section className="gf-card space-y-2.5 p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#E8ECF5] text-[#2B4373]">
                  <HeartHandshake className="h-4 w-4" />
                </span>
                <h3 className="text-[15px] font-bold text-[#1B2A4E]">Prayer request</h3>
              </div>
              <p className="rounded-[14px] bg-[#F4F6FA] p-3.5 text-[13px] text-[#363F48]">
                {meta.prayerRequest}
              </p>
              <button
                type="button"
                onClick={() => navigate('/prayer')}
                className="text-[12.5px] font-bold text-[#2B4373] hover:underline"
              >
                Open Prayer &amp; Care →
              </button>
            </section>
          )}
        </aside>
      </div>

      {/* Log Contact Modal */}
      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Log contact"
        icon={<Phone className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setLogOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                logAttempt(
                  task.id,
                  { method, outcome, note: note.trim() || `${method} contact logged.` },
                  role.personaName,
                );
                setNote('');
                setLogOpen(false);
                showToast('Attempt logged');
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              <Send className="h-3.5 w-3.5" />
              Save attempt
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {FOLLOW_UP_METHODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`rounded-full px-3.5 py-2 text-[12px] font-bold ${
                  method === m ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#363F48]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {outcomeNames.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setOutcome(o)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-bold ${
                  outcome === o ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#F2F4F8] text-[#5C636B]'
                }`}
              >
                {o}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            placeholder="Short note..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputBaseClasses}
          />
        </div>
      </Modal>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
