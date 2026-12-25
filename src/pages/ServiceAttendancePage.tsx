import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Clock,
  CalendarX,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Percent,
  QrCode,
  ScanLine,
  Search,
  Smartphone,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { AttendanceHeroCard, heroGhostButtonClass } from '../components/attendance/AttendanceHeroCard';
import { Avatar, METHOD_ICONS, softTileClass } from '../components/attendance/attendanceUi';
import { EditsLogTable } from '../components/attendance/EditsLogTable';
import { EMPTY_HEADCOUNT, HeadcountForm, headcountTotal } from '../components/attendance/HeadcountForm';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { EmptyState, Modal, ProgressRing } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useServiceSession } from '../context/AttendanceContext';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import {
  ExcuseReason,
  ExpectedMember,
  ServiceInstance,
  serviceById,
} from '../data/attendanceData';
import { useSettingValue } from '../settings/useProcessRules';

type SessionTab = 'overview' | 'checked-in' | 'not-checked-in' | 'visitors' | 'headcount' | 'edits';

function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Bar from window open to close, with the start time and the latest check in marked. */
function WindowTimeline({ svc, lastTime }: { svc: ServiceInstance; lastTime?: string }) {
  const open = toMinutes(svc.windowOpens);
  const span = toMinutes(svc.windowCloses) - open;
  const at = (time: string) => Math.max(0, Math.min(100, ((toMinutes(time) - open) / span) * 100));
  const progress = lastTime ? at(lastTime) : 0;

  return (
    <div className="relative h-2.5 rounded-full bg-[#EEF1F6]">
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-[#A6CE39] transition-[width] duration-700"
        style={{ width: `${progress}%` }}
      />
      <span
        className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 rounded bg-[#1B2A4E]"
        style={{ left: `${at(svc.startTime)}%` }}
        aria-hidden="true"
      />
      {lastTime && (
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-[#A6CE39] shadow"
          style={{ left: `${progress}%` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function windowLabel(svc: ServiceInstance, closed: boolean) {
  if (closed) return 'Session closed';
  if (svc.status === 'Upcoming') return `Check in opens ${svc.windowOpens}`;
  return `Check in open, closes ${svc.windowCloses}`;
}

export function ServiceAttendancePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { role } = useAuthRole();
  const svc = serviceById(id);

  const session = useServiceSession(svc);
  const { addHeadcount } = useAttendanceOps();
  const windowDays = useSettingValue<number>('attendance.correctionDays', svc?.branch);
  const excuseReasons = useSettingValue<string[]>('attendance.excuseReasons', svc?.branch);
  const { closed, counts, present, checkIns, notCheckedIn, edits, freshId } = session;

  const [headcount, setHeadcount] = useState(EMPTY_HEADCOUNT);
  const [headcountNote, setHeadcountNote] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [excusingId, setExcusingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [closeOpen, setCloseOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const tab = (searchParams.get('tab') as SessionTab) || 'overview';
  const setTab = (next: SessionTab) =>
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const isOpen = svc?.status === 'Open' && !closed;

  const filteredCheckIns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? checkIns.filter((c) => `${c.name} ${c.group}`.toLowerCase().includes(q)) : checkIns;
  }, [checkIns, search]);

  if (!svc) {
    return (
      <div className="pb-10">
        <EmptyState
          icon={<CalendarX className="h-6 w-6" />}
          title="Service not found"
          description="It may have been removed or the link is out of date."
          action={
            <button
              type="button"
              onClick={() => navigate('/attendance')}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Back to Attendance
            </button>
          }
        />
      </div>
    );
  }

  const pct = svc.expected ? Math.round((present / svc.expected) * 100) : 0;
  const canMark = !closed && svc.status !== 'Upcoming';

  const markPresent = (ids: string[]) => {
    const marked = session.markPresent(ids, role.personaName);
    if (!marked) return;
    setSelected((prev) => prev.filter((x) => !ids.includes(x)));
    const first = notCheckedIn.find((m) => ids.includes(m.id));
    showToast(marked === 1 && first ? `${first.name} marked present` : `${marked} marked present`);
  };

  const markExcused = (member: ExpectedMember, reason: ExcuseReason) => {
    session.markExcused(member.id, reason);
    setExcusingId(null);
    setSelected((prev) => prev.filter((x) => x !== member.id));
    showToast(`${member.name} excused · ${reason}`);
  };

  const handleClose = () => {
    session.closeSession(role.personaName);
    setCloseOpen(false);
    showToast('Session closed and locked');
  };

  const handleReopen = () => {
    session.reopenSession(role.personaName);
    showToast('Session reopened');
  };

  const handleHeadcountSave = () => {
    addHeadcount({
      ...headcount,
      serviceName: svc.name,
      date: svc.date,
      branch: svc.branch,
      note: headcountNote.trim(),
      recordedBy: role.personaName,
    });
    showToast(`Headcount saved · ${headcountTotal(headcount).toLocaleString('en-GH')} total`);
    setHeadcount(EMPTY_HEADCOUNT);
    setHeadcountNote('');
  };

  const tabs: { id: SessionTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'checked-in', label: 'Checked in', count: present },
    { id: 'not-checked-in', label: 'Not checked in', count: notCheckedIn.length },
    { id: 'visitors', label: 'Visitors', count: session.visitors.length },
    { id: 'headcount', label: 'Headcount' },
    { id: 'edits', label: 'Edits log', count: edits.length },
  ];

  const sessionKpis = [
    {
      label: `Present of ${svc.expected.toLocaleString('en-GH')} expected`,
      value: present.toLocaleString('en-GH'),
      icon: Users,
      tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
      progress: pct,
    },
    { label: 'Check in rate', value: `${pct}%`, icon: Percent, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Visitors', value: counts.visitors.toLocaleString('en-GH'), icon: UserPlus, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    {
      label: closed ? 'Session closed' : svc.status === 'Upcoming' ? 'Check in opens' : 'Check in closes',
      value: svc.status === 'Upcoming' ? svc.windowOpens : svc.windowCloses,
      icon: Clock,
      tint: 'bg-[#E3F4F2] text-[#1D6E66]',
    },
  ];

  const methodTiles = [
    { label: 'Self check in', value: counts.self, icon: Smartphone, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Usher desk', value: counts.usher, icon: ScanLine, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Roll call', value: counts.roll, icon: ClipboardCheck, tint: 'bg-[#E9F0FB] text-[#2B4373]' },
    { label: 'Visitors', value: counts.visitors, icon: UserPlus, tint: 'bg-[#FDF1E1] text-[#945B12]' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title={svc.name}
        subtitle={`${svc.date} · ${svc.startTime} · ${svc.branch} · ${windowLabel(svc, closed)}`}
        status={
          isOpen ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3BA776]/25 px-3 py-1 text-xs font-bold text-white">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#A6CE39] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#A6CE39]" />
              </span>
              Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
              {closed && <Lock className="h-3 w-3" />}
              {closed ? 'Closed' : svc.status}
            </span>
          )
        }
        overlapBelow
        extraActions={
          closed ? (
            <button
              type="button"
              onClick={handleReopen}
              title={`Allowed within ${windowDays} days`}
              className={heroGhostButtonClass}
            >
              <Unlock className="h-4 w-4" />
              Reopen
            </button>
          ) : (
            svc.status === 'Open' && (
              <button type="button" onClick={() => setCloseOpen(true)} className={heroGhostButtonClass}>
                <Lock className="h-4 w-4" />
                Close session
              </button>
            )
          )
        }
      />

      {/* Live KPI cards overlapping the hero */}
      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4" aria-live="polite">
        {sessionKpis.map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${kpi.tint}`}>
              <kpi.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{kpi.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{kpi.label}</p>
              {kpi.progress !== undefined && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EEF1F6]">
                  <div
                    className="h-full rounded-full bg-[#A6CE39] transition-[width] duration-700"
                    style={{ width: `${Math.min(100, kpi.progress)}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Session tabs + desk tools */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Service attendance sections"
          className="max-w-full overflow-x-auto gf-no-scrollbar"
        >
          <div className="inline-flex rounded-full bg-white p-1 gf-soft-shadow">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                    active ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:text-[#1B2A4E]'
                  }`}
                >
                  {t.label}
                  {t.count !== undefined && t.count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F2F4F8] text-[#5C636B]'
                      }`}
                    >
                      {t.count.toLocaleString('en-GH')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/attendance/usher?service=${svc.id}`)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
          >
            <ScanLine className="h-4 w-4 text-[#2B4373]" />
            Usher desk
          </button>
          <button
            type="button"
            onClick={() => navigate(`/attendance/qr/${svc.id}`)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
          >
            <QrCode className="h-4 w-4 text-[#2B4373]" />
            QR display
          </button>
        </div>
      </div>

      {closed && (
        <div className="flex flex-wrap items-center gap-3 rounded-[16px] border border-[#DDE0E6] bg-white px-5 py-3 text-[13px] font-semibold text-[#1B2A4E]">
          <Lock className="h-4 w-4 text-[#5C636B]" />
          Record locked. Reopen within {windowDays} days to make changes.
        </div>
      )}

      {/* === Overview === */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="gf-card p-6 lg:col-span-7">
            <CardHeader title="Check in breakdown" />
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <div className="flex flex-col items-center">
                <ProgressRing
                  value={pct}
                  size={148}
                  strokeWidth={12}
                  progressColor="#A6CE39"
                  label="Check in"
                  valueClassName="text-[28px] font-extrabold"
                />
                <p className="mt-2 text-[12px] font-semibold text-[#8A919A]">Check in rate</p>
              </div>
              <div className="grid w-full flex-1 grid-cols-2 gap-3">
                {methodTiles.map((tile) => (
                  <div key={tile.label} className={`${softTileClass} flex items-center gap-3 p-4`}>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${tile.tint}`}>
                      <tile.icon className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[22px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                        {tile.value.toLocaleString('en-GH')}
                      </p>
                      <p className="mt-1 truncate text-[12px] font-semibold text-[#5C636B]">{tile.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Check in window timeline */}
            <div className="mt-6 border-t border-[#EEF1F6] pt-5">
              <div className="mb-3 flex items-center justify-between text-[12px] font-semibold text-[#5C636B]">
                <span>Check in window</span>
                {checkIns[0] && <span className="tabular-nums">Last check in {checkIns[0].time}</span>}
              </div>
              <WindowTimeline svc={svc} lastTime={checkIns[0]?.time} />
              <div className="mt-2 flex justify-between text-[11.5px] font-semibold tabular-nums text-[#8A919A]">
                <span>Opens {svc.windowOpens}</span>
                <span>Starts {svc.startTime}</span>
                <span>Closes {svc.windowCloses}</span>
              </div>
            </div>
          </section>

          <section className="gf-card p-6 lg:col-span-5">
            <CardHeader
              title="Live feed"
              action={
                isOpen ? (
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#246E4C]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#3BA776]" />
                    Live
                  </span>
                ) : null
              }
            />
            {checkIns.length === 0 ? (
              <p className="py-8 text-center text-[13px] font-medium text-[#8A919A]">No check ins yet</p>
            ) : (
              <ul className="divide-y divide-[#EEF1F6]">
                {checkIns.slice(0, 10).map((c) => {
                  const Icon = METHOD_ICONS[c.method];
                  return (
                    <li
                      key={c.id}
                      className={`flex h-14 items-center gap-3 rounded-[10px] px-1 ${c.id === freshId ? 'gf-feed-in' : ''}`}
                    >
                      <Avatar initials={c.initials} name={c.name} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{c.name}</p>
                        <p className="truncate text-[11.5px] text-[#5C636B]">{c.group}</p>
                      </div>
                      <span title={c.method} className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] text-[#2B4373]">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="w-11 text-right text-[12px] font-semibold tabular-nums text-[#8A919A]">{c.time}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* === Checked in === */}
      {tab === 'checked-in' && (
        <section className="gf-card p-6">
          <CardHeader
            title="Checked in"
            action={
              <label className="relative block w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or group"
                  aria-label="Search checked in"
                  className="h-10 w-full rounded-full border border-[#DDE0E6] bg-[#F7F8FB] pr-4 pl-10 text-[13px] outline-none focus:border-[#A6CE39] focus:bg-white"
                />
              </label>
            }
          />
          {filteredCheckIns.length === 0 ? (
            <p className="py-10 text-center text-[13px] font-medium text-[#8A919A]">No matches</p>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="bg-[#F7F8FB] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                      <th className="rounded-l-[10px] px-3 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Group</th>
                      <th className="px-3 py-2.5">Method</th>
                      <th className="px-3 py-2.5">Time</th>
                      <th className="rounded-r-[10px] px-3 py-2.5">Recorded by</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F6]">
                    {filteredCheckIns.map((c) => {
                      const Icon = METHOD_ICONS[c.method];
                      return (
                        <tr key={c.id} className="h-14 hover:bg-[#F7F8FB]">
                          <td className="px-3">
                            <span className="flex items-center gap-3">
                              <Avatar initials={c.initials} name={c.name} size={32} />
                              <span className="font-bold text-[#1B2A4E]">{c.name}</span>
                            </span>
                          </td>
                          <td className="px-3 text-[#5C636B]">{c.group}</td>
                          <td className="px-3">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[11.5px] font-semibold text-[#2B4373]">
                              <Icon className="h-3.5 w-3.5" />
                              {c.method}
                            </span>
                          </td>
                          <td className="px-3 tabular-nums text-[#5C636B]">{c.time}</td>
                          <td className="px-3 text-[#5C636B]">{c.recordedBy}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-[#EEF1F6] md:hidden">
                {filteredCheckIns.map((c) => (
                  <li key={c.id} className="flex min-h-[56px] items-center gap-3 py-2">
                    <Avatar initials={c.initials} name={c.name} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{c.name}</p>
                      <p className="truncate text-[11.5px] text-[#5C636B]">
                        {c.method} · {c.recordedBy}
                      </p>
                    </div>
                    <span className="text-[12px] font-semibold tabular-nums text-[#8A919A]">{c.time}</span>
                  </li>
                ))}
              </ul>
              {present > checkIns.length && (
                <p className="mt-4 text-center text-[12px] font-medium text-[#8A919A]">
                  Showing latest {filteredCheckIns.length} of {present.toLocaleString('en-GH')}
                </p>
              )}
            </>
          )}
        </section>
      )}

      {/* === Not checked in === */}
      {tab === 'not-checked-in' && (
        <section className="gf-card p-6">
          <CardHeader
            title="Expected members"
            action={
              <button
                type="button"
                disabled={!canMark || selected.length === 0}
                onClick={() => markPresent(selected)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] transition-opacity hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Check className="h-4 w-4" />
                Mark present{selected.length > 0 ? ` (${selected.length})` : ''}
              </button>
            }
          />
          {notCheckedIn.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-[#246E4C]" />}
              title="Everyone accounted for"
              description="All expected members are checked in or excused."
            />
          ) : (
            <>
              <label className="mb-1 flex h-10 items-center gap-3 px-1 text-[12px] font-semibold text-[#5C636B]">
                <input
                  type="checkbox"
                  disabled={!canMark}
                  checked={selected.length === notCheckedIn.length}
                  onChange={(e) => setSelected(e.target.checked ? notCheckedIn.map((m) => m.id) : [])}
                  className="h-4 w-4 accent-[#1B2A4E]"
                />
                Select all {notCheckedIn.length}
              </label>
              <ul className="divide-y divide-[#EEF1F6] border-t border-[#EEF1F6]">
                {notCheckedIn.map((m) => (
                  <li key={m.id} className="py-2">
                    <div className="flex min-h-[48px] flex-wrap items-center gap-3 px-1">
                      <input
                        type="checkbox"
                        disabled={!canMark}
                        aria-label={`Select ${m.name}`}
                        checked={selected.includes(m.id)}
                        onChange={(e) =>
                          setSelected((prev) => (e.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id)))
                        }
                        className="h-4 w-4 accent-[#1B2A4E]"
                      />
                      <Avatar initials={m.initials} name={m.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{m.name}</p>
                        <p className="truncate text-[11.5px] text-[#5C636B]">
                          {m.group} · Last {m.lastAttended}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={!canMark}
                          onClick={() => markPresent([m.id])}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Present
                        </button>
                        <button
                          type="button"
                          disabled={!canMark}
                          aria-expanded={excusingId === m.id}
                          onClick={() => setExcusingId((prev) => (prev === m.id ? null : m.id))}
                          className="inline-flex min-h-[38px] items-center rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Excused
                        </button>
                      </div>
                    </div>
                    {excusingId === m.id && (
                      <div className="gf-feed-in mt-2 ml-8 flex flex-wrap gap-2 pb-1">
                        {excuseReasons.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => markExcused(m, r)}
                            className="min-h-[34px] rounded-full border border-[#E6EAF2] bg-[#F7F8FB] px-3.5 text-[12px] font-semibold text-[#363F48] hover:border-[#A6CE39] hover:bg-[#F1F8E0]"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {/* === Visitors === */}
      {tab === 'visitors' && (
        <section className="gf-card p-6">
          <CardHeader
            title="Visitors at this service"
            action={
              <button
                type="button"
                onClick={() => navigate('/visitors/register')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                <UserPlus className="h-4 w-4" />
                Register visitor
              </button>
            }
          />
          {session.visitors.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No visitors yet"
              description="Visitors registered at this service will show here."
            />
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {session.visitors.map((v) => (
                <li key={v.id} className="flex h-14 items-center gap-3">
                  <Avatar initials={v.initials} name={v.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{v.name}</p>
                    <p className="truncate text-[11.5px] text-[#5C636B]">Invited by {v.invitedBy}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      v.visitNumber >= 3
                        ? 'bg-[#A6CE39] text-[#1B2A4E]'
                        : v.visitNumber === 1
                          ? 'bg-[#FDF1E1] text-[#945B12]'
                          : 'bg-[#E8ECF5] text-[#1B2A4E]'
                    }`}
                  >
                    {v.visitNumber >= 3 ? 'Regular visitor' : v.visitNumber === 1 ? 'First visit' : `Visit ${v.visitNumber}`}
                  </span>
                  <span className="w-11 text-right text-[12px] font-semibold tabular-nums text-[#8A919A]">{v.time}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* === Headcount === */}
      {tab === 'headcount' && (
        <HeadcountForm
          className="max-w-3xl"
          values={headcount}
          onChange={setHeadcount}
          note={headcountNote}
          onNoteChange={setHeadcountNote}
          disabled={closed}
          onSubmit={handleHeadcountSave}
        />
      )}

      {/* === Edits log === */}
      {tab === 'edits' && (
        <section className="gf-card p-6">
          <CardHeader title="Edits log" />
          <EditsLogTable edits={edits} />
        </section>
      )}

      <Modal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title="Close session?"
        description={`Locks ${svc.name}. You can reopen within ${windowDays} days.`}
        icon={<Lock className="h-5 w-5" />}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCloseOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-bold text-white hover:bg-[#2B4373]"
            >
              Close session
            </button>
          </>
        }
      >
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { label: 'Present', value: present },
            { label: 'Not checked in', value: notCheckedIn.length },
            { label: 'Visitors', value: counts.visitors },
          ].map((s) => (
            <div key={s.label} className={`${softTileClass} p-3`}>
              <p className="text-[20px] font-extrabold tabular-nums text-[#1B2A4E]">{s.value.toLocaleString('en-GH')}</p>
              <p className="text-[11.5px] font-semibold text-[#5C636B]">{s.label}</p>
            </div>
          ))}
        </div>
      </Modal>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
