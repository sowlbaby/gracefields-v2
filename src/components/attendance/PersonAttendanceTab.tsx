import { useNavigate } from 'react-router-dom';
import { ChevronRight, Flame } from 'lucide-react';
import { CardHeader } from '../dashboard/ZonePrimitives';
import { InfoTooltip } from '../settings/SettingsPrimitives';
import { ProgressRing, StatusPill } from '../ui';
import { METHOD_ICONS } from './attendanceUi';
import { useServiceSession } from '../../context/AttendanceContext';
import { useAttendanceOps } from '../../context/AttendanceOpsContext';
import { CheckInMethod, ROLL_CALL_GROUPS, SERVICE_INSTANCES, serviceById } from '../../data/attendanceData';
import { PersonRecord } from '../../data/peopleData';

interface Row {
  key: string;
  date: string;
  service: string;
  type: 'Worship' | 'Small group';
  method: CheckInMethod | null;
  recordedBy: string;
  status: 'Present' | 'Absent' | 'Excused';
  live?: boolean;
}

const DOT: Record<Row['status'], string> = {
  Present: 'bg-[#3BA776]',
  Excused: 'bg-[#F0A23B]',
  Absent: 'bg-[#E5534B]/80',
};

/** The profile records use "Self check-in"; the attendance module uses "Self check in". */
const toMethod = (m: string): CheckInMethod => (m.replace('-', ' ') as CheckInMethod);

const ringColor = (v: number) => (v >= 75 ? '#A6CE39' : v >= 50 ? '#F0A23B' : '#E5534B');

const OPEN_SERVICE = serviceById(SERVICE_INSTANCES.find((s) => s.status === 'Open')?.id);

