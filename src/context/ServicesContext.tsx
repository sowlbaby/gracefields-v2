import { Dispatch, ReactNode, SetStateAction, createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { UserRoleId } from '../types';
import {
  APPROVAL_STEPS,
  Approval,
  ChurchEvent,
  FormField,
  eventSetup,
  feeLabel,
  publishedStatus,
  INITIAL_EVENTS,
  INITIAL_INSTANCES,
  INITIAL_PLAN_APPROVALS,
  PlanApproval,
  SERVICE_TYPES,
  SVC_TODAY,
  Scope,
  Segment,
  ServiceClass,
  ServiceOccurrence,
  ServiceType,
  Session,
  addDays,
  planId,
  instancesFor,
  makeInstance,
  registerType,
  stepDone,
  typeById,
} from '../data/servicesData';
import { INITIAL_REGISTRATIONS, Registration, balanceOf, holdsPlace } from '../data/eventRegData';

/** Which role acts at each named approval step. */
export const STEP_ROLE: Record<string, UserRoleId> = {
  'Resident Pastor': 'pastor',
  'Head of Administration': 'head-admin',
  'General Overseer': 'leadership',
};
/** The Resident Pastor role in this preview is Ahodwo's; branch pastors approve their own branch. */
export const ROLE_BRANCH: Partial<Record<UserRoleId, Scope>> = { pastor: 'Ahodwo (Main)', admin: 'Ahodwo (Main)', leader: 'Ahodwo (Main)', member: 'Ahodwo (Main)', 'service-manager': 'Ahodwo (Main)' };
/** Roles that draft orders of service and submit them (Branch Admin / Secretary, Head of Administration). */
export const DRAFT_ROLES: UserRoleId[] = ['admin', 'head-admin'];
/** Roles that manage the service types catalogue. */
export const TYPE_ROLES: UserRoleId[] = ['admin', 'head-admin', 'leadership'];

export type ApprovalMode = 'sequential' | 'parallel';
export interface ServicesAudit {
  at: string;
  by: string;
  action: string;
  detail: string;
  /** Service, plan or type the entry is about. */
  ref?: string;
}
export type ApprovalTarget = { kind: 'service' | 'plan'; id: string };

interface ServicesValue {
  types: ServiceType[];
  instances: ServiceOccurrence[];
  /** Events with registration counts and Full status taken from the registrations. */
  events: ChurchEvent[];
  regs: Registration[];
  /** For EventRegProvider only: it owns the registration actions. */
  setRegs: Dispatch<SetStateAction<Registration[]>>;
  plans: PlanApproval[];
  audit: ServicesAudit[];
  approvalMode: ApprovalMode;
  setApprovalMode: (m: ApprovalMode, by: string) => void;
  /** Saves a type; with generate, adds its instances for the next 8 weeks. Returns how many were added. */
  saveType: (t: ServiceType, generate: boolean, by: string) => number;
  setTypeStatus: (id: string, status: ServiceType['status'], by: string) => void;
  createInstance: (typeId: string, date: string, branch: Scope, start: string, by: string) => ServiceOccurrence | string;
  /** Approve or return at the current step. Returns an error message, or '' when done. */
  actOnApproval: (target: ApprovalTarget, action: 'approve' | 'return', roleId: UserRoleId, by: string, comment?: string) => string;
  canAct: (target: ApprovalTarget, roleId: UserRoleId) => boolean;
  canDraft: (s: ServiceOccurrence, roleId: UserRoleId) => boolean;
  submitInstance: (id: string, roleId: UserRoleId, by: string, note?: string) => string;
  updateOrder: (id: string, order: Segment[], by: string, what: string) => void;
  assignDuty: (instanceId: string, dutyId: string, person: string, by: string) => void;
  /* sessions (S6, F4) */
  saveSession: (instanceId: string, session: Session, by: string) => void;
  removeSession: (instanceId: string, sessionId: string, by: string) => string;
  saveClass: (instanceId: string, sessionId: string, cls: ServiceClass, index: number | null, by: string) => void;
  removeClass: (instanceId: string, sessionId: string, index: number, by: string) => void;
  saveRoll: (instanceId: string, sessionId: string, className: string, present: string[], by: string) => void;
  recordCount: (instanceId: string, sessionId: string, count: number, by: string) => void;
  /* rosters (S7, S8, F3) */
  respondDuty: (instanceId: string, dutyId: string, response: 'Confirmed' | 'Declined', by: string, reason?: string) => void;
  requestSwap: (instanceId: string, dutyId: string, withPerson: string, reason: string, by: string) => void;
  decideSwap: (instanceId: string, dutyId: string, approve: boolean, by: string) => void;
  clearDuty: (instanceId: string, dutyId: string, by: string) => void;
  publishRoster: (ids: string[], by: string) => number;
  copyRoster: (pairs: [string, string][], by: string) => number;
  /* planning (S10, F1) */
  submitPlan: (kind: 'Monthly calendar' | 'Almanac', period: string, scope: Scope, by: string, note?: string) => string;
  /** Creates or updates an event; new events start as drafts. */
  saveEvent: (e: ChurchEvent, by: string) => void;
  /** F6: HQ events go to the Head of Administration and GO; branch events (or the GO's own) publish at once. */
  publishEvent: (id: string, roleId: UserRoleId, by: string, saved?: ChurchEvent) => { published: boolean; message: string };
  saveForm: (id: string, form: FormField[], by: string) => void;
}
/** Roles that create and manage events. */
export const EVENT_ROLES: UserRoleId[] = ['admin', 'head-admin', 'leadership', 'pastor'];

const ServicesContext = createContext<ServicesValue | null>(null);
const now = () => new Date().toISOString();

export function ServicesProvider({ children }: { children: ReactNode }) {
  const [types, setTypes] = useState(SERVICE_TYPES);
  const [instances, setInstances] = useState(INITIAL_INSTANCES);
  const [rawEvents, setEvents] = useState(INITIAL_EVENTS);
  const [regs, setRegs] = useState(INITIAL_REGISTRATIONS);
  const events = useMemo(() => {
    const by = new Map<string, Registration[]>();
    regs.forEach((r) => by.set(r.eventId, [...(by.get(r.eventId) ?? []), r]));
    return rawEvents.map((e) => {
      if (!e.registration) return e;
      const list = by.get(e.id) ?? [];
      const registered = list.filter(holdsPlace).length;
      const registration = { ...e.registration, registered, waitlist: list.filter((r) => r.status === 'Waitlist').length, unpaid: list.filter((r) => holdsPlace(r) && balanceOf(r) > 0).length };
      const status = e.status === 'Registration open' && registered >= registration.capacity ? 'Full' : e.status === 'Full' && registered < registration.capacity ? 'Registration open' : e.status;
      return { ...e, registration, status };
    });
  }, [rawEvents, regs]);
  const [plans, setPlans] = useState(INITIAL_PLAN_APPROVALS);
  const [audit, setAudit] = useState<ServicesAudit[]>([]);
  const [approvalMode, setMode] = useState<ApprovalMode>('sequential');
  const live = useRef({ instances, plans, types, approvalMode, events: rawEvents });
  live.current = { instances, plans, types, approvalMode, events: rawEvents };

  const log = useCallback((action: string, detail: string, by: string, ref?: string) => setAudit((a) => [{ at: now(), by, action, detail, ref }, ...a]), []);

  const stepsOf = (target: ApprovalTarget): string[] => (target.kind === 'service' ? [...APPROVAL_STEPS] : live.current.plans.find((p) => p.id === target.id)?.steps ?? []);
  const itemOf = (target: ApprovalTarget) => (target.kind === 'service' ? live.current.instances.find((s) => s.id === target.id) : live.current.plans.find((p) => p.id === target.id));
  const parallel = (target: ApprovalTarget) => target.kind === 'service' && live.current.approvalMode === 'parallel';

  const canAct = useCallback<ServicesValue['canAct']>((target, roleId) => {
    const item = itemOf(target);
    if (!item || item.approval.status !== 'In review') return false;
    const steps = stepsOf(target);
    // In parallel mode any step not yet done can sign; otherwise only the current one.
    const step = parallel(target) ? steps.find((st) => STEP_ROLE[st] === roleId && !stepDone(item.approval, st)) : steps[item.approval.step];
    if (!step || STEP_ROLE[step] !== roleId) return false;
    const scope = 'branch' in item ? item.branch : item.scope;
    return !ROLE_BRANCH[roleId] || ROLE_BRANCH[roleId] === scope;
  }, [instances, plans, approvalMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const actOnApproval = useCallback<ServicesValue['actOnApproval']>(
    (target, action, roleId, by, comment) => {
      const item = itemOf(target);
      if (!item) return 'Not found';
      if (!canAct(target, roleId)) return 'This is not waiting on you';
      if (action === 'return' && !comment?.trim()) return 'Add a comment saying what to change';
      const steps = stepsOf(target);
      const step = parallel(target) ? steps.find((st) => STEP_ROLE[st] === roleId && !stepDone(item.approval, st))! : steps[item.approval.step];
      const history = [...item.approval.history, { at: now(), by, action: action === 'return' ? ('Returned' as const) : ('Approved' as const), step, comment: comment?.trim() || undefined }];
      const after: Approval = { ...item.approval, history };
      const remaining = steps.findIndex((st) => !stepDone(after, st));
      const next: Approval =
        action === 'return'
          ? { ...after, status: 'Returned', step: steps.indexOf(step) }
          : remaining === -1
            ? { ...after, status: 'Approved', step: steps.length }
            : { ...after, status: 'In review', step: remaining };
      const title = 'title' in item ? item.title : `${item.name}, ${item.date}, ${item.branch}`;
      if (target.kind === 'service') setInstances((all) => all.map((s) => (s.id === target.id ? { ...s, approval: next } : s)));
      else {
        setPlans((all) => all.map((p) => (p.id === target.id ? { ...p, approval: next } : p)));
        // An approved HQ event leaves Draft.
        const plan = item as PlanApproval;
        if (plan.refId && next.status === 'Approved') setEvents((all) => all.map((e) => (e.id === plan.refId && e.status === 'Draft' ? { ...e, status: publishedStatus(e) } : e)));
        // F1: an approved monthly calendar generates that month's services with default sessions, order of service and an empty roster.
        if (plan.kind === 'Monthly calendar' && plan.period && next.status === 'Approved') {
          const generated = generateMonth(plan.period, plan.scope);
          setPlans((all) => all.map((p) => (p.id === plan.id ? { ...p, generated } : p)));
        }
      }
      log(action === 'return' ? 'Returned' : next.status === 'Approved' ? 'Approved (final)' : 'Approved', `${title} · ${step}${comment?.trim() ? ` · “${comment.trim()}”` : ''}`, by, target.id);
      return '';
    },
    [canAct, log], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Adds the month's missing services for a branch; returns how many. */
  const generateMonth = (period: string, scope: Scope) => {
    const from = `${period}-01`;
    const to = new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const have = new Set(live.current.instances.map((s) => s.id));
    const fresh = live.current.types
      .filter((t) => t.status === 'Active' && t.branches.includes(scope))
      .flatMap((t) => instancesFor({ ...t, branches: [scope] }, from, to))
      .filter((s) => !have.has(s.id))
      .map((s) => ({ ...s, roster: s.roster.map((r) => ({ ...r, person: null, status: 'Pending' as const })), order: s.order.map((o) => ({ ...o, person: null })), rosterPublished: false, approval: s.approval.status === 'Not needed' ? s.approval : { status: 'Draft' as const, step: 0, history: [] } }));
    if (fresh.length) setInstances((all) => [...all, ...fresh].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)));
    return fresh.length;
  };

  const canDraft = useCallback<ServicesValue['canDraft']>(
    (s, roleId) => DRAFT_ROLES.includes(roleId) && (!ROLE_BRANCH[roleId] || ROLE_BRANCH[roleId] === s.branch) && s.approval.status !== 'Not needed',
    [],
  );

  const submitInstance = useCallback<ServicesValue['submitInstance']>(
    (id, roleId, by, note) => {
      const s = live.current.instances.find((x) => x.id === id);
      if (!s) return 'Not found';
      if (!canDraft(s, roleId)) return 'Only the branch admin or Head of Administration can submit';
      if (s.approval.status !== 'Draft' && s.approval.status !== 'Returned') return `Already ${s.approval.status.toLowerCase()}`;
      if (!s.order.length) return 'Add the order of service first';
      if (s.roster.length && !s.roster.some((r) => r.role === 'Preacher' && r.person && r.status !== 'Declined')) return 'Assign a preacher on the roster first';
      const approval: Approval = { ...s.approval, status: 'In review', step: 0, history: [...s.approval.history, { at: now(), by, action: 'Submitted', comment: note?.trim() || undefined }] };
      setInstances((all) => all.map((x) => (x.id === id ? { ...x, approval } : x)));
      log(s.approval.status === 'Returned' ? 'Resubmitted' : 'Submitted', `${s.name}, ${s.date}, ${s.branch}`, by, id);
      return '';
    },
    [canDraft, log],
  );

  const updateOrder = useCallback<ServicesValue['updateOrder']>(
    (id, order, by, what) => {
      setInstances((all) => all.map((x) => (x.id === id ? { ...x, order } : x)));
      log('Order of service edited', what, by, id);
    },
    [log],
  );

  const saveType = useCallback<ServicesValue['saveType']>(
    (t, generate, by) => {
      registerType(t);
      const existed = live.current.types.some((x) => x.id === t.id);
      setTypes((all) => (existed ? all.map((x) => (x.id === t.id ? t : x)) : [...all, t]));
      let added = 0;
      if (generate && t.status === 'Active') {
        const have = new Set(live.current.instances.map((s) => s.id));
        const fresh = instancesFor(t, SVC_TODAY, addDays(SVC_TODAY, 56))
          .filter((s) => !have.has(s.id))
          // New instances start as drafts with the roster still to fill.
          .map((s) => ({ ...s, roster: s.roster.map((r) => ({ ...r, person: null, status: 'Pending' as const })), order: s.order.map((o) => ({ ...o, person: null })), approval: t.approval ? { status: 'Draft' as const, step: 0, history: [] } : s.approval }));
        added = fresh.length;
        if (added) setInstances((all) => [...all, ...fresh].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)));
      }
      log(existed ? 'Service type edited' : 'Service type created', `${t.name}${added ? ` · ${added} instances generated` : ''}`, by, t.id);
      return added;
    },
    [log],
  );

  const setTypeStatus = useCallback<ServicesValue['setTypeStatus']>(
    (id, status, by) => {
      const t = { ...typeById(id), status };
      registerType(t);
      setTypes((all) => all.map((x) => (x.id === id ? t : x)));
      log(status === 'Paused' ? 'Service type paused' : 'Service type resumed', t.name, by, id);
    },
    [log],
  );

  const setApprovalMode = useCallback<ServicesValue['setApprovalMode']>(
    (m, by) => {
      setMode(m);
      log('Approval chain changed', m === 'parallel' ? 'Parallel: all three sign in any order' : 'Sequential: Pastor, then Head of Admin, then GO', by);
    },
    [log],
  );

  const createInstance = useCallback<ServicesValue['createInstance']>(
    (typeId, date, branch, start, by) => {
      const inst = makeInstance(typeById(typeId), date, branch, start);
      if (live.current.instances.some((s) => s.id === inst.id)) return `${inst.name} already exists on that day for ${branch}`;
      // A new instance starts as a draft with an empty roster to fill.
      const fresh: ServiceOccurrence = {
        ...inst,
        roster: inst.roster.map((r) => ({ ...r, person: r.role === 'Bible study teachers' ? r.person : null, status: 'Pending' })),
        order: inst.order.map((o) => ({ ...o, person: null })),
        approval: inst.approval.status === 'Not needed' ? inst.approval : { status: 'Draft', step: 0, history: [] },
      };
      setInstances((all) => [...all, fresh].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)));
      log('Service created', `${fresh.name}, ${date}, ${branch}`, by, fresh.id);
      return fresh;
    },
    [log],
  );

  const assignDuty = useCallback<ServicesValue['assignDuty']>(
    (instanceId, dutyId, person, by) => {
      const duty = live.current.instances.find((s) => s.id === instanceId)?.roster.find((r) => r.id === dutyId);
      setInstances((all) => all.map((s) => (s.id === instanceId ? { ...s, roster: s.roster.map((r) => (r.id === dutyId ? { ...r, person, status: 'Pending', reason: undefined } : r)) } : s)));
      log('Duty assigned', `${person} as ${duty?.role ?? 'duty'}${duty?.status === 'Declined' ? ` (replacing ${duty.person})` : ''}`, by, instanceId);
    },
    [log],
  );

  const patchInstance = (id: string, fn: (s: ServiceOccurrence) => ServiceOccurrence) => setInstances((all) => all.map((s) => (s.id === id ? fn(s) : s)));
  const patchSession = (id: string, sessionId: string, fn: (x: Session) => Session) => patchInstance(id, (s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === sessionId ? fn(x) : x)) }));
  const label = (id: string) => {
    const s = live.current.instances.find((x) => x.id === id);
    return s ? `${s.name}, ${s.date}, ${s.branch}` : id;
  };

  const saveSession = useCallback<ServicesValue['saveSession']>(
    (id, session, by) => {
      const exists = live.current.instances.find((s) => s.id === id)?.sessions.some((x) => x.id === session.id);
      patchInstance(id, (s) => {
        const sessions = (exists ? s.sessions.map((x) => (x.id === session.id ? session : x)) : [...s.sessions, session]).sort((a, b) => a.start.localeCompare(b.start));
        const start = sessions.reduce((m, x) => (x.start < m ? x.start : m), sessions[0].start);
        const end = sessions.reduce((m, x) => (x.end > m ? x.end : m), sessions[0].end);
        return { ...s, sessions, start, end };
      });
      log(exists ? 'Session edited' : 'Session added', `${session.name} · ${session.start} to ${session.end}`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const removeSession = useCallback<ServicesValue['removeSession']>(
    (id, sessionId, by) => {
      const s = live.current.instances.find((x) => x.id === id);
      if (!s) return 'Not found';
      if (s.sessions.length < 2) return 'A service needs at least one session';
      const ses = s.sessions.find((x) => x.id === sessionId)!;
      if (ses.present !== undefined) return 'Attendance is recorded for this session';
      const rest = s.sessions.filter((x) => x.id !== sessionId);
      // Segments of the removed session move to the main one.
      const home = (rest.find((x) => x.type === 'Main service') ?? rest[0]).id;
      patchInstance(id, (x) => ({ ...x, sessions: rest, order: x.order.map((o) => (o.session === sessionId ? { ...o, session: home } : o)) }));
      log('Session removed', ses.name, by, id);
      return '';
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const saveClass = useCallback<ServicesValue['saveClass']>(
    (id, sessionId, cls, index, by) => {
      patchSession(id, sessionId, (x) => {
        const classes = [...(x.classes ?? [])];
        if (index === null) classes.push(cls);
        else classes[index] = cls;
        return { ...x, classes, facilitators: classes.map((c) => c.teacher) };
      });
      log(index === null ? 'Class added' : 'Class edited', `${cls.name} · ${cls.teacher} · ${cls.members.length} members`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const removeClass = useCallback<ServicesValue['removeClass']>(
    (id, sessionId, index, by) => {
      const name = live.current.instances.find((s) => s.id === id)?.sessions.find((x) => x.id === sessionId)?.classes?.[index]?.name;
      patchSession(id, sessionId, (x) => {
        const classes = (x.classes ?? []).filter((_, i) => i !== index);
        return { ...x, classes: classes.length ? classes : undefined, facilitators: classes.map((c) => c.teacher) };
      });
      log('Class removed', name ?? '', by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const saveRoll = useCallback<ServicesValue['saveRoll']>(
    (id, sessionId, className, present, by) => {
      const had = live.current.instances.find((s) => s.id === id)?.sessions.find((x) => x.id === sessionId)?.classes?.find((c) => c.name === className)?.roll;
      patchSession(id, sessionId, (x) => {
        const classes = (x.classes ?? []).map((c) => (c.name === className ? { ...c, roll: present, present: present.length } : c));
        // The session total is the sum of its classes (classes without a roll yet count as zero).
        return { ...x, classes, present: classes.reduce((n, c) => n + (c.present ?? 0), 0) };
      });
      log(had ? 'Roll call corrected' : 'Roll call taken', `${className} · ${present.length} present`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const recordCount = useCallback<ServicesValue['recordCount']>(
    (id, sessionId, count, by) => {
      patchInstance(id, (s) => {
        const sessions = s.sessions.map((x) => (x.id === sessionId ? { ...x, present: count } : x));
        const main = sessions.find((x) => x.type === 'Main service') ?? sessions[0];
        return { ...s, sessions, present: main.present ?? s.present };
      });
      log('Attendance recorded', `${live.current.instances.find((s) => s.id === id)?.sessions.find((x) => x.id === sessionId)?.name} · ${count}`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const patchDuty = (id: string, dutyId: string, fn: (d: ServiceOccurrence['roster'][number]) => ServiceOccurrence['roster'][number]) =>
    patchInstance(id, (s) => ({ ...s, roster: s.roster.map((r) => (r.id === dutyId ? fn(r) : r)) }));
  const dutyOf = (id: string, dutyId: string) => live.current.instances.find((s) => s.id === id)?.roster.find((r) => r.id === dutyId);

  const respondDuty = useCallback<ServicesValue['respondDuty']>(
    (id, dutyId, response, by, reason) => {
      const d = dutyOf(id, dutyId);
      patchDuty(id, dutyId, (r) => ({ ...r, status: response, reason: response === 'Declined' ? reason : undefined }));
      log(response === 'Confirmed' ? 'Duty confirmed' : 'Duty declined', `${d?.person} · ${d?.role}${reason ? ` · “${reason}”` : ''}`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const requestSwap = useCallback<ServicesValue['requestSwap']>(
    (id, dutyId, withPerson, reason, by) => {
      const d = dutyOf(id, dutyId);
      patchDuty(id, dutyId, (r) => ({ ...r, swap: { with: withPerson, reason, status: 'Requested', by } }));
      log('Swap requested', `${d?.person} → ${withPerson} · ${d?.role} · “${reason}”`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const decideSwap = useCallback<ServicesValue['decideSwap']>(
    (id, dutyId, approve, by) => {
      const d = dutyOf(id, dutyId);
      if (!d?.swap) return;
      patchDuty(id, dutyId, (r) => (approve ? { ...r, person: r.swap!.with, status: 'Swapped', reason: undefined, swap: { ...r.swap!, status: 'Approved' } } : { ...r, swap: { ...r.swap!, status: 'Rejected' } }));
      log(approve ? 'Swap approved' : 'Swap rejected', `${d.person} → ${d.swap.with} · ${d.role}`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const clearDuty = useCallback<ServicesValue['clearDuty']>(
    (id, dutyId, by) => {
      const d = dutyOf(id, dutyId);
      patchDuty(id, dutyId, (r) => ({ ...r, person: null, status: 'Pending', reason: undefined, swap: undefined }));
      log('Duty cleared', `${d?.person} · ${d?.role}`, by, id);
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const publishRoster = useCallback<ServicesValue['publishRoster']>(
    (ids, by) => {
      const people = new Set<string>();
      ids.forEach((id) => live.current.instances.find((s) => s.id === id)?.roster.forEach((r) => r.person && r.status !== 'Declined' && people.add(r.person)));
      setInstances((all) => all.map((s) => (ids.includes(s.id) ? { ...s, rosterPublished: true } : s)));
      ids.forEach((id) => log('Roster published', `${label(id)} · ${people.size} notified`, by, id));
      return people.size;
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const copyRoster = useCallback<ServicesValue['copyRoster']>(
    (pairs, by) => {
      let copied = 0;
      const map = new Map(pairs.map(([from, to]) => [to, live.current.instances.find((s) => s.id === from)]));
      setInstances((all) =>
        all.map((s) => {
          const src = map.get(s.id);
          if (!src) return s;
          // Copy slot by slot within each role; people unavailable now are skipped.
          const roster = s.roster.map((r) => {
            const sameRole = s.roster.filter((x) => x.role === r.role);
            const k = sameRole.indexOf(r);
            const from = src.roster.filter((x) => x.role === r.role)[k];
            if (!from?.person || r.person) return r;
            copied++;
            return { ...r, person: from.person, status: 'Pending' as const, reason: undefined };
          });
          return { ...s, roster };
        }),
      );
      log('Roster copied', `${pairs.length} services from the month before`, by);
      return copied;
    },
    [log], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const saveEvent = useCallback<ServicesValue['saveEvent']>(
    (e, by) => {
      const x = e.setup!;
      // Keep the summary fields the lists and calendar read in step with the setup.
      const summary: ChurchEvent = {
        ...e,
        blurb: x.description,
        coordinator: x.coordinators[0] ?? e.coordinator,
        venue: x.online ? 'Online' : x.address,
        registration: x.reg.required ? { capacity: x.reg.capacity, registered: e.registration?.registered ?? 0, waitlist: e.registration?.waitlist ?? 0, opens: x.reg.opens, closes: x.reg.closes, fee: feeLabel(x), unpaid: e.registration?.unpaid } : undefined,
      };
      const exists = live.current.events.some((v) => v.id === e.id);
      setEvents((all) => (exists ? all.map((v) => (v.id === e.id ? { ...summary, status: v.status === 'Draft' ? 'Draft' : publishedStatus(summary) } : v)) : [...all, { ...summary, status: 'Draft' }]));
      log(exists ? 'Event edited' : 'Event created', e.name, by, e.id);
    },
    [log],
  );
  const publishEvent = useCallback<ServicesValue['publishEvent']>(
    (id, roleId, by, saved) => {
      // The wizard passes the event it has just saved, before state has caught up.
      const e = saved ?? live.current.events.find((v) => v.id === id);
      if (!e) return { published: false, message: 'Event not found' };
      const planKey = `plan-event-${id.replace(/^ev-/, '')}`;
      const plan = live.current.plans.find((p) => p.refId === id);
      if (e.scope === 'Church wide' && roleId !== 'leadership' && plan?.approval.status !== 'Approved') {
        if (plan?.approval.status === 'In review') return { published: false, message: 'Already waiting for approval' };
        // The Head of Administration submitting signs their own step on the way.
        const own = roleId === 'head-admin';
        const evs = [{ at: now(), by, action: 'Submitted' as const }, ...(own ? [{ at: now(), by, action: 'Approved' as const, step: 'Head of Administration' }] : [])];
        const approval: Approval = { status: 'In review', step: own ? 1 : 0, due: addDays(SVC_TODAY, 7), history: [...(plan?.approval.history ?? []), ...evs] };
        if (plan) setPlans((all) => all.map((p) => (p.id === plan.id ? { ...p, submittedBy: by, version: (p.version ?? 1) + 1, approval } : p)));
        else setPlans((all) => [...all, { id: planKey, kind: 'Event', title: e.name, scope: e.scope, submittedBy: by, steps: ['Head of Administration', 'General Overseer'], refId: id, version: 1, approval }]);
        log('Submitted', `${e.name} for approval`, by, id);
        return { published: false, message: `${e.name} sent to ${own ? 'the General Overseer' : 'the Head of Administration and General Overseer'} for approval` };
      }
      const status = publishedStatus(e);
      setEvents((all) => all.map((v) => (v.id === id ? { ...v, status } : v)));
      log('Published', `${e.name} · ${status}`, by, id);
      return { published: true, message: `${e.name} published · ${status === 'Registration open' ? 'registration is open' : status.toLowerCase()}` };
    },
    [log],
  );
  const saveForm = useCallback<ServicesValue['saveForm']>(
    (id, form, by) => {
      setEvents((all) => all.map((e) => (e.id === id ? { ...e, setup: { ...eventSetup(e), form } } : e)));
      log('Form saved', `${form.length} fields`, by, id);
    },
    [log],
  );
  const submitPlan = useCallback<ServicesValue['submitPlan']>(
    (kind, period, scope, by, note) => {
      const id = kind === 'Almanac' ? planId('almanac', period) : planId('cal', period, scope);
      const existing = live.current.plans.find((p) => p.id === id);
      if (existing && existing.approval.status !== 'Draft' && existing.approval.status !== 'Returned') return `Already ${existing.approval.status.toLowerCase()}`;
      const ev = { at: now(), by, action: 'Submitted' as const, comment: note?.trim() || undefined };
      const monthName = new Date(`${period}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      if (existing) {
        setPlans((all) => all.map((p) => (p.id === id ? { ...p, submittedBy: by, version: p.approval.status === 'Returned' ? (p.version ?? 1) + 1 : p.version, approval: { ...p.approval, status: 'In review', step: 0, history: [...p.approval.history, ev] } } : p)));
      } else {
        setPlans((all) => [...all, { id, kind, title: kind === 'Almanac' ? `${period} annual almanac` : `${monthName} calendar`, scope, period, submittedBy: by, steps: ['General Overseer'], version: 1, approval: { status: 'In review', step: 0, history: [ev] } }]);
      }
      log('Submitted', `${kind} ${period} · ${scope}`, by, id);
      return '';
    },
    [log],
  );

  const value = useMemo(
    () => ({ types, instances, events, regs, setRegs, plans, audit, approvalMode, setApprovalMode, saveType, setTypeStatus, createInstance, actOnApproval, canAct, canDraft, submitInstance, updateOrder, assignDuty, saveSession, removeSession, saveClass, removeClass, saveRoll, recordCount, respondDuty, requestSwap, decideSwap, clearDuty, publishRoster, copyRoster, submitPlan, saveEvent, publishEvent, saveForm }),
    [types, instances, events, regs, plans, audit, approvalMode, setApprovalMode, saveType, setTypeStatus, createInstance, actOnApproval, canAct, canDraft, submitInstance, updateOrder, assignDuty, saveSession, removeSession, saveClass, removeClass, saveRoll, recordCount, respondDuty, requestSwap, decideSwap, clearDuty, publishRoster, copyRoster, submitPlan, saveEvent, publishEvent, saveForm],
  );
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices() {
  const v = useContext(ServicesContext);
  if (!v) throw new Error('useServices must be used inside ServicesProvider');
  return v;
}
