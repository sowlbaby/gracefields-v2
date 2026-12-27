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
  storeSessionId, storedSessionId, matchPhone, normName,
} from './core';
import { DRESS_NOTE, AK_BRANCH, KNOWN, OUTREACH, OUTREACH_LEAD, PASTOR_ON_DUTY, USHERS, sampleRecords, sampleSessions } from './sample';
import { Ledger, Pack, buildPack, canCheckOffline, emptyLedger, minimise, open as unseal, packKnown, phoneCode, receive, seal } from './offline';
import { SOURCES, emptyDraft } from './core';
import { Handover, pastorAlert, prayerInput } from './prayer';
import { HelloSubmission, INBOX_EVENT, INBOX_KEY } from './hello';
import { createRequest } from '../care/requests';
import { readCare, writeCare } from '../care/store';
import { CheckInPerson, CheckInResult, useServiceSession } from '../context/AttendanceContext';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { SERVICE_INSTANCES } from '../data/attendanceData';
import { CHECKLIST, DutyDay, POSITIONS, Position, ServiceReport, PaperRow, dayTotals, moveSlot, teamMessage } from './duty';
import { Count, Editable, averageCounts, editRecord, hideRecord, visibleToday } from './today';

export type { Outcome };
interface SaveOpts { addedBy?: string; sessionId?: string; via?: 'qr' | 'desk' | 'paper'; at?: Date }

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
  save: (d: Draft, opts?: SaveOpts) => Outcome;
  /** Record a visit for one or more people found by their number (AK4). */
  welcomeBack: (ks: Known[], extra?: { area?: string; whatsapp?: string; phone?: string }, opts?: SaveOpts) => Outcome;
  /** A member found by number checks in; no visitor record is made. */
  checkInMember: (k: Known) => Outcome;
  checkedIn: string[];
  /** What happens after this save: owner, follow up, welcome message, pathway. */
  stepsFor: (r: AkRecord) => NextSteps;
  /** Akwaaba or Outreach lead: sees welcome message delivery. */
  isLead: boolean;
  /** When the offline pack was last downloaded, if there is one for today. */
  packAt?: string;
  /** Codes a typed number the same way as the offline pack. */
  code: (phone: string) => string;
  /** AK6: send what the visitor wrote straight to Prayer and care. Nothing is kept here. */
  sendPrayer: (h: Handover, who: { first: string; last: string }) => boolean;
  /** Today's records this person may see: own branch, since midnight, not hidden. */
  today: AkRecord[];
  /** Hidden as "Added by mistake" today. The lead checks them; nothing is deleted. */
  hiddenToday: AkRecord[];
  edit: (key: string, patch: Partial<Pick<AkRecord, Editable>>) => boolean;
  hide: (key: string, reason: string) => boolean;
  /** Every full record opened is logged. SERVER: an audit row per view. */
  logView: (key: string) => void;
  /** AK11: one check in per person per session, by the Attendance rules. */
  deskCheckIn: (p: CheckInPerson) => CheckInResult;
  present: number;
  /** AK12: this phone's count, the other counter's, and the lead's choice. */
  counts: CountState;
  saveCount: (c: Count) => void;
  finishCount: (pick: 'mine' | 'other' | 'average', note: string) => boolean;
  /** AK13, AK14: today's duty roster. */
  duty: DutyDay;
  setMyDuty: (status: DutyDay['slots'][number]['status'], note?: string) => void;
  moveDuty: (name: string, to: { position?: Position; replaceWith?: string }) => void;
  tick: (item: string) => void;
  sendTeam: (text: string) => boolean;
  /** AK15: the lead's report for this session. */
  report: ServiceReport | null;
  submitReport: (r: Pick<ServiceReport, 'wentWell' | 'problems' | 'needed'>, acceptWaiting: boolean) => boolean;
  /** AK16: rows typed from paper, saved with the paper's date. */
  savePaper: (rows: PaperRow[], o: { sessionId: string; date: string }) => number;
}

export interface CountState {
  sessionId: string;
  mine?: { by: string; at: string; count: Count };
  other?: { by: string; at: string; count: Count };
  done?: { at: string; by: string; count: Count; how: string; note: string };
}

const ALERTS_KEY = 'gf_akwaaba_alerts_v1';
const VIEWS_KEY = 'gf_akwaaba_views_v1';
const COUNT_KEY = 'gf_akwaaba_count_v1';
const DUTY_KEY = 'gf_akwaaba_duty_v1';
const REPORT_KEY = 'gf_akwaaba_report_v1';
const DONE_KEY = 'gf_akwaaba_inbox_done_v1';