export function PersonAttendanceTab({ person }: { person: PersonRecord }) {
  const navigate = useNavigate();
  const session = useServiceSession(OPEN_SERVICE);
  const { rollCalls } = useAttendanceOps();
  const sameName = (n: string) => n.toLowerCase() === person.fullName.toLowerCase();

  // Participation: worship from service attendance, small group from group links (Homecell first).
  const worship = person.attendanceRate;
  const groupLinks = person.groups;
  const homecell = groupLinks.find((g) => g.type === 'Homecell');
  const smallGroup = homecell
    ? homecell.attendanceRate
    : groupLinks.length
      ? Math.round(groupLinks.reduce((a, g) => a + g.attendanceRate, 0) / groupLinks.length)
      : null;
  const score = smallGroup === null ? worship : Math.round(worship * 0.6 + smallGroup * 0.4);

  const weeks = person.last12Weeks;
  const presentWeeks = weeks.filter((w) => w.status === 'Present').length;
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0 && weeks[i].status === 'Present'; i--) streak++;

  // Live and freshly recorded marks come first, then the stored history.
  const rows: Row[] = [];
  const liveEntry = session.checkIns.find((c) => sameName(c.name));
  if (OPEN_SERVICE && liveEntry) {
    rows.push({
      key: `live-${liveEntry.id}`,
      date: `${OPEN_SERVICE.date}, ${liveEntry.time}`,
      service: OPEN_SERVICE.name,
      type: 'Worship',
      method: liveEntry.method,
      recordedBy: liveEntry.recordedBy,
      status: 'Present',
      live: true,
    });
  }
  ROLL_CALL_GROUPS.forEach((g) => {
    const member = g.members.find((m) => sameName(m.name));
    if (!member) return;
    g.meetings.forEach((mtg) => {
      const saved = rollCalls[mtg.id];
      const mark = saved?.marks[member.id];
      if (!saved || !mark) return;
      rows.push({
        key: `rc-${mtg.id}`,
        date: `${mtg.date}, ${saved.savedAt}`,
        service: g.name,
        type: 'Small group',
        method: mark.mark === 'Present' ? 'Roll call' : null,
        recordedBy: saved.savedBy,
        status: mark.mark,
      });
    });
  });
  person.attendanceHistory.forEach((h, i) => {
    const method = toMethod(h.method);
    const isGroup = method === 'Roll call';
    rows.push({
      key: `h-${i}`,
      date: h.date,
      service: h.service,
      type: isGroup ? 'Small group' : 'Worship',
      method: h.status === 'Present' ? method : null,
      recordedBy:
        h.status !== 'Present'
          ? 'System'
          : method === 'Self check in'
            ? 'Self'
            : method === 'Usher desk'
              ? 'Grace Twum'
              : (ROLL_CALL_GROUPS.find((g) => g.name === person.homecell)?.leader ?? 'Group leader'),
      status: h.status,
    });
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        {/* Participation score */}
        <section className="gf-card p-6 md:col-span-5">
          <div className="flex items-center gap-2">
            <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">Participation score</h3>
            <InfoTooltip text="Worship counts 60% and small group 40%. Headcounts never count toward a person's score." />
          </div>
          <div className="mt-4 flex items-center gap-5">
            <ProgressRing
              value={score}
              size={96}
              strokeWidth={9}
              progressColor={ringColor(score)}
              valueClassName="text-[22px] font-extrabold"
            />
            <div className="min-w-0 flex-1 space-y-3">
              {[
                { label: 'Worship', value: worship as number | null },
                { label: homecell ? 'Homecell' : 'Small group', value: smallGroup },
              ].map((part) => (
                <div key={part.label}>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-semibold text-[#5C636B]">{part.label}</span>
                    <span className="font-bold tabular-nums text-[#1B2A4E]">{part.value === null ? 'No group' : `${part.value}%`}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EEF1F6]">
                    <div
                      className="h-full rounded-full transition-[width] duration-700"
                      style={{ width: `${part.value ?? 0}%`, backgroundColor: ringColor(part.value ?? 0) }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 12 week strip */}
        <section className="gf-card p-6 md:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">Last 12 weeks</h3>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-[#8A919A]">
              {(['Present', 'Excused', 'Absent'] as const).map((s) => (
                <span key={s} className="inline-flex items-center gap-1">
                  <span className={`h-2.5 w-2.5 rounded-full ${DOT[s]}`} />
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-6 gap-2.5 sm:grid-cols-12">
            {weeks.map((wk) => (
              <div key={wk.weekLabel} title={`${wk.date} · ${wk.status}`} className="flex flex-col items-center gap-1.5">
                <span className={`h-7 w-7 rounded-full ${DOT[wk.status]}`} />
                <span className="text-[10px] font-semibold tabular-nums text-[#8A919A]">{wk.date.split(' ')[0]}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2 text-[12px] font-semibold">
            <span className="rounded-full bg-[#F2F4F8] px-3 py-1.5 text-[#363F48]">{presentWeeks} of 12 weeks present</span>
            {streak > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#A6CE39]/18 px-3 py-1.5 text-[#4A6114]">
                <Flame className="h-3.5 w-3.5" />
                {streak} week streak
              </span>
            )}
          </div>
        </section>
      </div>

      <section className="gf-card p-6">
        <CardHeader
          title="By service"
          action={
            <button
              type="button"
              onClick={() => navigate('/attendance/corrections')}
              className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:text-[#1B2A4E]"
            >
              Request a correction
              <ChevronRight className="h-4 w-4" />
            </button>
          }
        />
        {rows.length === 0 ? (
          <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#8A919A]">No check ins recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[#EEF1F6]">
            {rows.map((r) => {
              const Icon = r.method ? METHOD_ICONS[r.method] : null;
              return (
                <li key={r.key} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[140px_1fr_200px_auto]">
                  <span className="text-[12.5px] tabular-nums text-[#5C636B] sm:order-none">{r.date}</span>
                  <span className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:row-start-auto">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{r.service}</span>
                      {r.live && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#A6CE39]/20 px-2 py-0.5 text-[10.5px] font-bold text-[#4A6114]">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#6E9A12]" />
                          Today
                        </span>
                      )}
                    </span>
                    <span className="text-[11.5px] text-[#8A919A]">{r.type}</span>
                  </span>
                  <span className="col-span-2 row-start-3 flex min-w-0 items-center gap-1.5 text-[12.5px] text-[#5C636B] sm:col-span-1 sm:row-start-auto">
                    {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[#2B4373]" />}
                    <span className="truncate">{r.method ? `${r.method} · ${r.recordedBy}` : 'Not recorded'}</span>
                  </span>
                  <span className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto">
                    <StatusPill
                      label={r.status}
                      variant={r.status === 'Present' ? 'active' : r.status === 'Excused' ? 'warning' : 'danger'}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
