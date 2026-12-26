import { ReactNode, createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useSettings } from './SettingsContext';
import { groupShown } from '../settings/impact';
import { Frequency, Group, GroupMember, GroupRequest, GroupType, INITIAL_GROUPS, LeaderRole, MeetingDay, initialsOf } from '../data/groupsData';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const today = () => '23 Dec 2026';
const thisMonth = () => `${MONTHS[11]} 2026`;

export type GroupSettingsPatch = Partial<
  Pick<
    Group,
    | 'name'
    | 'type'
    | 'branch'
    | 'description'
    | 'accent'
    | 'icon'
    | 'day'
    | 'time'
    | 'frequency'
    | 'locality'
    | 'pin'
    | 'onlineLink'
    | 'capacity'
    | 'attendanceRequired'
    | 'status'
  >
>;

export interface NewGroupDraft {
  name: string;
  type: GroupType;
  branch: string;
  description: string;
  accent?: string;
  icon?: string;
  day: MeetingDay;
  time: string;
  frequency: Frequency;
  locality: string;
  pin?: [number, number];
  onlineLink?: string;
  capacity: number;
  leaders: { role: LeaderRole; name: string; phone: string; start: string }[];
  members: { name: string; phone: string }[];
}

interface GroupsValue {
  groups: Group[];
  getGroup: (id: string | undefined) => Group | undefined;
  addMembers: (groupId: string, people: { name: string; phone: string }[], by: string) => void;
  removeMember: (groupId: string, memberId: string, leaveDate: string, by: string) => void;
  transferMember: (groupId: string, memberId: string, targetId: string, by: string) => void;
  appointLeader: (groupId: string, memberId: string, role: LeaderRole, start: string, by: string) => void;
  endAppointment: (groupId: string, appointmentId: string, end: string, by: string) => void;
  decideRequest: (groupId: string, requestId: string, approve: boolean, by: string) => void;
  assignRoster: (groupId: string, slotId: string, name: string) => void;
  unassignRoster: (groupId: string, slotId: string, name: string) => void;
  updateSettings: (groupId: string, patch: GroupSettingsPatch, by: string) => void;
  mergeGroup: (sourceId: string, targetId: string, by: string) => void;
  /** Creates or updates a meeting's marks; counts cover the whole membership, not just the listed sample. */
  recordMeeting: (groupId: string, meeting: { id?: string; date: string; absentIds: string[]; excusedIds: string[] }, by: string) => string;
  /** Files a join request, or a transfer request when otherGroup names the Homecell they would leave. */
  requestJoin: (groupId: string, req: { name: string; phone: string; note: string; otherGroup?: string }) => string;
  /** Files a request to leave; the leader decides. */
  requestLeave: (groupId: string, req: { name: string; phone: string; note: string }) => string;
  /** Creates an active group with its leaders and members; returns the new id. */
  createGroup: (draft: NewGroupDraft, by: string) => string;
}

const GroupsContext = createContext<GroupsValue | null>(null);