const Ctx = createContext<AkwaabaValue | null>(null);
const DAY_KEY = 'gf_akwaaba_day_v1';
const VAULT_KEY = 'gf_akwaaba_vault_v1';
const PACK_KEY = 'gf_akwaaba_pack_v1';
const LEDGER_KEY = 'gf_akwaaba_server_v1';

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private window: kept in memory only */
  }
};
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

/** One person on this number with this first name, or the only person on it. Never guessed between several. */
function matchPhoneSimple(phone: string, first: string, known: Known[]): Known | undefined {
  const on = matchPhone(phone, known, phoneCode);
  const named = on.filter((k) => normName(k.first) === normName(first));
  return named.length === 1 ? named[0] : undefined;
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
  const [first] = useState(() => loadDay(day));
  const [records, setRecords] = useState<AkRecord[]>(first.records);
  const [checkedIn, setCheckedIn] = useState<string[]>(first.checkedIn);
  const [sessionId, setSessionId] = useState(() => storedSessionId());
  const [pack, setPack] = useState<Pack | null>(() => readJson<Pack | null>(PACK_KEY, null));
  // Waiting records live encrypted (Part 5.3); nothing is written back until they have been read.
  const [vaultReady, setVaultReady] = useState(false);

  useEffect(() => {
    let live = true;
    const sealed = readJson<{ day: string; box: string } | null>(VAULT_KEY, null);
    if (!sealed) return setVaultReady(true);
    unseal<AkRecord[]>(sealed.box)
      .then((waiting) => live && setRecords((rows) => [...rows.filter((r) => !waiting.some((w) => w.key === r.key)), ...waiting].sort((a, b) => a.at.localeCompare(b.at))))
      .catch(() => { /* a key from another browser profile: nothing can be read */ })
      .finally(() => live && setVaultReady(true));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    // Sent records keep only what today's list needs (Part 5.7); waiting ones go into the encrypted box.
    writeJson(DAY_KEY, { day, records: records.filter((r) => r.status !== 'waiting').map(minimise), checkedIn });
    if (!vaultReady) return;
    const waiting = records.filter((r) => r.status === 'waiting');
    if (!waiting.length) return void localStorage.removeItem(VAULT_KEY);
    void seal(waiting).then((box) => writeJson(VAULT_KEY, { day, box })).catch(() => {});
  }, [day, records, checkedIn, vaultReady]);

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
    const done = deliver(due);
    setRecords((rows) => rows.map((r) => (done[r.key] ? { ...r, ...done[r.key] } : r)));
    flushing.current = false;
  }, [online, records]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Hand records to the server (simulated with a ledger on this browser). A key it has seen is ignored; the
   * same person registered on two phones the same day keeps one visit and is flagged for the lead.
   */
  function deliver(batch: AkRecord[]): Record<string, Partial<AkRecord>> {
    const r = receive(readJson<Ledger>(LEDGER_KEY, emptyLedger()), batch);
    writeJson(LEDGER_KEY, r.ledger);
    const out: Record<string, Partial<AkRecord>> = {};
    for (const x of r.saved) out[x.key] = { status: 'sent', owner: send(x), toCheck: undefined };
    for (const x of r.repeats) out[x.key] = { status: 'sent', repeat: true, toCheck: undefined, sms: 'none' };
    for (const x of r.ignored) out[x.key] = { status: 'sent', toCheck: undefined };
    return out;
  }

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

  const localities = useSettingValue<string[]>('lists.localities') ?? [];
  const rules = followUpRules(state);
  const stepsFor = (r: AkRecord) => {
    const homecell = INITIAL_GROUPS.find((g) => g.type === 'Homecell' && g.locality === r.area && g.branch === AK_BRANCH) ?? INITIAL_GROUPS.find((g) => g.type === 'Homecell' && g.locality === r.area);
    return nextSteps(r, rules, { regular: r.visit >= 3 && r.contact !== 'no', homecell: homecell?.name });
  };
  const isLead = user.assignments.some((a) => isLive(a) && (a.roleId === 'akwaaba-lead' || a.roleId === 'outreach-lead'));

  const todayKnown = useMemo(() => records.map((r): Known => ({
    id: r.key, first: r.first, name: `${r.first} ${r.last}`.trim(), phone: r.phone, code: r.code ?? (r.phone ? phoneCode(r.phone) : undefined), kind: r.member ? 'member' : 'visitor', visits: r.visit, hereToday: true,
    area: r.area, whatsapp: r.whatsapp || r.phone, addedBy: r.addedBy, addedAt: r.at, branch: r.homeBranch,
  })), [records]);
  const fullKnown = useMemo<Known[]>(() => {
    const today = todayKnown;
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
  }, [todayKnown, tasks, metaByTaskId, checkedIn, day]);
  // Offline the phone only has today's list and the coded pack (Part 5.2).
  const packOk = canCheckOffline(pack, day);
  const known = online ? fullKnown : [...todayKnown, ...(packOk ? packKnown(pack).filter((p) => !todayKnown.some((k) => k.code === p.code && k.first === p.first)) : [])];

  // Before the service, and whenever the list changes while online, keep a pack for working offline.
  useEffect(() => {
    if (!online) return;
    const next = buildPack(fullKnown, { day, at: new Date().toISOString(), branch: AK_BRANCH, sessions, areas: localities, sources: [...SOURCES] });
    setPack(next);
    writeJson(PACK_KEY, next);
  }, [online, fullKnown]); // eslint-disable-line react-hooks/exhaustive-deps


  const save = (d: Draft, opts: SaveOpts = {}): Outcome => {
    const at = opts.at ?? new Date();
    const youth = d.ageGroup === 'youth' && !d.parentKey;
    const sms = smsFor({ contact: d.contact === 'yes' ? 'yes' : 'no', channels: d.channels, ageGroup: d.ageGroup, noPhone: d.noPhone && !youth }, hhmm(at), quiet);
    const dup = d.parentKey ? { family: [], review: [] } : duplicates(d, known, phoneCode);
    const consent = currentConsent(state);
    // F6: no phone and nobody to go through means nobody to contact; with an inviter, only if they agreed.
    const viaInviter = d.noPhone && d.ageGroup === 'adult' && !!d.invitedBy.trim() && d.contact === 'yes';
    const said = d.ageGroup === 'child' || d.contact !== 'yes' || (d.noPhone && d.ageGroup === 'adult' && !viaInviter) ? 'no' : 'yes';
    const record: AkRecord = {
      key: newKey(at),
      at: at.toISOString(),
      sessionId: opts.sessionId ?? session?.id ?? '',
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
      addedBy: opts.addedBy ?? user.name,
      via: opts.via,
      seePastor: d.seePastor || undefined,
      guardianName: youth ? d.guardianName.trim() || undefined : undefined,
      guardianPhone: youth ? formatPhone(d.guardianPhone) : undefined,
      familyOf: dup.family.length ? dup.family.map((k) => k.id) : undefined,
      review: dup.review[0]?.name,
      consentText: consent?.text,
      consentVersion: consent?.n,
      viaInviter: viaInviter || undefined,
      smsAt: sms === 'queued' || sms === 'held' ? sendAt(at.toISOString(), quiet) : undefined,
      event: d.source === 'Event' && d.event.trim() ? d.event.trim() : undefined,
      // Part 5.6: offline with no pack for today, the number cannot be checked here.
      toCheck: !online && !d.noPhone && !packOk ? true : undefined,
    };
    const sent = online ? { ...record, ...deliver([record])[record.key] } : record;
    setRecords((rows) => [...rows, sent]);
    return { record: sent, mode: 'new' };
  };

  const welcomeBack = (ks: Known[], extra: { area?: string; whatsapp?: string; phone?: string } = {}, opts: SaveOpts = {}): Outcome => {
    const at = opts.at ?? new Date();
    const made = recordable(ks).map((k, i): AkRecord & { regular: boolean } => {
      const [first, ...rest] = k.name.split(' ');
      const task = tasks.find((t) => t.id === k.id);
      const r = returning(k, day);
      return {
        key: newKey(new Date(at.getTime() + i)), at: at.toISOString(), sessionId: opts.sessionId ?? session?.id ?? '', first, last: rest.join(' ').replace(/\.$/, ''), phone: formatPhone(k.phone || extra.phone || ''), noPhone: !k.phone && !extra.phone,
        whatsapp: k.whatsapp ? formatPhone(k.whatsapp) : extra.whatsapp && ks.length === 1 ? formatPhone(extra.whatsapp) : '',
        area: k.area || (ks.length === 1 ? extra.area ?? '' : ''), ageGroup: 'adult', source: '', invitedBy: '', contact: 'kept', channels: [], introduce: false, prayer: false,
        owner: task?.assignedTo && task.assignedTo !== 'Unassigned' ? task.assignedTo : '', visit: r.visit, status: online ? 'sent' : 'waiting', sms: 'none',
        addedBy: opts.addedBy ?? user.name, homeBranch: k.branch, regular: r.regular,
      };
    });
    const plain = made.map(({ regular: _r, ...rec }) => rec);
    const done = online ? deliver(plain) : {};
    const recs = plain.map((rec) => ({ ...rec, ...done[rec.key] }));
    setRecords((rows) => [...rows, ...recs]);
    return { record: recs[0], others: recs.slice(1), mode: 'returning', regular: made[0]?.regular };
  };

  const checkInMember = (k: Known): Outcome => {
    // An attendance record for the member in this session, by the Attendance rules; no visitor record.
    setCheckedIn((ids) => (ids.includes(k.id) ? ids : [...ids, k.id]));
    att.checkIn({ name: k.name, initials: makeInitials(k.name), group: 'Member', phone: k.phone }, 'Usher desk', user.name);
    const [first, ...rest] = k.name.split(' ');
    const record: AkRecord = {
      key: k.id, at: new Date().toISOString(), sessionId: session?.id ?? '', first, last: rest.join(' '), phone: k.phone, noPhone: false, whatsapp: '', area: '', ageGroup: 'adult',
      source: '', invitedBy: '', contact: 'kept', channels: [], introduce: false, prayer: false, owner: '', visit: 0, status: 'sent', sms: 'none', member: true, addedBy: user.name,
    };
    return { record, mode: 'member' };
  };

  const place = USHERS.find((u) => user.name.includes(u.name))?.post ?? 'Main door';
  const alert = (who: { first: string; last: string }, where: string) => {
    // SERVER: a push and an SMS to the pastor on duty from the roster. Name and place only.
    writeJson(ALERTS_KEY, [...readJson<unknown[]>(ALERTS_KEY, []), { at: new Date().toISOString(), ...pastorAlert(who, where, PASTOR_ON_DUTY) }]);
  };
  const sendPrayer = (h: Handover, who: { first: string; last: string }, serviceId = session?.id, where = place) => {
    const input = prayerInput(h, who, { branchId: 'ahodwo', serviceId });
    let sent = false;
    if (input) {
      const res = createRequest(user, input, readCare(), new Date().toISOString());
      if (res.ok) {
        writeCare(res.store);
        sent = true;
      }
    }
    if (h.seePastor) alert(who, where);
    return sent;
  };

  /**
   * SERVER: the visitor's own form. Matching happens here, never on the visitor's phone: a member is
   * checked in, a known visitor gets a visit, someone already welcomed today is left alone, and anyone
   * else becomes a first time visitor. The visitor sees the same thank you in every case.
   */
  const latest = useRef({ known: fullKnown, save, welcomeBack, sendPrayer, records });
  latest.current = { known: fullKnown, save, welcomeBack, sendPrayer, records };
  useEffect(() => {
    const take = () => {
      const inbox = readJson<HelloSubmission[]>(INBOX_KEY, []);
      if (!inbox.length) return;
      const done = readJson<string[]>(DONE_KEY, []);
      writeJson(INBOX_KEY, []);
      const L = latest.current;
      for (const f of inbox) {
        if (done.includes(f.key)) continue;
        done.push(f.key);
        const who = { first: f.first, last: f.last };
        const where = f.via === 'desk' ? 'Welcome desk' : 'Scanned the QR code';
        if (f.prayerText || f.seePastor) L.sendPrayer({ text: f.prayerText ?? '', privacy: f.prayerPrivacy ?? 'pastors', seePastor: !!f.seePastor }, who, f.sessionId, where);
        const by = f.via === 'desk' ? 'Tablet desk' : 'Visitor form';
        const match = f.phone && f.ageGroup === 'adult' ? matchPhoneSimple(f.phone, f.first, L.known) : undefined;
        if (match?.kind === 'member') {
          setCheckedIn((ids) => (ids.includes(match.id) ? ids : [...ids, match.id]));
          continue;
        }
        if (match?.hereToday) continue;
        if (match) {
          L.welcomeBack([match], { phone: f.phone, area: f.area }, { addedBy: by, sessionId: f.sessionId });
          continue;
        }
        const d: Draft = {
          ...emptyDraft(), page: 3, phone: f.phone, noPhone: f.noPhone, first: f.first, last: f.last, whatsappSame: !f.whatsapp, whatsapp: f.whatsapp, area: f.area,
          ageGroup: f.ageGroup, source: f.source, invitedBy: f.invitedBy, contact: f.contact, channels: f.channels, prayer: !!f.prayerText, prayerSent: !!f.prayerText,
          seePastor: !!f.seePastor, guardianName: f.guardianName ?? '', guardianPhone: f.guardianPhone ?? '', event: f.event ?? '',
        };
        L.save(d, { addedBy: by, sessionId: f.sessionId, via: f.via });
      }
      writeJson(DONE_KEY, done.slice(-500));
    };
    take();
    const onStorage = (e: StorageEvent) => e.key === INBOX_KEY && take();
    window.addEventListener(INBOX_EVENT, take);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(INBOX_EVENT, take);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  /* ---------------- AK10 to AK12 ---------------- */
  const visible = visibleToday(records, sessions, { branch: AK_BRANCH, lead: true });
  const today = visible.filter((r) => !r.hidden);
  const hiddenToday = isLead ? visible.filter((r) => r.hidden) : [];
  const change = (key: string, fn: (r: AkRecord) => AkRecord | null) => {
    const r = records.find((x) => x.key === key);
    const next = r && fn(r);
    if (!next) return false;
    setRecords((rows) => rows.map((x) => (x.key === key ? next : x)));
    return true;
  };
  // SERVER: an edit to a sent record is sent again as a correction; a hidden record leaves counts everywhere.
  const edit = (key: string, patch: Partial<Pick<AkRecord, Editable>>) => change(key, (r) => editRecord(r, patch, user.name));
  const hide = (key: string, reason: string) => change(key, (r) => hideRecord(r, reason, user.name));
  const logView = (key: string) => writeJson(VIEWS_KEY, [...readJson<unknown[]>(VIEWS_KEY, []).slice(-499), { key, by: user.name, at: new Date().toISOString() }]);

  const attSvc = SERVICE_INSTANCES.find((x) => x.status === 'Open');
  const att = useServiceSession(attSvc);
  const deskCheckIn = (p: CheckInPerson) => att.checkIn(p, 'Usher desk', user.name);

  const { addHeadcount } = useAttendanceOps();
  const [counts, setCounts] = useState<CountState>(() => {
    const saved = readJson<CountState | null>(COUNT_KEY, null);
    const sid = session?.id ?? '';
    if (saved && saved.sessionId === sid && saved.mine?.at.slice(0, 10) === day) return saved;
    // Sample: the second counter at the side door has already sent theirs.
    return { sessionId: sid, other: { by: 'Kojo Antwi', at: `${day}T10:20:00`, count: { men: 48, women: 71, youth: 26, children: 18 } } };
  });
  useEffect(() => { writeJson(COUNT_KEY, counts); }, [counts]);
  const saveCount = (c: Count) => setCounts((x) => ({ ...x, sessionId: session?.id ?? '', mine: { by: user.name, at: new Date().toISOString(), count: c } }));
  const finishCount = (pick: 'mine' | 'other' | 'average', note: string) => {
    const { mine, other } = counts;
    const count = pick === 'average' && mine && other ? averageCounts(mine.count, other.count) : pick === 'other' ? other?.count : mine?.count;
    if (!count || (pick === 'average' && !note.trim())) return false;
    const how = pick === 'average' ? `Average of ${mine!.by} and ${other!.by}` : `Count by ${(pick === 'other' ? other : mine)!.by}`;
    // Headcount only. It is never added to named check ins.
    addHeadcount({ serviceName: session?.name ?? 'Service', date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), branch: AK_BRANCH, ...count, visitors: 0, note: [how, note.trim()].filter(Boolean).join('. '), recordedBy: user.name });
    setCounts((x) => ({ ...x, done: { at: new Date().toISOString(), by: user.name, count, how, note: note.trim() } }));
    return true;
  };

  /* ---------------- AK13 to AK16 ---------------- */
  const [duty, setDuty] = useState<DutyDay>(() => {
    const saved = readJson<DutyDay | null>(DUTY_KEY, null);
    if (saved && saved.day === day) return saved;
    // Sample: most have confirmed, Kojo asked for a swap, Yaw has not answered.
    const status = { 'Akua Danso': 'arrived', 'Kojo Antwi': 'swap', 'Adwoa Pokua': 'confirmed', 'Esther Boateng': 'confirmed', 'Efua Mensah': 'pending', 'Yaw Mintah': 'pending' } as const;
    return {
      day, lead: OUTREACH_LEAD, dress: DRESS_NOTE, checklist: Object.fromEntries(CHECKLIST.map((c) => [c, c === 'QR printed'])), messages: [],
      slots: USHERS.map((u) => ({ name: u.name, position: (POSITIONS as readonly string[]).includes(u.post) ? (u.post as Position) : 'Main door', arrive: u.from, status: status[u.name as keyof typeof status] ?? 'pending', note: u.name === 'Kojo Antwi' ? 'Family funeral. Can swap with Bro. Kwesi.' : undefined })),
    };
  });
  useEffect(() => { writeJson(DUTY_KEY, duty); }, [duty]);
  // SERVER: confirm, cannot come and swap go to the Services roster and the lead is told.
  const setMyDuty = (status: DutyDay['slots'][number]['status'], note?: string) =>
    setDuty((d) => ({ ...d, slots: d.slots.map((x) => (x.name === user.name ? { ...x, status, note: note ?? x.note } : x)) }));
  const moveDuty = (name: string, to: { position?: Position; replaceWith?: string }) => setDuty((d) => moveSlot(d, name, to));
  const tick = (item: string) => setDuty((d) => ({ ...d, checklist: { ...d.checklist, [item]: !d.checklist[item] } }));
  // SERVER: posted to today's duty chat in Communication.
  const sendTeam = (text: string) => {
    const m = teamMessage(text);
    if (!m) return false;
    setDuty((d) => ({ ...d, messages: [...d.messages, { at: new Date().toISOString(), by: user.name, text: m }] }));
    return true;
  };

  const [report, setReport] = useState<ServiceReport | null>(() => {
    const r = readJson<ServiceReport | null>(REPORT_KEY, null);
    return r && r.sessionId === session?.id && r.submittedAt?.slice(0, 10) === new Date().toISOString().slice(0, 10) ? r : null;
  });
  const submitReport = (r: Pick<ServiceReport, 'wentWell' | 'problems' | 'needed'>, acceptWaiting: boolean) => {
    const totals = dayTotals(today.filter((x) => x.sessionId === session?.id || !session));
    if (totals.waiting > 0 && !acceptWaiting) return false;
    // SERVER: to the Outreach lead and the Resident Pastor, and kept with the service.
    const next: ServiceReport = { sessionId: session?.id ?? '', totals, headcount: counts.done ? Object.values(counts.done.count).reduce((a, b) => a + b, 0) : undefined, ...r, submittedAt: new Date().toISOString(), submittedBy: user.name, waitingAtSubmit: totals.waiting || undefined, to: [OUTREACH_LEAD + ' (Outreach lead)', 'Resident Pastor'] };
    setReport(next);
    writeJson(REPORT_KEY, next);
    return true;
  };

  const savePaper = (rows: PaperRow[], o: { sessionId: string; date: string }) => {
    const s = sessions.find((x) => x.id === o.sessionId);
    let n = 0;
    rows.forEach((r, i) => {
      const at = new Date(`${o.date}T${s?.start ?? '09:00'}:00`);
      at.setMinutes(at.getMinutes() + i);
      const d: Draft = { ...emptyDraft(), page: 3, phone: r.phone, noPhone: !r.phone.trim(), first: r.first, last: r.last, area: r.area, ageGroup: r.ageGroup, source: r.source, contact: r.phone.trim() ? r.contact : 'no', channels: r.contact === 'yes' ? ['call'] : [], prayer: r.prayer };
      const opts = { addedBy: `${user.name} (paper)`, sessionId: o.sessionId, via: 'paper' as const, at };
      // A number already known becomes a visit for that person, never a second record.
      const match = r.phone.trim() && r.ageGroup !== 'child' ? matchPhoneSimple(r.phone, r.first, fullKnown) : undefined;
      if (match?.kind === 'member') return;
      if (match) welcomeBack([match], { phone: r.phone, area: r.area }, opts);
      else save(d, opts);
      n += 1;
    });
    return n;
  };

  return <Ctx.Provider value={{ day, records, online, sessions, open, session, pickSession, known, save, welcomeBack, checkInMember, checkedIn, stepsFor, isLead, packAt: packOk ? pack?.at : undefined, code: phoneCode, sendPrayer: (h, who) => sendPrayer(h, who), today, hiddenToday, edit, hide, logView, deskCheckIn, present: att.present, counts, saveCount, finishCount, duty, setMyDuty, moveDuty, tick, sendTeam, report, submitReport, savePaper }}>{children}</Ctx.Provider>;
}

export function useAkwaaba(): AkwaabaValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAkwaaba must be used inside AkwaabaProvider');
  return v;
}
