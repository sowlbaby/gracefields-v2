import { accessOf, isLive, WithAccess } from './access';
import { scopeName } from './branches';
import { branchesOf, positionsOf } from './org';
import { BranchId } from './types';

/**
 * Approval chains (ST7). Steps point at positions, never at people, so a chain keeps working
 * when someone changes. Each chain has a church default; a branch may customise its own copy.
 */

export type PositionRef =
  | 'resident-pastor'
  | 'associate-pastor'
  | 'church-secretary'
  | 'branch-treasurer'
  | 'receiving-pastor'
  | 'general-overseer'
  | 'go-office'
  | 'head-admin'
  | 'church-treasurer'
  | 'hq-finance'
  | 'super-admin';

export interface ApproverPosition {
  id: PositionRef;
  label: string;
  level: 'Church' | 'Branch';
  /** Branch positions: the team title in the branch workspace. */
  title?: string;
  /** Church positions: who holds the matching church wide role. */
  roleId?: string;
}

export const APPROVER_POSITIONS: ApproverPosition[] = [
  { id: 'resident-pastor', label: 'Resident Pastor', level: 'Branch', title: 'Resident Pastor' },
  { id: 'associate-pastor', label: 'Associate Pastor', level: 'Branch', title: 'Associate Pastor' },
  { id: 'church-secretary', label: 'Church Secretary', level: 'Branch', title: 'Church Secretary' },
  { id: 'branch-treasurer', label: 'Branch Treasurer', level: 'Branch', title: 'Treasurer' },
  { id: 'receiving-pastor', label: 'Resident Pastor of the receiving branch', level: 'Branch', title: 'Resident Pastor' },
  { id: 'general-overseer', label: 'General Overseer', level: 'Church', roleId: 'general-overseer' },
  { id: 'go-office', label: "General Overseer's office", level: 'Church', roleId: 'general-overseer' },
  { id: 'head-admin', label: 'Head of Administration', level: 'Church', roleId: 'head-admin' },
  { id: 'church-treasurer', label: 'Church Treasurer', level: 'Church', roleId: 'church-treasurer' },
  { id: 'hq-finance', label: 'HQ Finance Officer', level: 'Church', roleId: 'hq-finance' },
  { id: 'super-admin', label: 'Super Admin', level: 'Church', roleId: 'super-admin' },
];

export const POSITION_BY_ID = Object.fromEntries(APPROVER_POSITIONS.map((p) => [p.id, p])) as Record<PositionRef, ApproverPosition>;

export type LateAction = 'remind' | 'backup' | 'escalate';

export const LATE_LABELS: Record<LateAction, string> = {
  remind: 'Remind again every day',
  backup: 'Pass to the backup approver',
  escalate: 'Tell the General Overseer',
};

export interface Condition {
  field: 'amount' | 'recipients';
  above: number;
}

export interface StepDef {
  id: string;
  position: PositionRef;
  /** Anyone in the position, or everyone who holds it. */
  rule: 'any' | 'all';
  limitHours: number;
  remindHours: number;
  whenLate: LateAction;
  backup?: PositionRef;
  mayReturn: boolean;
  /** Only runs when this is true, for example "If amount is above GHS 5,000". */
  condition?: Condition;
}

export interface ChainDef {
  id: string;
  name: string;
  group: string;
  /** Who sends it in. 'any' when anyone allowed to submit may do so. */
  submitter: PositionRef | 'any';
  submitterLabel?: string;
  order: 'sequence' | 'parallel';
  steps: StepDef[];
  /** Church only chains (HQ events, the almanac) cannot be customised by a branch. */
  churchOnly?: boolean;
  /** What a condition compares. */
  measure?: 'amount' | 'recipients';
}

export interface ApprovalsState {
  chains: ChainDef[];
  /** Branch copies, keyed `${branchId}|${chainId}`. */
  branch: Record<string, ChainDef>;
}

let n = 0;
const step = (position: PositionRef, extra: Partial<StepDef> = {}): StepDef => ({ id: `s${++n}`, position, rule: 'any', limitHours: 48, remindHours: 24, whenLate: 'remind', mayReturn: true, ...extra });

