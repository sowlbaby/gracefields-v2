import { useCallback, useEffect, useMemo } from 'react';
import { LIVE_SESSION, serviceById } from '../data/attendanceData';
import { useServiceSession } from '../context/AttendanceContext';
import { useSettings } from '../context/SettingsContext';
import { scopeName } from '../settings/branches';
import { CheckInSession, SendResult, Waiting, stateOf, todaysSessions } from './checkin';
import { markDone, saveWaiting, sendWaiting, useCheckins } from './checkinStore';
import { useMemberAccount } from './useMemberApp';
import { showPhone } from './signin';

export type CheckInOutcome = 'done' | 'waiting' | { refused: string };

/**
 * Check in for the signed in member. The main service goes into the same live attendance session the
 * usher desk and the service page use, so it counts once in Attendance; Bible study is its own check in.
 */
export function useMemberCheckIn() {
  const account = useMemberAccount();
  const { user } = useSettings();
  const live = useServiceSession(serviceById(LIVE_SESSION.serviceId));
  const { done, queue, refused } = useCheckins();
  const sessions = useMemo(() => todaysSessions(), []);
  const branch = scopeName(account.branchId);

  const doneSet = useMemo(() => {
    const s = new Set(done[account.userId] ?? []);
    if (live.findCheckIn(user.name)) s.add(live.serviceId);
    return s;
  }, [done, account.userId, live, user.name]);
  const waitingSet = useMemo(() => new Set(queue.filter((q) => q.userId === account.userId).map((q) => q.sessionId)), [queue, account.userId]);

  const submit = useCallback(
    (sessionId: string): SendResult => {
      const s = sessions.find((x) => x.id === sessionId);
      if (!s || s.status === 'Closed') return { ok: false, why: 'Check in had closed before your phone was back online.' };
      if (s.part === 'main' && s.serviceId === live.serviceId) {
        const r = live.checkIn({ name: user.name, initials: user.initials, group: 'Member app', phone: showPhone(account.phone) }, 'Self check in', 'Self');
        // A second copy is not counted again: the session already has this person.
        if (!r.ok && r.reason === 'closed') return { ok: false, why: 'Check in had closed before your phone was back online.' };
        return { ok: true };
      }
      markDone(account.userId, s.id);
      return { ok: true };
    },
    [sessions, live, user.name, user.initials, account.phone, account.userId],
  );

  const send = useCallback((w: Waiting) => (navigator.onLine ? submit(w.sessionId) : ('offline' as const)), [submit]);

  // Send waiting check ins when the connection comes back, and when the app opens online.
  useEffect(() => {
    const go = () => sendWaiting(send);
    if (navigator.onLine) go();
    window.addEventListener('online', go);
    return () => window.removeEventListener('online', go);
  }, [send]);

  const checkIn = (s: CheckInSession, token?: string): CheckInOutcome => {
    if (!navigator.onLine) {
      saveWaiting({ id: `w-${Date.now()}`, sessionId: s.id, userId: account.userId, token, at: new Date().toISOString() });
      return 'waiting';
    }
    const r = submit(s.id);
    return r.ok ? 'done' : { refused: r.why };
  };

  const stateFor = (s: CheckInSession | undefined, token?: string) => stateOf(s, { memberBranch: branch, done: doneSet, waiting: waitingSet, token });
  return { sessions, stateFor, checkIn, refused, waitingCount: waitingSet.size };
}
