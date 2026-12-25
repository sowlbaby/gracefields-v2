import { ReactNode, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCheck, CheckCircle2, CircleDashed, Cloud, Pencil, UserCheck, UserX, WifiOff } from 'lucide-react';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import { Avatar } from '../components/attendance/attendanceUi';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { MemberMark, useAttendanceOps } from '../context/AttendanceOpsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  GroupMeeting,
  ROLL_CALL_GROUPS,
  RollCallGroup,
  RollMark,
} from '../data/attendanceData';
import { useSettings } from '../context/SettingsContext';
import { getSetting } from '../settings/resolver';
import { scopeOfName } from '../settings/processes';
import { useSettingValue } from '../settings/useProcessRules';

const MARKS: { mark: RollMark; active: string }[] = [
  { mark: 'Present', active: 'bg-[#A6CE39] text-[#1B2A4E] border-[#A6CE39]' },
  { mark: 'Absent', active: 'bg-[#E5534B] text-white border-[#E5534B]' },
  { mark: 'Excused', active: 'bg-[#F0A23B] text-[#1B2A4E] border-[#F0A23B]' },
];

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/** One meeting's marks. Keyed by meeting so switching meetings starts from that meeting's saved state. */
function RollCallSheet({ group, meeting, toolbar }: { group: RollCallGroup; meeting: GroupMeeting; toolbar: ReactNode }) {
  const navigate = useNavigate();
  const { role } = useAuthRole();
  const { rollCalls, saveRollCall } = useAttendanceOps();
  const online = useOnline();
  const excuseReasons = useSettingValue<string[]>('attendance.excuseReasons', group.branch);
  const saved = rollCalls[meeting.id];
  const { state: settingsState } = useSettings();
  const groupLimit = Number(getSetting(settingsState, 'attendance.absentSmallGroup', scopeOfName(group.branch)).value);

  const [marks, setMarks] = useState<Record<string, MemberMark>>(() => saved?.marks ?? {});
  const [editing, setEditing] = useState(!saved);
  const [openReason, setOpenReason] = useState<string | null>(null);

  const total = group.members.length;
  const tally = useMemo(() => {
    const t = { Present: 0, Absent: 0, Excused: 0 };
    Object.values(marks).forEach((m) => {
      t[m.mark] += 1;
    });
    return t;
  }, [marks]);
  const unmarked = total - tally.Present - tally.Absent - tally.Excused;
  const needsReason = group.members.filter((m) => marks[m.id]?.mark === 'Excused' && !marks[m.id]?.reason).length;
  const canSave = unmarked === 0 && needsReason === 0;

  const setMark = (id: string, mark: RollMark) => {
    setMarks((prev) => ({
      ...prev,
      [id]: { mark, reason: mark === 'Excused' ? prev[id]?.reason : undefined },
    }));
    setOpenReason(mark === 'Excused' ? id : null);
  };

  const markRestPresent = () =>
    setMarks((prev) => {
      const next = { ...prev };
      group.members.forEach((m) => {
        if (!next[m.id]) next[m.id] = { mark: 'Present' };
      });
      return next;
    });

  const handleSave = () => {
    saveRollCall(group, meeting, marks, role.personaName);
    setEditing(false);
    setOpenReason(null);
  };

  const kpis = [
    {
      label: `Present of ${total}`,
      value: tally.Present,
      icon: UserCheck,
      tint: 'bg-[#F1F8E0] text-[#4A6114]',
    },
    {
      label: 'Absent',
      value: tally.Absent,
      icon: UserX,
      tint: 'bg-[#E5534B]/12 text-[#A42E27]',
    },
    {
      label: 'Excused',
      value: tally.Excused,
      icon: CheckCheck,
      tint: 'bg-[#FDF1E1] text-[#945B12]',
    },
    {
      label: 'Not marked',
      value: unmarked,
      icon: CircleDashed,
      tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    },
  ];

  return (
    <>
      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4" aria-live="polite">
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

      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] sm:flex-row">{toolbar}</div>

      {!online && (
        <div className="flex items-center gap-3 rounded-[16px] bg-[#F0A23B]/15 px-5 py-3 text-[13px] font-semibold text-[#945B12]">
          <WifiOff className="h-4 w-4" />
          You are offline. Marks save on this device and sync when you reconnect.
        </div>
      )}

      {saved && !editing ? (
        <section className="gf-card p-6">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#3BA776]/14 text-[#246E4C]">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[18px] font-bold text-[#1B2A4E]">Roll call saved</h3>
                {saved.synced ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#3BA776]/12 px-2.5 py-1 text-[11px] font-bold text-[#246E4C]">
                    <Cloud className="h-3 w-3" />
                    Synced
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A23B]/15 px-2.5 py-1 text-[11px] font-bold text-[#945B12]">
                    <WifiOff className="h-3 w-3" />
                    Saved, will sync
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[13px] text-[#5C636B]">
                {tally.Present} present · {tally.Absent} absent · {tally.Excused} excused · {saved.savedBy}, {saved.savedAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
            >
              <Pencil className="h-4 w-4 text-[#2B4373]" />
              Edit marks
            </button>
          </div>

          {saved.followUps.length > 0 && (
            <div className="mt-5 rounded-[12px] border border-[#E5534B]/25 bg-[#E5534B]/[0.06] p-4">
              <p className="flex items-center gap-2 text-[13px] font-bold text-[#A42E27]">
                <AlertTriangle className="h-4 w-4" />
                Follow up created for {group.leader}
              </p>
              <p className="mt-1 text-[12.5px] text-[#5C636B]">
                {saved.followUps.join(', ')} missed {groupLimit} meetings in a row.
              </p>
              <button
                type="button"
                onClick={() => navigate('/attendance/absentees')}
                className="mt-3 inline-flex min-h-[38px] items-center rounded-full bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] ring-1 ring-[#DDE0E6] hover:bg-[#F7F8FB]"
              >
                View absentees
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="gf-card p-4 sm:p-6">
          <CardHeader
            title="Members"
            action={
              <button
                type="button"
                onClick={markRestPresent}
                disabled={unmarked === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1B2A4E] px-4 text-[12.5px] font-bold text-white hover:bg-[#2B4373] disabled:opacity-40"
              >
                <CheckCheck className="h-4 w-4" />
                {unmarked === total ? 'Mark all present' : 'Mark rest present'}
              </button>
            }
          />
          <ul className="divide-y divide-[#EEF1F6]">
            {group.members.map((m) => {
              const current = marks[m.id];
              return (
                <li key={m.id} className="py-2.5">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar initials={m.initials} name={m.name} size={40} />
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{m.name}</p>
                        <p className="truncate text-[11.5px] text-[#5C636B]">
                          Last {m.lastAttended}
                          {m.missedStreak > 0 && (
                            <span className="font-semibold text-[#945B12]"> · missed {m.missedStreak} in a row</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 sm:w-[300px]" role="radiogroup" aria-label={`Mark ${m.name}`}>
                      {MARKS.map((opt) => (
                        <button
                          key={opt.mark}
                          type="button"
                          role="radio"
                          aria-checked={current?.mark === opt.mark}
                          onClick={() => setMark(m.id, opt.mark)}
                          className={`min-h-[44px] rounded-[12px] border text-[13px] font-bold transition-colors ${
                            current?.mark === opt.mark
                              ? opt.active
                              : 'border-[#E6EAF2] bg-white text-[#5C636B] hover:border-[#C3CCD9]'
                          }`}
                        >
                          {opt.mark}
                        </button>
                      ))}
                    </div>
                  </div>
                  {current?.mark === 'Excused' && (openReason === m.id || !current.reason) && (
                    <div className="gf-feed-in mt-2.5 flex flex-wrap gap-2 sm:pl-[52px]">
                      {excuseReasons.map((r) => (
                        <button
                          key={r}
                          type="button"
                          aria-pressed={current.reason === r}
                          onClick={() => {
                            setMarks((prev) => ({
                              ...prev,
                              [m.id]: { mark: 'Excused', reason: r },
                            }));
                            setOpenReason(null);
                          }}
                          className={`min-h-[36px] rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
                            current.reason === r
                              ? 'border-[#F0A23B] bg-[#FDF1E1] text-[#945B12]'
                              : 'border-[#E6EAF2] bg-[#F7F8FB] text-[#363F48] hover:border-[#F0A23B]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                  {current?.mark === 'Excused' && current.reason && openReason !== m.id && (
                    <button
                      type="button"
                      onClick={() => setOpenReason(m.id)}
                      className="mt-1.5 text-[11.5px] font-semibold text-[#945B12] sm:pl-[52px]"
                    >
                      Reason: {current.reason}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Sticky save bar (sits above the mobile bottom nav) */}
      {editing && (
        <div className="sticky bottom-36 z-20 lg:bottom-4">
          <div
            className="flex items-center justify-between gap-3 rounded-[20px] bg-[#1B2A4E] px-4 py-3 text-white sm:px-5"
            style={{ boxShadow: '0 14px 32px rgba(27,42,78,0.28)' }}
          >
            <div className="min-w-0">
              <p className="text-[15px] font-bold tabular-nums">
                {tally.Present} of {total} present
              </p>
              <p className="truncate text-[12px] text-white/70">
                {unmarked > 0
                  ? `${unmarked} not marked`
                  : needsReason > 0
                    ? `${needsReason} excused need a reason`
                    : online
                      ? 'Ready to save'
                      : 'Saves offline, syncs later'}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {saved && (
                <button
                  type="button"
                  onClick={() => {
                    setMarks(saved.marks);
                    setEditing(false);
                  }}
                  className="min-h-[44px] rounded-full bg-white/14 px-4 text-[13px] font-semibold hover:bg-white/22"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                disabled={!canSave}
                onClick={handleSave}
                className="min-h-[44px] rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function RollCallPage() {
  const [groupId, setGroupId] = useState(ROLL_CALL_GROUPS[0].id);
  const group = ROLL_CALL_GROUPS.find((g) => g.id === groupId) ?? ROLL_CALL_GROUPS[0];
  const [meetingId, setMeetingId] = useState(() => (group.meetings.find((m) => m.isToday) ?? group.meetings[0]).id);
  const meeting = group.meetings.find((m) => m.id === meetingId) ?? group.meetings[0];
  const { state: settingsState } = useSettings();
  const groupLimit = Number(getSetting(settingsState, 'attendance.absentSmallGroup', scopeOfName(group.branch)).value);

  const selectClass =
    'h-11 min-w-0 flex-1 rounded-[14px] border-0 bg-[#F2F4F8] pr-9 pl-4 text-[13.5px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39] sm:max-w-[280px]';

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title="Roll call"
        subtitle={`${group.name} · ${meeting.date} ${meeting.time} · Leader ${group.leader}`}
        tooltip={`Members missing ${groupLimit} meetings in a row get a follow up task for the leader.`}
        overlapBelow
      />
      <RollCallSheet
        key={meeting.id}
        group={group}
        meeting={meeting}
        toolbar={
          <>
            <select
              aria-label="Group"
              value={groupId}
              onChange={(e) => {
                const next = ROLL_CALL_GROUPS.find((g) => g.id === e.target.value) ?? ROLL_CALL_GROUPS[0];
                setGroupId(next.id);
                setMeetingId((next.meetings.find((m) => m.isToday) ?? next.meetings[0]).id);
              }}
              className={selectClass}
            >
              {ROLL_CALL_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Meeting"
              value={meeting.id}
              onChange={(e) => setMeetingId(e.target.value)}
              className={selectClass}
            >
              {group.meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.isToday ? 'Today' : m.date} · {m.time}
                </option>
              ))}
            </select>
          </>
        }
      />
    </div>
  );
}