const newMember = (groupId: string, name: string, phone: string): GroupMember => ({
  id: `${groupId}-m${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  name,
  initials: initialsOf(name),
  phone,
  role: 'Member',
  joined: thisMonth(),
  attendance: 100,
  lastAttended: '—',
});

/** Adds an entry to the group's history (shown on the Leaders tab). */
const log = (g: Group, text: string, by: string): Group => ({
  ...g,
  history: [{ id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, date: today(), text, by }, ...g.history],
});

/** Marks a request decided; approving a join or transfer adds the person, approving a leave removes them. */
const decide = (g: Group, r: GroupRequest, approve: boolean, by: string): Group => {
  let next: Group = { ...g, requests: g.requests.map((x) => (x.id === r.id ? { ...x, status: approve ? 'Approved' : 'Declined', decidedBy: by } : x)) };
  if (approve && (r.kind === 'Join' || r.kind === 'Transfer') && !g.members.some((m) => m.name === r.name)) {
    next = { ...next, members: [...next.members, newMember(g.id, r.name, r.phone)], memberCount: g.memberCount + 1, newThisQuarter: g.newThisQuarter + 1 };
  }
  if (approve && r.kind === 'Leave') {
    next = { ...next, members: next.members.filter((m) => m.name !== r.name), memberCount: Math.max(0, g.memberCount - 1) };
  }
  return log(next, `${r.kind} request from ${r.name} ${approve ? 'approved' : 'declined'}`, by);
};

export function GroupsProvider({ children }: { children: ReactNode }) {
  const [groups, setGroups] = useState<Group[]>(INITIAL_GROUPS);

  const patch = useCallback((id: string, fn: (g: Group) => Group) => {
    setGroups((prev) => prev.map((g) => (g.id === id ? fn(g) : g)));
  }, []);

  // Groups whose feature is off in their branch drop out of every list, count and picker.
  // They stay in state, so they come back unchanged when the feature is turned on again.
  const { state: settingsState } = useSettings();
  const shown = useMemo(() => groups.filter((g) => groupShown(settingsState, g)), [groups, settingsState]);
  const getGroup = useCallback((id: string | undefined) => shown.find((g) => g.id === id), [shown]);

  const addMembers = useCallback<GroupsValue['addMembers']>(
    (groupId, people, by) =>
      patch(groupId, (g) => {
        const fresh = people
          .filter((p) => !g.members.some((m) => m.name.toLowerCase() === p.name.toLowerCase()))
          .map((p) => newMember(g.id, p.name, p.phone));
        if (fresh.length === 0) return g;
        return log(
          { ...g, members: [...g.members, ...fresh], memberCount: g.memberCount + fresh.length, newThisQuarter: g.newThisQuarter + fresh.length },
          `${fresh.map((m) => m.name).join(', ')} joined`,
          by,
        );
      }),
    [patch],
  );

  const removeMember = useCallback<GroupsValue['removeMember']>(
    (groupId, memberId, leaveDate, by) =>
      patch(groupId, (g) => {
        const m = g.members.find((x) => x.id === memberId);
        if (!m) return g;
        return log(
          {
            ...g,
            members: g.members.filter((x) => x.id !== memberId),
            memberCount: Math.max(0, g.memberCount - 1),
            leaders: g.leaders.map((l) => (l.memberId === memberId && !l.end ? { ...l, end: leaveDate } : l)),
          },
          `${m.name} left on ${leaveDate}`,
          by,
        );
      }),
    [patch],
  );

  const transferMember = useCallback<GroupsValue['transferMember']>(
    (groupId, memberId, targetId, by) => {
      setGroups((prev) => {
        const source = prev.find((g) => g.id === groupId);
        const target = prev.find((g) => g.id === targetId);
        const m = source?.members.find((x) => x.id === memberId);
        if (!source || !target || !m) return prev;
        return prev.map((g) => {
          if (g.id === groupId)
            return log(
              {
                ...g,
                members: g.members.filter((x) => x.id !== memberId),
                memberCount: Math.max(0, g.memberCount - 1),
                leaders: g.leaders.map((l) => (l.memberId === memberId && !l.end ? { ...l, end: thisMonth() } : l)),
              },
              `${m.name} transferred to ${target.name}`,
              by,
            );
          if (g.id === targetId && !g.members.some((x) => x.name === m.name))
            return log(
              { ...g, members: [...g.members, newMember(g.id, m.name, m.phone)], memberCount: g.memberCount + 1 },
              `${m.name} transferred in from ${source.name}`,
              by,
            );
          return g;
        });
      });
    },
    [],
  );

  const appointLeader = useCallback<GroupsValue['appointLeader']>(
    (groupId, memberId, role, start, by) =>
      patch(groupId, (g) => {
        const m = g.members.find((x) => x.id === memberId);
        if (!m) return g;
        // One active holder per role: the current holder's appointment ends.
        const leaders = g.leaders.map((l) => (l.role === role && !l.end ? { ...l, end: start } : l));
        const previous = g.leaders.find((l) => l.role === role && !l.end);
        return log(
          {
            ...g,
            leaders: [{ id: `l-${Date.now()}`, role, memberId, name: m.name, initials: m.initials, start }, ...leaders],
            members: g.members.map((x) =>
              x.id === memberId ? { ...x, role } : previous && x.id === previous.memberId ? { ...x, role: 'Member' } : x,
            ),
          },
          `${m.name} appointed ${role}${previous ? ` (replacing ${previous.name})` : ''}`,
          by,
        );
      }),
    [patch],
  );

  const endAppointment = useCallback<GroupsValue['endAppointment']>(
    (groupId, appointmentId, end, by) =>
      patch(groupId, (g) => {
        const a = g.leaders.find((l) => l.id === appointmentId);
        if (!a || a.end) return g;
        return log(
          {
            ...g,
            leaders: g.leaders.map((l) => (l.id === appointmentId ? { ...l, end } : l)),
            members: g.members.map((m) => (m.id === a.memberId ? { ...m, role: 'Member' } : m)),
          },
          `${a.name} ended as ${a.role}`,
          by,
        );
      }),
    [patch],
  );

  const decideRequest = useCallback<GroupsValue['decideRequest']>((groupId, requestId, approve, by) => {
    setGroups((prev) => {
      const g = prev.find((x) => x.id === groupId);
      const r = g?.requests.find((x) => x.id === requestId);
      if (!g || !r || r.status !== 'Pending') return prev;
      const decided = decide(g, r, approve, by);
      // An approved transfer also ends the membership in the group they came from.
      const origin = approve && r.kind === 'Transfer' ? prev.find((x) => x.id !== groupId && x.name === r.otherGroup) : undefined;
      return prev.map((x) => {
        if (x.id === groupId) return decided;
        if (origin && x.id === origin.id && x.members.some((m) => m.name === r.name))
          return log(
            {
              ...x,
              members: x.members.filter((m) => m.name !== r.name),
              memberCount: Math.max(0, x.memberCount - 1),
              leaders: x.leaders.map((l) => (l.name === r.name && !l.end ? { ...l, end: thisMonth() } : l)),
            },
            `${r.name} transferred to ${g.name}; leave date ${today()}`,
            by,
          );
        return x;
      });
    });
  }, []);

  const requestJoin = useCallback<GroupsValue['requestJoin']>((groupId, req) => {
    const id = `${groupId}-r${Date.now()}`;
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              requests: [
                { id, kind: req.otherGroup ? 'Transfer' : 'Join', name: req.name, initials: initialsOf(req.name), phone: req.phone, note: req.note, requestedAt: today(), otherGroup: req.otherGroup, status: 'Pending' },
                ...g.requests,
              ],
            }
          : g,
      ),
    );
    return id;
  }, []);

  const requestLeave = useCallback<GroupsValue['requestLeave']>((groupId, req) => {
    const id = `${groupId}-r${Date.now()}`;
    setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, requests: [{ id, kind: 'Leave', name: req.name, initials: initialsOf(req.name), phone: req.phone, note: req.note, requestedAt: today(), status: 'Pending' }, ...g.requests] } : g)));
    return id;
  }, []);

  const assignRoster = useCallback<GroupsValue['assignRoster']>(
    (groupId, slotId, name) =>
      patch(groupId, (g) => ({
        ...g,
        roster: g.roster.map((s) => (s.id === slotId && !s.assigned.includes(name) ? { ...s, assigned: [...s.assigned, name] } : s)),
      })),
    [patch],
  );

  const unassignRoster = useCallback<GroupsValue['unassignRoster']>(
    (groupId, slotId, name) =>
      patch(groupId, (g) => ({
        ...g,
        roster: g.roster.map((s) => (s.id === slotId ? { ...s, assigned: s.assigned.filter((n) => n !== name) } : s)),
      })),
    [patch],
  );

  const updateSettings = useCallback<GroupsValue['updateSettings']>(
    (groupId, changes, by) =>
      patch(groupId, (g) => {
        const changed = (Object.keys(changes) as (keyof GroupSettingsPatch)[]).filter((k) => changes[k] !== g[k]);
        if (changed.length === 0) return g;
        const text = changes.status && changes.status !== g.status ? `Status changed to ${changes.status}` : 'Settings updated';
        return log({ ...g, ...changes }, text, by);
      }),
    [patch],
  );

  const mergeGroup = useCallback<GroupsValue['mergeGroup']>((sourceId, targetId, by) => {
    setGroups((prev) => {
      const source = prev.find((g) => g.id === sourceId);
      const target = prev.find((g) => g.id === targetId);
      if (!source || !target) return prev;
      const incoming = source.members
        .filter((m) => !target.members.some((t) => t.name === m.name))
        .map((m) => newMember(target.id, m.name, m.phone));
      return prev.map((g) => {
        if (g.id === sourceId) return log({ ...g, status: 'Closed' }, `Merged into ${target.name}`, by);
        if (g.id === targetId)
          return log(
            { ...g, members: [...g.members, ...incoming], memberCount: g.memberCount + incoming.length },
            `${source.name} merged in (${incoming.length} members)`,
            by,
          );
        return g;
      });
    });
  }, []);

  const recordMeeting = useCallback<GroupsValue['recordMeeting']>((groupId, meeting, by) => {
    const id = meeting.id ?? `${groupId}-mt${Date.now()}`;
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const absent = meeting.absentIds.length;
        const excused = meeting.excusedIds.length;
        const record = {
          id,
          date: meeting.date,
          present: Math.max(0, g.memberCount - absent - excused),
          absent,
          excused,
          absentIds: meeting.absentIds,
          excusedIds: meeting.excusedIds,
          recordedBy: by,
        };
        const exists = g.meetings.some((m) => m.id === id);
        const meetings = exists ? g.meetings.map((m) => (m.id === id ? record : m)) : [record, ...g.meetings];
        const rates = meetings.map((m) => m.present / Math.max(1, m.present + m.absent + m.excused));
        return log(
          {
            ...g,
            meetings,
            lastMeeting: meetings[0].date.replace(' 2026', ''),
            avgAttendance: Math.round((rates.reduce((a, b) => a + b, 0) / rates.length) * 100),
            members: g.members.map((m) =>
              !exists && !meeting.absentIds.includes(m.id) && !meeting.excusedIds.includes(m.id) ? { ...m, lastAttended: meeting.date } : m,
            ),
          },
          `${exists ? 'Marks updated' : 'Attendance taken'} for ${meeting.date}`,
          by,
        );
      }),
    );
    return id;
  }, []);

  const createGroup = useCallback<GroupsValue['createGroup']>((draft, by) => {
    const slug = draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'group';
    const id = `grp-${slug}-${Date.now().toString(36).slice(-4)}`;
    const roleOf = new Map(draft.leaders.map((l) => [l.name, l.role]));
    const people = [...draft.leaders.map((l) => ({ name: l.name, phone: l.phone })), ...draft.members];
    const members: GroupMember[] = people
      .filter((p, i) => people.findIndex((q) => q.name === p.name) === i)
      .map((p, i) => ({ ...newMember(id, p.name, p.phone), id: `${id}-m${i}`, role: roleOf.get(p.name) ?? 'Member' }));
    const leaders = draft.leaders.map((l, i) => {
      const m = members.find((x) => x.name === l.name)!;
      return { id: `${id}-l${i}`, role: l.role, memberId: m.id, name: m.name, initials: m.initials, start: l.start };
    });
    const { leaders: _l, members: _m, ...rest } = draft;
    const group: Group = {
      ...rest,
      id,
      status: 'Active',
      attendanceRequired: true,
      memberCount: members.length,
      avgAttendance: 0,
      lastMeeting: '—',
      newThisQuarter: members.length,
      members,
      leaders,
      meetings: [],
      requests: [],
      roster: [],
      history: [
        { id: `${id}-h1`, date: today(), text: `${members.length} ${members.length === 1 ? 'member' : 'members'} added`, by },
        ...leaders.map((l, i) => ({ id: `${id}-h2${i}`, date: today(), text: `${l.name} appointed ${l.role}; leader access granted`, by })),
        { id: `${id}-h3`, date: today(), text: 'Group created', by },
      ],
    };
    setGroups((prev) => [group, ...prev]);
    return id;
  }, []);

  const value = useMemo(
    () => ({
      groups: shown,
      getGroup,
      addMembers,
      removeMember,
      transferMember,
      appointLeader,
      endAppointment,
      decideRequest,
      assignRoster,
      unassignRoster,
      updateSettings,
      mergeGroup,
      recordMeeting,
      createGroup,
      requestJoin,
      requestLeave,
    }),
    [shown, getGroup, addMembers, removeMember, transferMember, appointLeader, endAppointment, decideRequest, assignRoster, unassignRoster, updateSettings, mergeGroup, recordMeeting, createGroup, requestJoin, requestLeave],
  );

  return <GroupsContext.Provider value={value}>{children}</GroupsContext.Provider>;
}

export function useGroups() {
  const ctx = useContext(GroupsContext);
  if (!ctx) throw new Error('useGroups must be used inside GroupsProvider');
  return ctx;
}
