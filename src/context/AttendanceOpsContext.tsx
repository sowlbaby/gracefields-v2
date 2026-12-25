import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ABSENTEES,
  Absentee,
  AttendanceEdit,
  CORRECTION_REQUESTS,
  ChildCheckInRecord,
  CorrectionRequest,
  MarkStatus,
  PAST_EDITS,
  PAST_SERVICES,
  PastServiceRecord,
  pastServiceRecords,
  ExcuseReason,
  FollowUpStatus,
  GroupMeeting,
  HeadcountEntry,
  RECENT_HEADCOUNTS,
  RollCallGroup,
  RollMark,
} from '../data/attendanceData';
import { useSettings } from './SettingsContext';
import { getSetting } from '../settings/resolver';
import { scopeOfName } from '../settings/processes';

export interface MemberMark {
  mark: RollMark;
  reason?: ExcuseReason;
}

export interface SavedRollCall {
  marks: Record<string, MemberMark>;
  savedAt: string;
  savedBy: string;
  /** False while saved offline; flips when the device reconnects. */
  synced: boolean;
  /** Names that crossed the absence threshold with this save. */
  followUps: string[];
}

interface AttendanceOpsValue {
  rollCalls: Record<string, SavedRollCall>;
  saveRollCall: (group: RollCallGroup, meeting: GroupMeeting, marks: Record<string, MemberMark>, by: string) => SavedRollCall;
  absentees: Absentee[];
  excuseAbsentee: (id: string, reason: ExcuseReason) => void;
  restoreAbsentee: (absentee: Absentee, index: number) => void;
  setFollowUp: (id: string, status: FollowUpStatus) => void;
  headcounts: HeadcountEntry[];
  addHeadcount: (entry: Omit<HeadcountEntry, 'id'>) => HeadcountEntry;
  /** Marks per past service, seeded from sample data and updated by corrections. */
  pastRecords: Record<string, PastServiceRecord[]>;
  editLog: AttendanceEdit[];
  requests: CorrectionRequest[];
  /** Direct edit inside the correction window. */
  applyCorrection: (serviceId: string, personId: string, next: MarkStatus, by: string, approvedBy?: string) => void;
  /** Outside the window: queue a request for an approver. */
  requestCorrection: (serviceId: string, personId: string, next: MarkStatus, reason: string, by: string) => void;
  decideRequest: (id: string, approve: boolean, by: string) => void;
  childCheckIns: ChildCheckInRecord[];
  checkInChild: (record: Omit<ChildCheckInRecord, 'code' | 'time'>) => ChildCheckInRecord;
  /** Returns the record when the code matches a child still in the room. */
  releaseChild: (code: string) => ChildCheckInRecord | null;
}

const serviceLabel = (id: string) => {
  const svc = PAST_SERVICES.find((s) => s.id === id);
  return svc ? `${svc.name} · ${svc.date}` : id;
};

function stamp() {
  return `23 Dec 2026, ${nowTime()}`;
}

