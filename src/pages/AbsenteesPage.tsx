import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ListChecks,
  MessageCircle,
  Phone,
  PhoneCall,
  RotateCcw,
  Search,
  UserX,
  X,
} from 'lucide-react';
import { toWhatsAppHref } from '../components/people/personVisuals';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import { Avatar } from '../components/attendance/attendanceUi';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { Absentee, ExcuseReason, FOLLOW_UP_STATUSES, FollowUpStatus } from '../data/attendanceData';
import { useSettings } from '../context/SettingsContext';
import { getSetting } from '../settings/resolver';
import { scopeOfName } from '../settings/processes';
import { useSettingValue } from '../settings/useProcessRules';

const STATUS_STYLES: Record<FollowUpStatus, string> = {
  New: 'bg-[#E5534B]/12 text-[#A42E27]',
  Assigned: 'bg-[#F0A23B]/15 text-[#945B12]',
  Contacted: 'bg-[#5B84D6]/14 text-[#2B4C8F]',
  Resolved: 'bg-[#3BA776]/12 text-[#246E4C]',
};

type TypeFilter = 'All' | Absentee['type'];

export function AbsenteesPage() {
  const navigate = useNavigate();
  const { absentees, excuseAbsentee, restoreAbsentee, setFollowUp } = useAttendanceOps();
  const excuseReasons = useSettingValue<string[]>('attendance.excuseReasons');
  const [type, setType] = useState<TypeFilter>('All');
  const [status, setStatus] = useState<FollowUpStatus | 'All'>('All');
  const [branch, setBranch] = useState('All');
  const [query, setQuery] = useState('');
  const [excusingId, setExcusingId] = useState<string | null>(null);
  const { state: settingsState } = useSettings();
  const limitScope = scopeOfName(branch === 'All' ? undefined : branch);
  const worshipLimit = Number(getSetting(settingsState, 'attendance.absentWorship', limitScope).value);
  const groupLimit = Number(getSetting(settingsState, 'attendance.absentSmallGroup', limitScope).value);
  const notify = String(getSetting(settingsState, 'attendance.notify', limitScope).value);
  /** Who gets the alert, from Settings > Attendance. The group's own leader when it is the Homecell leader. */
  const alertTo = (a: Absentee) => (notify === 'Homecell leader' || (notify === 'HOD' && a.type === 'Small group') ? a.leader : notify);
  const [toast, setToast] = useState<{ msg: string; restore?: { absentee: Absentee; index: number } } | null>(null);

  const showToast = (msg: string, restore?: { absentee: Absentee; index: number }) => {
    setToast({ msg, restore });
    window.setTimeout(() => setToast((t) => (t?.msg === msg ? null : t)), restore ? 6000 : 2600);
  };

  const branches = useMemo(() => ['All', ...Array.from(new Set(absentees.map((a) => a.branch)))], [absentees]);
  const rows = absentees.filter(
    (a) =>
      (type === 'All' || a.type === type) &&
      (status === 'All' || a.followUp === status) &&
      (branch === 'All' || a.branch === branch) &&
      (!query.trim() || `${a.name} ${a.group} ${a.leader}`.toLowerCase().includes(query.trim().toLowerCase())),
  );

  const byGroup = Object.entries(
    absentees
      .filter((a) => a.followUp !== 'Resolved')
      .reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.group]: (acc[a.group] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]);

  const count = (s: FollowUpStatus) => absentees.filter((a) => a.followUp === s).length;
  const kpis = [
    { label: 'Open flags', value: absentees.length - count('Resolved'), icon: UserX, tint: 'bg-[#E5534B]/12 text-[#A42E27]' },
    { label: 'Not yet assigned', value: count('New'), icon: AlertTriangle, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Contacted', value: count('Contacted'), icon: PhoneCall, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Resolved', value: count('Resolved'), icon: CheckCircle2, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
  ];

  const handleExcuse = (a: Absentee, reason: ExcuseReason) => {
    const index = absentees.findIndex((x) => x.id === a.id);
    excuseAbsentee(a.id, reason);
    setExcusingId(null);
    showToast(`${a.name} excused · ${reason}`, { absentee: a, index });
  };

  const chip = (active: boolean) =>
    `min-h-[36px] rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
      active ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E6EAF2]'
    }`;

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title="Absentees"
        subtitle={`Flagged after ${worshipLimit} missed services or ${groupLimit} missed group meetings in a row`}
        tooltip="Headcounts never count toward absences. Excusing someone removes the flag and resets their streak."
        overlapBelow
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${kpi.tint}`}>
              <kpi.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{kpi.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{kpi.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="gf-card p-4 sm:p-6 xl:col-span-9">
          <CardHeader
            title="Follow up list"
            action={<span className="text-[12px] font-semibold text-[#8A919A]">{rows.length} shown</span>}
          />

          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, group or leader"
                aria-label="Search absentees"
                className="h-11 w-full rounded-full border border-[#DDE0E6] bg-[#F7F8FB] pr-4 pl-11 text-[13px] outline-none focus:border-[#A6CE39] focus:bg-white"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {(['All', 'Worship', 'Small group'] as TypeFilter[]).map((t) => (
                <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={chip(type === t)}>
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <select
                aria-label="Follow up status"
                value={status}
                onChange={(e) => setStatus(e.target.value as FollowUpStatus | 'All')}
                className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] outline-none"
              >
                <option value="All">All statuses</option>
                {FOLLOW_UP_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="Branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] outline-none"
              >
                {branches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'All' ? 'All branches' : b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-14 text-center">
              <CheckCircle2 className="h-10 w-10 text-[#A6CE39]" />
              <p className="text-[15px] font-bold text-[#1B2A4E]">No absentees match</p>
              <p className="text-[13px] text-[#5C636B]">Try another filter.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {rows.map((a) => (
                <li key={a.id} className="py-3.5">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar initials={a.initials} name={a.name} size={42} />
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{a.name}</p>
                        <p className="truncate text-[11.5px] text-[#5C636B]">
                          {a.type} · {a.group} · {a.branch}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:w-[360px]">
                      <div>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[12.5px] font-extrabold tabular-nums ${
                            a.weeksMissed > (a.type === 'Worship' ? worshipLimit : groupLimit) ? 'bg-[#E5534B]/12 text-[#A42E27]' : 'bg-[#F0A23B]/15 text-[#945B12]'
                          }`}
                        >
                          {a.weeksMissed} missed
                        </span>
                        <p className="text-[11px] text-[#8A919A]">Last {a.lastAttended}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-[#1B2A4E]">{alertTo(a)}</p>
                        <select
                          aria-label={`Follow up status for ${a.name}`}
                          value={a.followUp}
                          onChange={(e) => {
                            setFollowUp(a.id, e.target.value as FollowUpStatus);
                            showToast(`${a.name} · ${e.target.value}`);
                          }}
                          className={`mt-0.5 rounded-full border-0 px-2.5 py-1 text-[11px] font-bold outline-none ${STATUS_STYLES[a.followUp]}`}
                        >
                          {FOLLOW_UP_STATUSES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`tel:${a.phone.replace(/\s/g, '')}`}
                        aria-label={`Call ${a.name}`}
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]"
                      >
                        <Phone className="h-4 w-4" />
                      </a>
                      <a
                        href={toWhatsAppHref(a.phone)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp ${a.name}`}
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B8D4B] hover:bg-[#F7F8FB]"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => navigate(`/visitors/tasks?person=${encodeURIComponent(a.name)}`)}
                        aria-label={`Open follow up task for ${a.name}`}
                        title="Open task"
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]"
                      >
                        <ListChecks className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-expanded={excusingId === a.id}
                        onClick={() => setExcusingId(excusingId === a.id ? null : a.id)}
                        className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
                      >
                        {excusingId === a.id ? 'Cancel' : 'Excuse'}
                      </button>
                    </div>
                  </div>
                  {excusingId === a.id && (
                    <div className="gf-feed-in mt-3 flex flex-wrap items-center gap-2 lg:pl-[54px]">
                      <span className="text-[12px] font-semibold text-[#5C636B]">Reason</span>
                      {excuseReasons.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleExcuse(a, r)}
                          className="min-h-[36px] rounded-full border border-[#E6EAF2] bg-[#F7F8FB] px-3.5 text-[12px] font-semibold text-[#363F48] hover:border-[#F0A23B]"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="gf-card h-fit p-5 xl:col-span-3">
          <CardHeader title="By group" />
          <ul className="space-y-3">
            {byGroup.map(([name, n]) => (
              <li key={name}>
                <button type="button" onClick={() => setQuery(query === name ? '' : name)} className="w-full text-left">
                  <span className="flex items-center justify-between text-[12.5px]">
                    <span className={`truncate font-semibold ${query === name ? 'text-[#1B2A4E]' : 'text-[#5C636B]'}`}>
                      {name}
                    </span>
                    <span className="font-bold tabular-nums text-[#1B2A4E]">{n}</span>
                  </span>
                  <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[#EEF1F6]">
                    <span
                      className="block h-full rounded-full bg-[#E5534B]/75"
                      style={{ width: `${(n / byGroup[0][1]) * 100}%` }}
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] py-2 pr-2 pl-5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast.msg}
          {toast.restore ? (
            <button
              type="button"
              onClick={() => {
                restoreAbsentee(toast.restore!.absentee, toast.restore!.index);
                setToast(null);
              }}
              className="ml-1 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/14 px-3.5 text-[13px] font-bold text-[#A6CE39] hover:bg-white/22"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo
            </button>
          ) : (
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setToast(null)}
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/14"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
