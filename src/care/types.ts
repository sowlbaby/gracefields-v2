import { BranchId } from '../settings/types';

/**
 * Prayer and pastoral care records. SERVER: request text, notes and safeguarding
 * records are encrypted at field level with keys outside the database; safeguarding
 * and journal live in their own tables with their own access rules.
 */

/** Who may see a prayer request or care case. The person sending it chooses. */
export type PrivacyLevel = 'team' | 'pastors' | 'private' | 'anonymous';

export const PRIVACY_ORDER: PrivacyLevel[] = ['team', 'pastors', 'private', 'anonymous'];

export const PRIVACY_LABEL: Record<PrivacyLevel | 'restricted', string> = {
  team: 'Prayer team',
  pastors: 'Pastors only',
  private: 'Private',
  anonymous: 'Anonymous',
  restricted: 'Restricted',
};

export const PRIVACY_LINE: Record<PrivacyLevel | 'restricted', string> = {
  team: 'The branch prayer team and pastors may pray for this.',
  pastors: 'Only the Resident Pastor and the pastors caring for it.',
  private: 'Only the pastor it was sent to.',
  anonymous: 'Only the pastor caring for it, and nobody knows who sent it.',
  restricted: 'Only the safeguarding lead and deputy.',
};

/** Higher is more private. Staff may move up; moving down needs the person's recorded consent. */
export const PRIVACY_RANK: Record<PrivacyLevel, number> = { team: 0, pastors: 1, private: 2, anonymous: 3 };

export type PrayerCategory = 'Health' | 'Family' | 'Finance' | 'Career' | 'Spiritual' | 'Other';
export const PRAYER_CATEGORIES: PrayerCategory[] = ['Health', 'Family', 'Finance', 'Career', 'Spiritual', 'Other'];

export type PrayerStatus = 'Open' | 'Praying' | 'Followed up' | 'Answered' | 'Closed';
export type RequestSource = 'Member portal' | 'Visitor form' | 'Service' | 'Pastor' | 'Ministry head' | 'Outreach' | 'Homecell leader';

export interface ConsentRecord {
  at: string;
  /** What the person agreed to, in plain words. Never the request itself. */
  what: string;
  recordedBy: string;
}

/** What happened, never what was said. */
export interface RequestActivity {
  at: string;
  by: string;
  action: string;
}

export interface PrayerRequest {
  kind: 'prayer';
  id: string;
  ref: string;
  branchId: BranchId;
  /** Absent for anonymous requests: no name, phone, account, device or address is ever stored with them. */
  personId?: string;
  personName?: string;
  category: PrayerCategory;
  text: string;
  privacy: PrivacyLevel;
  /** For prayer meetings: read without the name when the person asked for that. */
  nameInMeetings: boolean;
  urgent: boolean;
  wantsContact: boolean;
  contactBy?: 'Call' | 'SMS' | 'WhatsApp' | 'Visit';
  source: RequestSource;
  serviceId?: string;
  /** Who typed it in (a ministry head, say). Submitting gives no access afterwards. Never set for anonymous. */
  submittedBy?: string;
  /** The pastor a private request was sent to. */
  sentTo?: string;
  ownerId?: string;
  /** Set when the owner accepts. Until then it is "New to you" for them. */
  acceptedAt?: string;
  helperIds: string[];
  status: PrayerStatus;
  activity: RequestActivity[];
  nextStep?: string;
  nextDate?: string;
  /** Collected for the month's Special Tuesday. Prayer team and Pastors only requests can be special. */
  special?: boolean;
  /** The pastor praying for it at Special Tuesday. They are added as a helper. */
  specialPastorId?: string;
  consent: ConsentRecord[];
  /** Updates the person added from the member portal. Only the people caring for the request see them. */
  updates?: { at: string; text: string }[];
  /** P4: a member asking for practical support. Pastors raise the welfare request from it. */
  support?: { need: string; document?: string };
  createdAt: string;
}

export type CaseType = 'Counselling' | 'Hospital visit' | 'Bereavement' | 'Marriage and family' | 'Welfare' | 'Financial assistance';
export type CaseStatus = 'New' | 'Assigned' | 'Active' | 'Waiting' | 'Closed';

export interface CareCase {
  kind: 'case';
  id: string;
  ref: string;
  branchId: BranchId;
  personName: string;
  personId?: string;
  type: CaseType;
  privacy: Exclude<PrivacyLevel, 'team'>;
  leadId: string;
  supportIds: string[];
  /** Senior pastors named on this case. Being senior elsewhere opens nothing. */
  seniorIds: string[];
  /** The carer before a handover. Their access ended when the new lead accepted. */
  previousLeadId?: string;
  urgent: boolean;
  status: CaseStatus;
  nextStep: string;
  nextDate?: string;
  linkedRequestId?: string;
  reminders?: { label: string; date: string; done?: boolean }[];
  createdAt: string;
  /** Only the fields this type needs (PC11). */
  details?: CaseDetails;
  /** Marriage and family: the people involved, and who has given consent. */
  people?: string[];
  consentFrom?: string[];
  /** Fear or violence: joint sessions stop and Safeguarding is opened. */
  jointStopped?: boolean;
  /** Bereavement: birthday and celebration messages stop for these names until this date. */
  messagePause?: { names: string[]; until: string };
  handover?: { toId: string; summary: string; at: string; by: string };
  history?: { at: string; by: string; action: string }[];
  closedReason?: string;
  /** Rule 12: one copy at a time, asked for with a reason and approved by someone else on the case. */
  exports?: CaseExport[];
}