function nowTime() {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

const AttendanceOpsContext = createContext<AttendanceOpsValue | null>(null);

/** Roll calls, absentee follow ups and headcounts: the records that outlive a single live session. */
export function AttendanceOpsProvider({ children }: { children: ReactNode }) {
  const [rollCalls, setRollCalls] = useState<Record<string, SavedRollCall>>({});
  const [rawAbsentees, setAbsentees] = useState<Absentee[]>(ABSENTEES);
  const { state: settingsState } = useSettings();
  /** Settings > Attendance: missed Sundays or small group meetings in a row before a flag, per branch. */
  const absenceLimit = useCallback(
    (type: Absentee['type'], branch: string) =>
      Number(getSetting(settingsState, type === 'Worship' ? 'attendance.absentWorship' : 'attendance.absentSmallGroup', scopeOfName(branch)).value),
    [settingsState],
  );
  const absentees = useMemo(() => rawAbsentees.filter((a) => a.weeksMissed >= absenceLimit(a.type, a.branch)), [rawAbsentees, absenceLimit]);
  const [headcounts, setHeadcounts] = useState<HeadcountEntry[]>(RECENT_HEADCOUNTS);
  const [pastRecords, setPastRecords] = useState<Record<string, PastServiceRecord[]>>(() =>
    Object.fromEntries(PAST_SERVICES.map((svc) => [svc.id, pastServiceRecords(svc.id)])),
  );
  const [editLog, setEditLog] = useState<AttendanceEdit[]>(PAST_EDITS);
  const [requests, setRequests] = useState<CorrectionRequest[]>(CORRECTION_REQUESTS);
  const [childCheckIns, setChildCheckIns] = useState<ChildCheckInRecord[]>([]);
  const pastRecordsRef = useRef(pastRecords);
  pastRecordsRef.current = pastRecords;
  const requestsRef = useRef(requests);
  requestsRef.current = requests;
  const childRef = useRef(childCheckIns);
  childRef.current = childCheckIns;

  // Offline saves sync as soon as the device is back online.
  useEffect(() => {
    const sync = () =>
      setRollCalls((prev) =>
        Object.fromEntries(Object.entries(prev).map(([id, rc]) => [id, { ...rc, synced: true }])),
      );
    window.addEventListener('online', sync);
    return () => window.removeEventListener('online', sync);
  }, []);

  const saveRollCall = useCallback<AttendanceOpsValue['saveRollCall']>((group, meeting, marks, by) => {
    const threshold = absenceLimit('Small group', group.branch);
    const flagged = group.members
      .filter((m) => marks[m.id]?.mark === 'Absent' && m.missedStreak + 1 >= threshold)
      .map((m) => ({ member: m, weeks: m.missedStreak + 1 }));

    setAbsentees((prev) => {
      // Recompute this meeting's flags from scratch so editing a saved roll call never duplicates them.
      const kept = prev.filter((a) => a.sourceMeetingId !== meeting.id);
      const next = [...kept];
      flagged.forEach(({ member, weeks }) => {
        const existing = next.findIndex((a) => a.type === 'Small group' && a.name === member.name);
        if (existing >= 0) {
          next[existing] = { ...next[existing], weeksMissed: Math.max(next[existing].weeksMissed, weeks) };
        } else {
          next.unshift({
            id: `ab-${meeting.id}-${member.id}`,
            name: member.name,
            initials: member.initials,
            phone: member.phone,
            type: 'Small group',
            group: group.name,
            branch: group.branch,
            weeksMissed: weeks,
            lastAttended: member.lastAttended,
            leader: group.leader,
            followUp: 'Assigned',
            sourceMeetingId: meeting.id,
          });
        }
      });
      return next;
    });

    const saved: SavedRollCall = {
      marks,
      savedAt: nowTime(),
      savedBy: by,
      synced: navigator.onLine,
      followUps: flagged.map((f) => f.member.name),
    };
    setRollCalls((prev) => ({ ...prev, [meeting.id]: saved }));
    return saved;
  }, [absenceLimit]);

  const excuseAbsentee = useCallback((id: string) => {
    setAbsentees((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const restoreAbsentee = useCallback((absentee: Absentee, index: number) => {
    setAbsentees((prev) => {
      if (prev.some((a) => a.id === absentee.id)) return prev;
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, absentee);
      return next;
    });
  }, []);

  const setFollowUp = useCallback((id: string, status: FollowUpStatus) => {
    setAbsentees((prev) => prev.map((a) => (a.id === id ? { ...a, followUp: status } : a)));
  }, []);

  const addHeadcount = useCallback<AttendanceOpsValue['addHeadcount']>((entry) => {
    const saved = { ...entry, id: `hc-${Date.now()}` };
    setHeadcounts((prev) => [saved, ...prev]);
    return saved;
  }, []);

  const applyCorrection = useCallback<AttendanceOpsValue['applyCorrection']>((serviceId, personId, next, by, approvedBy) => {
    const record = pastRecordsRef.current[serviceId]?.find((r) => r.personId === personId);
    if (!record || record.status === next) return;
    const prev = pastRecordsRef.current;
    pastRecordsRef.current = {
      ...prev,
      [serviceId]: prev[serviceId].map((r) =>
        r.personId === personId
          ? { ...r, status: next, method: next === 'Present' ? 'Roll call' : '—', recordedBy: next === 'Present' ? by : 'System' }
          : r,
      ),
    };
    setPastRecords(pastRecordsRef.current);
    setEditLog((prev) => [
      {
        id: `pe-${Date.now()}`,
        who: by,
        person: record.name,
        field: `Status · ${serviceLabel(serviceId).replace(' · ', ' ').replace(' 2026', '')}`,
        oldValue: record.status,
        newValue: next,
        time: stamp(),
        approvedBy: approvedBy ?? 'Within window',
      },
      ...prev,
    ]);
  }, []);

  const requestCorrection = useCallback<AttendanceOpsValue['requestCorrection']>((serviceId, personId, next, reason, by) => {
    const record = pastRecordsRef.current[serviceId]?.find((r) => r.personId === personId);
    if (!record) return;
    requestsRef.current = [
      {
        id: `cr-${Date.now()}`,
        serviceId,
        serviceLabel: serviceLabel(serviceId),
        person: record.name,
        oldValue: record.status,
        newValue: next,
        reason,
        requestedBy: by,
        requestedAt: stamp(),
        status: 'Pending',
      },
      ...requestsRef.current,
    ];
    setRequests(requestsRef.current);
  }, []);

  const decideRequest = useCallback<AttendanceOpsValue['decideRequest']>(
    (id, approve, by) => {
      const req = requestsRef.current.find((r) => r.id === id);
      if (!req || req.status !== 'Pending') return;
      const decided: CorrectionRequest = { ...req, status: approve ? 'Approved' : 'Declined', decidedBy: by };
      requestsRef.current = requestsRef.current.map((r) => (r.id === id ? decided : r));
      setRequests(requestsRef.current);
      if (approve) {
        const record = pastRecordsRef.current[req.serviceId]?.find((r) => r.name === req.person);
        if (record) applyCorrection(req.serviceId, record.personId, req.newValue, req.requestedBy, by);
      }
    },
    [applyCorrection],
  );

  const checkInChild = useCallback<AttendanceOpsValue['checkInChild']>((record) => {
    const taken = new Set(childRef.current.map((c) => c.code));
    let code = '';
    do {
      code = String(Math.floor(1000 + Math.random() * 9000));
    } while (taken.has(code));
    const saved = { ...record, code, time: nowTime() };
    childRef.current = [saved, ...childRef.current];
    setChildCheckIns(childRef.current);
    return saved;
  }, []);

  const releaseChild = useCallback<AttendanceOpsValue['releaseChild']>((code) => {
    const match = childRef.current.find((c) => c.code === code.trim() && !c.pickedUp);
    if (!match) return null;
    const released = { ...match, pickedUp: nowTime() };
    childRef.current = childRef.current.map((c) => (c === match ? released : c));
    setChildCheckIns(childRef.current);
    return released;
  }, []);

  const value = useMemo(
    () => ({
      rollCalls,
      saveRollCall,
      absentees,
      excuseAbsentee,
      restoreAbsentee,
      setFollowUp,
      headcounts,
      addHeadcount,
      pastRecords,
      editLog,
      requests,
      applyCorrection,
      requestCorrection,
      decideRequest,
      childCheckIns,
      checkInChild,
      releaseChild,
    }),
    [
      rollCalls,
      saveRollCall,
      absentees,
      excuseAbsentee,
      restoreAbsentee,
      setFollowUp,
      headcounts,
      addHeadcount,
      pastRecords,
      editLog,
      requests,
      applyCorrection,
      requestCorrection,
      decideRequest,
      childCheckIns,
      checkInChild,
      releaseChild,
    ],
  );

  return <AttendanceOpsContext.Provider value={value}>{children}</AttendanceOpsContext.Provider>;
}

export function useAttendanceOps() {
  const ctx = useContext(AttendanceOpsContext);
  if (!ctx) throw new Error('useAttendanceOps must be used inside AttendanceOpsProvider');
  return ctx;
}
