import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useVisitors, VisitorRegistrationInput } from '../context/VisitorsContext';
import { useSettings } from '../context/SettingsContext';
import { useSettingValue } from '../settings/useProcessRules';
import { currentConsent } from '../settings/system';
import { makeInitials } from '../data/akwaabaData';
import {
  AkRecord, AkSession, Draft, Known, Outcome, chooseSession, formatPhone, localPhone, newKey, openSessions, pickOwner, sendOrder, smsFor,
  storeSessionId, storedSessionId,
} from './core';
import { AK_BRANCH, KNOWN, OUTREACH, OUTREACH_LEAD, sampleRecords, sampleSessions } from './sample';

export type { Outcome };

interface AkwaabaValue {
  day: string;
  records: AkRecord[];
  online: boolean;
  sessions: AkSession[];
  open: AkSession[];
  session: AkSession | null;
  pickSession: (id: string) => void;
  /** People this number could belong to. */
  known: Known[];
  save: (d: Draft) => Outcome;
  welcomeBack: (k: Known) => Outcome;
}

const Ctx = createContext<AkwaabaValue | null>(null);
const DAY_KEY = 'gf_akwaaba_day_v1';
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hhmm = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/**
 * Today's visitors on this phone. They are kept for the day only: at midnight the list starts again,
 * which is where an usher's access ends. SERVER: the server enforces the same cut off and the branch.
 * Records saved offline wait here, oldest first, and keep their registration time.
 */
function loadDay(day: string): AkRecord[] {
  try {
    const raw = localStorage.getItem(DAY_KEY);
    const v = raw ? (JSON.parse(raw) as { day: string; records: AkRecord[] }) : null;
    if (v && v.day === day) return v.records;
  } catch {
    /* start the day fresh */
  }
  return sampleRecords(day);
}

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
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