export const DEFAULT_CHAINS: ChainDef[] = [
  { id: 'weekly-schedule', name: 'Weekly service schedule', group: 'Services and calendar', submitter: 'church-secretary', order: 'sequence', steps: [step('resident-pastor', { backup: 'associate-pastor', limitHours: 24, remindHours: 12 }), step('head-admin'), step('general-overseer', { backup: 'head-admin' })] },
  { id: 'calendar', name: 'Monthly calendar and annual almanac', group: 'Services and calendar', submitter: 'head-admin', order: 'sequence', churchOnly: true, steps: [step('general-overseer', { limitHours: 72, remindHours: 24 })] },
  { id: 'finance-report', name: 'Weekly branch finance report', group: 'Finance', submitter: 'branch-treasurer', order: 'sequence', steps: [step('head-admin', { limitHours: 24, remindHours: 12 }), step('church-treasurer', { backup: 'hq-finance' }), step('go-office', { mayReturn: false })] },
  { id: 'expense', name: 'Expense above limit', group: 'Finance', submitter: 'branch-treasurer', order: 'sequence', measure: 'amount', steps: [step('resident-pastor', { backup: 'associate-pastor' }), step('church-treasurer'), step('general-overseer', { condition: { field: 'amount', above: 5000 } })] },
  { id: 'requisition', name: 'Requisition', group: 'Finance', submitter: 'any', submitterLabel: 'HOD or ministry leader', order: 'sequence', measure: 'amount', steps: [step('resident-pastor'), step('branch-treasurer'), step('head-admin', { condition: { field: 'amount', above: 2000 } })] },
  { id: 'branch-report', name: 'Monthly branch report', group: 'Reports', submitter: 'church-secretary', order: 'sequence', steps: [step('resident-pastor', { backup: 'associate-pastor', limitHours: 72 }), step('head-admin', { limitHours: 72 })] },
  { id: 'reversal', name: 'Reversal of a locked entry', group: 'Finance', submitter: 'branch-treasurer', order: 'sequence', steps: [step('church-treasurer', { mayReturn: false }), step('general-overseer', { mayReturn: false })] },
  { id: 'passing-out', name: 'Passing out and membership', group: 'People and pathway', submitter: 'any', submitterLabel: 'Protons & Assimilation coordinator', order: 'sequence', steps: [step('resident-pastor', { limitHours: 72 }), step('general-overseer', { limitHours: 168, remindHours: 72 })] },
  { id: 'membership-exception', name: 'Membership exception', group: 'People and pathway', submitter: 'resident-pastor', order: 'sequence', steps: [step('general-overseer', { limitHours: 168, remindHours: 72 })] },
  { id: 'transfer', name: 'Branch transfer', group: 'People and pathway', submitter: 'church-secretary', order: 'sequence', steps: [step('receiving-pastor', { limitHours: 72 })] },
  { id: 'late-attendance', name: 'Late attendance correction', group: 'People and pathway', submitter: 'church-secretary', order: 'sequence', steps: [step('resident-pastor', { limitHours: 24, remindHours: 8 })] },
  { id: 'activity-exemption', name: 'Activity exemption', group: 'People and pathway', submitter: 'any', submitterLabel: 'Homecell leader or HOD', order: 'sequence', steps: [step('resident-pastor', { limitHours: 72 })] },
  { id: 'bulk-sms', name: 'Bulk SMS above 500 recipients', group: 'Communication and events', submitter: 'church-secretary', order: 'sequence', measure: 'recipients', steps: [step('resident-pastor', { limitHours: 12, remindHours: 4 }), step('head-admin', { condition: { field: 'recipients', above: 2000 }, limitHours: 12, remindHours: 4 })] },
  { id: 'announcement-branch', name: 'Branch announcement', group: 'Communication and events', submitter: 'any', submitterLabel: 'Church Secretary or leader', order: 'sequence', steps: [step('resident-pastor', { backup: 'head-admin', limitHours: 12, remindHours: 4 })] },
  { id: 'announcement-church', name: 'Whole church announcement', group: 'Communication and events', submitter: 'any', submitterLabel: 'Head of Administration or Resident Pastor', order: 'sequence', churchOnly: true, steps: [step('general-overseer', { backup: 'head-admin', limitHours: 12, remindHours: 4 })] },
  { id: 'hq-event', name: 'HQ event', group: 'Communication and events', submitter: 'any', submitterLabel: 'Event coordinator', order: 'sequence', churchOnly: true, measure: 'amount', steps: [step('head-admin'), step('general-overseer')] },
  { id: 'publish-settings', name: 'Publishing changes to rules, roles or features', group: 'Settings', submitter: 'any', submitterLabel: 'Settings editor', order: 'sequence', churchOnly: true, steps: [step('general-overseer', { backup: 'head-admin', limitHours: 72 })] },
  { id: 'vault-document', name: 'Document vault approval', group: 'Administration', submitter: 'church-secretary', order: 'sequence', steps: [step('resident-pastor', { backup: 'associate-pastor', limitHours: 48, remindHours: 24 }), step('head-admin', { backup: 'general-overseer', limitHours: 72, remindHours: 24 })] },
  { id: 'church-letter', name: 'Official letter request', group: 'Administration', submitter: 'any', submitterLabel: 'Member or staff', order: 'sequence', steps: [step('church-secretary', { limitHours: 48, remindHours: 24 }), step('resident-pastor', { backup: 'associate-pastor', limitHours: 48, remindHours: 24 })] },
  { id: 'certificate-issue', name: 'Certificate issue', group: 'Administration', submitter: 'church-secretary', order: 'sequence', steps: [step('resident-pastor', { backup: 'associate-pastor', limitHours: 72, remindHours: 24 })] },
  { id: 'asset-disposal', name: 'Asset disposal', group: 'Administration', submitter: 'head-admin', order: 'sequence', churchOnly: true, steps: [step('general-overseer', { limitHours: 72, remindHours: 24 })] },
  { id: 'facility-booking', name: 'Room and vehicle booking', group: 'Administration', submitter: 'any', submitterLabel: 'Leader or staff', order: 'sequence', steps: [step('church-secretary', { limitHours: 24, remindHours: 8 }), step('resident-pastor', { backup: 'associate-pastor', limitHours: 24, remindHours: 12 })] },
  { id: 'devotional-publish', name: 'Daily devotional approval', group: 'Daily Word', submitter: 'any', submitterLabel: 'Approved writer or pastor', order: 'sequence', steps: [step('resident-pastor', { backup: 'associate-pastor', limitHours: 24, remindHours: 12 }), step('general-overseer', { backup: 'head-admin', limitHours: 48, remindHours: 24 })] },
  { id: 'devotional-twi', name: 'Twi devotional review', group: 'Daily Word', submitter: 'any', submitterLabel: 'Twi editor or writer', order: 'sequence', steps: [step('resident-pastor', { backup: 'associate-pastor', limitHours: 48, remindHours: 24 })] },
  { id: 'reading-plan', name: 'Bible reading plan approval', group: 'Daily Word', submitter: 'any', submitterLabel: 'Discipleship lead or pastor', order: 'sequence', churchOnly: true, steps: [step('resident-pastor', { backup: 'head-admin', limitHours: 48, remindHours: 24 }), step('general-overseer', { limitHours: 72, remindHours: 24 })] },
];

