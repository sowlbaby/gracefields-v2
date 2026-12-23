import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Home,
  ListChecks,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Search,
  Users,
  X,
} from 'lucide-react';
import { GroupsHeroCard } from '../components/groups/GroupsHeroCard';
import { MessageGroupModal } from '../components/groups/MessageGroupModal';
import { GroupCover, GroupIconBadge, GroupTypePill, MemberAvatar, scheduleLabel } from '../components/groups/groupUi';
import { toTelHref, toWhatsAppHref } from '../components/people/personVisuals';
import { useAuthRole } from '../context/AuthRoleContext';
import { useGroups } from '../context/GroupsContext';
import { Group, GroupMember, upcomingMeetings } from '../data/groupsData';

type LeaderTab = 'home' | 'members' | 'attendance' | 'tasks';
type Mark = 'Present' | 'Absent' | 'Excused';

const TODAY = '23 Dec 2026';

interface Task {
  id: string;
  title: string;
  detail: string;
  due: string;
  member?: GroupMember;
}

/** Members who missed the last two meetings, or whose attendance is below half. */
const absenteesOf = (g: Group) => {
  const [a, b] = g.meetings;
  return g.members.filter((m) => (a?.absentIds.includes(m.id) && b?.absentIds.includes(m.id)) || m.attendance < 50);
};

const tasksOf = (g: Group): Task[] => [
  ...absenteesOf(g).map((m) => ({
    id: `call-${m.id}`,
    title: `Call ${m.name}`,
    detail: m.attendance < 50 ? `Attendance down to ${m.attendance}%` : 'Missed the last 2 meetings',
    due: 'Today',
    member: m,
  })),
  ...g.members
    .filter((m) => /Nov 2026|Dec 2026/.test(m.joined))
    .map((m) => ({ id: `welcome-${m.id}`, title: `Welcome ${m.name}`, detail: `Joined ${m.joined}. Visit or call to settle them in`, due: 'This week', member: m })),
  { id: `report-${g.id}`, title: `Submit ${g.type === 'Homecell' ? 'Homecell return' : 'monthly report'} for December`, detail: 'Attendance, offerings and testimonies', due: '31 Dec' },
];

function ContactButtons({ m }: { m: GroupMember }) {
  return (
    <span className="flex shrink-0 gap-1.5">
      <a
        href={toTelHref(m.phone)}
        aria-label={`Call ${m.name}`}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B2A4E] active:bg-[#F2F4F8]"
      >
        <Phone className="h-4 w-4" />
      </a>
      <a
        href={toWhatsAppHref(m.phone)}
        target="_blank"
        rel="noreferrer"
        aria-label={`WhatsApp ${m.name}`}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B8D4B] active:bg-[#F2F4F8]"
      >
        <MessageCircle className="h-4 w-4" />
      </a>
    </span>
  );
}

