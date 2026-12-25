import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CardHeader } from '../dashboard/ZonePrimitives';
import { toTelHref, toWhatsAppHref } from '../people/personVisuals';
import { useGroups } from '../../context/GroupsContext';
import { Group, GroupMember, LeaderRole, meetingTrend, upcomingMeetings } from '../../data/groupsData';
import { MemberAvatar } from './groupUi';
import { useSettingValue } from '../../settings/useProcessRules';

export interface TabProps {
  group: Group;
  canManage: boolean;
  by: string;
  toast: (msg: string) => void;
}

const ROLE_STYLE: Record<string, string> = {
  Leader: 'bg-[#A6CE39]/25 text-[#3F5D0A]',
  Assistant: 'bg-[#5B84D6]/14 text-[#2B4C8F]',
  Treasurer: 'bg-[#F0A23B]/15 text-[#945B12]',
  Secretary: 'bg-[#7A6FD6]/14 text-[#4F45A8]',
  Member: 'bg-[#F2F4F8] text-[#5C636B]',
};

const rateColor = (v: number) => (v >= 75 ? '#3BA776' : v >= 50 ? '#F0A23B' : '#E5534B');

function ContactButtons({ m }: { m: GroupMember }) {
  return (
    <span className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
      <a
        href={toTelHref(m.phone)}
        aria-label={`Call ${m.name}`}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]"
      >
        <Phone className="h-4 w-4" />
      </a>
      <a
        href={toWhatsAppHref(m.phone)}
        target="_blank"
        rel="noreferrer"
        aria-label={`WhatsApp ${m.name}`}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B8D4B] hover:bg-[#F7F8FB]"
      >
        <MessageCircle className="h-4 w-4" />
      </a>
    </span>
  );
}

/* ============================== Overview ============================== */