export const SEED_APPROVALS: ApprovalsState = { chains: DEFAULT_CHAINS, branch: {} };

export type WithApprovals = WithAccess & { approvals?: ApprovalsState };

export const approvalsOf = (s: WithApprovals): ApprovalsState => s.approvals ?? SEED_APPROVALS;
export const chainKey = (b: BranchId, id: string) => `${b}|${id}`;

/** The chain a branch uses: its own copy, or the church default. */
export function chainFor(s: WithApprovals, id: string, b?: BranchId): { chain: ChainDef; customised: boolean } {
  const a = approvalsOf(s);
  const own = b ? a.branch[chainKey(b, id)] : undefined;
  const fallback = a.chains.find((c) => c.id === id) ?? DEFAULT_CHAINS.find((c) => c.id === id)!;
  return { chain: own ?? fallback, customised: !!own };
}

export const positionLabel = (p: PositionRef | 'any', chain?: ChainDef) => (p === 'any' ? chain?.submitterLabel ?? 'Anyone allowed to submit' : POSITION_BY_ID[p]?.label ?? p);

/** Who holds a position in a branch. Church positions follow the church wide role. */
export function holdersOf(s: WithApprovals, p: PositionRef, b?: BranchId): string[] {
  const def = POSITION_BY_ID[p];
  if (!def) return [];
  if (def.level === 'Church') {
    return accessOf(s).users.filter((u) => u.status === 'Active' && u.assignments.some((a) => a.roleId === def.roleId && isLive(a))).map((u) => u.name);
  }
  if (!b) return [];
  const pos = positionsOf(s).find((x) => x.branchId === b && x.title === def.title);
  return pos?.holder ? [pos.holder] : [];
}

