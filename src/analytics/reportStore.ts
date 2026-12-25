import { useCallback, useSyncExternalStore } from 'react';
import { ChainDef, holdersOf, PositionRef, positionLabel, WithApprovals } from '../settings/approvals';
import { BranchId } from '../settings/types';
import { ReportDoc } from './reports';

/**
 * Submitted reports and meeting actions. A submitted report is a snapshot of the document as it
 * was, so later corrections to the records never change it. Kept in this browser for the
 * prototype, shared by every person who signs in here, so one person can submit and another approve.
 * SERVER: store snapshots and decisions in the reports API, write them to the audit log, and check
 * on the server that the person deciding holds the step's position.
 */

export interface StepState {
  position: PositionRef;
  label: string;
  decision?: 'Approved' | 'Returned';
  by?: string;
  at?: string;
  note?: string;
}

export type SubmissionStatus = 'Submitted' | 'Returned' | 'Final' | 'Superseded';

export interface Submission {
  id: string;
  reportId: string;
  title: string;
  branchId: BranchId;
  from: string;
  to: string;
  version: number;
  status: SubmissionStatus;
  doc: ReportDoc;
  comment: string;
  chainId: string;
  submittedBy: string;
  submittedAt: string;
  steps: StepState[];
  /** Version 2 and later: what changed, in the submitter's words, and the figures that moved. */
  correction?: { note: string; changes: string[]; replaces: string };
  finalAt?: string;
}

export interface MeetingAction {
  id: string;
  text: string;
  owner: string;
  due: string;
  reportId: string;
  reportTitle: string;
  period: string;
  createdBy: string;
  createdAt: string;
  done: boolean;
}

export interface ReportStore {
  submissions: Submission[];
  actions: MeetingAction[];
}

export const EMPTY_STORE: ReportStore = { submissions: [], actions: [] };

let seq = 0;
const uid = (p: string, now: string) => `${p}-${now.replace(/\D/g, '').slice(0, 14)}-${(++seq).toString(36)}`;

/** Same report, branch and period: the versions of one report. */
export const sameReport = (a: Pick<Submission, 'reportId' | 'branchId' | 'from' | 'to'>, b: Pick<Submission, 'reportId' | 'branchId' | 'from' | 'to'>) => a.reportId === b.reportId && a.branchId === b.branchId && a.from === b.from && a.to === b.to;

export const keyOfDoc = (doc: ReportDoc) => ({ reportId: doc.def.id, branchId: doc.branches[0], from: doc.period.from, to: doc.period.to });

export const versionsOf = (s: ReportStore, key: Pick<Submission, 'reportId' | 'branchId' | 'from' | 'to'>) => s.submissions.filter((x) => sameReport(x, key)).sort((a, b) => b.version - a.version || b.submittedAt.localeCompare(a.submittedAt));

export const finalOf = (s: ReportStore, key: Pick<Submission, 'reportId' | 'branchId' | 'from' | 'to'>) => versionsOf(s, key).find((x) => x.status === 'Final');
export const openOf = (s: ReportStore, key: Pick<Submission, 'reportId' | 'branchId' | 'from' | 'to'>) => versionsOf(s, key).find((x) => x.status === 'Submitted' || x.status === 'Returned');

/** The step waiting for a decision, if any. */
export const currentStep = (sub: Submission) => (sub.status === 'Submitted' ? sub.steps.findIndex((x) => !x.decision) : -1);

/** Figures whose value differs between two versions, e.g. "Members: 940 members → 942 members". */
export function figureChanges(before: ReportDoc, after: ReportDoc): string[] {
  return after.figures
    .map((f) => {
      const old = before.figures.find((x) => x.key === f.key);
      return old && old.display !== f.display ? `${f.def.name}: ${old.display} → ${f.display}` : null;
    })
    .filter((x): x is string => !!x);
}

/** Who may decide the current step: holders of the step's position for the branch, never the submitter. */
export function mayDecide(settings: WithApprovals, sub: Submission, name: string): boolean {
  const k = currentStep(sub);
  if (k < 0) return false;
  return name !== sub.submittedBy && holdersOf(settings, sub.steps[k].position, sub.branchId).includes(name);
}

export function holdersText(settings: WithApprovals, sub: Submission): string {
  const k = currentStep(sub);
  if (k < 0) return '';
  const who = holdersOf(settings, sub.steps[k].position, sub.branchId);
  return `${sub.steps[k].label}${who.length ? ` (${who.join(', ')})` : ', nobody holds this position'}`;
}