export interface CaseExport {
  id: string;
  by: string;
  reason: string;
  at: string;
  status: 'Waiting' | 'Approved' | 'Refused' | 'Used';
  decidedBy?: string;
  decidedAt?: string;
  usedAt?: string;
}

export interface CaseDetails {
  // Counselling
  consentToNotes?: boolean;
  limitsExplained?: boolean;
  sessionsPlanned?: number;
  // Hospital visit. No diagnosis unless the person wants it recorded.
  hospital?: string;
  ward?: string;
  visitingHours?: string;
  permissionToVisit?: boolean;
  permissionToShare?: boolean;
  dischargeDate?: string;
  homeFollowUp?: string;
  healthNoteWanted?: string;
  // Bereavement
  deceasedName?: string;
  relationship?: string;
  familyContact?: string;
  dateOfDeath?: string;
  funeralDate?: string;
  burialDate?: string;
  churchSupport?: string;
  deceasedPersonId?: string;
  memberRecordUpdated?: boolean;
}

export interface CaseSession {
  id: string;
  caseId: string;
  date: string;
  place: string;
  present: string;
  nextDate?: string;
  by: string;
}

export interface CaseAction {
  id: string;
  caseId: string;
  text: string;
  ownerId: string;
  due?: string;
  done: boolean;
}

export interface Referral {
  id: string;
  caseId: string;
  to: string;
  reason: string;
  date: string;
  /** The person agreed to the referral. */
  consent: boolean;
  status: 'Made' | 'Accepted' | 'Closed';
}

export type VisitKind = 'Hospital' | 'Home' | 'Bereavement' | 'Other';
export type VisitResult = 'Visited' | 'Not home' | 'Moved' | 'Needs follow up';

export interface Visit {
  id: string;
  caseId?: string;
  branchId: BranchId;
  personName: string;
  kind: VisitKind;
  place: string;
  /** Shown only to the carers on this visit, and only until it is logged. */
  address?: string;
  when: string;
  carerIds: string[];
  purpose: string;
  /** A child or vulnerable adult: a second person is suggested. */
  vulnerable: boolean;
  arrivedAt?: string;
  finishedAt?: string;
  result?: VisitResult;
  nextDate?: string;
  /** The lead has been told the visit was not finished. */
  alerted?: boolean;
  createdBy: string;
}

export type NoteType = 'Fact' | 'What the person said' | "Carer's view" | 'Action agreed';

export interface CaseNote {
  id: string;
  caseId: string;
  at: string;
  authorId: string;
  type: NoteType;
  text: string;
  /** Notes lock after 24 hours; a correction points at the note it corrects. */
  correctionOf?: string;
  /** Marriage and family: each person's notes are kept apart and never shown together. */
  aboutPerson?: string;
}

/** The pastor's booklet. Belongs only to its owner. */
export interface JournalEntry {
  kind: 'journal';
  id: string;
  ownerId: string;
  personName?: string;
  note: string;
  remindOn?: string;
  prayToday: boolean;
  createdAt: string;
}

/** Kept apart from care. Detail is added in the safeguarding screens. */
export interface SafeguardingRecord {
  kind: 'safeguarding';
  id: string;
  ref: string;
  branchId: BranchId;
  reportedBy: string;
  /** Who receives it: the lead, or someone the reporter chose when the concern is about the lead. */
  recipientId: string;
  /** People the concern is about. They are blocked from the record and never alerted. */
  namedUserIds: string[];
  status: 'Open' | 'Closed';
  createdAt: string;
  /** What was seen or said, in the person's own words. Empty on the sample record. */
  account?: string;
  /** When it happened. */
  happenedAt?: string;
  whoAtRisk?: string;
  immediateDanger?: boolean;
  doneSoFar?: string;
  /** Decisions by the lead: people decide, nothing is scored automatically. */
  decisions: { at: string; by: string; text: string }[];
  /** Reports made to the authorities. */
  reports: { at: string; by: string; agency: string; reference: string; date: string }[];
  closedAt?: string;
}

/** A neutral alert: the person sees only "You have a new item in Gracefields CMS." */
export interface CareAlert {
  id: string;
  userId: string;
  at: string;
  path: string;
}