const activeBranches = (s: WithApprovals) => branchesOf(s).filter((b) => b.status === 'Active').map((b) => b.id);

/** Branches that run a chain at a level: the branch itself, or every active branch still on the church default. */
export function branchesUsing(s: WithApprovals, chainId: string, scope: 'church' | BranchId): BranchId[] {
  if (scope !== 'church') return [scope];
  return activeBranches(s).filter((b) => !approvalsOf(s).branch[chainKey(b, chainId)]);
}

/**
 * Problems that block publishing: a step nobody holds with no backup, someone approving their
 * own work, or a chain with no end.
 */
export function chainProblems(s: WithApprovals, chain: ChainDef, scope: 'church' | BranchId): string[] {
  const out: string[] = [];
  const always = chain.steps.filter((x) => !x.condition);
  if (!always.length) out.push('The chain has no end. Add at least one step that always runs.');
  chain.steps.forEach((x, i) => {
    const name = `Step ${i + 1} (${positionLabel(x.position)})`;
    if (chain.submitter !== 'any' && x.position === chain.submitter) out.push(`${name}: the ${positionLabel(chain.submitter)} would approve their own work.`);
    if (x.backup && x.backup === x.position) out.push(`${name}: the backup must be a different position.`);
    if (x.whenLate === 'backup' && !x.backup) out.push(`${name}: passes to a backup when late, but has no backup.`);
    if (x.remindHours >= x.limitHours) out.push(`${name}: the reminder must come before the time limit.`);
    if (x.condition && !(x.condition.above > 0)) out.push(`${name}: the condition needs an amount above 0.`);
    if (x.position === 'receiving-pastor') return; // checked when a transfer names the receiving branch
    const branches = POSITION_BY_ID[x.position].level === 'Church' ? [undefined] : branchesUsing(s, chain.id, scope);
    branches.forEach((b) => {
      if (holdersOf(s, x.position, b).length) return;
      const covered = x.backup && holdersOf(s, x.backup, b).length;
      if (!covered) out.push(`${name} has nobody${b ? ` in ${scopeName(b)}` : ''} and no backup.`);
    });
  });
  // The same person on both ends of a step, in a branch that uses this chain.
  if (chain.submitter !== 'any') {
    const sub = chain.submitter;
    const branches = scope === 'church' ? branchesUsing(s, chain.id, 'church') : [scope];
    branches.forEach((b) => {
      const submitters = holdersOf(s, sub, b);
      chain.steps.forEach((x, i) => {
        if (x.position === sub) return;
        const approvers = holdersOf(s, x.position, b);
        const clash = approvers.filter((p) => submitters.includes(p));
        if (clash.length && approvers.length === clash.length && !(x.backup && holdersOf(s, x.backup, b).some((p) => !clash.includes(p)))) {
          out.push(`Step ${i + 1}: ${clash[0]} is both ${positionLabel(sub)} and ${positionLabel(x.position)} in ${scopeName(b)}, so they would approve their own work.`);
        }
      });
    });
  }
  return [...new Set(out)];
}

export interface TestInput {
  chainId: string;
  branchId: BranchId;
  amount?: number;
  recipients?: number;
  submittedBy?: string;
  toBranch?: BranchId;
}

export interface PathStep {
  n: number;
  position: string;
  people: string[];
  note: string;
  skipped?: string;
  blocked?: string;
}

const money = (v: number) => `GHS ${v.toLocaleString('en-GB')}`;

