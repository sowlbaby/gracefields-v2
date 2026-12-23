import { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Video,
} from 'lucide-react';
import {
  ALMANAC_EVENTS,
  INITIAL_DUTY_ROSTER,
  INITIAL_SERVICE_INSTANCES,
  ServiceInstance,
} from '../data/servicesCareData';
import { InfoTooltip } from '../components/settings/SettingsPrimitives';
import {
  FormField,
  Modal,
  ProgressRing,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';

type ServiceTab = 'schedule' | 'roster' | 'almanac' | 'adherence';

export function ServicesPage() {
  const [tab, setTab] = useState<ServiceTab>('schedule');
  const [services, setServices] = useState<ServiceInstance[]>(
    INITIAL_SERVICE_INSTANCES,
  );
  const [selectedId, setSelectedId] = useState<string>(
    INITIAL_SERVICE_INSTANCES[0].id,
  );
  const [roster, setRoster] = useState(INITIAL_DUTY_ROSTER);
  const [addSlotOpen, setAddSlotOpen] = useState(false);
  const [newTime, setNewTime] = useState('11:30');
  const [newSegment, setNewSegment] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newDuration, setNewDuration] = useState('15');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeService =
    services.find((s) => s.id === selectedId) ?? services[0];

  const confirmedCount = roster.filter((r) => r.status === 'Confirmed').length;
  const rosterPct = Math.round((confirmedCount / roster.length) * 100);
  const awaitingCount = services.filter((s) => s.status !== 'Approved').length;

  const handleApproveActive = () => {
    setServices((prev) =>
      prev.map((s) =>
        s.id === activeService.id
          ? {
              ...s,
              status: 'Approved',
              approvals: s.approvals.map((a) => ({ ...a, done: true })),
            }
          : s,
      ),
    );
    setToast(`${activeService.dateLabel} schedule approved`);
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSegment.trim() || !newOwner.trim()) return;
    const mins = Number(newDuration) || 15;
    setServices((prev) =>
      prev.map((s) => {
        if (s.id !== activeService.id) return s;
        const wasApproved = s.status === 'Approved';
        const nextVer = wasApproved
          ? `v${(Number(s.version.replace('v', '')) + 0.1).toFixed(1)}`
          : s.version;
        return {
          ...s,
          version: nextVer,
          status: wasApproved ? 'Awaiting GO' : s.status,
          slots: [
            ...s.slots,
            {
              id: `sl-${Date.now()}`,
              time: newTime,
              segment: newSegment.trim(),
              owner: newOwner.trim(),
              duration: `${mins}m`,
              plannedMin: mins,
            },
          ],
        };
      }),
    );
    setAddSlotOpen(false);
    setNewSegment('');
    setNewOwner('');
    setToast('Segment added to order of service');
  };

  const toggleRosterConfirm = (id: string) => {
    setRoster((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: r.status === 'Confirmed' ? 'Pending' : 'Confirmed',
            }
          : r,
      ),
    );
    setToast('Duty roster status updated');
  };

  const adherenceSlots = activeService.slots.filter((s) => s.actualMin);
  const avgVariance = adherenceSlots.length
    ? Math.round(
        adherenceSlots.reduce(
          (acc, s) => acc + Math.abs((s.actualMin ?? s.plannedMin) - s.plannedMin),
          0,
        ) / adherenceSlots.length,
      )
    : 0;

  return (
    <div className="space-y-6 pb-10">
      {/* Hero Band */}
      <section className="gf-hero-gradient rounded-[28px] px-6 pt-7 pb-16 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <CalendarClock className="h-5 w-5" />
            </span>
            <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
              Services &amp; Planning
            </h2>
            <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
              Sample data
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="gf-no-scrollbar flex max-w-full overflow-x-auto rounded-full bg-white/12 p-1">
              {(
                [
                  { id: 'schedule', label: 'Schedule' },
                  { id: 'roster', label: 'Duty roster' },
                  { id: 'almanac', label: 'Almanac' },
                  { id: 'adherence', label: 'Time adherence' },
                ] as { id: ServiceTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
                    tab === t.id
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleApproveActive}
              disabled={activeService.status === 'Approved'}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#F1F8E0] disabled:opacity-60"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
              {activeService.status === 'Approved'
                ? 'Approved'
                : `Approve ${activeService.dateLabel}`}
            </button>
          </div>
        </div>
      </section>

      {/* Overlapping KPI strip */}
      <div className="relative z-10 mx-2 -mt-12 grid grid-cols-2 gap-4 sm:mx-4 xl:grid-cols-4">
        {[
          { label: 'Planned services', value: services.length, pill: 'Dec 2026' },
          { label: 'Awaiting approval', value: awaitingCount, pill: 'GO queue' },
          { label: 'Roster confirmed', value: `${rosterPct}%`, pill: `${confirmedCount}/${roster.length}` },
          { label: 'Avg variance', value: `${avgVariance} min`, pill: 'Target ≤5m' },
        ].map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center justify-between gap-2 p-5">
            <div>
              <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                {kpi.value}
              </p>
              <p className="mt-1.5 text-[12px] font-semibold text-[#8A919A]">
                {kpi.label}
              </p>
            </div>
            <span className="hidden rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[10.5px] font-bold text-[#2B4373] sm:inline-flex">
              {kpi.pill}
            </span>
          </div>
        ))}
      </div>

      {/* === TAB 1: SCHEDULE === */}
      {tab === 'schedule' && (
        <div className="space-y-6">
          {/* Service instance pills */}
          <div className="gf-no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {services.map((svc) => {
              const active = svc.id === activeService.id;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setSelectedId(svc.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2 text-[12.5px] font-bold transition-all ${
                    active
                      ? 'bg-[#1B2A4E] text-white gf-soft-shadow'
                      : 'bg-white text-[#363F48] gf-soft-shadow hover:bg-[#E8ECF5]'
                  }`}
                >
                  <span>
                    {svc.dateLabel} · {svc.title}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      svc.status === 'Approved'
                        ? 'bg-[#3BA776] text-white'
                        : svc.status === 'Awaiting GO'
                          ? 'bg-[#A6CE39] text-[#1B2A4E]'
                          : 'bg-[#F0A23B] text-[#1B2A4E]'
                    }`}
                  >
                    {svc.version}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="gf-card p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                <div className="flex items-center gap-2">
                  <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                    Order of service · {activeService.dateLabel}
                  </h3>
                  <InfoTooltip text="Edits after approval automatically bump the version and require re-approval." />
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill
                    label={activeService.status}
                    variant={
                      activeService.status === 'Approved'
                        ? 'active'
                        : activeService.status === 'Awaiting GO'
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setAddSlotOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F1F8E0] px-3 py-1.5 text-[11.5px] font-bold text-[#1B2A4E] hover:bg-[#A6CE39]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add slot
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {activeService.slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F4F6FA] px-4 py-3 text-[13.5px]"
                  >
                    <div className="flex items-center gap-4">
                      <span className="w-12 tabular-nums font-extrabold text-[#1B2A4E]">
                        {slot.time}
                      </span>
                      <span className="font-bold text-[#363F48]">
                        {slot.segment}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-semibold text-[#8A919A]">
                        {slot.owner}
                      </span>
                      <StatusPill label={slot.duration} variant="info" />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Approval chain */}
            <section className="gf-card space-y-4 p-6 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                  Approval chain
                </h3>
                <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11px] font-bold text-[#2B4373]">
                  {activeService.version}
                </span>
              </div>

              {activeService.approvals.map((st) => (
                <div
                  key={st.step}
                  className={`flex items-center justify-between rounded-[14px] p-4 ${
                    st.done ? 'bg-[#F1F8E0]' : 'bg-[#F4F6FA]'
                  }`}
                >
                  <div>
                    <p className="text-[13px] font-bold text-[#1B2A4E]">
                      {st.step}
                    </p>
                    <p className="text-xs text-[#8A919A]">{st.who}</p>
                  </div>
                  <StatusPill
                    label={st.done ? 'Approved' : 'Pending'}
                    variant={st.done ? 'active' : 'warning'}
                  />
                </div>
              ))}

              <div className="rounded-[14px] bg-[#E8ECF5]/70 p-4 text-[12px]">
                <p className="font-bold text-[#1B2A4E]">{activeService.preacher}</p>
                <p className="mt-0.5 text-[#5C636B]">
                  {activeService.timeRange} · {activeService.venue}
                </p>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* === TAB 2: DUTY ROSTER === */}
      {tab === 'roster' && (
        <section className="gf-card p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <ProgressRing
                value={rosterPct}
                size={46}
                strokeWidth={5}
                progressColor={rosterPct === 100 ? '#3BA776' : '#A6CE39'}
                label="Roster confirmation"
              />
              <div>
                <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                  Duty roster · {activeService.dateLabel}
                </h3>
                <p className="text-[12px] font-semibold text-[#8A919A]">
                  {confirmedCount} of {roster.length} confirmed
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast('Reminder SMS queued for pending duties')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 py-2 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Remind pending
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {roster.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-[16px] bg-[#F4F6FA] p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-bold text-white">
                    {r.initials}
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                      {r.role}
                    </p>
                    <p className="text-[11.5px] text-[#8A919A]">
                      {r.person} · {r.department}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill
                    label={r.status}
                    variant={
                      r.status === 'Confirmed'
                        ? 'active'
                        : r.status === 'Swap requested'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                  <button
                    type="button"
                    onClick={() => toggleRosterConfirm(r.id)}
                    className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                  >
                    {r.status === 'Confirmed' ? 'Undo' : 'Confirm'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === TAB 3: ALMANAC === */}
      {tab === 'almanac' && (
        <section className="gf-card p-6">
          <div className="mb-4 flex items-center gap-2">
            <h3 className="text-[16px] font-bold text-[#1B2A4E]">
              Weekly rhythm &amp; annual almanac
            </h3>
            <InfoTooltip text="Approved recurring worship, prayer, and convention schedules." />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {ALMANAC_EVENTS.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-[16px] bg-[#F4F6FA] p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[14px] font-bold text-[#1B2A4E]">
                      {ev.title}
                    </p>
                    {ev.channel === 'Zoom' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#2B4373]/12 px-2 py-0.5 text-[10px] font-bold text-[#2B4373]">
                        <Video className="h-3 w-3" />
                        Zoom
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#8A919A]">
                    {ev.schedule} · {ev.branch}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="rounded-full bg-[#1B2A4E] px-2.5 py-0.5 text-[10.5px] font-bold text-[#A6CE39]">
                    {ev.date}
                  </span>
                  <span className="text-[10.5px] font-semibold text-[#5C636B]">
                    {ev.category}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === TAB 4: TIME ADHERENCE === */}
      {tab === 'adherence' && (
        <section className="gf-card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#2B4373]" />
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                Time adherence · Sun 27 Dec
              </h3>
              <InfoTooltip text="Actual vs planned durations for the Sunday service review meeting." />
            </div>
            <span className="rounded-full bg-[#F2F4F8] px-3 py-1 text-[12px] font-bold text-[#1B2A4E]">
              Avg variance: {avgVariance} min
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#D6DCE8] text-[12px] font-bold text-[#8A919A]">
                  <th className="pb-3">Segment</th>
                  <th className="pb-3">Owner</th>
                  <th className="pb-3 text-right">Planned</th>
                  <th className="pb-3 text-right">Actual</th>
                  <th className="pb-3 text-right">Variance</th>
                </tr>
              </thead>
              <tbody>
                {adherenceSlots.map((slot) => {
                  const diff = (slot.actualMin ?? slot.plannedMin) - slot.plannedMin;
                  const variant =
                    Math.abs(diff) <= 2
                      ? 'active'
                      : Math.abs(diff) <= 5
                        ? 'warning'
                        : 'danger';
                  return (
                    <tr
                      key={slot.id}
                      className="h-13 border-t border-[#D6DCE8] text-[13.5px]"
                    >
                      <td className="font-bold text-[#1B2A4E]">{slot.segment}</td>
                      <td className="text-[#5C636B]">{slot.owner}</td>
                      <td className="text-right tabular-nums text-[#363F48]">
                        {slot.plannedMin}m
                      </td>
                      <td className="text-right font-bold tabular-nums text-[#1B2A4E]">
                        {slot.actualMin}m
                      </td>
                      <td className="text-right">
                        <StatusPill
                          label={diff > 0 ? `+${diff}m` : `${diff}m`}
                          variant={variant}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add slot modal */}
      <Modal
        open={addSlotOpen}
        onClose={() => setAddSlotOpen(false)}
        eyebrow={activeService.title}
        title="Add order-of-service slot"
        footer={
          <button
            type="submit"
            form="add-slot-form"
            className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
          >
            Add segment
          </button>
        }
      >
        <form id="add-slot-form" onSubmit={handleAddSlot} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField id="slot-time" label="Start time">
              <input
                id="slot-time"
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="slot-dur" label="Duration (min)">
              <input
                id="slot-dur"
                type="number"
                min={5}
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
          </div>
          <FormField id="slot-seg" label="Segment title">
            <input
              id="slot-seg"
              value={newSegment}
              onChange={(e) => setNewSegment(e.target.value)}
              placeholder="e.g. Testimony moment"
              className={inputBaseClasses}
              required
            />
          </FormField>
          <FormField id="slot-owner" label="Owner">
            <input
              id="slot-owner"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              placeholder="e.g. Abena Osei"
              className={inputBaseClasses}
              required
            />
          </FormField>
        </form>
      </Modal>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