export type WelfareNeed = 'Food' | 'Medical' | 'School' | 'Rent' | 'Funeral' | 'Transport' | 'Other';
export type WelfareStatus = 'Request' | 'Review' | 'Approved' | 'Declined' | 'Paid' | 'Received' | 'Follow up' | 'Closed';

export interface WelfareRequest {
  kind: 'welfare';
  id: string;
  ref: string;
  branchId: BranchId;
  caseId?: string;
  need: WelfareNeed;
  /** Pesewas. */
  amount: number;
  /** Above the branch limit, it goes to HQ. */
  level: 'branch' | 'hq';
  requestedBy: string;
  /** The person helped and close relatives: none of them may approve. */
  recipientPersonId?: string;
  relativePersonIds: string[];
  status: WelfareStatus;
  createdAt: string;
  recipientName?: string;
  items?: string;
  reason?: string;
  urgency?: 'Today' | 'This week' | 'This month';
  documents?: string[];
  pastSupport?: string;
  consent?: boolean;
  payee?: string;
  method?: 'Cash' | 'MoMo' | 'Bank transfer' | 'Items';
  /** The payee's name could reveal a private need: Finance sees "Confidential payee" until the approver releases it. */
  confidentialPayee?: boolean;
  payeeReleased?: boolean;
  approvedBy?: string;
  approvedAt?: string;
  declinedReason?: string;
  paidAt?: string;
  financeEntryId?: string;
  receivedAt?: string;
  followUp?: string;
  followUpDate?: string;
  history?: { at: string; by: string; action: string }[];
}

export type CareRecord = PrayerRequest | CareCase | JournalEntry | SafeguardingRecord | WelfareRequest;

/** Access is given per record, with a reason and an end date. */
export interface AccessGrant {
  id: string;
  recordId: string;
  userId: string;
  kind: 'invite' | 'cover' | 'emergency' | 'overseer';
  why: string;
  from: string;
  until: string;
  by: string;
}

/** A carer away; cover is approved per case through grants. */
export interface CareAway {
  userId: string;
  from: string;
  to: string;
  coverId: string;
}

export interface CareConfig {
  /** Branch prayer team members, by branch. */
  prayerTeam: Partial<Record<BranchId, string[]>>;
  safeguardingLeadId: string;
  safeguardingDeputyId: string;
  /** Designated senior pastors who may use emergency access. */
  emergencyPastorIds: string[];
  /** Pesewas. Above this a welfare request goes to HQ. */
  welfareBranchLimit: number;
  /** Media: told when a testimony is approved or withdrawn, and see approved ones. */
  mediaIds: string[];
}

/** One Special Tuesday for a branch. */
export interface SpecialSession {
  id: string;
  branchId: BranchId;
  date: string;
  /** Requests prayed for at the session. */
  done: string[];
  /** Set when finished: unfinished requests moved on, none dropped. */
  closedAt?: string;
}

/** A list for GEM, All Night Prayer or a service. Only Prayer team requests. */
export interface PrayerList {
  id: string;
  name: string;
  kind: 'GEM' | 'All Night Prayer' | 'Service';
  serviceId?: string;
  branchId: BranchId;
  createdBy: string;
  items: string[];
  /** Printed copies say when they stop being valid. */
  expiresOn: string;
  createdAt: string;
}

export type ShareWhere = 'Sunday service' | 'Newsletter' | 'Website' | 'Social media';

/** An answered prayer the person agreed to share. Withdrawing removes the words from the app. */
export interface Testimony {
  id: string;
  requestId: string;
  branchId: BranchId;
  /** Empty once withdrawn. */
  text: string;
  where: ShareWhere[];
  withName: boolean;
  /** The person's name, kept only when they chose to share with it. */
  name?: string;
  until: string;
  status: 'Waiting for a pastor' | 'Approved' | 'Withdrawn';
  recordedBy: string;
  at: string;
  approvedBy?: string;
  approvedAt?: string;
  withdrawnAt?: string;
}

/** A member asks to see what the church holds about them. Administration passes it to the pastor to review. */
export interface RecordRequest {
  id: string;
  personId: string;
  personName: string;
  branchId: BranchId;
  at: string;
  status: 'With Administration' | 'With the pastor' | 'Reviewed';
  passedBy?: string;
  pastorId?: string;
  doneAt?: string;
}

export interface CareStore {
  requests: PrayerRequest[];
  cases: CareCase[];
  notes: CaseNote[];
  journal: JournalEntry[];
  safeguarding: SafeguardingRecord[];
  welfare: WelfareRequest[];
  grants: AccessGrant[];
  away: CareAway[];
  specialSessions: SpecialSession[];
  prayerLists: PrayerList[];
  alerts: CareAlert[];
  sessions: CaseSession[];
  actions: CaseAction[];
  referrals: Referral[];
  visits: Visit[];
  testimonies: Testimony[];
  recordRequests: RecordRequest[];
}
