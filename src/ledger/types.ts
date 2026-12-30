import { FinanceEntry, LedgerId, Method } from '../data/financeData';

/**
 * Member giving ledger. A member's log is a claim, not money received:
 *   member logs > Waiting > finance checks > Confirmed > ledger and books updated.
 * All money is whole pesewas. Ledger entries are only ever added; balances are worked out from them.
 * SERVER: the only store; every rule in rules.ts is checked again there.
 */

/** Tithe, welfare dues and pledges use the existing income categories. */
export type Purpose = 'tithe' | 'welfare' | 'pledge';
export const PURPOSE_CATEGORY: Record<Purpose, string> = { tithe: 'Tithes', welfare: 'Welfare income', pledge: 'Pledges' };
export const PURPOSE_WORDS: Record<Purpose, string> = { tithe: 'Tithe', welfare: 'Welfare dues', pledge: 'Pledge' };

/** How the member paid. Maps onto the finance methods. */
export type PayMethod = 'momo' | 'bank' | 'card' | 'link' | 'cash';
export const METHOD_WORDS: Record<PayMethod, string> = { momo: 'Mobile money', bank: 'Bank transfer', card: 'Card or POS', link: 'Payment link', cash: 'Cash' };
export const METHOD_FINANCE: Record<PayMethod, Method> = { momo: 'MoMo', bank: 'Bank transfer', card: 'POS', link: 'Payment link', cash: 'Cash' };
export const ONLINE: PayMethod[] = ['momo', 'bank', 'card', 'link'];
/** Settings name ways of paying in words; these are the words each one answers to. */
const SETTING_WORDS: Record<PayMethod, RegExp> = { momo: /^(momo|mobile money)$/i, bank: /^bank( transfer)?$/i, card: /^(card|pos|card or pos)$/i, link: /^(link|payment link)$/i, cash: /^cash$/i };
export const methodsFrom = (words: string[]): PayMethod[] => (Object.keys(SETTING_WORDS) as PayMethod[]).filter((m) => words.some((w) => SETTING_WORDS[m].test(w.trim())));

export type SubmissionStatus = 'Waiting' | 'Need more details' | 'Confirmed' | 'Not confirmed' | 'Cancelled' | 'Reversed';

/** One part of a payment: a tithe for a month, welfare for one or more months, or a payment towards a pledge. */
export interface SubmissionItem {
  purpose: Purpose;
  amount: number;
  /** Tithe: the month it is for (YYYY-MM). */
  month?: string;
  /** Welfare: the months it covers. The amount is shared across them in order. */
  months?: string[];
  pledgeId?: string;
  /** Extra giving to a project beyond the pledge (finance's choice when someone pays more than pledged). */
  projectId?: string;
}

/** Private proof. Opens only through a short lived link (see proofLink). */
export interface Proof {
  id: string;
  name: string;
  kind: 'jpg' | 'png' | 'pdf';
  sizeKb: number;
}

export interface SubmissionEvent {
  at: string;
  by: string;
  action: string;
  /** Shown to the member: finance's question, reason or what changed. */
  message?: string;
}

export interface PaymentSubmission {
  id: string;
  /** Sent with every attempt from the phone: sending twice returns the same payment. */
  clientKey: string;
  memberId: string;
  memberName: string;
  /** Who logged it: the member, or a treasurer for someone without a phone. */
  loggedBy: string;
  loggedById: string;
  branchId: LedgerId;
  total: number;
  method: PayMethod;
  datePaid: string;
  /** Online payments: the transaction reference. Unique per method, ignoring spaces and capitals. */
  reference?: string;
  senderName?: string;
  /** Cash: the service, who received it, envelope or receipt number. */
  service?: string;
  receivedBy?: string;
  envelope?: string;
  proof?: Proof;
  items: SubmissionItem[];
  /** The member's original split, kept when finance corrects it before confirming. */
  originalItems?: SubmissionItem[];
  status: SubmissionStatus;
  history: SubmissionEvent[];
  createdAt: string;
  /** Income records created on confirmation, one per item. */
  incomeIds?: string[];
}

export type LedgerSource = 'portal' | 'treasurer' | 'statement' | 'online payment';

/** One line in a member's ledger. Never changed or deleted: a reversal adds a negative line. */
export interface LedgerEntry {
  id: string;
  memberId: string;
  purpose: Purpose;
  amount: number;
  datePaid: string;
  datePosted: string;
  month?: string;
  months?: string[];
  pledgeId?: string;
  projectId?: string;
  method: PayMethod;
  source: LedgerSource;
  branchId: LedgerId;
  /** The finance income record this line matches, one to one. */
  incomeId: string;
  submissionId?: string;
  /** A reversal points at the line it corrects. */
  reversalOf?: string;
  reason?: string;
  by: string;
}

