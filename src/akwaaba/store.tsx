import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useVisitors, VisitorRegistrationInput } from '../context/VisitorsContext';
import { useSettings } from '../context/SettingsContext';
import { useSettingValue } from '../settings/useProcessRules';
import { currentConsent } from '../settings/system';
import { makeInitials } from '../data/akwaabaData';
import { INITIAL_GROUPS } from '../data/groupsData';
import { followUpRules } from '../settings/processes';
import { isLive } from '../settings/access';
import {
  AkRecord, AkSession, Draft, Known, NextSteps, Outcome, chooseSession, nextSteps, sendAt, dedupeKnown, duplicates, formatPhone, localPhone, newKey, openSessions, pickOwner, recordable, returning, sendOrder, smsFor,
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
  /** Record a visit for one or more people found by their number (AK4). */
  welcomeBack: (ks: Known[], extra?: { area?: string; whatsapp?: string }) => Outcome;
  /** A member found by number checks in; no visitor record is made. */
  checkInMember: (k: Known) => Outcome;
  checkedIn: string[];
  /** What happens after this save: owner, follow up, welcome message, pathway. */
  stepsFor: (r: AkRecord) => NextSteps;
  /** Akwaaba or Outreach lead: sees welcome message delivery. */
  isLead: boolean;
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
function loadDay(day: string): { records: AkRecord[]; checkedIn: string[] } {
  try {
    const raw = localStorage.getItem(DAY_KEY);
    const v = raw ? (JSON.parse(raw) as { day: string; records: AkRecord[]; checkedIn?: string[] }) : null;
    if (v && v.day === day) return { records: v.records, checkedIn: v.checkedIn ?? [] };
  } catch {
    /* start the day fresh */
  }
  return { records: sampleRecords(day), checkedIn: [] };
}

/** "25 Oct 2026" style visit labels as yyyy-mm-dd. */
const isoOf = (label: string) => {
  const d = new Date(`${label} 12:00`);
  return Number.isNaN(d.getTime()) ? '' : localDay(d);
};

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
  const [first] = useState(() => loadDay(day));
  const [records, setRecords] = useState<AkRecord[]>(first.records);
  const [checkedIn, setCheckedIn] = useState<string[]>(first.checkedIn);
  const [sessionId, setSessionId] = useState(() => storedSessionId());

  useEffect(() => {
    try {
      localStorage.setItem(DAY_KEY, JSON.stringify({ day, records, checkedIn }));
    } catch {
      /* private window: today's list lives only in memory */
    }
  }, [day, records, checkedIn]);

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
        // A family member is linked to the family, not matched by the shared number, and a young person is
        // reached through the guardian. SERVER: linked by parentKey and familyOf; never merged.
        phone: r.parentKey || r.noPhone || r.familyOf?.length || r.ageGroup !== 'adult' ? (r.contact === 'kept' ? r.phone : '') : r.phone,
        guardian: r.guardianPhone ? { name: r.guardianName || 'Parent or guardian', phone: r.guardianPhone } : undefined,
        whatsappSameAsPhone: !r.whatsapp,
        whatsapp: r.whatsapp || undefined,
        locality: r.area || 'Not given',
        branchName: AK_BRANCH,
        serviceAttended: sessions.find((s) => s.id === r.sessionId)?.name ?? 'Service',
        howHeard: r.event ? `Event: ${r.event}` : r.source || 'Not given',
        noContact: r.contact === 'no' && !r.viaInviter,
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

  // The provider reports back a moment after sending. SERVER: delivery reports from Mnotify; a test number
  // ending 0000 fails so the "number to be checked" path can be seen.
  useEffect(() => {
    const due = records.filter((r) => !r.sample && r.status === 'sent' && r.sms === 'queued' && (!r.smsAt || r.smsAt <= new Date().toISOString()));
    if (!due.length) return;
    const id = window.setTimeout(() => {
      setRecords((rows) => rows.map((r) => {
        if (!due.some((x) => x.key === r.key)) return r;
        const failed = localPhone(r.whatsapp || r.phone).endsWith('0000');
        return { ...r, sms: failed ? 'failed' : 'sent', checkNumber: failed || undefined };
      }));
    }, 1500);
    return () => window.clearTimeout(id);
  }, [records]);

  const rules = followUpRules(state);
  const stepsFor = (r: AkRecord) => {
    const homecell = INITIAL_GROUPS.find((g) => g.type === 'Homecell' && g.locality === r.area && g.branch === AK_BRANCH) ?? INITIAL_GROUPS.find((g) => g.type === 'Homecell' && g.locality === r.area);
    return nextSteps(r, rules, { regular: r.visit >= 3 && r.contact !== 'no', homecell: homecell?.name });
  };
  const isLead = user.assignments.some((a) => isLive(a) && (a.roleId === 'akwaaba-lead' || a.roleId === 'outreach-lead'));

  const known = useMemo<Known[]>(() => {
    const today = records.map((r): Known => ({
      id: r.key, first: r.first, name: `${r.first} ${r.last}`.trim(), phone: r.phone, kind: r.member ? 'member' : 'visitor', visits: r.visit, hereToday: true,
      area: r.area, whatsapp: r.whatsapp || r.phone, addedBy: r.addedBy, addedAt: r.at, branch: r.homeBranch,
    }));
    const onFile = tasks.map((t): Known => {
      const m = metaByTaskId[t.id];
      return {
        id: t.id, first: t.name.split(' ')[0], name: t.name, phone: t.phone, kind: 'visitor', visits: m?.visitCount ?? 1, hereToday: false,
        visitDays: (m?.visitDates ?? []).map((v) => isoOf(v.date)).filter((d) => d && d < day), area: t.locality, branch: t.branch === AK_BRANCH ? undefined : t.branch,
      };
    });
    // Members are known by number, so a member is offered check in and never becomes a visitor.
    const members = KNOWN.filter((k) => k.kind === 'member' && checkedIn.includes(k.id)).map((k) => ({ ...k, hereToday: true }));
    return dedupeKnown([...today, ...members, ...KNOWN, ...onFile]);
  }, [records, tasks, metaByTaskId, checkedIn, day]);

  const save = (d: Draft): Outcome => {
    const at = new Date();
    const youth = d.ageGroup === 'youth' && !d.parentKey;
    const sms = smsFor({ contact: d.contact === 'yes' ? 'yes' : 'no', channels: d.channels, ageGroup: d.ageGroup, noPhone: d.noPhone && !youth }, hhmm(at), quiet);
    const dup = d.parentKey ? { family: [], review: [] } : duplicates(d, known);
    const consent = currentConsent(state);
    // F6: no phone and nobody to go through means nobody to contact; with an inviter, only if they agreed.
    const viaInviter = d.noPhone && d.ageGroup === 'adult' && !!d.invitedBy.trim() && d.contact === 'yes';
    const said = d.ageGroup === 'child' || d.contact !== 'yes' || (d.noPhone && d.ageGroup === 'adult' && !viaInviter) ? 'no' : 'yes';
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
      contact: said,
      channels: said === 'no' || viaInviter ? [] : d.channels,
      introduce: d.introduce,
      prayer: d.prayer,
      owner: '',
      visit: 1,
      status: online ? 'sent' : 'waiting',
      sms,
      parentKey: d.parentKey || undefined,
      addedBy: user.name,
      guardianName: youth ? d.guardianName.trim() || undefined : undefined,
      guardianPhone: youth ? formatPhone(d.guardianPhone) : undefined,
      familyOf: dup.family.length ? dup.family.map((k) => k.id) : undefined,
      review: dup.review[0]?.name,
      consentText: consent?.text,
      consentVersion: consent?.n,
      viaInviter: viaInviter || undefined,
      smsAt: sms === 'queued' || sms === 'held' ? sendAt(at.toISOString(), quiet) : undefined,
      event: d.source === 'Event' && d.event.trim() ? d.event.trim() : undefined,
    };
    if (online) record.owner = send(record);
    setRecords((rows) => [...rows, record]);
    return { record, mode: 'new' };
  };

  const welcomeBack = (ks: Known[], extra: { area?: string; whatsapp?: string } = {}): Outcome => {
    const at = new Date();
    const made = recordable(ks).map((k, i): AkRecord & { regular: boolean } => {
      const [first, ...rest] = k.name.split(' ');
      const task = tasks.find((t) => t.id === k.id);
      const r = returning(k, day);
      return {
        key: newKey(new Date(at.getTime() + i)), at: at.toISOString(), sessionId: session?.id ?? '', first, last: rest.join(' '), phone: formatPhone(k.phone), noPhone: !k.phone,
        whatsapp: k.whatsapp ? formatPhone(k.whatsapp) : extra.whatsapp && ks.length === 1 ? formatPhone(extra.whatsapp) : '',
        area: k.area || (ks.length === 1 ? extra.area ?? '' : ''), ageGroup: 'adult', source: '', invitedBy: '', contact: 'kept', channels: [], introduce: false, prayer: false,
        owner: task?.assignedTo && task.assignedTo !== 'Unassigned' ? task.assignedTo : '', visit: r.visit, status: online ? 'sent' : 'waiting', sms: 'none',
        addedBy: user.name, homeBranch: k.branch, regular: r.regular,
      };
    });
    const recs = made.map(({ regular: _r, ...rec }) => (online ? { ...rec, owner: send(rec) } : rec));
    setRecords((rows) => [...rows, ...recs]);
    return { record: recs[0], others: recs.slice(1), mode: 'returning', regular: made[0]?.regular };
  };

  const checkInMember = (k: Known): Outcome => {
    // SERVER: an attendance record for the member in this session; no visitor record.
    setCheckedIn((ids) => (ids.includes(k.id) ? ids : [...ids, k.id]));
    const [first, ...rest] = k.name.split(' ');
    const record: AkRecord = {
      key: k.id, at: new Date().toISOString(), sessionId: session?.id ?? '', first, last: rest.join(' '), phone: k.phone, noPhone: false, whatsapp: '', area: '', ageGroup: 'adult',
      source: '', invitedBy: '', contact: 'kept', channels: [], introduce: false, prayer: false, owner: '', visit: 0, status: 'sent', sms: 'none', member: true, addedBy: user.name,
    };
    return { record, mode: 'member' };
  };

  return <Ctx.Provider value={{ day, records, online, sessions, open, session, pickSession, known, save, welcomeBack, checkInMember, checkedIn, stepsFor, isLead }}>{children}</Ctx.Provider>;
}

export function useAkwaaba(): AkwaabaValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAkwaaba must be used inside AkwaabaProvider');
  return v;
}
