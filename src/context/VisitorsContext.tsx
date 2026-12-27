import { AssimStageId } from '../data/assimilationData';
import { createContext, ReactNode, useContext, useMemo, useState } from 'react';
import {
  FollowUpAttempt,
  FollowUpColumnId,
  FollowUpTask,
  INITIAL_FOLLOW_UP_TASKS,
  OUTREACH_TEAM,
  canCloseTask,
} from '../data/followUpData';
import { pickOutreachAssignee, makeInitials, normalizePhone } from '../data/akwaabaData';
import { PersonRecord } from '../data/peopleData';
import { BRANCHES } from '../data/mockData';
import { usePeople } from './PeopleContext';
import { useSettings } from './SettingsContext';
import { createRequest } from '../care/requests';
import { readCare, writeCare } from '../care/store';
import { BranchId } from '../settings/types';

/** The visitor record only says a request was sent; the request itself lives in Prayer and care. */
export const PRAYER_SENT = 'Sent to the pastors';
import { getSetting } from '../settings/resolver';
import { DEMO_NOW, followUpRules, followUpTiming, scopeOfName } from '../settings/processes';

export type HomecellHandOffStatus = 'Pending' | 'Handed off' | 'Accepted' | 'Joined';

export interface VisitorProfileMeta {
  taskId: string;
  personId: string;
  serviceAttended: string;
  howHeard: string;
  invitedBy: string;
  prayerRequest: string;
  visitCount: number;
  firstVisitDate: string;
  lastVisitDate: string;
  visitDates: { date: string; service: string }[];
  homecellStatus: HomecellHandOffStatus;
  homecellName?: string;
  homecellLeader?: string;
  assignedDate: string;
}

export interface VisitorRegistrationInput {
  firstName: string;
  lastName: string;
  phone: string;
  whatsapp?: string;
  whatsappSameAsPhone?: boolean;
  locality: string;
  branchName: string;
  serviceAttended: string;
  howHeard: string;
  invitedBy?: string;
  prayerRequest?: string;
  consent: boolean;
  /** Version of the consent text shown on the form. */
  consentVersion?: number;
  source?: 'Registration' | 'QR' | 'Paper entry';
  visitDate?: string;
  /** Consent per channel, from Akwaaba. Without it the single consent answer applies to all three. */
  channels?: { sms: boolean; whatsapp: boolean; call: boolean };
  /** The Outreach owner already picked by the Akwaaba rule (F2). */
  owner?: { name: string; initials: string };
  /** Under 18: the parent or guardian who is contacted instead (F7). */
  guardian?: { name: string; phone: string };
  /** F5: they said No, so no call task is made. The owner is still named on the person record. */
  noContact?: boolean;
}

export interface VisitorRegistrationResult {
  mode: 'new' | 'returning';
  taskId: string;
  personId: string;
  fullName: string;
  assignedTo: string;
  visitCount: number;
  promotedToRegular: boolean;
  queuedOffline: boolean;
  prayerCreated: boolean;
}

/** A task asked for from outside visitor registration, e.g. "Create follow up tasks" in Analytics. */
export interface FollowUpTaskRequest {
  personId: string;
  name: string;
  branch: string;
  locality: string;
  stage: AssimStageId;
  reason: string;
  phone?: string;
}

