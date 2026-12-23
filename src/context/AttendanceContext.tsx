import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AttendanceEdit,
  CheckInMethod,
  ExcuseReason,
  ExpectedMember,
  LIVE_ARRIVALS,
  LIVE_SESSION,
  ServiceInstance,
  ServiceSession,
  SessionCheckIn,
  SessionVisitor,
} from '../data/attendanceData';

type Counts = ServiceSession['counts'];

export interface CheckInPerson {
  name: string;
  initials: string;
  group: string;
  phone?: string;
}

export type CheckInResult =
  | { ok: true; entry: SessionCheckIn }
  | { ok: false; reason: 'duplicate'; existing: SessionCheckIn }
  | { ok: false; reason: 'closed' };

export interface SessionValue {
  serviceId: string;
  closed: boolean;
  counts: Counts;
  present: number;
  checkIns: SessionCheckIn[];
  notCheckedIn: ExpectedMember[];
  visitors: SessionVisitor[];
  edits: AttendanceEdit[];
  /** Id of the most recent check in, for highlight animations. */
  freshId: string | null;
  findCheckIn: (name: string) => SessionCheckIn | undefined;
  checkIn: (person: CheckInPerson, method: CheckInMethod, recordedBy: string) => CheckInResult;
  markPresent: (ids: string[], recordedBy: string) => number;
  markExcused: (id: string, reason: ExcuseReason) => void;
  /** Reverses a check in (audited). Returns false if the session is closed or the entry is gone. */
  undoCheckIn: (entryId: string, by: string) => boolean;
  closeSession: (by: string) => void;
  reopenSession: (by: string) => void;
}

const COUNT_KEY: Partial<Record<CheckInMethod, keyof Counts>> = {
  'Self check in': 'self',
  'Usher desk': 'usher',
  'Roll call': 'roll',
};

const ARRIVAL_INTERVAL_MS = 4200;