/** The exact path an example takes, with names. */
export function testPath(s: WithApprovals, input: TestInput): { chain: ChainDef; customised: boolean; submitter: string[]; steps: PathStep[] } {
  const { chain, customised } = chainFor(s, input.chainId, input.branchId);
  const submitter = input.submittedBy ? [input.submittedBy] : chain.submitter === 'any' ? [] : holdersOf(s, chain.submitter, input.branchId);
  let k = 0;
  const steps: PathStep[] = chain.steps.map((x) => {
    const label = positionLabel(x.position);
    if (x.condition) {
      const value = x.condition.field === 'amount' ? input.amount ?? 0 : input.recipients ?? 0;
      if (!(value > x.condition.above)) {
        return { n: 0, position: label, people: [], note: '', skipped: `Skipped: ${x.condition.field === 'amount' ? money(value) : `${value.toLocaleString('en-GB')} recipients`} is not above ${x.condition.field === 'amount' ? money(x.condition.above) : x.condition.above.toLocaleString('en-GB')}.` };
      }
    }
    const branch = x.position === 'receiving-pastor' ? input.toBranch : input.branchId;
    const timing = `${x.rule === 'all' ? 'Everyone in the position' : 'Any one person'} within ${x.limitHours} hours, reminder after ${x.remindHours}.`;
    let people = holdersOf(s, x.position, branch).filter((p) => !submitter.includes(p));
    const own = holdersOf(s, x.position, branch).some((p) => submitter.includes(p));
    let note = timing;
    if (x.position === 'receiving-pastor' && !input.toBranch) return { n: ++k, position: label, people: [], note: '', blocked: 'Choose the receiving branch.' };
    if (!people.length && x.backup) {
      const backup = holdersOf(s, x.backup, branch).filter((p) => !submitter.includes(p));
      if (backup.length) {
        people = backup;
        note = `${own ? `${submitter[0]} sent it in, so it goes to` : 'Nobody holds the position, so it goes to'} the backup, ${positionLabel(x.backup)}. ${timing}`;
      }
    }
    if (!people.length) return { n: ++k, position: label, people: [], note: '', blocked: own ? `${submitter[0]} sent it in and cannot approve their own work. There is no backup.` : 'Nobody holds this position and there is no backup.' };
    return { n: ++k, position: label, people, note };
  });
  return { chain, customised, submitter, steps };
}

/** Read "Expense, Branch 3, GHS 2,500" into a test. */
export function parseExample(text: string, chains: ChainDef[]): Partial<TestInput> {
  const out: Partial<TestInput> = {};
  const t = text.toLowerCase();
  const b = /ahodwo|main/.test(t) ? 'ahodwo' : t.match(/branch\s*([1-8])/)?.[1];
  if (b) out.branchId = (b === 'ahodwo' ? 'ahodwo' : `branch-${b}`) as BranchId;
  const amount = t.match(/(?:ghs|gh₵|₵)\s*([\d,]+(?:\.\d+)?)/);
  if (amount) out.amount = Number(amount[1].replace(/,/g, ''));
  const recipients = t.match(/([\d,]+)\s*(?:recipients|people|members)/);
  if (recipients) out.recipients = Number(recipients[1].replace(/,/g, ''));
  const first = t.split(',')[0].trim();
  const chain = chains.find((c) => c.name.toLowerCase().startsWith(first)) ?? chains.find((c) => first && c.name.toLowerCase().includes(first));
  if (chain) out.chainId = chain.id;
  return out;
}

/**
 * The approval steps an over limit expense goes through, from the same chain the test panel shows.
 * Branch expenses use the Expense above limit chain; HQ Central expenses go to the General Overseer.
 */
export function expenseSteps(s: WithApprovals, e: { ledgerId: string; amount: number; recordedBy: string }): PathStep[] {
  if (e.ledgerId === 'hq') {
    const people = holdersOf(s, 'general-overseer').filter((p) => p !== e.recordedBy);
    return [people.length ? { n: 1, position: positionLabel('general-overseer'), people, note: '' } : { n: 1, position: positionLabel('general-overseer'), people: [], note: '', blocked: 'Nobody holds this position.' }];
  }
  return testPath(s, { chainId: 'expense', branchId: e.ledgerId as BranchId, amount: e.amount / 100, submittedBy: e.recordedBy }).steps.filter((x) => !x.skipped);
}

/** The step waiting now, or undefined when every step has approved. */
export const nextExpenseStep = (s: WithApprovals, e: { ledgerId: string; amount: number; recordedBy: string; approvals?: unknown[] }) => expenseSteps(s, e)[e.approvals?.length ?? 0];