/** From the 1st to the last day of the same month. */
export const wholeMonth = (from: string, to: string) => {
  const end = new Date(`${to}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return from.slice(8) === '01' && from.slice(0, 7) === to.slice(0, 7) && end.getUTCDate() === 1;
};

export type Result = { ok: true; store: ReportStore; id: string } | { ok: false; error: string };

/**
 * Sends a report into its approval chain. The document is copied as it is now: that copy is what
 * approvers see and what becomes final. A report that is already final needs a correction note.
 */
export function submit(store: ReportStore, args: { doc: ReportDoc; chain: ChainDef; by: string; now: string; comment?: string; correctionNote?: string }): Result {
  const { doc, chain, by, now } = args;
  if (!doc.def.chain) return { ok: false, error: 'This report is not submitted for approval.' };
  if (doc.branches.length !== 1) return { ok: false, error: 'Choose one branch in the filters: a branch report is submitted for one branch.' };
  if (doc.def.frequency === 'Monthly' && !wholeMonth(doc.period.from, doc.period.to)) return { ok: false, error: 'A monthly report is sent for one whole month. Choose Last month, or a custom period from the 1st to the last day of a month.' };
  const key = keyOfDoc(doc);
  const open = openOf(store, key);
  if (open?.status === 'Submitted') return { ok: false, error: `Version ${open.version} is already waiting for approval.` };
  const final = finalOf(store, key);
  const note = args.correctionNote?.trim();
  if (final && !note) return { ok: false, error: `Version ${final.version} is final. Say what changed to send a correction.` };
  const steps: StepState[] = chain.steps.filter((x) => !x.condition).map((x) => ({ position: x.position, label: positionLabel(x.position) }));
  if (!steps.length) return { ok: false, error: 'The approval chain has no steps. Add one in Settings > Approvals.' };
  // A returned version is sent again under the same number; anything else takes the next number.
  const version = open?.status === 'Returned' ? open.version : (versionsOf(store, key)[0]?.version ?? 0) + 1;
  const id = uid('rs', now);
  const snapshot: ReportDoc = JSON.parse(JSON.stringify({ ...doc, status: 'Draft', version }));
  const sub: Submission = {
    id,
    ...key,
    title: doc.def.title,
    version,
    status: 'Submitted',
    doc: snapshot,
    comment: args.comment ?? '',
    chainId: chain.id,
    submittedBy: by,
    submittedAt: now,
    steps,
    correction: final && note ? { note, changes: figureChanges(final.doc, snapshot), replaces: final.id } : open?.correction,
  };
  // The returned copy is replaced by the new one.
  const rest = store.submissions.filter((x) => !(open?.status === 'Returned' && x.id === open.id));
  return { ok: true, id, store: { ...store, submissions: [sub, ...rest] } };
}

/** Approves or returns the current step. The last approval makes the snapshot final. */
export function decide(store: ReportStore, args: { id: string; decision: 'Approved' | 'Returned'; by: string; now: string; note?: string; settings: WithApprovals }): Result {
  const sub = store.submissions.find((x) => x.id === args.id);
  if (!sub) return { ok: false, error: 'This submission no longer exists.' };
  const k = currentStep(sub);
  if (k < 0) return { ok: false, error: 'Nothing is waiting for a decision.' };
  if (!mayDecide(args.settings, sub, args.by)) return { ok: false, error: `Only the ${sub.steps[k].label} may decide this step, and never the person who submitted it.` };
  if (args.decision === 'Returned' && !args.note?.trim()) return { ok: false, error: 'Say what needs changing when you return a report.' };
  const steps = sub.steps.map((x, i) => (i === k ? { ...x, decision: args.decision, by: args.by, at: args.now, note: args.note?.trim() || undefined } : x));
  const last = k === steps.length - 1;
  const final = args.decision === 'Approved' && last;
  const next: Submission = { ...sub, steps, status: args.decision === 'Returned' ? 'Returned' : final ? 'Final' : 'Submitted', finalAt: final ? args.now : undefined, doc: final ? { ...sub.doc, status: 'Final' } : sub.doc };
  const submissions = store.submissions.map((x) => (x.id === sub.id ? next : final && x.status === 'Final' && sameReport(x, sub) ? { ...x, status: 'Superseded' as const } : x));
  return { ok: true, id: sub.id, store: { ...store, submissions } };
}

export function addAction(store: ReportStore, a: Omit<MeetingAction, 'id' | 'done'>): Result {
  if (!a.text.trim()) return { ok: false, error: 'Write down what was decided.' };
  if (!a.owner.trim()) return { ok: false, error: 'Choose who will do it.' };
  if (!a.due) return { ok: false, error: 'Choose a date.' };
  const id = uid('ma', a.createdAt);
  return { ok: true, id, store: { ...store, actions: [{ ...a, text: a.text.trim(), id, done: false }, ...store.actions] } };
}

export const toggleAction = (store: ReportStore, id: string): ReportStore => ({ ...store, actions: store.actions.map((a) => (a.id === id ? { ...a, done: !a.done } : a)) });

/* ---------------- persistence ---------------- */

const KEY = 'gf_report_store';
let cache: ReportStore | null = null;
const listeners = new Set<() => void>();

export function readStore(): ReportStore {
  if (cache) return cache;
  let s = EMPTY_STORE;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) s = { ...EMPTY_STORE, ...JSON.parse(raw) };
  } catch {
    // Private windows and blocked storage: start empty.
  }
  cache = s;
  return s;
}

export function writeStore(next: ReportStore) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Kept for this visit.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
};

export function useReportStore() {
  const store = useSyncExternalStore(subscribe, readStore, () => EMPTY_STORE);
  const apply = useCallback((r: Result): string | null => {
    if (!r.ok) return r.error;
    writeStore(r.store);
    return null;
  }, []);
  return { store, apply, set: writeStore };
}