interface VisitorsContextValue {
  tasks: FollowUpTask[];
  metaByTaskId: Record<string, VisitorProfileMeta>;
  offlineMode: boolean;
  offlineQueueCount: number;
  setOfflineMode: (value: boolean) => void;
  syncOfflineQueue: () => number;
  registerVisitor: (input: VisitorRegistrationInput, actor?: string) => VisitorRegistrationResult;
  logAttempt: (taskId: string, attempt: Omit<FollowUpAttempt, 'slot' | 'date'>, actor?: string) => void;
  closeTask: (taskId: string, actor?: string) => boolean;
  moveTaskColumn: (taskId: string, column: FollowUpColumnId, actor?: string) => void;
  reassignTask: (taskId: string, memberName: string, initials: string, actor?: string) => void;
  handOffHomecell: (taskId: string, cellName: string, leader: string, actor?: string) => void;
  updateHomecellStatus: (taskId: string, status: HomecellHandOffStatus, actor?: string) => void;
  markRegularVisitor: (taskId: string, actor?: string) => void;
  enrolInNmc: (taskId: string, actor?: string) => void;
  getTaskById: (taskId: string) => FollowUpTask | undefined;
  /** Opens tasks in the shared follow up queue. Anyone who already has an open task is skipped. */
  createFollowUpTasks: (requests: FollowUpTaskRequest[], actor?: string) => { created: number; skipped: number };
}

const VisitorsContext = createContext<VisitorsContextValue | null>(null);