export function LeaderViewPage() {
  const navigate = useNavigate();
  const { groups, recordMeeting } = useGroups();
  const { role } = useAuthRole();
  const ledGroups = groups.filter((g) => g.status === 'Active' && g.leaders.some((l) => l.role === 'Leader' && !l.end));
  const [groupId, setGroupId] = useState('grp-ahodwo-a');
  const group = ledGroups.find((g) => g.id === groupId) ?? ledGroups[0];

  const [tab, setTab] = useState<LeaderTab>('home');
  const [marking, setMarking] = useState<Record<string, Mark> | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [query, setQuery] = useState('');
  const [done, setDone] = useState<Record<string, string[]>>({});
  const [showDone, setShowDone] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const tasks = useMemo(() => (group ? tasksOf(group) : []), [group]);
  if (!group) return null;

  const leader = group.leaders.find((l) => l.role === 'Leader' && !l.end)!;
  const absentees = absenteesOf(group);
  const doneIds = done[group.id] ?? [];
  const openTasks = tasks.filter((t) => !doneIds.includes(t.id));
  const next = upcomingMeetings(group, 1)[0];
  const todays = group.meetings.find((m) => m.date === TODAY);
  const q = query.trim().toLowerCase();
  const members = group.members.filter((m) => !q || m.name.toLowerCase().includes(q));

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  };

  const startMarking = (meetingId?: string) => {
    const m = group.meetings.find((x) => x.id === meetingId);
    const marks: Record<string, Mark> = {};
    if (m) group.members.forEach((mem) => (marks[mem.id] = m.absentIds.includes(mem.id) ? 'Absent' : m.excusedIds?.includes(mem.id) ? 'Excused' : 'Present'));
    setEditingId(meetingId);
    setMarking(marks);
    setTab('attendance');
  };

  const save = () => {
    if (!marking) return;
    const absentIds = group.members.filter((m) => marking[m.id] === 'Absent').map((m) => m.id);
    const excusedIds = group.members.filter((m) => marking[m.id] === 'Excused').map((m) => m.id);
    const meeting = group.meetings.find((m) => m.id === editingId);
    recordMeeting(group.id, { id: editingId, date: meeting?.date ?? TODAY, absentIds, excusedIds }, leader.name);
    showToast(editingId ? 'Marks updated' : `Attendance saved · ${group.memberCount - absentIds.length - excusedIds.length} present`);
    setMarking(null);
    setEditingId(undefined);
  };

  const toggleTask = (id: string) =>
    setDone((d) => {
      const list = d[group.id] ?? [];
      return { ...d, [group.id]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] };
    });

  const unmarked = marking ? group.members.filter((m) => !marking[m.id]).length : 0;
  const firstName = leader.name.split(' ')[0];

  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard title="Leader view" subtitle="The phone home a group leader uses before, during and after a meeting" hideStandardActions />

      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 pl-4 ring-1 ring-[#E6EAF2] sm:flex-row sm:items-center">
        <p className="flex-1 py-1 text-[12.5px] text-[#5C636B]">
          Previewing as <strong className="text-[#1B2A4E]">{leader.name}</strong>, leader of {group.name}
        </p>
        <select
          aria-label="Group to preview"
          value={group.id}
          onChange={(e) => {
            setGroupId(e.target.value);
            setMarking(null);
            setTab('home');
          }}
          className="h-11 rounded-[14px] bg-[#F2F4F8] px-3 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]"
        >
          {ledGroups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      {/* Phone column: framed on desktop, full width on a real phone */}
      <div className="mx-auto w-full max-w-[400px] lg:flex lg:h-[800px] lg:flex-col lg:overflow-hidden lg:rounded-[36px] lg:bg-[#F4F6FA] lg:shadow-[0_20px_50px_rgba(27,42,78,0.14)] lg:ring-8 lg:ring-[#1B2A4E]/10">
        <header className="gf-hero-gradient rounded-[24px] px-5 pt-6 pb-5 text-white lg:rounded-none">
          <p className="text-[12px] font-semibold text-white/70">Wed 23 Dec</p>
          <h2 className="text-[20px] font-bold text-white">
            {tab === 'home' ? `Good evening, ${firstName}` : tab === 'members' ? 'Members' : tab === 'attendance' ? 'Attendance' : 'Follow up tasks'}
          </h2>
          <p className="text-[12.5px] text-white/75">{group.name}</p>
        </header>

        <div className="space-y-4 py-4 lg:flex-1 lg:overflow-y-auto lg:px-4">
          {tab === 'home' && (
            <>
              <section className="overflow-hidden rounded-[22px] bg-white shadow-[0_6px_18px_rgba(27,42,78,0.06)] ring-1 ring-[#E6EAF2]">
                <GroupCover id={group.id} type={group.type} accent={group.accent} className="h-12" />
                <div className="px-4 pb-4">
                  <div className="relative -mt-6 flex items-end gap-3">
                    <GroupIconBadge type={group.type} icon={group.icon} accent={group.accent} size={52} />
                    <GroupTypePill type={group.type} className="mb-1" />
                  </div>
                  <p className="mt-2 text-[16px] font-bold text-[#1B2A4E]">{group.name}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {[
                      { v: group.memberCount, l: 'Members' },
                      { v: group.meetings.length ? `${group.avgAttendance}%` : '—', l: 'Attendance' },
                      { v: group.lastMeeting, l: 'Last met' },
                    ].map((s) => (
                      <div key={s.l} className="rounded-[12px] bg-[#F7F8FB] py-2">
                        <p className="text-[15px] font-extrabold text-[#1B2A4E]" data-no-count>
                          {s.v}
                        </p>
                        <p className="text-[10.5px] font-semibold text-[#8A919A]">{s.l}</p>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMessaging(true)}
                    className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#DDE0E6] text-[13px] font-bold text-[#1B2A4E] active:bg-[#F7F8FB]"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Message group
                  </button>
                </div>
              </section>

              <section className="rounded-[22px] bg-white p-4 shadow-[0_6px_18px_rgba(27,42,78,0.06)] ring-1 ring-[#E6EAF2]">
                <p className="text-[12px] font-bold tracking-wide text-[#8A919A] uppercase">Next meeting</p>
                <p className="mt-1 text-[18px] font-extrabold text-[#1B2A4E]">
                  {next?.isToday ? 'Today' : next?.label} · {group.time}
                </p>
                <p className="flex items-center gap-1.5 text-[12.5px] text-[#5C636B]">
                  <MapPin className="h-3.5 w-3.5" />
                  {group.onlineLink ? 'Online' : group.locality} · {scheduleLabel(group)}
                </p>
                {todays ? (
                  <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-[#3BA776]/10 p-3">
                    <CheckCircle2 className="h-5 w-5 text-[#246E4C]" />
                    <span className="flex-1 text-[13px] font-semibold text-[#246E4C]">
                      Attendance taken · {todays.present} present
                    </span>
                    <button type="button" onClick={() => startMarking(todays.id)} className="min-h-[40px] rounded-full bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E]">
                      Edit
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startMarking()}
                    className="mt-4 inline-flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-[18px] bg-[#A6CE39] text-[17px] font-extrabold text-[#1B2A4E] shadow-[0_10px_24px_rgba(166,206,57,0.35)] active:scale-[0.99]"
                  >
                    <CalendarCheck className="h-6 w-6" />
                    Take attendance
                  </button>
                )}
              </section>

              <section className="rounded-[22px] bg-white p-4 shadow-[0_6px_18px_rgba(27,42,78,0.06)] ring-1 ring-[#E6EAF2]">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[15px] font-bold text-[#1B2A4E]">Absentees</h3>
                  <span className="rounded-full bg-[#E5534B]/12 px-2 py-0.5 text-[11.5px] font-bold text-[#A42E27]">{absentees.length}</span>
                </div>
                {absentees.length === 0 ? (
                  <p className="py-3 text-[13px] text-[#5C636B]">Nobody has missed two meetings in a row.</p>
                ) : (
                  <ul className="divide-y divide-[#EEF1F6]">
                    {absentees.slice(0, 4).map((m) => (
                      <li key={m.id} className="flex items-center gap-3 py-2.5">
                        <MemberAvatar name={m.name} initials={m.initials} size={38} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{m.name}</span>
                          <span className="block text-[11.5px] text-[#A42E27]">Last came {m.lastAttended}</span>
                        </span>
                        <ContactButtons m={m} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <button
                type="button"
                onClick={() => setTab('tasks')}
                className="flex w-full items-center gap-3 rounded-[22px] bg-white p-4 text-left shadow-[0_6px_18px_rgba(27,42,78,0.06)] ring-1 ring-[#E6EAF2] active:bg-[#F7F8FB]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#FDF1E1] text-[#945B12]">
                  <ClipboardList className="h-5 w-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-[14px] font-bold text-[#1B2A4E]">{openTasks.length} open follow up tasks</span>
                  <span className="block text-[12px] text-[#5C636B]">{openTasks[0]?.title ?? 'All done'}</span>
                </span>
                <ChevronRight className="h-5 w-5 text-[#8A919A]" />
              </button>
            </>
          )}

          {tab === 'members' && (
            <section className="space-y-3">
              <label className="relative block">
                <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search members"
                  aria-label="Search members"
                  className="h-12 w-full rounded-full border border-[#DDE0E6] bg-white pr-4 pl-11 text-[14px] outline-none focus:border-[#A6CE39]"
                />
              </label>
              <div className="flex items-center justify-between px-1">
                <p className="text-[12px] font-semibold text-[#8A919A]">
                  {members.length} of {group.memberCount}
                </p>
                <button type="button" onClick={() => setMessaging(true)} className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#2B4373]">
                  <MessageSquare className="h-4 w-4" />
                  Message group
                </button>
              </div>
              <ul className="divide-y divide-[#EEF1F6] overflow-hidden rounded-[22px] bg-white px-4 ring-1 ring-[#E6EAF2]">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-3">
                    <MemberAvatar name={m.name} initials={m.initials} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{m.name}</span>
                      <span className="block text-[11.5px] text-[#5C636B]">
                        {m.role !== 'Member' ? `${m.role} · ` : ''}
                        {m.attendance}% attendance
                      </span>
                    </span>
                    <ContactButtons m={m} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tab === 'attendance' &&
            (marking ? (
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <p className="text-[14px] font-bold text-[#1B2A4E]">{editingId ? group.meetings.find((m) => m.id === editingId)?.date : 'Today · 23 Dec'}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setMarking((prev) => {
                        const nextMarks = { ...prev };
                        group.members.forEach((m) => (nextMarks[m.id] ??= 'Present'));
                        return nextMarks;
                      })
                    }
                    className="min-h-[40px] rounded-full bg-[#1B2A4E] px-4 text-[12.5px] font-bold text-white"
                  >
                    Mark rest present
                  </button>
                </div>
                <ul className="space-y-2">
                  {group.members.map((m) => (
                    <li key={m.id} className="rounded-[18px] bg-white p-3 ring-1 ring-[#E6EAF2]">
                      <div className="mb-2 flex items-center gap-2.5">
                        <MemberAvatar name={m.name} initials={m.initials} size={32} />
                        <span className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{m.name}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={`Mark ${m.name}`}>
                        {(['Present', 'Absent', 'Excused'] as Mark[]).map((mk) => {
                          const on = marking[m.id] === mk;
                          return (
                            <button
                              key={mk}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => setMarking((p) => ({ ...p, [m.id]: mk }))}
                              className={`min-h-[44px] rounded-[12px] text-[12.5px] font-bold ${
                                on
                                  ? mk === 'Present'
                                    ? 'bg-[#A6CE39] text-[#1B2A4E]'
                                    : mk === 'Absent'
                                      ? 'bg-[#E5534B] text-white'
                                      : 'bg-[#F0A23B] text-[#1B2A4E]'
                                  : 'bg-[#F2F4F8] text-[#5C636B]'
                              }`}
                            >
                              {mk}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <section className="space-y-3">
                {!todays && (
                  <button
                    type="button"
                    onClick={() => startMarking()}
                    className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[18px] bg-[#A6CE39] text-[16px] font-extrabold text-[#1B2A4E]"
                  >
                    <CalendarCheck className="h-5 w-5" />
                    Take attendance
                  </button>
                )}
                <ul className="divide-y divide-[#EEF1F6] overflow-hidden rounded-[22px] bg-white px-4 ring-1 ring-[#E6EAF2]">
                  {group.meetings.length === 0 && <li className="py-8 text-center text-[13px] text-[#8A919A]">No meetings recorded yet.</li>}
                  {group.meetings.map((m) => {
                    const total = m.present + m.absent + m.excused;
                    const rate = Math.round((m.present / Math.max(1, total)) * 100);
                    return (
                      <li key={m.id}>
                        <button type="button" onClick={() => startMarking(m.id)} className="flex w-full items-center gap-3 py-3 text-left">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#F2F4F8] text-[#2B4373]">
                            <CalendarDays className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13.5px] font-bold text-[#1B2A4E]">{m.date}</span>
                            <span className="block text-[11.5px] text-[#5C636B]">
                              {m.present} of {total} present · {m.absent} absent
                            </span>
                          </span>
                          <span className="text-[13px] font-extrabold tabular-nums text-[#1B2A4E]">{rate}%</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}

          {tab === 'tasks' && (
            <section className="space-y-3">
              <div className="grid grid-cols-2 gap-1 rounded-full bg-white p-1 ring-1 ring-[#E6EAF2]" role="group" aria-label="Task filter">
                {[false, true].map((d) => (
                  <button
                    key={String(d)}
                    type="button"
                    aria-pressed={showDone === d}
                    onClick={() => setShowDone(d)}
                    className={`min-h-[40px] rounded-full text-[13px] font-bold ${showDone === d ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'}`}
                  >
                    {d ? `Done (${doneIds.length})` : `Open (${openTasks.length})`}
                  </button>
                ))}
              </div>
              <ul className="space-y-2">
                {tasks
                  .filter((t) => doneIds.includes(t.id) === showDone)
                  .map((t) => {
                    const isDone = doneIds.includes(t.id);
                    return (
                      <li key={t.id} className="flex items-start gap-3 rounded-[18px] bg-white p-3.5 ring-1 ring-[#E6EAF2]">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isDone}
                          aria-label={`Mark "${t.title}" ${isDone ? 'open' : 'done'}`}
                          onClick={() => {
                            toggleTask(t.id);
                            if (!isDone) showToast('Task done');
                          }}
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                            isDone ? 'border-[#A6CE39] bg-[#A6CE39] text-[#1B2A4E]' : 'border-[#C3CCD9]'
                          }`}
                        >
                          {isDone && <Check className="h-4 w-4" strokeWidth={3} />}
                        </button>
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[13.5px] font-bold ${isDone ? 'text-[#8A919A] line-through' : 'text-[#1B2A4E]'}`}>{t.title}</span>
                          <span className="block text-[12px] text-[#5C636B]">{t.detail}</span>
                          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#945B12]">
                            <Clock className="h-3 w-3" />
                            {t.due}
                          </span>
                        </span>
                        {t.member && !isDone && <ContactButtons m={t.member} />}
                      </li>
                    );
                  })}
                {tasks.filter((t) => doneIds.includes(t.id) === showDone).length === 0 && (
                  <li className="py-10 text-center text-[13px] text-[#8A919A]">{showDone ? 'Nothing ticked off yet.' : 'All caught up.'}</li>
                )}
              </ul>
            </section>
          )}
        </div>

        {/* Bottom bar: the save bar replaces the tabs while marking */}
        <div className="sticky bottom-36 z-30 lg:static">
          {marking ? (
            <div className="flex items-center gap-2 rounded-[22px] bg-[#1B2A4E] p-2 pl-4 text-white shadow-xl lg:rounded-none lg:px-4 lg:py-3">
              <span className="flex-1 text-[13px] font-semibold">{unmarked ? `${unmarked} not marked` : 'Ready to save'}</span>
              <button
                type="button"
                aria-label="Cancel marking"
                onClick={() => {
                  setMarking(null);
                  setEditingId(undefined);
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
              <button
                type="button"
                disabled={unmarked > 0}
                onClick={save}
                className="min-h-[44px] rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] disabled:opacity-40"
              >
                Save
              </button>
            </div>
          ) : (
            <nav
              aria-label="Leader sections"
              className="grid grid-cols-4 rounded-[22px] bg-white p-1.5 shadow-[0_10px_30px_rgba(27,42,78,0.14)] ring-1 ring-[#E6EAF2] lg:rounded-none lg:shadow-none"
            >
              {(
                [
                  ['home', 'Home', Home],
                  ['members', 'Members', Users],
                  ['attendance', 'Attendance', CalendarCheck],
                  ['tasks', 'Tasks', ListChecks],
                ] as const
              ).map(([id, labelText, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => setTab(id)}
                  className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[16px] text-[11px] font-bold ${
                    tab === id ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {labelText}
                  {id === 'tasks' && openTasks.length > 0 && (
                    <span className="absolute top-1 right-[22%] rounded-full bg-[#F0A23B] px-1.5 text-[9.5px] font-extrabold text-[#1B2A4E]">{openTasks.length}</span>
                  )}
                </button>
              ))}
            </nav>
          )}
        </div>
      </div>

      <p className="text-center text-[12px] text-[#8A919A]">
        Full group admin lives on the{' '}
        <button type="button" onClick={() => navigate(`/groups/${group.id}`)} className="font-bold text-[#2B4373] underline-offset-2 hover:underline">
          group page
        </button>
        . Signed in as {role.personaName}.
      </p>

      <MessageGroupModal group={messaging ? group : null} onClose={() => setMessaging(false)} onSent={showToast} />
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