export function AkwaabaProvider({ children }: { children: ReactNode }) {
  const { tasks, metaByTaskId, registerVisitor } = useVisitors();
  const { state, user } = useSettings();
  const quiet = { start: useSettingValue<string>('comm.quietStart') || '21:00', end: useSettingValue<string>('comm.quietEnd') || '07:00' };
  const online = useOnline();
  const day = localDay();
  const [records, setRecords] = useState<AkRecord[]>(() => loadDay(day));
  const [sessionId, setSessionId] = useState(() => storedSessionId());

  useEffect(() => {
    try {
      localStorage.setItem(DAY_KEY, JSON.stringify({ day, records }));
    } catch {
      /* private window: today's list lives only in memory */
    }
  }, [day, records]);

  const sessions = sampleSessions();
  const open = openSessions(sessions, AK_BRANCH);
  const session = chooseSession(open, sessionId);
  const pickSession = (id: string) => {
    storeSessionId(id);
    setSessionId(id);
  };

  const openTasks = useMemo(() => {
    const n: Record<string, number> = {};
    for (const t of tasks) if (!t.closedOutcome) n[t.assignedTo] = (n[t.assignedTo] ?? 0) + 1;
    return n;
  }, [tasks]);
  const owner = useCallback((area: string) => pickOwner(area, OUTREACH, openTasks, OUTREACH_LEAD), [openTasks]);

  /** The record reaches the shared visitor records: a visitor, a follow up task and their owner. */
  const send = useCallback(
    (r: AkRecord) => {
      const name = r.owner || owner(r.area);
      const consent = currentConsent(state);
      const input: VisitorRegistrationInput = {
        firstName: r.first,
        lastName: r.last,
        // A family member is linked to the family, not matched by the shared number. SERVER: linked by parentKey.
        phone: r.parentKey || r.noPhone ? '' : r.phone,
        whatsappSameAsPhone: !r.whatsapp,
        whatsapp: r.whatsapp || undefined,
        locality: r.area || 'Not given',
        branchName: AK_BRANCH,
        serviceAttended: sessions.find((s) => s.id === r.sessionId)?.name ?? 'Service',
        howHeard: r.source || 'Not given',
        invitedBy: r.invitedBy || undefined,
        consent: r.contact === 'yes',
        consentVersion: consent?.n,
        channels: r.contact === 'kept' ? undefined : { sms: r.channels.includes('sms'), whatsapp: r.channels.includes('whatsapp'), call: r.channels.includes('call') },
        owner: { name, initials: makeInitials(name) },
        source: 'Registration',
      };
      registerVisitor(input, user.name);
      return name;
    },
    [owner, registerVisitor, sessions, state, user.name],
  );

  // Back online: waiting records go oldest first. Sample records stay as they are.
  const flushing = useRef(false);
  useEffect(() => {
    if (!online || flushing.current) return;
    const due = sendOrder(records);
    if (!due.length) return;
    flushing.current = true;
    const sent: Record<string, string> = {};
    for (const r of due) sent[r.key] = send(r);
    setRecords((rows) => rows.map((r) => (sent[r.key] !== undefined ? { ...r, status: 'sent', owner: sent[r.key] } : r)));
    flushing.current = false;
  }, [online, records, send]);

  const known = useMemo<Known[]>(() => {
    const today = records.filter((r) => !r.noPhone).map((r) => ({ id: r.key, first: r.first, name: `${r.first} ${r.last}`.trim(), phone: r.phone, kind: r.member ? 'member' : 'visitor', visits: r.visit, hereToday: true }) as Known);
    const onFile = tasks
      .filter((t) => !today.some((x) => localPhone(x.phone) === localPhone(t.phone) && x.name === t.name))
      .map((t) => ({ id: t.id, first: t.name.split(' ')[0], name: t.name, phone: t.phone, kind: 'visitor', visits: metaByTaskId[t.id]?.visitCount ?? 1, hereToday: false }) as Known);
    return [...today, ...KNOWN, ...onFile];
  }, [records, tasks, metaByTaskId]);

  const save = (d: Draft): Outcome => {
    const at = new Date();
    const sms = smsFor({ contact: d.contact === 'yes' ? 'yes' : 'no', channels: d.channels, ageGroup: d.ageGroup, noPhone: d.noPhone }, hhmm(at), quiet);
    const record: AkRecord = {
      key: newKey(at),
      at: at.toISOString(),
      sessionId: session?.id ?? '',
      first: d.first.trim(),
      last: d.last.trim(),
      title: d.title.trim() || undefined,
      phone: d.noPhone ? '' : formatPhone(d.phone),
      noPhone: d.noPhone,
      whatsapp: d.noPhone || d.whatsappSame ? '' : formatPhone(d.whatsapp),
      area: d.area.trim(),
      ageGroup: d.ageGroup,
      source: d.source,
      invitedBy: d.invitedBy.trim(),
      // A child is recorded through the parent and is never contacted.
      contact: d.ageGroup === 'child' || d.contact !== 'yes' ? 'no' : 'yes',
      channels: d.ageGroup === 'child' || d.contact !== 'yes' ? [] : d.channels,
      introduce: d.introduce,
      prayer: d.prayer,
      owner: '',
      visit: 1,
      status: online ? 'sent' : 'waiting',
      sms,
      parentKey: d.parentKey || undefined,
    };
    if (online) record.owner = send(record);
    setRecords((rows) => [...rows, record]);
    return { record, mode: 'new' };
  };

  const welcomeBack = (k: Known): Outcome => {
    const mine = records.find((r) => r.key === k.id);
    if (k.hereToday && mine) return { record: mine, mode: 'already' };
    const at = new Date();
    const [first, ...rest] = k.name.split(' ');
    const task = tasks.find((t) => t.id === k.id);
    const record: AkRecord = {
      key: newKey(at), at: at.toISOString(), sessionId: session?.id ?? '', first, last: rest.join(' '), phone: formatPhone(k.phone), noPhone: false, whatsapp: '',
      area: task?.locality ?? '', ageGroup: 'adult', source: '', invitedBy: '', contact: 'kept', channels: [], introduce: false, prayer: false,
      owner: task?.assignedTo && task.assignedTo !== 'Unassigned' ? task.assignedTo : '', visit: k.visits + 1, status: online ? 'sent' : 'waiting', sms: 'none',
    };
    if (online) record.owner = send(record);
    setRecords((rows) => [...rows, record]);
    return { record, mode: 'returning', regular: record.visit >= 3 };
  };

  return <Ctx.Provider value={{ day, records, online, sessions, open, session, pickSession, known, save, welcomeBack }}>{children}</Ctx.Provider>;
}

export function useAkwaaba(): AkwaabaValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAkwaaba must be used inside AkwaabaProvider');
  return v;
}