export function OverviewTab({ group, onTab }: TabProps & { onTab: (tab: string) => void }) {
  const trend = meetingTrend(group);
  const upcoming = upcomingMeetings(group);
  const current = group.leaders.filter((l) => !l.end);
  const tiles = [
    { label: 'Members', value: group.memberCount.toLocaleString('en-GH'), sub: `Capacity ${group.capacity}` },
    { label: 'Avg attendance', value: group.meetings.length ? `${group.avgAttendance}%` : '—', sub: `${group.meetings.length} meetings recorded` },
    { label: 'Last meeting', value: group.lastMeeting, sub: group.meetings[0] ? `${group.meetings[0].present} present` : 'None yet' },
    { label: 'New this quarter', value: `+${group.newThisQuarter}`, sub: 'Joined since 1 Oct' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="gf-card p-5">
            <p className="text-[12px] font-semibold text-[#8A919A]">{t.label}</p>
            <p className="mt-1 text-[26px] font-extrabold leading-tight tabular-nums text-[#1B2A4E]">{t.value}</p>
            <p className="mt-0.5 text-[11.5px] text-[#8A919A]">{t.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="gf-card p-6 xl:col-span-8">
          <CardHeader title="Attendance trend" action={<span className="text-[12px] font-semibold text-[#8A919A]">Present per meeting</span>} />
          {trend.length < 2 ? (
            <p className="py-16 text-center text-[13px] text-[#8A919A]">
              {group.status === 'Paused' ? 'This group is paused, so no meetings are expected.' : 'Not enough meetings yet.'}
            </p>
          ) : (
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 10, right: 12, left: -16, bottom: 2 }}>
                  <defs>
                    <linearGradient id="grpTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#A6CE39" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="#A6CE39" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E6EAF2" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} dy={8} />
                  <YAxis tick={{ fill: '#8A919A', fontSize: 12 }} axisLine={false} tickLine={false} width={44} allowDecimals={false} />
                  <Tooltip
                    cursor={{ stroke: '#C3CCD9', strokeDasharray: '4 4' }}
                    contentStyle={{ borderRadius: 12, border: '1px solid #E6EAF2', fontSize: 12 }}
                    formatter={(v, _n, item) => [`${v} present (${(item.payload as { rate: number }).rate}%)`, 'Meeting']}
                  />
                  <Area
                    type="monotone"
                    dataKey="present"
                    stroke="#1B2A4E"
                    strokeWidth={2.5}
                    fill="url(#grpTrendFill)"
                    activeDot={{ r: 5, fill: '#A6CE39', stroke: '#1B2A4E', strokeWidth: 2 }}
                    animationDuration={700}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <div className="space-y-6 xl:col-span-4">
          <section className="gf-card p-6">
            <CardHeader title="Upcoming meetings" />
            {upcoming.length === 0 ? (
              <p className="text-[13px] text-[#8A919A]">No meetings scheduled while the group is {group.status.toLowerCase()}.</p>
            ) : (
              <ul className="space-y-2.5">
                {upcoming.map((u) => (
                  <li key={u.label} className="flex items-center gap-3 rounded-[12px] bg-[#F7F8FB] p-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white text-[#2B4373] ring-1 ring-[#E6EAF2]">
                      <CalendarDays className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-bold text-[#1B2A4E]">{u.label}</span>
                      <span className="block text-[11.5px] text-[#5C636B]">
                        {group.time} · {group.onlineLink ? 'Online' : group.locality}
                      </span>
                    </span>
                    {u.isToday && <span className="rounded-full bg-[#A6CE39]/25 px-2 py-0.5 text-[10.5px] font-bold text-[#3F5D0A]">Today</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="gf-card p-6">
            <CardHeader
              title="Leaders"
              action={
                <button type="button" onClick={() => onTab('leaders')} className="text-[12.5px] font-bold text-[#2B4373] hover:text-[#1B2A4E]">
                  Manage
                </button>
              }
            />
            <ul className="space-y-3">
              {current.map((l) => (
                <li key={l.id} className="flex items-center gap-3">
                  <MemberAvatar name={l.name} initials={l.initials} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{l.name}</span>
                    <span className="block text-[11.5px] text-[#8A919A]">Since {l.start}</span>
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${ROLE_STYLE[l.role]}`}>{l.role}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ============================== Members ============================== */

export function MembersTab({ group, canManage, by, toast, onAdd }: TabProps & { onAdd: () => void }) {
  const { groups, removeMember, transferMember } = useGroups();
  const oneHomecell = useSettingValue<boolean>('groups.oneHomecell');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<'remove' | 'transfer' | null>(null);
  const [leaveDate, setLeaveDate] = useState('2026-12-23');
  const [target, setTarget] = useState('');

  const q = query.trim().toLowerCase();
  const rows = group.members.filter((m) => !q || m.name.toLowerCase().includes(q) || m.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§'));
  // With one Homecell per person, Homecell members can only move to another Homecell.
  const targets = groups.filter((g) => g.id !== group.id && g.status === 'Active' && (!oneHomecell || group.type !== 'Homecell' || g.type === 'Homecell'));
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const names = group.members.filter((m) => selected.includes(m.id)).map((m) => m.name);

  const apply = () => {
    if (mode === 'remove') {
      const date = new Date(leaveDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      selected.forEach((id) => removeMember(group.id, id, date, by));
      toast(`${names.length === 1 ? names[0] : `${names.length} members`} removed · leave date ${date}`);
    } else if (mode === 'transfer' && target) {
      const t = groups.find((g) => g.id === target);
      selected.forEach((id) => transferMember(group.id, id, target, by));
      toast(`${names.length === 1 ? names[0] : `${names.length} members`} transferred to ${t?.name}`);
    }
    setSelected([]);
    setMode(null);
    setTarget('');
  };

  return (
    <section className="gf-card p-4 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search members"
            aria-label="Search members"
            className="h-11 w-full rounded-full border border-[#DDE0E6] bg-[#F7F8FB] pr-4 pl-11 text-[13px] outline-none focus:border-[#A6CE39] focus:bg-white"
          />
        </label>
        {canManage && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373]"
          >
            <UserPlus className="h-4 w-4" />
            Add members
          </button>
        )}
      </div>

      {canManage && selected.length > 0 && (
        <div className="gf-feed-in mb-4 rounded-[16px] bg-[#1B2A4E] p-3 pl-4 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-[13px] font-bold">{selected.length} selected</span>
            <button type="button" onClick={() => setMode('transfer')} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/14 px-4 text-[12.5px] font-bold hover:bg-white/22">
              <ArrowRightLeft className="h-4 w-4" />
              Transfer
            </button>
            <button type="button" onClick={() => setMode('remove')} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/14 px-4 text-[12.5px] font-bold hover:bg-white/22">
              <UserMinus className="h-4 w-4" />
              Remove
            </button>
            <button type="button" aria-label="Clear selection" onClick={() => setSelected([])} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/14">
              <X className="h-4 w-4" />
            </button>
          </div>
          {mode && (
            <div className="mt-3 flex flex-col gap-2 rounded-[12px] bg-white p-3 text-[#1B2A4E] sm:flex-row sm:items-center">
              {mode === 'remove' ? (
                <label className="flex flex-1 items-center gap-2 text-[12.5px] font-semibold">
                  Leave date
                  <input
                    type="date"
                    value={leaveDate}
                    onChange={(e) => setLeaveDate(e.target.value)}
                    className="h-10 rounded-[10px] border border-[#DDE0E6] px-3 text-[13px] outline-none focus:border-[#A6CE39]"
                  />
                </label>
              ) : (
                <select
                  aria-label="Transfer to"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className="h-10 flex-1 rounded-[10px] border border-[#DDE0E6] px-3 text-[13px] font-semibold outline-none focus:border-[#A6CE39]"
                >
                  <option value="">Transfer to…</option>
                  {targets.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} · {g.branch}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setMode(null)} className="min-h-[40px] rounded-full border border-[#DDE0E6] px-4 text-[12.5px] font-semibold">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={mode === 'transfer' && !target}
                  onClick={apply}
                  className={`min-h-[40px] rounded-full px-4 text-[12.5px] font-bold disabled:opacity-40 ${
                    mode === 'remove' ? 'bg-[#E5534B] text-white' : 'bg-[#A6CE39] text-[#1B2A4E]'
                  }`}
                >
                  {mode === 'remove' ? `Remove ${selected.length}` : `Transfer ${selected.length}`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <p className="mb-2 text-[12px] font-semibold text-[#8A919A]">
        {rows.length} of {group.memberCount} members shown{group.memberCount > group.members.length && ' (sample roster)'}
      </p>
      <ul className="divide-y divide-[#EEF1F6]">
        {rows.map((m) => (
          <li key={m.id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {canManage && (
                <input
                  type="checkbox"
                  checked={selected.includes(m.id)}
                  onChange={() => toggle(m.id)}
                  aria-label={`Select ${m.name}`}
                  className="h-5 w-5 shrink-0 accent-[#1B2A4E]"
                />
              )}
              <MemberAvatar name={m.name} initials={m.initials} size={40} />
              <div className="min-w-0">
                <p className="flex items-center gap-2 truncate text-[14px] font-bold text-[#1B2A4E]">
                  {m.name}
                  {m.role !== 'Member' && <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${ROLE_STYLE[m.role]}`}>{m.role}</span>}
                </p>
                <p className="truncate text-[11.5px] text-[#5C636B]">
                  Joined {m.joined} · {m.phone}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-5 pl-[52px] lg:pl-0">
              <div className="w-28">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-[#8A919A]">Attendance</span>
                  <span className="font-bold tabular-nums text-[#1B2A4E]">{m.attendance}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EEF1F6]">
                  <div className="h-full rounded-full" style={{ width: `${m.attendance}%`, backgroundColor: rateColor(m.attendance) }} />
                </div>
              </div>
              <div className="w-24 text-[11.5px]">
                <p className="text-[#8A919A]">Last attended</p>
                <p className="font-semibold text-[#1B2A4E]">{m.lastAttended}</p>
              </div>
              <ContactButtons m={m} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ============================== Leaders ============================== */

export function LeadersTab({ group, canManage, by, toast }: TabProps) {
  const { appointLeader, endAppointment } = useGroups();
  const [assigning, setAssigning] = useState<LeaderRole | null>(null);
  const leaderRoles = useSettingValue<string[]>('groups.leaderRoles');
  const [memberId, setMemberId] = useState('');
  const [start, setStart] = useState('2027-01-01');

  const current = (role: LeaderRole) => group.leaders.find((l) => l.role === role && !l.end);
  const ended = group.leaders.filter((l) => l.end);
  const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[...leaderRoles, ...group.leaders.filter((l) => !l.end && !leaderRoles.includes(l.role)).map((l) => l.role)].map((role) => {
          const l = current(role);
          return (
            <section key={role} className="gf-card flex flex-col p-5">
              <span className={`self-start rounded-full px-2.5 py-1 text-[11px] font-bold ${ROLE_STYLE[role]}`}>{role}</span>
              {l ? (
                <div className="mt-4 flex items-center gap-3">
                  <MemberAvatar name={l.name} initials={l.initials} size={44} />
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold text-[#1B2A4E]">{l.name}</p>
                    <p className="text-[11.5px] text-[#8A919A]">Appointed {l.start}</p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-3 text-[#945B12]">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-[#F0A23B]/60">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <p className="text-[13px] font-semibold">Vacant</p>
                </div>
              )}
              {canManage && (
                <div className="mt-4 flex gap-2 border-t border-[#EEF1F6] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setAssigning(role);
                      setMemberId('');
                    }}
                    className="min-h-[38px] flex-1 rounded-full bg-[#F2F4F8] text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#E6EAF2]"
                  >
                    {l ? 'Replace' : 'Assign'}
                  </button>
                  {l && (
                    <button
                      type="button"
                      onClick={() => {
                        endAppointment(group.id, l.id, 'Dec 2026', by);
                        toast(`${l.name} ended as ${role}`);
                      }}
                      className="min-h-[38px] flex-1 rounded-full border border-[#DDE0E6] text-[12.5px] font-semibold text-[#5C636B] hover:bg-[#F7F8FB]"
                    >
                      End
                    </button>
                  )}
                </div>
              )}
              {assigning === role && (
                <div className="gf-feed-in mt-3 space-y-2 rounded-[12px] bg-[#F7F8FB] p-3">
                  <select
                    aria-label={`Member to appoint as ${role}`}
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold outline-none focus:border-[#A6CE39]"
                  >
                    <option value="">Pick a member…</option>
                    {group.members
                      .filter((m) => m.id !== l?.memberId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                          {m.role !== 'Member' ? ` (${m.role})` : ''}
                        </option>
                      ))}
                  </select>
                  <label className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#5C636B]">
                    Start date
                    <input
                      type="date"
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                      className="h-10 rounded-[10px] border border-[#DDE0E6] bg-white px-2 text-[13px] outline-none focus:border-[#A6CE39]"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setAssigning(null)} className="min-h-[36px] flex-1 rounded-full border border-[#DDE0E6] bg-white text-[12px] font-semibold">
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!memberId}
                      onClick={() => {
                        const m = group.members.find((x) => x.id === memberId);
                        appointLeader(group.id, memberId, role, fmt(start), by);
                        toast(`${m?.name} appointed ${role} from ${fmt(start)}`);
                        setAssigning(null);
                      }}
                      className="min-h-[36px] flex-1 rounded-full bg-[#A6CE39] text-[12px] font-bold text-[#1B2A4E] disabled:opacity-40"
                    >
                      Appoint
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="gf-card p-6">
          <CardHeader title="Past appointments" />
          {ended.length === 0 ? (
            <p className="text-[13px] text-[#8A919A]">No ended appointments yet.</p>
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {ended.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2.5">
                  <MemberAvatar name={l.name} initials={l.initials} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{l.name}</span>
                    <span className="block text-[11.5px] text-[#8A919A]">
                      {l.role} · {l.start} to {l.end}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="gf-card p-6">
          <CardHeader title="History" />
          <ol className="relative space-y-4 border-l-2 border-[#EEF1F6] pl-5">
            {group.history.slice(0, 10).map((h) => (
              <li key={h.id} className="relative">
                <span className="absolute top-1 -left-[27px] h-3 w-3 rounded-full bg-[#A6CE39] ring-4 ring-white" />
                <p className="text-[13px] font-semibold text-[#1B2A4E]">{h.text}</p>
                <p className="text-[11.5px] text-[#8A919A]">
                  {h.date} · {h.by}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

/* ============================== Attendance ============================== */

type Mark = 'Present' | 'Absent' | 'Excused';

export function AttendanceTab({ group, canManage, by, toast, startNew, onStarted }: TabProps & { startNew: boolean; onStarted: () => void }) {
  const { recordMeeting } = useGroups();
  const [openId, setOpenId] = useState<string | null>(startNew ? 'new' : null);
  const meeting = openId && openId !== 'new' ? group.meetings.find((m) => m.id === openId) : undefined;
  const [marks, setMarks] = useState<Record<string, Mark>>(() => (startNew ? {} : {}));

  const openMeeting = (id: string) => {
    const m = group.meetings.find((x) => x.id === id);
    const next: Record<string, Mark> = {};
    group.members.forEach((mem) => {
      next[mem.id] = m?.absentIds.includes(mem.id) ? 'Absent' : m?.excusedIds?.includes(mem.id) ? 'Excused' : 'Present';
    });
    setMarks(next);
    setOpenId(id);
  };

  const recentAbsent = useMemo(() => {
    const [a, b] = group.meetings;
    return group.members.filter((m) => (a?.absentIds.includes(m.id) && b?.absentIds.includes(m.id)) || m.attendance < 50);
  }, [group]);

  if (openId) {
    const isNew = openId === 'new';
    const unmarked = group.members.filter((m) => !marks[m.id]).length;
    const save = () => {
      const absentIds = group.members.filter((m) => marks[m.id] === 'Absent').map((m) => m.id);
      const excusedIds = group.members.filter((m) => marks[m.id] === 'Excused').map((m) => m.id);
      recordMeeting(group.id, { id: isNew ? undefined : openId, date: isNew ? '23 Dec 2026' : meeting!.date, absentIds, excusedIds }, by);
      toast(isNew ? `Attendance saved · ${group.memberCount - absentIds.length - excusedIds.length} present` : 'Marks updated');
      setOpenId(null);
      onStarted();
    };
    return (
      <section className="gf-card p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setOpenId(null);
              onStarted();
            }}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#DDE0E6] px-4 text-[12.5px] font-semibold text-[#1B2A4E]"
          >
            <ChevronLeft className="h-4 w-4" />
            Meetings
          </button>
          <h3 className="text-[16px] font-bold text-[#1B2A4E]">{isNew ? 'Today · 23 Dec 2026' : meeting?.date}</h3>
          {canManage && (
            <button
              type="button"
              onClick={() =>
                setMarks((prev) => {
                  const next = { ...prev };
                  group.members.forEach((m) => {
                    if (!next[m.id]) next[m.id] = 'Present';
                  });
                  return next;
                })
              }
              className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1B2A4E] px-4 text-[12.5px] font-bold text-white"
            >
              <Check className="h-4 w-4" />
              Mark rest present
            </button>
          )}
        </div>
        {group.memberCount > group.members.length && (
          <p className="mb-3 rounded-[12px] bg-[#F2F4F8] px-4 py-2.5 text-[12px] text-[#5C636B]">
            Showing the {group.members.length} member sample roster; unlisted members count as present.
          </p>
        )}
        <ul className="divide-y divide-[#EEF1F6]">
          {group.members.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center">
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <MemberAvatar name={m.name} initials={m.initials} size={36} />
                <span className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{m.name}</span>
              </span>
              <span className="grid grid-cols-3 gap-1.5 sm:w-[280px]" role="radiogroup" aria-label={`Mark ${m.name}`}>
                {(['Present', 'Absent', 'Excused'] as Mark[]).map((mk) => (
                  <button
                    key={mk}
                    type="button"
                    role="radio"
                    aria-checked={marks[m.id] === mk}
                    disabled={!canManage}
                    onClick={() => setMarks((p) => ({ ...p, [m.id]: mk }))}
                    className={`min-h-[42px] rounded-[12px] border text-[12.5px] font-bold transition-colors disabled:cursor-default ${
                      marks[m.id] === mk
                        ? mk === 'Present'
                          ? 'border-[#A6CE39] bg-[#A6CE39] text-[#1B2A4E]'
                          : mk === 'Absent'
                            ? 'border-[#E5534B] bg-[#E5534B] text-white'
                            : 'border-[#F0A23B] bg-[#F0A23B] text-[#1B2A4E]'
                        : 'border-[#E6EAF2] bg-white text-[#5C636B] hover:border-[#C3CCD9]'
                    }`}
                  >
                    {mk}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ul>
        {canManage && (
          <div className="sticky bottom-36 z-20 mt-4 flex items-center justify-between gap-3 rounded-[18px] bg-[#1B2A4E] px-4 py-3 text-white lg:bottom-4">
            <span className="text-[13px] font-semibold">{unmarked > 0 ? `${unmarked} not marked` : 'Ready to save'}</span>
            <button
              type="button"
              disabled={unmarked > 0}
              onClick={save}
              className="min-h-[44px] rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] disabled:opacity-40"
            >
              Save
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <section className="gf-card p-4 sm:p-6 xl:col-span-8">
        <CardHeader
          title="Meetings"
          action={
            canManage &&
            group.status === 'Active' && (
              <button
                type="button"
                onClick={() => {
                  setMarks({});
                  setOpenId('new');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                <Plus className="h-4 w-4" />
                Take attendance
              </button>
            )
          }
        />
        {group.meetings.length === 0 ? (
          <p className="py-12 text-center text-[13px] text-[#8A919A]">No meetings recorded.</p>
        ) : (
          <ul className="divide-y divide-[#EEF1F6]">
            {group.meetings.map((m) => {
              const total = m.present + m.absent + m.excused;
              const rate = Math.round((m.present / Math.max(1, total)) * 100);
              return (
                <li key={m.id}>
                  <button type="button" onClick={() => openMeeting(m.id)} className="flex w-full items-center gap-4 py-3 text-left hover:bg-[#F7F8FB] sm:px-2">
                    <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[12px] bg-[#F2F4F8] leading-none">
                      <span className="text-[15px] font-extrabold text-[#1B2A4E]">{m.date.split(' ')[0]}</span>
                      <span className="text-[10px] font-bold text-[#8A919A] uppercase">{m.date.split(' ')[1]}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-bold text-[#1B2A4E]">
                        {m.present} present <span className="font-semibold text-[#8A919A]">of {total}</span>
                      </span>
                      <span className="block text-[11.5px] text-[#5C636B]">
                        {m.absent} absent · {m.excused} excused{m.recordedBy && ` · ${m.recordedBy}`}
                      </span>
                    </span>
                    <span className="hidden w-32 sm:block">
                      <span className="block h-2 overflow-hidden rounded-full bg-[#EEF1F6]">
                        <span className="block h-full rounded-full" style={{ width: `${rate}%`, backgroundColor: rateColor(rate) }} />
                      </span>
                    </span>
                    <span className="w-12 text-right text-[13px] font-extrabold tabular-nums text-[#1B2A4E]">{rate}%</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="gf-card h-fit p-6 xl:col-span-4">
        <CardHeader title="Absentees" action={<span className="text-[12px] font-semibold text-[#8A919A]">{recentAbsent.length}</span>} />
        {recentAbsent.length === 0 ? (
          <p className="text-[13px] text-[#8A919A]">Nobody has missed two meetings in a row.</p>
        ) : (
          <ul className="space-y-3">
            {recentAbsent.map((m) => (
              <li key={m.id} className="flex items-center gap-3">
                <MemberAvatar name={m.name} initials={m.initials} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-[#1B2A4E]">{m.name}</span>
                  <span className="block text-[11px] text-[#A42E27]">Last {m.lastAttended}</span>
                </span>
                <ContactButtons m={m} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ============================== Requests ============================== */

export function RequestsTab({ group, canManage, by, toast }: TabProps) {
  const { decideRequest } = useGroups();
  const pending = group.requests.filter((r) => r.status === 'Pending');
  const decided = group.requests.filter((r) => r.status !== 'Pending');
  const KIND_STYLE = { Join: 'bg-[#3BA776]/12 text-[#246E4C]', Leave: 'bg-[#E5534B]/12 text-[#A42E27]', Transfer: 'bg-[#5B84D6]/14 text-[#2B4C8F]' };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <section className="gf-card p-4 sm:p-6 xl:col-span-8">
        <CardHeader title="Pending requests" action={<span className="text-[12px] font-semibold text-[#8A919A]">{pending.length}</span>} />
        {pending.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <ShieldCheck className="h-9 w-9 text-[#A6CE39]" />
            <p className="text-[14px] font-bold text-[#1B2A4E]">All caught up</p>
            <p className="text-[12.5px] text-[#5C636B]">New join, leave and transfer requests will appear here.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {pending.map((r) => (
              <li key={r.id} className="rounded-[16px] border border-[#E6EAF2] p-4">
                <div className="flex items-start gap-3">
                  <MemberAvatar name={r.name} initials={r.initials} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14.5px] font-bold text-[#1B2A4E]">{r.name}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${KIND_STYLE[r.kind]}`}>{r.kind}</span>
                    </div>
                    <p className="text-[12px] text-[#5C636B]">
                      {r.phone} · {r.requestedAt}
                      {r.otherGroup && ` · from ${r.otherGroup}`}
                    </p>
                    {r.note && <p className="mt-2 rounded-[10px] bg-[#F7F8FB] px-3 py-2 text-[12.5px] text-[#363F48]">“{r.note}”</p>}
                  </div>
                </div>
                {canManage && (
                  <div className="mt-3 flex gap-2 sm:pl-[54px]">
                    <button
                      type="button"
                      onClick={() => {
                        decideRequest(group.id, r.id, true, by);
                        toast(`${r.kind} request approved · ${r.name}`);
                      }}
                      className="min-h-[40px] flex-1 rounded-full bg-[#A6CE39] text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] sm:flex-none sm:px-6"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        decideRequest(group.id, r.id, false, by);
                        toast(`${r.kind} request declined · ${r.name}`);
                      }}
                      className="min-h-[40px] flex-1 rounded-full border border-[#DDE0E6] bg-white text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB] sm:flex-none sm:px-6"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="gf-card h-fit p-6 xl:col-span-4">
        <CardHeader title="Decided" />
        {decided.length === 0 ? (
          <p className="text-[13px] text-[#8A919A]">No decisions yet.</p>
        ) : (
          <ul className="space-y-3">
            {decided.map((r) => (
              <li key={r.id} className="text-[12.5px]">
                <p className="font-bold text-[#1B2A4E]">
                  {r.name} · {r.kind}
                </p>
                <p className={r.status === 'Approved' ? 'text-[#246E4C]' : 'text-[#A42E27]'}>
                  {r.status} by {r.decidedBy}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ============================== Roster ============================== */

export function RosterTab({ group, canManage, toast }: TabProps) {
  const { assignRoster, unassignRoster } = useGroups();
  const services = [...new Set(group.roster.map((s) => `${s.service}|${s.date}`))];
  const gaps = group.roster.reduce((n, s) => n + Math.max(0, s.needed - s.assigned.length), 0);

  return (
    <div className="space-y-6">
      <div className={`flex items-center gap-3 rounded-[16px] px-5 py-3 text-[13px] font-semibold ${gaps ? 'bg-[#F0A23B]/15 text-[#945B12]' : 'bg-[#3BA776]/10 text-[#246E4C]'}`}>
        {gaps ? <AlertTriangle className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
        {gaps ? `${gaps} open ${gaps === 1 ? 'slot' : 'slots'} across the next ${services.length} services` : 'Every duty is covered'}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {services.map((key) => {
          const [service, date] = key.split('|');
          const slots = group.roster.filter((s) => s.service === service && s.date === date);
          return (
            <section key={key} className="gf-card p-5">
              <CardHeader title={service} action={<span className="text-[12px] font-semibold text-[#8A919A]">{date}</span>} />
              <ul className="space-y-3">
                {slots.map((slot) => {
                  const open = slot.needed - slot.assigned.length;
                  const free = group.members.filter((m) => !slots.some((s) => s.assigned.includes(m.name)));
                  return (
                    <li key={slot.id} className={`rounded-[12px] p-3 ${open > 0 ? 'bg-[#FDF5E8] ring-1 ring-[#F0A23B]/40' : 'bg-[#F7F8FB]'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-bold text-[#1B2A4E]">{slot.duty}</p>
                        <span className={`text-[11px] font-bold tabular-nums ${open > 0 ? 'text-[#945B12]' : 'text-[#246E4C]'}`}>
                          {slot.assigned.length}/{slot.needed}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {slot.assigned.map((n) => (
                          <span key={n} className="inline-flex items-center gap-1 rounded-full bg-white py-1 pr-1.5 pl-2.5 text-[11.5px] font-semibold text-[#1B2A4E] ring-1 ring-[#E6EAF2]">
                            {n}
                            {canManage && (
                              <button
                                type="button"
                                aria-label={`Remove ${n} from ${slot.duty}`}
                                onClick={() => unassignRoster(group.id, slot.id, n)}
                                className="flex h-5 w-5 items-center justify-center rounded-full text-[#8A919A] hover:bg-[#F2F4F8] hover:text-[#A42E27]"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </span>
                        ))}
                        {open > 0 && (
                          canManage ? (
                            <select
                              aria-label={`Assign ${slot.duty}`}
                              value=""
                              onChange={(e) => {
                                if (!e.target.value) return;
                                assignRoster(group.id, slot.id, e.target.value);
                                toast(`${e.target.value} on ${slot.duty} · ${service}`);
                              }}
                              className="h-7 rounded-full border border-dashed border-[#F0A23B] bg-white px-2.5 text-[11.5px] font-bold text-[#945B12] outline-none"
                            >
                              <option value="">+ Fill {open} gap{open > 1 ? 's' : ''}</option>
                              {free.map((m) => (
                                <option key={m.id} value={m.name}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="rounded-full border border-dashed border-[#F0A23B] px-2.5 py-1 text-[11.5px] font-bold text-[#945B12]">
                              {open} gap{open > 1 ? 's' : ''}
                            </span>
                          )
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ============================== Settings ============================== */

export function SettingsTab({ group, canManage, by, toast }: TabProps) {
  const { groups, updateSettings, mergeGroup } = useGroups();
  const [form, setForm] = useState({
    name: group.name,
    description: group.description,
    day: group.day,
    time: group.time,
    frequency: group.frequency,
    locality: group.locality,
    onlineLink: group.onlineLink ?? '',
    capacity: group.capacity,
    attendanceRequired: group.attendanceRequired,
    status: group.status,
  });
  const [danger, setDanger] = useState<'close' | 'merge' | null>(null);
  const [mergeTarget, setMergeTarget] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const mergeTargets = groups.filter((g) => g.id !== group.id && g.type === group.type && g.status !== 'Closed');
  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== (k === 'onlineLink' ? group.onlineLink ?? '' : group[k]));

  const field = 'mt-1.5 h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 text-[13.5px] text-[#1B2A4E] outline-none focus:border-[#A6CE39] focus:bg-white disabled:opacity-60';
  const label = 'text-[12px] font-bold text-[#5C636B]';

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateSettings(group.id, { ...form, onlineLink: form.onlineLink || undefined }, by);
          toast('Settings saved');
        }}
        className="gf-card space-y-5 p-6 xl:col-span-8"
      >
        <CardHeader title="Group settings" />
        <fieldset disabled={!canManage} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className={label}>Name</span>
            <input value={form.name} onChange={(e) => set('name', e.target.value)} className={field} />
          </label>
          <label className="sm:col-span-2">
            <span className={label}>Short description</span>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              rows={2}
              className="mt-1.5 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 py-3 text-[13.5px] text-[#1B2A4E] outline-none focus:border-[#A6CE39] focus:bg-white"
            />
          </label>
          <label>
            <span className={label}>Meeting day</span>
            <select value={form.day} onChange={(e) => set('day', e.target.value as typeof form.day)} className={field}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            <span className={label}>Time</span>
            <input type="time" value={form.time} onChange={(e) => set('time', e.target.value)} className={field} />
          </label>
          <label>
            <span className={label}>Frequency</span>
            <select value={form.frequency} onChange={(e) => set('frequency', e.target.value as typeof form.frequency)} className={field}>
              <option>Weekly</option>
              <option>Fortnightly</option>
              <option>Monthly</option>
            </select>
          </label>
          <label>
            <span className={label}>Location or locality</span>
            <input value={form.locality} onChange={(e) => set('locality', e.target.value)} className={field} />
          </label>
          <label>
            <span className={label}>Online link (optional)</span>
            <input value={form.onlineLink} onChange={(e) => set('onlineLink', e.target.value)} placeholder="https://" className={field} />
          </label>
          <label>
            <span className={label}>Capacity</span>
            <input type="number" min={1} value={form.capacity} onChange={(e) => set('capacity', Math.max(1, Number(e.target.value) || 1))} className={field} />
          </label>
          <label>
            <span className={label}>Status</span>
            <select value={form.status} onChange={(e) => set('status', e.target.value as typeof form.status)} className={field}>
              <option>Active</option>
              <option>Paused</option>
              <option>Closed</option>
            </select>
          </label>
          <label className="flex items-center justify-between gap-3 rounded-[12px] bg-[#F7F8FB] p-4 sm:col-span-1 sm:self-end">
            <span>
              <span className="block text-[13px] font-bold text-[#1B2A4E]">Attendance required</span>
              <span className="block text-[11.5px] text-[#8A919A]">Counts toward absentee alerts</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={form.attendanceRequired}
              onClick={() => set('attendanceRequired', !form.attendanceRequired)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${form.attendanceRequired ? 'bg-[#A6CE39]' : 'bg-[#C3CCD9]'}`}
            >
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] ${form.attendanceRequired ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </label>
        </fieldset>
        {canManage && (
          <div className="flex justify-end gap-2 border-t border-[#EEF1F6] pt-5">
            <button
              type="submit"
              disabled={!dirty}
              className="min-h-[44px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40"
            >
              Save changes
            </button>
          </div>
        )}
      </form>

      {canManage && (
        <section className="h-fit rounded-[20px] border-2 border-[#E5534B]/30 bg-white p-6 xl:col-span-4">
          <h3 className="flex items-center gap-2 text-[15.5px] font-bold text-[#A42E27]">
            <AlertTriangle className="h-4 w-4" />
            Danger zone
          </h3>
          <div className="mt-4 space-y-3">
            <div className="rounded-[14px] bg-[#F7F8FB] p-4">
              <p className="text-[13.5px] font-bold text-[#1B2A4E]">Close group</p>
              <p className="mt-0.5 text-[12px] text-[#5C636B]">Stops meetings and attendance. Members and history are kept.</p>
              <button
                type="button"
                disabled={group.status === 'Closed'}
                onClick={() => {
                  setDanger('close');
                  setConfirmText('');
                }}
                className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E5534B]/40 px-4 text-[12.5px] font-bold text-[#A42E27] hover:bg-[#E5534B]/[0.06] disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
                {group.status === 'Closed' ? 'Already closed' : 'Close group'}
              </button>
            </div>
            <div className="rounded-[14px] bg-[#F7F8FB] p-4">
              <p className="text-[13.5px] font-bold text-[#1B2A4E]">Merge into another {group.type.toLowerCase()}</p>
              <p className="mt-0.5 text-[12px] text-[#5C636B]">Moves every member across, then closes this group.</p>
              <button
                type="button"
                disabled={group.status === 'Closed' || mergeTargets.length === 0}
                onClick={() => {
                  setDanger('merge');
                  setConfirmText('');
                }}
                className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E5534B]/40 px-4 text-[12.5px] font-bold text-[#A42E27] hover:bg-[#E5534B]/[0.06] disabled:opacity-40"
              >
                <Users className="h-4 w-4" />
                Merge group
              </button>
            </div>
            {danger && (
              <div className="gf-feed-in space-y-2.5 rounded-[14px] border border-[#E5534B]/30 p-4">
                {danger === 'merge' && (
                  <select
                    aria-label="Merge into"
                    value={mergeTarget}
                    onChange={(e) => setMergeTarget(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-[#DDE0E6] px-3 text-[13px] font-semibold outline-none focus:border-[#A6CE39]"
                  >
                    <option value="">Merge into…</option>
                    {mergeTargets.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                )}
                <label className="block text-[12px] font-semibold text-[#5C636B]">
                  Type <strong className="text-[#1B2A4E]">{group.name}</strong> to confirm
                  <input
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-[10px] border border-[#DDE0E6] px-3 text-[13px] outline-none focus:border-[#E5534B]"
                  />
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setDanger(null)} className="min-h-[38px] flex-1 rounded-full border border-[#DDE0E6] text-[12.5px] font-semibold">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={confirmText !== group.name || (danger === 'merge' && !mergeTarget)}
                    onClick={() => {
                      if (danger === 'close') {
                        updateSettings(group.id, { status: 'Closed' }, by);
                        setForm((f) => ({ ...f, status: 'Closed' }));
                        toast(`${group.name} closed`);
                      } else {
                        const t = groups.find((g) => g.id === mergeTarget);
                        mergeGroup(group.id, mergeTarget, by);
                        setForm((f) => ({ ...f, status: 'Closed' }));
                        toast(`${group.name} merged into ${t?.name}`);
                      }
                      setDanger(null);
                    }}
                    className="min-h-[38px] flex-1 rounded-full bg-[#E5534B] text-[12.5px] font-bold text-white disabled:opacity-40"
                  >
                    {danger === 'close' ? 'Close group' : 'Merge'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

/* ============================== Phase 2 placeholder ============================== */

export function Phase2Tab({ title, description }: { title: string; description: string }) {
  return (
    <section className="gf-card flex flex-col items-center gap-3 p-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-[#E8ECF5] text-[#2B4373]">
        {title === 'Activity' ? <CalendarClock className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
      </span>
      <span className="rounded-full bg-[#F0A23B]/15 px-3 py-1 text-[11px] font-bold text-[#945B12]">Phase 2</span>
      <h3 className="text-[17px] font-bold text-[#1B2A4E]">{title}</h3>
      <p className="max-w-md text-[13px] text-[#5C636B]">{description}</p>
    </section>
  );
}