function todayShort(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function dayMonthShort(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
}

function buildInitialMeta(tasks: FollowUpTask[]): Record<string, VisitorProfileMeta> {
  const defaults: Record<string, Partial<VisitorProfileMeta>> = {
    fu1: {
      serviceAttended: '1st Service · Sunday',
      howHeard: 'Walk-in',
      visitCount: 1,
      firstVisitDate: '20 Dec 2026',
      lastVisitDate: '20 Dec 2026',
      visitDates: [{ date: '20 Dec 2026', service: '1st Service · Sunday' }],
      homecellStatus: 'Pending',
    },
    fu2: {
      serviceAttended: '2nd Service · Sunday',
      howHeard: 'Invited',
      invitedBy: 'Comfort Mensah',
      visitCount: 1,
      firstVisitDate: '13 Dec 2026',
      lastVisitDate: '13 Dec 2026',
      visitDates: [{ date: '13 Dec 2026', service: '2nd Service · Sunday' }],
      homecellStatus: 'Pending',
    },
    fu3: {
      serviceAttended: '1st Service · Sunday',
      howHeard: 'Social',
      visitCount: 2,
      firstVisitDate: '29 Nov 2026',
      lastVisitDate: '06 Dec 2026',
      visitDates: [
        { date: '29 Nov 2026', service: '1st Service · Sunday' },
        { date: '06 Dec 2026', service: '2nd Service · Sunday' },
      ],
      homecellStatus: 'Pending',
    },
    fu4: {
      serviceAttended: 'Midweek Teaching',
      howHeard: 'Outreach',
      prayerRequest: PRAYER_SENT,
      visitCount: 1,
      firstVisitDate: '06 Dec 2026',
      lastVisitDate: '06 Dec 2026',
      visitDates: [{ date: '06 Dec 2026', service: 'Midweek Teaching' }],
      homecellStatus: 'Pending',
    },
    fu5: {
      serviceAttended: '2nd Service · Sunday',
      howHeard: 'Invited',
      invitedBy: 'Deacon Emmanuel Owusu',
      prayerRequest: PRAYER_SENT,
      visitCount: 3,
      firstVisitDate: '15 Nov 2026',
      lastVisitDate: '13 Dec 2026',
      visitDates: [
        { date: '15 Nov 2026', service: '2nd Service · Sunday' },
        { date: '29 Nov 2026', service: '1st Service · Sunday' },
        { date: '13 Dec 2026', service: '2nd Service · Sunday' },
      ],
      homecellStatus: 'Pending',
    },
    fu6: {
      serviceAttended: '1st Service · Sunday',
      howHeard: 'Outreach',
      prayerRequest: PRAYER_SENT,
      visitCount: 3,
      firstVisitDate: '08 Nov 2026',
      lastVisitDate: '06 Dec 2026',
      visitDates: [
        { date: '08 Nov 2026', service: '1st Service · Sunday' },
        { date: '22 Nov 2026', service: '1st Service · Sunday' },
        { date: '06 Dec 2026', service: '2nd Service · Sunday' },
      ],
      homecellStatus: 'Handed off',
      homecellName: 'Santasi Faith Cell',
      homecellLeader: 'Patrick Agyei',
    },
    fu7: {
      serviceAttended: 'Youth Encounter',
      howHeard: 'Radio / TV',
      visitCount: 3,
      firstVisitDate: '22 Nov 2026',
      lastVisitDate: '13 Dec 2026',
      visitDates: [
        { date: '22 Nov 2026', service: 'Youth Encounter' },
        { date: '06 Dec 2026', service: '2nd Service · Sunday' },
        { date: '13 Dec 2026', service: '2nd Service · Sunday' },
      ],
      homecellStatus: 'Accepted',
      homecellName: 'Bantama Victory Cell',
      homecellLeader: 'Francis Boateng',
    },
    fu8: {
      serviceAttended: '1st Service · Sunday',
      howHeard: 'Invited',
      invitedBy: 'Abena Osei',
      visitCount: 4,
      firstVisitDate: '18 Oct 2026',
      lastVisitDate: '09 Nov 2026',
      visitDates: [
        { date: '18 Oct 2026', service: '1st Service · Sunday' },
        { date: '25 Oct 2026', service: '1st Service · Sunday' },
        { date: '02 Nov 2026', service: '1st Service · Sunday' },
        { date: '09 Nov 2026', service: '1st Service · Sunday' },
      ],
      homecellStatus: 'Joined',
      homecellName: 'Ahodwo Grace Cell',
      homecellLeader: 'Elder Kwadwo Mensah',
    },
  };

  const out: Record<string, VisitorProfileMeta> = {};
  tasks.forEach((t) => {
    const d = defaults[t.id] ?? {};
    out[t.id] = {
      taskId: t.id,
      personId: t.personId,
      serviceAttended: d.serviceAttended ?? '2nd Service · Sunday',
      howHeard: d.howHeard ?? 'Walk-in',
      invitedBy: d.invitedBy ?? '',
      prayerRequest: d.prayerRequest ?? '',
      visitCount: d.visitCount ?? 1,
      firstVisitDate: d.firstVisitDate ?? todayShort(),
      lastVisitDate: d.lastVisitDate ?? todayShort(),
      visitDates: d.visitDates ?? [{ date: todayShort(), service: '2nd Service · Sunday' }],
      homecellStatus: d.homecellStatus ?? 'Pending',
      homecellName: d.homecellName,
      homecellLeader: d.homecellLeader,
      assignedDate: d.firstVisitDate ?? todayShort(),
    };
  });
  return out;
}

export function VisitorsProvider({ children }: { children: ReactNode }) {
  const { people, addPerson, updatePerson, logAudit } = usePeople();
  const { state: settingsState, user: settingsUser } = useSettings();
  const [rawTasks, setTasks] = useState<FollowUpTask[]>(INITIAL_FOLLOW_UP_TASKS);
  const rulesFor = (branch: string) => followUpRules(settingsState, scopeOfName(branch));
  // Due time, overdue and escalation come from the Settings follow up rules for each task's branch.
  const tasks = useMemo(
    () => rawTasks.map((t) => ({ ...t, ...followUpTiming(t, followUpRules(settingsState, scopeOfName(t.branch))) })),
    [rawTasks, settingsState],
  );

  /** Settings "Assign new tasks": by locality, in turn, or left for the lead to assign. */
  const assign = (locality: string, branch: string): { name: string; initials: string } => {
    const rule = rulesFor(branch).assignment;
    if (rule === 'Manual') return { name: 'Unassigned', initials: '?' };
    if (rule === 'In turn') return OUTREACH_TEAM[rawTasks.length % OUTREACH_TEAM.length];
    return pickOutreachAssignee(locality);
  };
  const openedNow = () => new Date(DEMO_NOW).toISOString();
  const [metaByTaskId, setMetaByTaskId] = useState<Record<string, VisitorProfileMeta>>(() =>
    buildInitialMeta(INITIAL_FOLLOW_UP_TASKS),
  );
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);

  const syncOfflineQueue = () => {
    const count = offlineQueueCount;
    setOfflineQueueCount(0);
    setOfflineMode(false);
    return count;
  };

  const registerVisitor = (
    input: VisitorRegistrationInput,
    actor = 'Akwaaba Desk',
  ): VisitorRegistrationResult => {
    const dateLabel = input.visitDate || todayShort();
    const digits = normalizePhone(input.phone);
    const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`.trim();

    if (offlineMode) {
      setOfflineQueueCount((c) => c + 1);
    }

    // A prayer request on the form becomes a Pastors only request in Prayer and care.
    if (input.prayerRequest?.trim()) {
      const branch = BRANCHES.find((b) => b.name === input.branchName)?.id;
      const res = createRequest(settingsUser, { anonymous: false, personName: fullName, category: 'Other', text: input.prayerRequest, privacy: 'pastors', wantsContact: true, contactBy: 'Call', source: 'Visitor form', branchId: (branch && branch !== 'hq' ? branch : 'ahodwo') as BranchId }, readCare(), new Date().toISOString());
      if (res.ok) writeCare(res.store);
    }

    // Check returning visitor in PeopleContext first (one person, one record)
    const existingPerson = people.find((p) => digits.length >= 9 && normalizePhone(p.phone) === digits);
    // Also check existing follow-up tasks by phone
    const existingTask = tasks.find((t) => digits.length >= 9 && normalizePhone(t.phone) === digits);

    if (existingTask || existingPerson) {
      const targetTaskId = existingTask?.id ?? `fu-${Date.now()}`;
      const prevMeta = existingTask ? metaByTaskId[existingTask.id] : undefined;
      const prevVisits = prevMeta?.visitCount ?? existingPerson?.visitCount ?? 1;
      const nextVisitCount = prevVisits + 1;
      const promotedToRegular = nextVisitCount >= Number(getSetting(settingsState, 'pathway.regularVisits').value);
      const assignedTo = existingTask?.assignedTo ?? assign(input.locality, input.branchName).name;
      const assignedInitials = existingTask?.assignedInitials ?? assign(input.locality, input.branchName).initials;

      if (existingTask) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === existingTask.id
              ? {
                  ...t,
                  stage: promotedToRegular ? 'regular' : t.stage,
                  dueLabel: t.column === 'closed' ? t.dueLabel : 'Due in 24h',
                  isOverdue: false,
                }
              : t,
          ),
        );
        setMetaByTaskId((prev) => ({
          ...prev,
          [existingTask.id]: {
            ...(prev[existingTask.id] ?? {
              taskId: existingTask.id,
              personId: existingTask.personId,
              serviceAttended: input.serviceAttended,
              howHeard: input.howHeard,
              invitedBy: input.invitedBy ?? '',
              prayerRequest: input.prayerRequest?.trim() ? PRAYER_SENT : '',
              firstVisitDate: dateLabel,
              homecellStatus: 'Pending',
              assignedDate: dateLabel,
              visitDates: [],
            }),
            visitCount: nextVisitCount,
            lastVisitDate: dateLabel,
            prayerRequest: input.prayerRequest?.trim() ? PRAYER_SENT : prev[existingTask.id]?.prayerRequest || '',
            visitDates: [
              ...(prev[existingTask.id]?.visitDates ?? []),
              { date: dateLabel, service: input.serviceAttended },
            ],
          },
        }));
      } else if (existingPerson) {
        const createdTask: FollowUpTask = {
          id: targetTaskId,
          personId: existingPerson.id,
          name: existingPerson.fullName,
          initials: existingPerson.initials,
          phone: existingPerson.phone,
          branch: existingPerson.branchName,
          locality: existingPerson.locality,
          stage: promotedToRegular ? 'regular' : 'first',
          assignedTo,
          assignedInitials,
          dueLabel: 'New',
          openedAt: openedNow(),
          isOverdue: false,
          column: 'new',
          escalation: 'assignee',
          attempts: [],
        };
        setTasks((prev) => [createdTask, ...prev]);
        setMetaByTaskId((prev) => ({
          ...prev,
          [targetTaskId]: {
            taskId: targetTaskId,
            personId: existingPerson.id,
            serviceAttended: input.serviceAttended,
            howHeard: input.howHeard,
            invitedBy: input.invitedBy ?? '',
            prayerRequest: input.prayerRequest?.trim() ? PRAYER_SENT : '',
            visitCount: nextVisitCount,
            firstVisitDate: existingPerson.firstVisitDate ?? dateLabel,
            lastVisitDate: dateLabel,
            visitDates: [{ date: dateLabel, service: input.serviceAttended }],
            homecellStatus: 'Pending',
            assignedDate: dateLabel,
          },
        }));
      }

      if (existingPerson) {
        updatePerson(
          existingPerson.id,
          {
            visitCount: nextVisitCount,
            lastVisitDate: dateLabel,
            lastAttended: dateLabel,
            lastAttendedSort: Number(new Date().toISOString().slice(0, 10).replace(/-/g, '')),
            membershipStatus:
              promotedToRegular && existingPerson.membershipStatus === 'First time visitor'
                ? 'Regular visitor'
                : existingPerson.membershipStatus,
            timeline: [
              {
                id: `tl-vis-${Date.now()}`,
                date: dateLabel,
                type: 'Visit',
                title: promotedToRegular
                  ? `Visit ${nextVisitCount} · Auto-promoted to Regular visitor`
                  : `Returning visit ${nextVisitCount}`,
                detail: input.serviceAttended,
                actor,
              },
              ...existingPerson.timeline,
            ],
          },
          actor,
          `Recorded returning visit #${nextVisitCount}`,
        );
      }

      logAudit(
        promotedToRegular ? 'Promoted visitor' : 'Logged return visit',
        existingTask?.name ?? existingPerson?.fullName ?? fullName,
        `Visit #${nextVisitCount} · ${input.serviceAttended}`,
        actor,
      );

      return {
        mode: 'returning',
        taskId: targetTaskId,
        personId: existingPerson?.id ?? existingTask?.personId ?? '',
        fullName: existingTask?.name ?? existingPerson?.fullName ?? fullName,
        assignedTo,
        visitCount: nextVisitCount,
        promotedToRegular,
        queuedOffline: offlineMode,
        prayerCreated: Boolean(input.prayerRequest?.trim()),
      };
    }

    // === New visitor: create single PersonRecord + FollowUpTask ===
    const assignee = input.owner ?? assign(input.locality, input.branchName);
    const branchObj =
      BRANCHES.find((b) => b.name === input.branchName) ??
      BRANCHES.find((b) => b.id === 'ahodwo') ??
      BRANCHES[1];
    const personId = `PER-${Math.floor(4000 + Math.random() * 5900)}`;
    const taskId = `fu-${Date.now()}-${Math.floor(Math.random() * 100)}`;
    const initials = makeInitials(fullName);
    const resolvedWhatsapp = input.whatsappSameAsPhone
      ? input.phone.trim()
      : input.whatsapp?.trim() || input.phone.trim();

    const newPerson: PersonRecord = {
      id: personId,
      membershipNo: '',
      firstName: input.firstName.trim() || fullName,
      lastName: input.lastName.trim() || 'Visitor',
      fullName,
      initials,
      avatarTone: 'accent',
      gender: 'Female',
      dob: '—',
      age: 0,
      ageBand: 'Adult',
      ageGroup: 'Adult',
      roleTitle: 'First time visitor',
      category: 'Visitor',
      categories: ['Adult', 'First time visitor'],
      membershipStatus: 'First time visitor',
      status: 'Active',
      phone: input.phone.trim(),
      whatsapp: resolvedWhatsapp,
      whatsappSameAsPhone: input.whatsappSameAsPhone ?? true,
      email: '',
      preferredContact: 'WhatsApp',
      branchId: branchObj.id,
      branchName: branchObj.name,
      branchHistory: [{ branchName: branchObj.name, from: dateLabel, to: 'Present' }],
      department: 'Unassigned',
      departments: [],
      ministries: [],
      homecell: 'Pending placement',
      leadershipPositions: [],
      joinedDate: dateLabel,
      joinedSort: Number(new Date().toISOString().slice(0, 10).replace(/-/g, '')),
      lastAttended: dateLabel,
      lastAttendedSort: Number(new Date().toISOString().slice(0, 10).replace(/-/g, '')),
      birthdayMonth: 'Jan',
      maritalStatus: 'Unspecified',
      address: 'Pending update',
      locality: input.locality,
      ghanaPostAddress: '—',
      gpsPin: '—',
      houseNumber: '—',
      landmark: '—',
      emergencyContact: 'Pending',
      emergencyName: input.guardian?.name || 'Pending',
      emergencyRelation: input.guardian ? 'Parent or guardian' : '—',
      emergencyPhone: input.guardian?.phone || '—',
      consentSms: input.channels?.sms ?? input.consent,
      consentWhatsapp: input.channels?.whatsapp ?? input.consent,
      consentCall: input.channels?.call ?? input.consent,
      consentDate: dateLabel,
      consentVersion: input.consentVersion,
      optOuts: [],
      createdBy: actor,
      createdDate: dateLabel,
      lastUpdatedBy: actor,
      lastUpdatedDate: dateLabel,
      source: input.source ?? 'Registration',
      visitCount: 1,
      firstVisitDate: dateLabel,
      lastVisitDate: dateLabel,
      howHeard: input.howHeard,
      invitedBy: input.invitedBy?.trim() || undefined,
      assignedOutreach: assignee.name,
      attendanceRate: 100,
      last12Weeks: [],
      baptised: false,
      baptismStatus: 'Unknown',
      skills: [],
      family: [],
      groups: [],
      attendanceHistory: [],
      followUps: [],
      activityHistory: [
        {
          id: `ah-${Date.now()}`,
          date: dateLabel,
          from: 'Active',
          to: 'Active',
          reason: `Registered via ${input.source ?? 'Registration'}`,
          actor,
        },
      ],
      pathway: [
        { stage: 'First time visitor', date: dateLabel, done: true, current: true },
        { stage: 'Regular visitor', date: 'Pending', done: false },
        { stage: 'New Members Class', date: 'Pending', done: false },
      ],
      tithePaidThisPeriod: false,
      givingHistory: [],
      timeline: [
        {
          id: `tl-${Date.now()}`,
          date: dateLabel,
          type: 'Visit',
          title: 'First time visitor registered',
          detail: `${input.serviceAttended} · ${input.howHeard} · Assigned to ${assignee.name}`,
          actor,
        },
      ],
      notes: input.prayerRequest?.trim()
        ? [
            {
              id: `note-${Date.now()}`,
              date: dateLabel,
              author: actor,
              text: `Prayer request recorded: ${input.prayerRequest.trim()}`,
            },
          ]
        : [],
    };

    addPerson(newPerson, actor);

    const newTask: FollowUpTask = {
      id: taskId,
      personId,
      name: fullName,
      initials,
      phone: input.phone.trim(),
      branch: branchObj.name,
      locality: input.locality,
      stage: 'first',
      assignedTo: assignee.name,
      assignedInitials: assignee.initials,
      dueLabel: 'New',
      openedAt: openedNow(),
      isOverdue: false,
      column: 'new',
      escalation: 'assignee',
      attempts: [],
    };

    if (!input.noContact) setTasks((prev) => [newTask, ...prev]);
    if (!input.noContact) setMetaByTaskId((prev) => ({
      ...prev,
      [taskId]: {
        taskId,
        personId,
        serviceAttended: input.serviceAttended,
        howHeard: input.howHeard,
        invitedBy: input.invitedBy?.trim() ?? '',
        prayerRequest: input.prayerRequest?.trim() ?? '',
        visitCount: 1,
        firstVisitDate: dateLabel,
        lastVisitDate: dateLabel,
        visitDates: [{ date: dateLabel, service: input.serviceAttended }],
        homecellStatus: 'Pending',
        assignedDate: dateLabel,
      },
    }));

    return {
      mode: 'new',
      taskId,
      personId,
      fullName,
      assignedTo: assignee.name,
      visitCount: 1,
      promotedToRegular: false,
      queuedOffline: offlineMode,
      prayerCreated: Boolean(input.prayerRequest?.trim()),
    };
  };

  const logAttempt = (
    taskId: string,
    attempt: Omit<FollowUpAttempt, 'slot' | 'date'>,
    actor = 'Outreach Team',
  ) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId || t.attempts.length >= rulesFor(t.branch).attempts) return t;
        const slot = t.attempts.length + 1;
        const nextAttempts: FollowUpAttempt[] = [
          ...t.attempts,
          { slot, date: dayMonthShort(), ...attempt },
        ];
        const nextCol: FollowUpColumnId =
          attempt.outcome === 'Enrolled'
            ? 'closed'
            : t.column === 'new'
              ? 'contacted'
              : t.column === 'contacted'
                ? 'in-progress'
                : t.column;
        return {
          ...t,
          attempts: nextAttempts,
          column: nextCol,
          isOverdue: nextCol === 'closed' ? false : t.isOverdue,
          dueLabel: nextCol === 'closed' ? 'Closed' : t.dueLabel,
          closedOutcome: nextCol === 'closed' ? attempt.outcome : t.closedOutcome,
        };
      }),
    );
    logAudit('Logged follow up', taskId, `${attempt.method} · ${attempt.outcome}`, actor);
  };

  const closeTask = (taskId: string, actor = 'Outreach Team'): boolean => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return false;
    const rule = canCloseTask(task, rulesFor(task.branch));
    if (!rule.allowed) return false;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              column: 'closed',
              isOverdue: false,
              dueLabel: 'Closed',
              closedOutcome: t.attempts[t.attempts.length - 1]?.outcome ?? 'Enrolled',
            }
          : t,
      ),
    );
    logAudit('Closed follow up', task.name, rule.reason, actor);
    return true;
  };

  const moveTaskColumn = (taskId: string, column: FollowUpColumnId, actor = 'Outreach Lead') => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              column,
              isOverdue: column === 'overdue',
              dueLabel: column === 'closed' ? 'Closed' : t.dueLabel,
            }
          : t,
      ),
    );
    logAudit('Moved task', taskId, `Moved to ${column}`, actor);
  };

  const reassignTask = (
    taskId: string,
    memberName: string,
    initials: string,
    actor = 'Outreach Lead',
  ) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, assignedTo: memberName, assignedInitials: initials } : t,
      ),
    );
    logAudit('Reassigned task', taskId, `Assigned to ${memberName}`, actor);
  };

  const handOffHomecell = (
    taskId: string,
    cellName: string,
    leader: string,
    actor = 'Outreach Team',
  ) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, homecellHandedOff: true } : t)),
    );
    setMetaByTaskId((prev) => ({
      ...prev,
      [taskId]: {
        ...(prev[taskId] ?? {
          taskId,
          personId: '',
          serviceAttended: '2nd Service · Sunday',
          howHeard: 'Walk-in',
          invitedBy: '',
          prayerRequest: '',
          visitCount: 3,
          firstVisitDate: todayShort(),
          lastVisitDate: todayShort(),
          visitDates: [],
          assignedDate: todayShort(),
        }),
        homecellStatus: 'Handed off',
        homecellName: cellName,
        homecellLeader: leader,
      },
    }));
    logAudit('Homecell hand off', taskId, `${cellName} (${leader})`, actor);
  };

  const updateHomecellStatus = (
    taskId: string,
    status: HomecellHandOffStatus,
    actor = 'Homecell Leader',
  ) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, homecellHandedOff: status !== 'Pending' } : t,
      ),
    );
    setMetaByTaskId((prev) => ({
      ...prev,
      [taskId]: {
        ...prev[taskId],
        homecellStatus: status,
      },
    }));
    logAudit('Homecell status', taskId, status, actor);
  };

  const markRegularVisitor = (taskId: string, actor = 'Outreach Team') => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, stage: 'regular' } : t)),
    );
    setMetaByTaskId((prev) => ({
      ...prev,
      [taskId]: {
        ...prev[taskId],
        visitCount: Math.max(prev[taskId]?.visitCount ?? 1, 3),
      },
    }));
    updatePerson(
      task.personId,
      { membershipStatus: 'Regular visitor' },
      actor,
      'Marked as Regular visitor',
    );
  };

  const enrolInNmc = (taskId: string, actor = 'Assimilation Team') => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              stage: 'nmc',
              column: 'closed',
              isOverdue: false,
              dueLabel: 'Closed',
              closedOutcome: 'Enrolled',
            }
          : t,
      ),
    );
    updatePerson(
      task.personId,
      { membershipStatus: 'New Members Class' },
      actor,
      'Enrolled in New Members Class',
    );
  };

  const getTaskById = (taskId: string) => tasks.find((t) => t.id === taskId);

  const createFollowUpTasks = (requests: FollowUpTaskRequest[], actor = 'Analytics') => {
    // SERVER: the duplicate check must run in the follow up service, inside one transaction.
    const open = new Set(rawTasks.filter((t) => t.column !== 'closed').map((t) => t.personId));
    const fresh: FollowUpTask[] = [];
    for (const r of requests) {
      if (open.has(r.personId)) continue;
      open.add(r.personId);
      const assignee = assign(r.locality, r.branch);
      fresh.push({
        id: `fu-a-${r.personId}-${rawTasks.length + fresh.length}`,
        personId: r.personId,
        name: r.name,
        initials: r.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase(),
        phone: r.phone ?? '',
        branch: r.branch,
        locality: r.locality,
        stage: r.stage,
        assignedTo: assignee.name,
        assignedInitials: assignee.initials,
        dueLabel: 'New',
        openedAt: openedNow(),
        isOverdue: false,
        column: 'new',
        escalation: 'assignee',
        attempts: [],
        reason: r.reason,
      });
    }
    if (fresh.length) {
      setTasks((prev) => [...fresh, ...prev]);
      logAudit('Created follow up tasks', `${fresh.length} people`, requests[0]?.reason ?? '', actor);
    }
    return { created: fresh.length, skipped: requests.length - fresh.length };
  };

  return (
    <VisitorsContext.Provider
      value={{
        tasks,
        metaByTaskId,
        offlineMode,
        offlineQueueCount,
        setOfflineMode,
        syncOfflineQueue,
        registerVisitor,
        logAttempt,
        closeTask,
        moveTaskColumn,
        reassignTask,
        handOffHomecell,
        updateHomecellStatus,
        markRegularVisitor,
        enrolInNmc,
        getTaskById,
        createFollowUpTasks,
      }}
    >
      {children}
    </VisitorsContext.Provider>
  );
}

export function useVisitors(): VisitorsContextValue {
  const ctx = useContext(VisitorsContext);
  if (!ctx) {
    throw new Error('useVisitors must be used within VisitorsProvider');
  }
  return ctx;
}