function nowTime() {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const AttendanceContext = createContext<SessionValue | null>(null);

/** Holds the one live service session so the service page, usher desk, self check in and QR display stay in sync. */
export function AttendanceProvider({ children }: { children: ReactNode }) {
  const [closed, setClosed] = useState(false);
  const [counts, setCounts] = useState<Counts>(LIVE_SESSION.counts);
  const [checkIns, setCheckIns] = useState<SessionCheckIn[]>(LIVE_SESSION.checkIns);
  const [notCheckedIn, setNotCheckedIn] = useState<ExpectedMember[]>(LIVE_SESSION.notCheckedIn);
  const [edits, setEdits] = useState<AttendanceEdit[]>(LIVE_SESSION.edits);
  const [freshId, setFreshId] = useState<string | null>(null);
  const arrivalIndex = useRef(0);
  // Mirror of checkIns for synchronous duplicate checks inside callbacks.
  const checkInsRef = useRef(checkIns);
  checkInsRef.current = checkIns;
  // Expected members taken off the list by a check in, so an undo can put them back.
  const removedExpected = useRef(new Map<string, ExpectedMember>());

  const findCheckIn = useCallback(
    (name: string) => checkInsRef.current.find((c) => sameName(c.name, name)),
    [],
  );

  const record = useCallback((entries: SessionCheckIn[], method: CheckInMethod) => {
    setCheckIns((prev) => [...entries, ...prev]);
    setFreshId(entries[0]?.id ?? null);
    const key = COUNT_KEY[method];
    if (key) setCounts((prev) => ({ ...prev, [key]: prev[key] + entries.length }));
    const names = entries.map((e) => e.name);
    setNotCheckedIn((prev) =>
      prev.filter((m) => {
        const hit = names.some((n) => sameName(n, m.name));
        if (hit) removedExpected.current.set(m.name.toLowerCase(), m);
        return !hit;
      }),
    );
  }, []);

  const checkIn = useCallback<SessionValue['checkIn']>(
    (person, method, recordedBy) => {
      if (closed) return { ok: false, reason: 'closed' };
      const existing = findCheckIn(person.name);
      if (existing) return { ok: false, reason: 'duplicate', existing };
      const entry: SessionCheckIn = {
        ...person,
        id: `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        method,
        time: nowTime(),
        recordedBy,
      };
      checkInsRef.current = [entry, ...checkInsRef.current];
      record([entry], method);
      return { ok: true, entry };
    },
    [closed, findCheckIn, record],
  );

  const markPresent = useCallback<SessionValue['markPresent']>(
    (ids, recordedBy) => {
      if (closed) return 0;
      const time = nowTime();
      const entries = notCheckedIn
        .filter((m) => ids.includes(m.id) && !findCheckIn(m.name))
        .map((m) => ({
          id: `mk-${m.id}`,
          name: m.name,
          initials: m.initials,
          group: m.group,
          phone: m.phone,
          method: 'Roll call' as CheckInMethod,
          time,
          recordedBy,
        }));
      if (entries.length) record(entries, 'Roll call');
      return entries.length;
    },
    [closed, notCheckedIn, findCheckIn, record],
  );

  const markExcused = useCallback<SessionValue['markExcused']>((id) => {
    setNotCheckedIn((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const logSessionEdit = useCallback((by: string, oldValue: string, newValue: string, person = 'Whole session', field = 'Session') => {
    setEdits((prev) => [
      {
        id: `e-${Date.now()}`,
        who: by,
        person,
        field,
        oldValue,
        newValue,
        time: `23 Dec 2026, ${nowTime()}`,
        approvedBy: 'Within window',
      },
      ...prev,
    ]);
  }, []);

  const undoCheckIn = useCallback<SessionValue['undoCheckIn']>(
    (entryId, by) => {
      if (closed) return false;
      const entry = checkInsRef.current.find((c) => c.id === entryId);
      if (!entry) return false;
      checkInsRef.current = checkInsRef.current.filter((c) => c.id !== entryId);
      setCheckIns((prev) => prev.filter((c) => c.id !== entryId));
      const key = COUNT_KEY[entry.method];
      if (key) setCounts((prev) => ({ ...prev, [key]: Math.max(0, prev[key] - 1) }));
      const expected = removedExpected.current.get(entry.name.toLowerCase());
      if (expected) {
        removedExpected.current.delete(entry.name.toLowerCase());
        setNotCheckedIn((prev) => (prev.some((m) => m.id === expected.id) ? prev : [expected, ...prev]));
      }
      logSessionEdit(by, 'Present', 'Not checked in', entry.name, `Status · ${entry.method}`);
      return true;
    },
    [closed, logSessionEdit],
  );

  const closeSession = useCallback(
    (by: string) => {
      setClosed(true);
      logSessionEdit(by, 'Open', 'Closed');
    },
    [logSessionEdit],
  );

  const reopenSession = useCallback(
    (by: string) => {
      setClosed(false);
      logSessionEdit(by, 'Closed', 'Reopened');
    },
    [logSessionEdit],
  );

  // Demo arrivals: each sample person checks themselves in once while the session is open.
  useEffect(() => {
    if (closed) return;
    const timer = window.setInterval(() => {
      while (arrivalIndex.current < LIVE_ARRIVALS.length) {
        const arrival = LIVE_ARRIVALS[arrivalIndex.current];
        arrivalIndex.current += 1;
        if (!findCheckIn(arrival.name)) {
          checkIn(arrival, arrival.method, arrival.recordedBy);
          return;
        }
      }
      window.clearInterval(timer);
    }, ARRIVAL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [closed, checkIn, findCheckIn]);

  const value = useMemo<SessionValue>(
    () => ({
      serviceId: LIVE_SESSION.serviceId,
      closed,
      counts,
      present: counts.self + counts.usher + counts.roll,
      checkIns,
      notCheckedIn,
      visitors: LIVE_SESSION.visitors,
      edits,
      freshId,
      findCheckIn,
      checkIn,
      markPresent,
      markExcused,
      undoCheckIn,
      closeSession,
      reopenSession,
    }),
    [closed, counts, checkIns, notCheckedIn, edits, freshId, findCheckIn, checkIn, markPresent, markExcused, undoCheckIn, closeSession, reopenSession],
  );

  return <AttendanceContext.Provider value={value}>{children}</AttendanceContext.Provider>;
}

const noop = () => undefined;

/** Session for any service: the shared live one, or an empty read-only one for every other service. */
export function useServiceSession(svc: ServiceInstance | undefined): SessionValue {
  const live = useContext(AttendanceContext);
  if (!live) throw new Error('useServiceSession must be used inside AttendanceProvider');
  if (svc && svc.id === live.serviceId) return live;
  return {
    serviceId: svc?.id ?? '',
    closed: svc?.status === 'Closed',
    counts: { self: 0, usher: 0, roll: 0, visitors: 0 },
    present: 0,
    checkIns: [],
    notCheckedIn: [],
    visitors: [],
    edits: [],
    freshId: null,
    findCheckIn: () => undefined,
    checkIn: () => ({ ok: false, reason: 'closed' }),
    markPresent: () => 0,
    markExcused: noop,
    undoCheckIn: () => false,
    closeSession: noop,
    reopenSession: noop,
  };
}
