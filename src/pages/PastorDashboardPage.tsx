import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Lock,
  MessageCircle,
  Phone,
  UserX,
} from 'lucide-react';
import {
  AbsenteeRow,
  FollowUpBucket,
  INITIAL_ABSENTEES,
  INITIAL_PASTOR_FOLLOWUPS,
  INITIAL_PRAYER_REQUESTS,
  PENDING_SCHEDULE_SLOTS,
  PastorFollowUpTask,
  PrayerRequestItem,
  PrayerVisibility,
} from '../data/pastorData';
import {
  FormField,
  Modal,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import { usePeople } from '../context/PeopleContext';
import { useSettings } from '../context/SettingsContext';
import { useSettingValue } from '../settings/useProcessRules';
import { activityRule, earlyWarnings } from '../settings/processes';

function visibilityVariant(visibility: PrayerVisibility) {
  if (visibility === 'Private') return 'danger' as const;
  if (visibility === 'Pastoral only') return 'warning' as const;
  if (visibility === 'Anonymous') return 'neutral' as const;
  return 'active' as const;
}

function absenteeStatusVariant(status: AbsenteeRow['followUpStatus']) {
  if (status === 'Overdue') return 'danger' as const;
  if (status === 'Contacted') return 'active' as const;
  if (status === 'In progress') return 'info' as const;
  return 'warning' as const;
}

export function PastorDashboardPage() {
  const navigate = useNavigate();
  const { people } = usePeople();
  const { state: settingsState } = useSettings();
  const alertMonths = useSettingValue<number>('activity.alertMonths');
  const warnings = useMemo(() => earlyWarnings(people, activityRule(settingsState), alertMonths), [people, settingsState, alertMonths]);
  const warningPct = activityRule(settingsState).attendancePct;

  const [absentees, setAbsentees] = useState<AbsenteeRow[]>(INITIAL_ABSENTEES);
  const [followUps, setFollowUps] = useState<PastorFollowUpTask[]>(
    INITIAL_PASTOR_FOLLOWUPS,
  );
  const [prayers, setPrayers] = useState<PrayerRequestItem[]>(
    INITIAL_PRAYER_REQUESTS,
  );
  const [bucket, setBucket] = useState<FollowUpBucket>('overdue');
  const [scheduleStatus, setScheduleStatus] = useState<
    'pending' | 'approved' | 'returned'
  >('pending');

  const [activePrayer, setActivePrayer] = useState<PrayerRequestItem | null>(
    null,
  );
  const [prayerNote, setPrayerNote] = useState('');

  const [activeAbsentee, setActiveAbsentee] = useState<AbsenteeRow | null>(null);
  const [absenteeNote, setAbsenteeNote] = useState('');

  const openFollowUpCount = useMemo(
    () => followUps.filter((f) => f.bucket !== 'done').length,
    [followUps],
  );
  const overdueCount = useMemo(
    () => followUps.filter((f) => f.bucket === 'overdue').length,
    [followUps],
  );
  const openPrayersCount = useMemo(
    () => prayers.filter((p) => p.status === 'Open').length,
    [prayers],
  );

  const visibleFollowUps = useMemo(
    () => followUps.filter((f) => f.bucket === bucket),
    [bucket, followUps],
  );

  const markFollowUpDone = (id: string) => {
    setFollowUps((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, bucket: 'done', dueLabel: 'Done today' }
          : item,
      ),
    );
  };

  const handleLogAbsentee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAbsentee) return;
    setAbsentees((prev) =>
      prev.map((row) =>
        row.id === activeAbsentee.id
          ? { ...row, followUpStatus: 'Contacted', owner: 'Rev. Daniel Mensah' }
          : row,
      ),
    );
    setActiveAbsentee(null);
    setAbsenteeNote('');
  };

  const handleUpdatePrayer = (nextStatus: 'Prayed' | 'Answered') => {
    if (!activePrayer) return;
    setPrayers((prev) =>
      prev.map((p) =>
        p.id === activePrayer.id
          ? { ...p, status: nextStatus, note: prayerNote || p.note }
          : p,
      ),
    );
    setActivePrayer(null);
    setPrayerNote('');
  };

  const kpis = [
    {
      id: 'absentees',
      label: 'Consecutive absentees',
      value: absentees.filter((a) => a.followUpStatus !== 'Contacted').length,
      pill: '2+ wks',
      pillBg: 'bg-[#F0A23B]/[0.14] text-[#945B12]',
      icon: UserX,
      tileBg: 'bg-[#F0A23B]/[0.14]',
      tileColor: 'text-[#945B12]',
    },
    {
      id: 'followups',
      label: 'My follow ups',
      value: openFollowUpCount,
      pill: `${overdueCount} overdue`,
      pillBg: 'bg-[#E5534B]/[0.12] text-[#A42E27]',
      icon: Clock,
      tileBg: 'bg-[#E8ECF5]',
      tileColor: 'text-[#1B2A4E]',
    },
    {
      id: 'prayers',
      label: 'Open prayer requests',
      value: openPrayersCount,
      pill: 'Private',
      pillBg: 'bg-[#3BA776]/[0.12] text-[#246E4C]',
      icon: HeartHandshake,
      tileBg: 'bg-[#1B2A4E]',
      tileColor: 'text-[#A6CE39]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* === 1. HERO BAND + 3 OVERLAPPING KPI CARDS === */}
      <section aria-label="Pastoral overview">
        <div className="gf-hero-gradient rounded-[28px] px-6 pt-7 pb-20 text-white sm:px-9 sm:pt-8 sm:pb-24">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="rounded-full bg-white/14 px-3 py-1 text-xs font-semibold text-white/90">
                  Ahodwo (Main)
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/75">
                  Sample data
                </span>
              </div>
              <p className="text-lg font-medium text-white/90 sm:text-xl">
                Weekly care list ready for review.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-white/12 px-4 py-2 text-[13px] font-semibold text-white">
              <Lock className="h-4 w-4 text-[#A6CE39]" aria-hidden="true" />
              Branch-scoped view
            </div>
          </div>
        </div>

        <div className="relative z-20 mx-2 -mt-12 grid grid-cols-1 gap-6 sm:mx-5 md:grid-cols-3">
          {kpis.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="gf-card gf-card-float flex items-center gap-5 p-6"
              >
                <span
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] ${card.tileBg} ${card.tileColor}`}
                  aria-hidden="true"
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="h-11 w-px shrink-0 bg-[#E6EAF2]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="tabular-nums text-[32px] font-bold leading-none text-[#1B2A4E]">
                      {card.value}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${card.pillBg}`}
                    >
                      {card.pill}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] font-medium text-[#8A919A]">
                    {card.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Early warnings: members slipping below the attendance rule over the alert period (Settings > Activity status). */}
      <section className="gf-card p-6" aria-labelledby="ew-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 id="ew-title" className="text-[16px] font-bold text-[#1B2A4E]">
              Early warnings · last {alertMonths} {alertMonths === 1 ? 'month' : 'months'}
            </h2>
            <InfoTooltip text={`Members still counted Active or At risk whose attendance over the last ${alertMonths} months is under ${warningPct}%.`} />
          </div>
          <StatusPill label={`${warnings.length} ${warnings.length === 1 ? 'member' : 'members'}`} variant={warnings.length ? 'warning' : 'active'} />
        </div>
        {warnings.length === 0 ? (
          <p className="text-[13px] text-[#5C636B]">No one is slipping below {warningPct}% attendance.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {warnings.slice(0, 9).map(({ person, attendance }) => (
              <li key={person.id}>
                <button type="button" onClick={() => navigate(`/people/${person.id}`)} className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[12px] border border-[#D8DDE5] px-4 py-2 text-left transition-colors hover:bg-[#F7F8FB]">
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{person.fullName}</span>
                    <span className="block truncate text-[12px] text-[#5C636B]">{person.branchName} · {person.status}</span>
                  </span>
                  <span className="shrink-0 text-[13px] font-bold text-[#A42E27] tabular-nums">{attendance}%</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* === 2. ROW 2: Consecutive Absentees (2/3) + My Follow Ups (1/3) === */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Consecutive Absentees */}
        <section className="gf-card p-6 lg:col-span-8">
          <div className="flex items-center justify-between gap-3 pb-4">
            <h2 className="text-[16px] font-semibold text-[#1B2A4E]">
              Consecutive absentees
            </h2>
            <span className="text-[13px] font-medium text-[#8A919A]">
              {absentees.length} members
            </span>
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block gf-scroll">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#D6DCE8] text-[13px] font-semibold text-[#8A919A]">
                  <th className="w-10 pb-3 pl-2">#</th>
                  <th className="pb-3">Member</th>
                  <th className="pb-3">Homecell</th>
                  <th className="pb-3 text-right">Missed</th>
                  <th className="pb-3 text-right">Status</th>
                  <th className="pb-3 pr-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {absentees.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="h-14 border-t border-[#D6DCE8] transition-colors hover:bg-[#F4F6FA]"
                  >
                    <td className="pl-2 text-[13px] font-bold tabular-nums text-[#8A919A]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => {
                          if (row.personId) navigate(`/people/${row.personId}`);
                        }}
                        className={`text-left text-[14px] font-semibold text-[#1B2A4E] ${
                          row.personId ? 'hover:underline' : ''
                        }`}
                      >
                        {row.name}
                      </button>
                    </td>
                    <td className="text-[13px] text-[#8A919A]">
                      {row.homecell}
                    </td>
                    <td className="text-right text-[14px] font-bold tabular-nums text-[#1B2A4E]">
                      {row.missedCount}×
                    </td>
                    <td className="text-right">
                      <StatusPill
                        label={row.followUpStatus}
                        variant={absenteeStatusVariant(row.followUpStatus)}
                      />
                    </td>
                    <td className="pr-2 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAbsentee(row);
                          setAbsenteeNote('');
                        }}
                        className="rounded-full bg-[#F2F4F8] px-3.5 py-1.5 text-xs font-bold text-[#1B2A4E] transition-colors hover:bg-[#A6CE39]"
                      >
                        Log
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {absentees.map((row) => (
              <div
                key={row.id}
                className="flex flex-col gap-3 rounded-[16px] bg-[#F2F4F8] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[#1B2A4E]">
                    {row.name}
                  </span>
                  <StatusPill
                    label={`${row.missedCount}× missed`}
                    variant="warning"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#8A919A]">{row.homecell}</span>
                  <button
                    type="button"
                    onClick={() => setActiveAbsentee(row)}
                    className="rounded-full bg-[#A6CE39] px-4 py-1.5 text-xs font-bold text-[#1B2A4E]"
                  >
                    Log
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* My Follow Ups (Overdue / Due today / Done) */}
        <section className="gf-card flex flex-col p-6 lg:col-span-4">
          <h2 className="text-[16px] font-semibold text-[#1B2A4E]">
            My follow ups
          </h2>

          <div
            role="group"
            aria-label="Follow up bucket"
            className="mt-4 inline-flex w-full rounded-full bg-[#F2F4F8] p-1"
          >
            {(
              [
                { id: 'overdue', label: 'Overdue' },
                { id: 'today', label: 'Today' },
                { id: 'done', label: 'Done' },
              ] as { id: FollowUpBucket; label: string }[]
            ).map((tab) => {
              const active = bucket === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBucket(tab.id)}
                  className={`flex-1 rounded-full py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#1B2A4E] text-white'
                      : 'text-[#8A919A] hover:text-[#1B2A4E]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <ul className="mt-5 flex-1 space-y-3">
            {visibleFollowUps.length === 0 ? (
              <li className="rounded-[14px] bg-[#F2F4F8] p-5 text-center text-[13px] text-[#8A919A]">
                All clear here.
              </li>
            ) : (
              visibleFollowUps.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 rounded-[16px] bg-[#F2F4F8] p-3.5"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${
                      task.channel === 'Call'
                        ? 'bg-[#E8ECF5] text-[#1B2A4E]'
                        : 'bg-[#F1F8E0] text-[#1B2A4E]'
                    }`}
                    aria-hidden="true"
                  >
                    {task.channel === 'Call' ? (
                      <Phone className="h-4 w-4" />
                    ) : (
                      <MessageCircle className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-[#1B2A4E]">
                      {task.name}
                    </p>
                    <p className="truncate text-xs text-[#8A919A]">
                      {task.dueLabel}
                    </p>
                  </div>
                  {task.bucket !== 'done' ? (
                    <button
                      type="button"
                      onClick={() => markFollowUpDone(task.id)}
                      aria-label={`Mark ${task.name} done`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    </button>
                  ) : (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#3BA776]" />
                  )}
                </li>
              ))
            )}
          </ul>
        </section>
      </div>

      {/* === 3. ROW 3: Private Prayer Requests (2/3) + Service Schedule Dark Card (1/3) === */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Private Prayer Requests */}
        <section className="gf-card p-6 lg:col-span-8">
          <div className="flex items-center justify-between gap-3 pb-4">
            <h2 className="text-[16px] font-semibold text-[#1B2A4E]">
              Prayer requests
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A919A]">
              <Lock className="h-3.5 w-3.5" />
              Visibility enforced
            </span>
          </div>

          <div className="space-y-3">
            {prayers.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-3 rounded-[16px] bg-[#F2F4F8] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-bold text-[#1B2A4E]">
                      {req.requester}
                    </span>
                    <StatusPill
                      label={req.visibility}
                      variant={visibilityVariant(req.visibility)}
                    />
                    <StatusPill label={req.category} variant="info" />
                  </div>
                  <p className="mt-1.5 truncate text-[13px] text-[#363F48]">
                    {req.summary}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs font-medium text-[#8A919A]">
                    {req.date}
                  </span>
                  {req.status === 'Open' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePrayer(req);
                        setPrayerNote(req.note ?? '');
                      }}
                      className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1B2A4E] gf-soft-shadow hover:bg-[#A6CE39]"
                    >
                      Open
                    </button>
                  ) : (
                    <StatusPill label={req.status} variant="active" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Service schedule awaiting approval (dark feature card rhythm) */}
        <section
          className="gf-hero-gradient flex flex-col justify-between rounded-[20px] p-6 text-white lg:col-span-4"
          style={{ boxShadow: '0 10px 28px rgba(27, 42, 78, 0.14)' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white/14 text-[#A6CE39]">
                  <CalendarClock className="h-5 w-5" />
                </span>
                <h2 className="text-[16px] font-semibold text-white">
                  Sun 27 Dec
                </h2>
              </div>
              <span className="rounded-full bg-white/14 px-3 py-1 text-xs font-semibold text-white">
                {scheduleStatus === 'pending'
                  ? 'Pending'
                  : scheduleStatus === 'approved'
                    ? 'Approved'
                    : 'Returned'}
              </span>
            </div>

            <ul className="mt-5 space-y-2.5">
              {PENDING_SCHEDULE_SLOTS.map((slot) => (
                <li
                  key={slot.time}
                  className="flex items-center justify-between gap-3 rounded-[12px] bg-white/10 px-3.5 py-2.5 text-[13px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0 tabular-nums font-bold text-[#A6CE39]">
                      {slot.time}
                    </span>
                    <span className="truncate font-medium text-white">
                      {slot.segment}
                    </span>
                  </div>
                  <span className="shrink-0 tabular-nums text-xs text-white/70">
                    {slot.duration}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {scheduleStatus === 'pending' ? (
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setScheduleStatus('returned')}
                className="flex-1 rounded-full bg-white/14 py-2.5 text-[13px] font-semibold text-white hover:bg-white/20"
              >
                Return
              </button>
              <button
                type="button"
                onClick={() => setScheduleStatus('approved')}
                className="flex-1 rounded-full bg-[#A6CE39] py-2.5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                Approve
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setScheduleStatus('pending')}
              className="mt-6 w-full rounded-full bg-white/14 py-2.5 text-[13px] font-semibold text-white hover:bg-white/20"
            >
              Reset decision
            </button>
          )}
        </section>
      </div>

      {/* Log Absentee Contact Modal */}
      <Modal
        open={Boolean(activeAbsentee)}
        onClose={() => setActiveAbsentee(null)}
        eyebrow="Pastoral Follow Up"
        icon={<Phone className="h-5 w-5" />}
        title={activeAbsentee?.name ?? 'Log follow up'}
        description={
          activeAbsentee
            ? `${activeAbsentee.phone} · ${activeAbsentee.homecell}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setActiveAbsentee(null)}
              className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48] transition-colors hover:bg-[#F2F4F8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="log-absentee-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
            >
              Save outcome
            </button>
          </>
        }
      >
        <form id="log-absentee-form" onSubmit={handleLogAbsentee} className="space-y-4">
          <FormField id="abs-note" label="Outcome note" required>
            <textarea
              id="abs-note"
              rows={3}
              required
              value={absenteeNote}
              onChange={(e) => setAbsenteeNote(e.target.value)}
              placeholder="e.g. Travelling this week, expects to return Sunday."
              className={inputBaseClasses}
            />
          </FormField>
        </form>
      </Modal>

      {/* Prayer Detail Modal */}
      <Modal
        open={Boolean(activePrayer)}
        onClose={() => setActivePrayer(null)}
        eyebrow="Confidential Prayer Care"
        icon={<HeartHandshake className="h-5 w-5" />}
        title={activePrayer?.requester ?? 'Prayer request'}
        description={
          activePrayer
            ? `${activePrayer.visibility} · ${activePrayer.category}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => handleUpdatePrayer('Prayed')}
              className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#1B2A4E] transition-colors hover:bg-[#F2F4F8]"
            >
              Mark prayed
            </button>
            <button
              type="button"
              onClick={() => handleUpdatePrayer('Answered')}
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
            >
              Mark answered
            </button>
          </>
        }
      >
        {activePrayer && (
          <div className="space-y-4">
            <p className="rounded-[14px] bg-[#F2F4F8] p-4 text-[14px] text-[#363F48]">
              {activePrayer.summary}
            </p>
            <FormField id="pr-note" label="Pastoral note (private)">
              <textarea
                id="pr-note"
                rows={3}
                value={prayerNote}
                onChange={(e) => setPrayerNote(e.target.value)}
                placeholder="Private journal note..."
                className={inputBaseClasses}
              />
            </FormField>
          </div>
        )}
      </Modal>
    </div>
  );
}