/* ---------------- pledges ---------------- */

export type ProjectStatus = 'Draft' | 'Open' | 'Closed' | 'Completed' | 'Cancelled';

/** Extends the existing pledge campaigns (Campaign) with what members and finance need. */
export interface ProjectDetails {
  status: ProjectStatus;
  /** Whole church, or the chosen branches. */
  branches: 'all' | LedgerId[];
  /** Which treasury receives the money. Whole church projects go to HQ (or are remitted by the branch). */
  treasury: LedgerId;
  /** Illustration name for the project picture. */
  art?: string;
  showProgress: boolean;
  suggested?: number[];
  minimum?: number;
  /** Why it was cancelled, when it was. */
  cancelReason?: string;
}

export type ScheduleKind = 'once' | 'weekly' | 'monthly' | 'dates';

export interface PledgeTerms {
  schedule: ScheduleKind;
  /** Own dates, when the schedule is 'dates'. */
  dates?: string[];
  reminders: boolean;
}

export interface PledgeChange {
  id: string;
  pledgeId: string;
  kind: 'increase' | 'reduce' | 'cancel';
  from: number;
  to: number;
  reason?: string;
  status: 'Done' | 'Requested' | 'Agreed' | 'Declined';
  by: string;
  at: string;
}

/* ---------------- welfare dues ---------------- */

export interface DuesPlan {
  id: string;
  name: string;
  /** Amount per month, with the month each rate starts. A change never alters earlier months. */
  rates: { from: string; amount: number }[];
  covers: string;
  start: string;
  /** Who pays: members aged 18 and over in these branches. */
  branches: 'all' | LedgerId[];
  /** How often members are asked to pay. Dues are still kept month by month. */
  often?: DuesOften;
  /** Youngest age that pays. */
  minAge?: number;
}

export type DuesOften = 'Monthly' | 'Quarterly' | 'Yearly';

export interface DuesExemption {
  id: string;
  memberId: string;
  planId: string;
  from: string;
  to?: string;
  /** Private: finance only. */
  reason: string;
  by: string;
}

export type MonthState = 'Paid' | 'Part paid' | 'Waiting' | 'Not paid' | 'Not required';

/* ---------------- audit and queries ---------------- */

export interface GivingAudit {
  at: string;
  by: string;
  action: string;
  target: string;
  before?: string;
  after?: string;
}

export interface GivingQuery {
  id: string;
  memberId: string;
  /** The ledger line or payment the member is asking about. */
  about: string;
  text: string;
  at: string;
  status: 'Open' | 'Answered';
  answer?: string;
}

/** A reversal always needs a second person (HQ finance) to approve. */
export interface LedgerReversal {
  id: string;
  lineId: string;
  reason: string;
  /** The correct entry to post after the reversal, if any. */
  correct?: Omit<SubmissionItem, 'projectId'>;
  requestedBy: string;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  decidedBy?: string;
  decidedAt?: string;
}

export interface GivingState {
  /** Next number for ids made by the rules. */
  seq: number;
  submissions: PaymentSubmission[];
  ledger: LedgerEntry[];
  reversals: LedgerReversal[];
  /** Merged member records: old id > id kept. Ledgers follow without changing any line. */
  merged: Record<string, string>;
  pledgeTerms: Record<string, PledgeTerms>;
  pledgeChanges: PledgeChange[];
  projects: Record<string, ProjectDetails>;
  duesPlans: DuesPlan[];
  exemptions: DuesExemption[];
  queries: GivingQuery[];
  audit: GivingAudit[];
  /** Finance's decisions on statement lines nobody logged: linked to a member, or left unidentified. */
  statementNotes: Record<string, StatementNote>;
}

export interface StatementNote {
  status: 'linked' | 'unidentified';
  by: string;
  at: string;
  memberId?: string;
  note?: string;
}

/** Who is acting, as the rules see them. */
export interface Actor {
  name: string;
  /** Their own member record, if they have one: nobody confirms a payment in their own name. */
  personId?: string;
  role: 'member' | 'branch-treasurer' | 'hq-finance' | 'admin' | 'pastor' | 'none';
  /** Branch treasurers act for this branch only. */
  branchId?: LedgerId;
}

/** Finance entries this module reads and adds to (the existing income ledger). */
export type Income = FinanceEntry;
