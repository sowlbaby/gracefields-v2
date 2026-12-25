import { BranchId } from '../settings/types';

export type ServiceType = 'sunday' | 'bible-study' | 'midweek' | 'special';
export const SERVICE_TYPE_LABEL: Record<ServiceType, string> = {
  sunday: 'Sunday service',
  'bible-study': 'Bible study',
  midweek: 'Midweek service',
  special: 'Special service',
};

export type Gender = 'M' | 'F';

/** A period of membership. `to` is the last day; missing means still a member. */
export interface Span {
  from: string;
  to?: string;
}

/** Where a person belonged from a date onwards. */
export interface BranchSpan {
  from: string;
  branchId: BranchId;
}

export type ExitKind = 'left' | 'relocated' | 'deceased';

export interface APerson {
  i: number;
  id: string;
  name: string;
  gender: Gender;
  dob: string;
  locality: string;
  branches: BranchSpan[];
  /** Membership spans; empty for visitors who have not passed out. */
  member: Span[];
  exit?: ExitKind;
  /** Visitor record index when the person first came as a visitor. */
  visitor?: number;
  inDepartment: boolean;
  tithes: boolean;
  exempt: boolean;
  /** Links the 20 hand-written People records. */
  recordId?: string;
}

export type MembershipEventKind = 'joined' | 'transfer-in' | 'returned' | 'left' | 'transfer-out' | 'relocated' | 'deceased';

export interface MembershipEvent {
  person: number;
  date: string;
  kind: MembershipEventKind;
  branchId: BranchId;
}

export interface ASession {
  id: string;
  branchId: BranchId;
  date: string;
  type: ServiceType;
  /** False when nobody recorded attendance: a gap, never zero. */
  recorded: boolean;
  mode: 'individual' | 'headcount';
  /** People checked in by name (individual mode only). */
  present: Int32Array;
  /** Count only, for headcount sessions. Never added to `present` for the same session. */
  headcount: number;
  firstTimers: number;
}

export type StageId = 'regular' | 'nmc-enrolled' | 'nmc-completed' | 'encounter' | 'passed-out' | 'department' | 'threshingfield';
export const STAGES: { id: StageId; label: string }[] = [
  { id: 'regular', label: 'Regular visitor' },
  { id: 'nmc-enrolled', label: 'New Members Class enrolled' },
  { id: 'nmc-completed', label: 'New Members Class completed' },
  { id: 'encounter', label: 'Encounter' },
  { id: 'passed-out', label: 'Passed out' },
  { id: 'department', label: 'Joined a department' },
  { id: 'threshingfield', label: 'Threshingfield completed' },
];

export interface AVisitor {
  i: number;
  person: number;
  branchId: BranchId;
  firstVisit: string;
  /** Every visit date, first visit included. */
  visits: string[];
  source: string;
  invitedBy?: string;
  /** Time of first contact by the Outreach team (ISO timestamp), if any. */
  firstContactAt?: string;
  attempts: number;
  owner?: string;
  stages: Partial<Record<StageId, string>>;
}

export type GroupKind = 'Homecell' | 'Department' | 'Prayer';

export interface AGroup {
  id: string;
  name: string;
  kind: GroupKind;
  branchId: BranchId;
  locality: string;
  members: number[];
  leaders: number[];
  /** Day after which the group stopped meeting, if it did. */
  stoppedAfter?: string;
}

export interface AMeeting {
  group: string;
  date: string;
  present: number;
  expected: number;
}

export interface ACareItem {
  id: string;
  kind: 'prayer' | 'case';
  type: string;
  branchId: BranchId;
  openedAt: string;
  firstResponseAt?: string;
  closedAt?: string;
  anonymous: boolean;
  carer: string;
}

/** One duty on a Sunday roster. Rows after today are the coming rosters. */
export type DutyOutcome = 'Served' | 'Declined' | 'Missed' | 'Confirmed' | 'Awaiting reply' | 'Unfilled';

export interface ADuty {
  date: string;
  branchId: BranchId;
  /** Department name. */
  team: string;
  /** null when nobody was found for the slot. */
  person: number | null;
  outcome: DutyOutcome;
}

/** The weekly service schedule a branch sends for approval. */
export interface ASchedule {
  branchId: BranchId;
  service: string;
  due: string;
  approvedAt?: string;
}

export interface ARegistration {
  person: number;
  on: string;
  /** Pesewas owed and paid. */
  due: number;
  paid: number;
  attended: boolean;
  /** One entry per event session. */
  sessions: boolean[];
  /** First came to church through this event (a visitor record starts here). */
  firstVisit?: boolean;
  /** 1 to 5, when the person answered the feedback form. */
  feedback?: number;
}

export interface AEvent {
  id: string;
  name: string;
  /** Events with the same series are editions of one another. */
  series: string;
  scope: 'church' | BranchId;
  start: string;
  end: string;
  sessions: { name: string; date: string }[];
  capacity: number;
  /** Pesewas per person; 0 for free events. */
  fee: number;
  /** Pesewas spent on the event. */
  cost: number;
  registrations: ARegistration[];
}

/** Two records that may be the same person, scored like the Duplicates page. */
export interface ADuplicate {
  a: number;
  b: number;
  strength: number;
}

export interface Dataset {
  start: string;
  today: string;
  people: APerson[];
  events: MembershipEvent[];
  sessions: ASession[];
  visitors: AVisitor[];
  groups: AGroup[];
  meetings: AMeeting[];
  care: ACareItem[];
  duties: ADuty[];
  schedules: ASchedule[];
  programmes: AEvent[];
  duplicates: ADuplicate[];
}
