import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Budgets,
  INITIAL_BUDGETS,
  INITIAL_PROJECTS,
  ONLINE_PROVIDER,
  Project,
  formatReceiptNo,
  ACCOUNTS,
  Campaign,
  INITIAL_CAMPAIGNS,
  INITIAL_PLEDGES,
  INITIAL_RECEIPTS,
  INITIAL_RECONCILIATIONS,
  INITIAL_REQUISITIONS,
  Pledge,
  ReceiptSettings,
  Reconciliation,
  Requisition,
  requisitionTotal,
  ChurchMonthStatus,
  CollectionSheet,
  DEMO_NOW,
  DEMO_TODAY,
  FinanceEntry,
  INITIAL_CHURCH_MONTHS,
  INITIAL_ENTRIES,
  INITIAL_MONTHS,
  INITIAL_REPORTS,
  INITIAL_REVERSALS,
  INITIAL_SHEETS,
  INITIAL_TRANSFERS,
  IncomeCategory,
  LEDGERS,
  LedgerId,
  LevelView,
  MonthStatus,
  ReportStatus,
  ReversalRequest,
  Transfer,
  UNALLOCATED,
  WeeklyReport,
  monthLabel,
  monthOfWeek,
  transferEntries,
  weekEnded,
  weekOf,
  weeksOfMonth,
  setFinanceRules,
  approvalLimit,
} from '../data/financeData';
import { useSettings } from './SettingsContext';
import { markRecorded, PROVIDERS, toRecord } from '../giving/giving';
import { readGiving, subscribeGiving, writeGiving } from '../giving/store';
import { getSetting } from '../settings/resolver';
import { ScopeId } from '../settings/types';
import { expenseSteps, WithApprovals } from '../settings/approvals';

export interface AuditEvent {
  id: string;
  at: string;
  by: string;
  action:
    | 'Create'
    | 'Edit'
    | 'Reverse'
    | 'Reversal requested'
    | 'Reversal approved'
    | 'Reversal rejected'
    | 'Expense approved'
    | 'Expense rejected'
    | 'Sign'
    | 'Post'
    | 'Prepare'
    | 'Submit'
    | 'Forward'
    | 'Return'
    | 'Approve'
    | 'Lock'
    | 'Close month'
    | 'Transfer sent'
    | 'Transfer confirmed'
    | 'View individual giving'
    | 'Export'
    | 'Campaign created'
    | 'Pledge added'
    | 'Pledge reminder'
    | 'Pledge payment linked'
    | 'Requisition'
    | 'Reconciled'
    | 'Receipt settings'
    | 'Budget'
    | 'Project'
    | 'Online gift';
  detail: string;
  entryId?: string;
  sheetId?: string;
}

/** Statuses that freeze a week: entries in it can only be corrected by reversal. */
const LOCKING: ReportStatus[] = ['Submitted', 'Checked', 'Approved', 'Locked'];
export const DONE_STATUSES: ReportStatus[] = ['Approved', 'Locked'];

type NewEntry = Omit<FinanceEntry, 'id' | 'recordedAt' | 'status'>;
export type ReportAction = 'prepare' | 'submit' | 'forward' | 'return' | 'approve' | 'comment';
export type RequisitionAction = 'submit' | 'hod' | 'admin' | 'approve' | 'reject' | 'pay';
export interface RequisitionPayment {
  method: FinanceEntry['method'];
  network?: FinanceEntry['network'];
  reference?: string;
  payee: string;
  attachment?: FinanceEntry['attachment'];
}

interface FinanceValue {
  entries: FinanceEntry[];
  reports: WeeklyReport[];
  transfers: Transfer[];
  reversals: ReversalRequest[];
  sheets: CollectionSheet[];
  months: Record<string, MonthStatus>;
  churchMonths: Record<string, ChurchMonthStatus>;
  audit: AuditEvent[];
  /** Last level picked in the switcher, shared by every finance page. */
  level: LevelView | null;
  setLevel: (v: LevelView) => void;
  isLocked: (ledgerId: LedgerId, isoDate: string) => boolean;
  /** Expenses above the level's limit are held as "Pending approval". */
  addEntry: (entry: NewEntry) => FinanceEntry;
  addEntries: (list: NewEntry[]) => FinanceEntry[];
  /** Open week: reversed at once. Locked week: a request goes to the approver. */
  reverseEntry: (entryId: string, reason: string, by: string, replacement?: ReversalRequest['replacement']) => 'reversed' | 'requested';
  decideReversal: (id: string, approve: boolean, by: string, note?: string) => string;
  decideExpense: (entryId: string, approve: boolean, by: string) => string;
  createSheet: (sheet: Pick<CollectionSheet, 'ledgerId' | 'service' | 'date' | 'createdBy'>) => string;
  updateSheet: (id: string, patch: Partial<Pick<CollectionSheet, 'grid' | 'denominations' | 'counters' | 'status'>>) => void;
  postSheet: (id: string, by: string) => number;
  /** Returns an error message, or '' when done. */
  actOnReport: (ledgerId: LedgerId, week: number, action: ReportAction, by: string, text?: string) => string;
  updateReportNotes: (ledgerId: LedgerId, week: number, patch: Pick<WeeklyReport, 'notes' | 'attachments'>) => void;
  recordTransfer: (t: Omit<Transfer, 'id' | 'status' | 'sentAt'>) => Transfer;
  confirmTransfer: (id: string, amount: number, by: string) => void;
  closeMonth: (ledgerId: LedgerId, month: string, by: string) => string;
  advanceChurchMonth: (month: string, by: string) => string;
  logAudit: (action: AuditEvent['action'], detail: string, by: string, link?: { entryId?: string; sheetId?: string }) => void;
  campaigns: Campaign[];
  pledges: Pledge[];
  addCampaign: (c: Omit<Campaign, 'id'>, by: string) => Campaign;
  addPledge: (p: Omit<Pledge, 'id' | 'createdAt' | 'paidBefore'>) => Pledge;
  remindPledgers: (ids: string[], by: string) => number;
  linkPledgePayment: (entryId: string, pledgeId: string, by: string) => void;
  requisitions: Requisition[];
  createRequisition: (r: Omit<Requisition, 'id' | 'status' | 'raisedAt' | 'movedAt' | 'history'>, submit: boolean, skipHod: boolean) => Requisition;
  actOnRequisition: (id: string, action: RequisitionAction, by: string, opts?: { note?: string; payment?: RequisitionPayment }) => string;
  reconciliations: Record<string, Reconciliation>;
  isReconciled: (ledgerId: LedgerId, month: string) => boolean;
  saveReconciliation: (r: Reconciliation) => void;
  receipts: ReceiptSettings;
  updateReceipts: (patch: Partial<ReceiptSettings>, by: string) => void;
  budgets: Budgets;
  setBudgets: (changes: Budgets, by: string, detail: string) => void;
  projects: Project[];
  saveProject: (p: Project, by: string) => void;
  /** Simulates the provider callback: posts the gift as a Payment link entry and, if receipts are on, queues the SMS. */
  /** `method`, `reference` and `provider` come from the provider's confirmation (src/giving). */
  giveOnline: (g: { ledgerId: LedgerId; category: FinanceEntry['category']; amount: number; giverId: string; giverName: string; channel: string; pledgeId?: string; method?: 'MoMo' | 'Payment link'; reference?: string; provider?: string }) => { entry: FinanceEntry; receiptNo?: string };
}

const FinanceContext = createContext<FinanceValue | null>(null);

const nowIso = () => new Date(Math.max(Date.now(), Date.parse(DEMO_NOW))).toISOString();
const overLimit = (e: NewEntry) => e.type === 'Expense' && e.amount > approvalLimit(e.ledgerId);
const isHq = (l: LedgerId) => l === 'hq';

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<FinanceEntry[]>(INITIAL_ENTRIES);
  const [reports, setReports] = useState<WeeklyReport[]>(INITIAL_REPORTS);
  const [transfers, setTransfers] = useState<Transfer[]>(INITIAL_TRANSFERS);
  const [reversals, setReversals] = useState(INITIAL_REVERSALS);
  const [sheets, setSheets] = useState<CollectionSheet[]>(INITIAL_SHEETS);
  const [months, setMonths] = useState(INITIAL_MONTHS);
  const [churchMonths, setChurchMonths] = useState(INITIAL_CHURCH_MONTHS);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [level, setLevel] = useState<LevelView | null>(null);
  const [campaigns, setCampaigns] = useState(INITIAL_CAMPAIGNS);
  const [pledges, setPledges] = useState(INITIAL_PLEDGES);
  const [requisitions, setRequisitions] = useState(INITIAL_REQUISITIONS);
  const [reconciliations, setReconciliations] = useState(INITIAL_RECONCILIATIONS);
  const [receipts, setReceipts] = useState(INITIAL_RECEIPTS);
  const [budgets, setBudgetState] = useState(INITIAL_BUDGETS);
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const seq = useRef(0);
  // Mirrors for reading current values inside callbacks without stale closures.
  const settingsLive = useRef<WithApprovals | null>(null);
  const live = useRef({ entries, sheets, reports, reversals, transfers, months, churchMonths, requisitions, reconciliations });
  live.current = { entries, sheets, reports, reversals, transfers, months, churchMonths, requisitions, reconciliations };

  const logAudit = useCallback<FinanceValue['logAudit']>((action, detail, by, link) => {
    const id = `au-${++seq.current}`;
    const event: AuditEvent = { id, at: nowIso(), by, action, detail, ...link };
    setAudit((a) => [event, ...a]);
  }, []);

  const isLocked = useCallback<FinanceValue['isLocked']>(
    (ledgerId, isoDate) => {
      const w = weekOf(isoDate);
      if (months[`${ledgerId}|${monthOfWeek(w)}`] === 'Closed') return true;
      const r = reports.find((x) => x.ledgerId === ledgerId && x.week === w);
      // Weeks before the sample range count as closed.
      return r ? LOCKING.includes(r.status) : w < 41;
    },
    [reports, months],
  );

  // An expense paid from an approved requisition has already been through its approval chain.
  const build = useCallback((e: NewEntry): FinanceEntry => ({ ...e, id: `fe-new-${++seq.current}`, status: overLimit(e) && !e.requisitionId ? 'Pending approval' : 'Posted', recordedAt: nowIso() }), []);

  const addEntries = useCallback<FinanceValue['addEntries']>(
    (list) => {
      // Built outside the updater so StrictMode's double call can't mint two ids.
      const created = list.map(build);
      setEntries((all) => [...created, ...all]);
      const paid = created.filter((c) => c.requisitionId);
      if (paid.length) {
        const at = nowIso();
        setRequisitions((all) =>
          all.map((r) => {
            const c = paid.find((x) => x.requisitionId === r.id);
            return c ? { ...r, status: 'Paid', movedAt: at, expenseEntryId: c.id, history: [...r.history, { at, by: c.recordedBy, action: 'Paid' }] } : r;
          }),
        );
      }
      created.forEach((c) => logAudit('Create', `${c.type} ${c.category} ${c.reference ? `· ${c.reference}` : ''}`.trim(), c.recordedBy, { entryId: c.id, sheetId: c.sheetId }));
      return created;
    },
    [build, logAudit],
  );
  const addEntry = useCallback<FinanceValue['addEntry']>((e) => addEntries([e])[0], [addEntries]);

  const reverseEntry = useCallback<FinanceValue['reverseEntry']>(
    (entryId, reason, by, replacement) => {
      const entry = live.current.entries.find((e) => e.id === entryId);
      if (!entry) return 'requested';
      if (isLocked(entry.ledgerId, entry.date)) {
        const req: ReversalRequest = { id: `rv-${++seq.current}`, entryId, ledgerId: entry.ledgerId, reason, requestedBy: by, requestedAt: nowIso(), status: 'Pending', replacement };
        setReversals((r) => [req, ...r]);
        logAudit('Reversal requested', reason, by, { entryId });
        return 'requested';
      }
      setEntries((all) => all.map((e) => (e.id === entryId ? { ...e, status: 'Reversed' } : e)));
      logAudit('Reverse', reason, by, { entryId });
      if (replacement) addEntries([{ ...stripEntry(entry), amount: replacement.amount, category: replacement.category, date: DEMO_TODAY, note: `Replaces a reversed entry: ${reason}`, recordedBy: by }]);
      return 'reversed';
    },
    [isLocked, logAudit, addEntries],
  );

  const decideReversal = useCallback<FinanceValue['decideReversal']>(
    (id, approve, by, note) => {
      const req = live.current.reversals.find((r) => r.id === id);
      const entry = req && live.current.entries.find((e) => e.id === req.entryId);
      if (!req || !entry || req.status !== 'Pending') return 'Request not found';
      if (req.requestedBy === by) return 'You cannot approve your own request';
      const at = nowIso();
      if (!approve) {
        setReversals((all) => all.map((r) => (r.id === id ? { ...r, status: 'Rejected', decidedBy: by, decidedAt: at, decisionNote: note } : r)));
        logAudit('Reversal rejected', note ?? req.reason, by, { entryId: entry.id });
        return '';
      }
      // The locked week keeps its figures; the reversal (and any replacement) posts in the current open week.
      const reversal = build({ ...stripEntry(entry), amount: -entry.amount, date: DEMO_TODAY, reversalOf: entry.id, note: `Reversal: ${req.reason}`, recordedBy: by });
      reversal.status = 'Posted';
      const replacement = req.replacement ? build({ ...stripEntry(entry), amount: req.replacement.amount, category: req.replacement.category, date: DEMO_TODAY, note: `Replaces reversed entry: ${req.reason}`, recordedBy: by }) : null;
      setEntries((all) => [...(replacement ? [replacement] : []), reversal, ...all.map((e) => (e.id === entry.id ? { ...e, reversedBy: reversal.id } : e))]);
      setReversals((all) => all.map((r) => (r.id === id ? { ...r, status: 'Approved', decidedBy: by, decidedAt: at, decisionNote: note, reversalEntryId: reversal.id, replacementEntryId: replacement?.id } : r)));
      logAudit('Reversal approved', req.reason, by, { entryId: entry.id });
      logAudit('Create', `Reversal of ${entry.category}`, by, { entryId: reversal.id });
      return '';
    },
    [build, logAudit],
  );

  const decideExpense = useCallback<FinanceValue['decideExpense']>(
    (entryId, approve, by) => {
      const e = live.current.entries.find((x) => x.id === entryId);
      if (!e || e.status !== 'Pending approval') return 'Not waiting for approval';
      if (e.recordedBy === by) return 'You cannot approve an expense you recorded';
      // Each step of the Expense above limit chain approves in turn (Settings > Approvals).
      const steps = expenseSteps(settingsLive.current!, e);
      const done = e.approvals ?? [];
      const step = steps[done.length];
      if (!step) return 'Already fully approved';
      if (step.blocked) return step.blocked;
      if (!step.people.includes(by)) return `Waiting for ${step.position}: ${step.people.join(' or ')}`;
      const approvals = approve ? [...done, { position: step.position, by, at: nowIso() }] : done;
      const last = approvals.length === steps.length;
      setEntries((all) => all.map((x) => (x.id === entryId ? { ...x, approvals, status: !approve ? 'Rejected' : last ? 'Posted' : 'Pending approval' } : x)));
      logAudit(!approve ? 'Expense rejected' : last ? 'Expense approved' : 'Approve', last || !approve ? `${e.payee ?? e.category}` : `${step.position} step · ${e.payee ?? e.category}`, by, { entryId });
      return '';
    },
    [logAudit],
  );

  const createSheet = useCallback<FinanceValue['createSheet']>((s) => {
    const id = `cs-new-${++seq.current}`;
    const sheet: CollectionSheet = { ...s, id, status: 'Counting', grid: {}, counters: [null, null] };
    setSheets((all) => [sheet, ...all]);
    return id;
  }, []);

  const updateSheet = useCallback<FinanceValue['updateSheet']>((id, patch) => {
    setSheets((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const postSheet = useCallback<FinanceValue['postSheet']>(
    (id, by) => {
      const sheet = live.current.sheets.find((s) => s.id === id);
      if (!sheet || sheet.status !== 'Signed') return 0;
      const list: NewEntry[] = [];
      Object.keys(sheet.grid).filter((r) => r !== UNALLOCATED).forEach((row) =>
        Object.keys(sheet.grid[row] ?? {}).forEach((m) => {
          const amount = sheet.grid[row]?.[m] ?? 0;
          if (amount > 0)
            list.push({ ledgerId: sheet.ledgerId, type: 'Income', date: sheet.date, category: row as IncomeCategory, method: m, amount, service: sheet.service, source: 'Collection sheet', sheetId: id, recordedBy: by });
        }),
      );
      addEntries(list);
      const at = nowIso();
      setSheets((all) => all.map((s) => (s.id === id ? { ...s, status: 'Posted', postedBy: by, postedAt: at } : s)));
      logAudit('Post', `${sheet.service} · ${list.length} entries`, by, { sheetId: id });
      return list.length;
    },
    [addEntries, logAudit],
  );

  const actOnReport = useCallback<FinanceValue['actOnReport']>(
    (ledgerId, week, action, by, text) => {
      const r = live.current.reports.find((x) => x.ledgerId === ledgerId && x.week === week);
      if (!r) return 'Report not found';
      const at = nowIso();
      const hq = isHq(ledgerId);
      let patch: Partial<WeeklyReport> | null = null;
      let audited: AuditEvent['action'] = 'Submit';
      switch (action) {
        case 'prepare':
          if (!hq || (r.status !== 'Draft' && r.status !== 'Returned')) return 'Only an open HQ Central week can be prepared';
          patch = { preparedBy: by };
          audited = 'Prepare';
          break;
        case 'submit':
          if (r.status !== 'Draft' && r.status !== 'Returned') return 'Already submitted';
          if (!weekEnded(week)) return 'This week is still running';
          patch = { status: 'Submitted', submittedBy: by, submittedAt: at, comment: undefined };
          audited = 'Submit';
          break;
        case 'forward':
          if (hq || r.status !== 'Submitted') return 'Only submitted branch reports can be forwarded';
          patch = { status: 'Checked', checkedBy: by, checkedAt: at };
          audited = 'Forward';
          break;
        case 'return':
          if (!['Submitted', 'Checked'].includes(r.status)) return 'Nothing to return';
          if (!text?.trim()) return 'Add a comment saying what to fix';
          patch = { status: 'Returned', comment: text.trim(), comments: [...r.comments, { by, at, text: text.trim() }], ...(r.status === 'Submitted' && !hq ? { checkedBy: by } : {}) };
          audited = 'Return';
          break;
        case 'approve':
          if (hq ? r.status !== 'Submitted' : r.status !== 'Checked') return hq ? 'Waiting for the Church Treasurer to submit' : 'Waiting for the Head of Admin to check';
          if (r.submittedBy === by) return 'A treasurer cannot approve their own submission';
          patch = { status: 'Locked', approvedBy: by, approvedAt: at };
          audited = 'Approve';
          break;
        case 'comment':
          if (!text?.trim()) return 'Write a comment first';
          patch = { comments: [...r.comments, { by, at, text: text.trim() }] };
          break;
      }
      setReports((all) => all.map((x) => (x.ledgerId === ledgerId && x.week === week ? { ...x, ...patch } : x)));
      if (action !== 'comment') logAudit(audited, `${LEDGERS.find((l) => l.id === ledgerId)?.name} · Week ${week}${text ? ` · ${text}` : ''}`, by);
      return '';
    },
    [logAudit],
  );

  const updateReportNotes = useCallback<FinanceValue['updateReportNotes']>((ledgerId, week, patch) => {
    setReports((all) => all.map((x) => (x.ledgerId === ledgerId && x.week === week ? { ...x, ...patch } : x)));
  }, []);

  const recordTransfer = useCallback<FinanceValue['recordTransfer']>(
    (t) => {
      const transfer: Transfer = { ...t, id: `tr-new-${++seq.current}`, status: 'Pending', sentAt: nowIso() };
      setTransfers((all) => [transfer, ...all]);
      setEntries((all) => [...transferEntries(transfer), ...all]);
      logAudit('Transfer sent', `${transfer.type} · ${transfer.reference}`, t.sentBy);
      return transfer;
    },
    [logAudit],
  );

  const confirmTransfer = useCallback<FinanceValue['confirmTransfer']>(
    (id, amount, by) => {
      const t = live.current.transfers.find((x) => x.id === id);
      if (!t || t.status === 'Confirmed') return;
      const done: Transfer = { ...t, status: 'Confirmed', confirmedAmount: amount, confirmedAt: nowIso(), confirmedBy: by };
      setTransfers((all) => all.map((x) => (x.id === id ? done : x)));
      // Only the receiving side's entry is new; the sender's was posted when it was sent.
      const incoming = transferEntries(done).filter((e) => e.direction === 'in');
      setEntries((all) => [...incoming, ...all]);
      logAudit('Transfer confirmed', `${t.type} · ${t.reference}`, by);
    },
    [logAudit],
  );

  const closeMonth = useCallback<FinanceValue['closeMonth']>(
    (ledgerId, month, by) => {
      const weeks = weeksOfMonth(month);
      if (!weekEnded(weeks[weeks.length - 1])) return `${monthLabel(month)} has not ended yet`;
      const unreconciled = ACCOUNTS.filter((a) => a.ledgerId === ledgerId && live.current.reconciliations[`${a.id}|${month}`]?.status !== 'Reconciled');
      if (unreconciled.length) return `Reconcile ${unreconciled.map((a) => a.kind).join(', ')} first`;
      const open = weeks.filter((w) => !DONE_STATUSES.includes(live.current.reports.find((r) => r.ledgerId === ledgerId && r.week === w)?.status ?? 'Draft'));
      if (open.length) return `Weeks ${open.join(', ')} are not approved yet`;
      setMonths((m) => ({ ...m, [`${ledgerId}|${month}`]: 'Closed' }));
      logAudit('Close month', `${LEDGERS.find((l) => l.id === ledgerId)?.name} · ${monthLabel(month)}`, by);
      return '';
    },
    [logAudit],
  );

  const advanceChurchMonth = useCallback<FinanceValue['advanceChurchMonth']>(
    (month, by) => {
      const status = live.current.churchMonths[month];
      if (status === 'Open') {
        const open = LEDGERS.filter((l) => live.current.months[`${l.id}|${month}`] !== 'Closed');
        if (open.length) return `Close ${open.map((l) => l.name).join(', ')} first`;
        setChurchMonths((c) => ({ ...c, [month]: 'Awaiting GO' }));
        logAudit('Close month', `Church consolidation · ${monthLabel(month)} sent to the General Overseer`, by);
      } else if (status === 'Awaiting GO') {
        setChurchMonths((c) => ({ ...c, [month]: 'Closed' }));
        logAudit('Approve', `Church month ${monthLabel(month)} approved and sent to the GEM accountant`, by);
      }
      return '';
    },
    [logAudit],
  );

  const addCampaign = useCallback<FinanceValue['addCampaign']>(
    (c, by) => {
      const camp = { ...c, id: `camp-new-${++seq.current}` };
      setCampaigns((all) => [...all, camp]);
      logAudit('Campaign created', c.name, by);
      return camp;
    },
    [logAudit],
  );
  const addPledge = useCallback<FinanceValue['addPledge']>(
    (p) => {
      const pledge: Pledge = { ...p, id: `pl-new-${++seq.current}`, paidBefore: 0, createdAt: nowIso() };
      setPledges((all) => [...all, pledge]);
      logAudit('Pledge added', `${p.personName} · ${p.amount / 100}`, p.createdBy);
      return pledge;
    },
    [logAudit],
  );
  const remindPledgers = useCallback<FinanceValue['remindPledgers']>(
    (ids, by) => {
      const at = nowIso();
      setPledges((all) => all.map((p) => (ids.includes(p.id) ? { ...p, lastReminder: at } : p)));
      logAudit('Pledge reminder', `${ids.length} SMS reminder${ids.length === 1 ? '' : 's'} queued`, by);
      return ids.length;
    },
    [logAudit],
  );
  const linkPledgePayment = useCallback<FinanceValue['linkPledgePayment']>(
    (entryId, pledgeId, by) => {
      setEntries((all) => all.map((e) => (e.id === entryId ? { ...e, pledgeId } : e)));
      logAudit('Pledge payment linked', pledgeId, by, { entryId });
    },
    [logAudit],
  );

  const createRequisition = useCallback<FinanceValue['createRequisition']>(
    (r, submit, skipHod) => {
      const at = nowIso();
      const next = Math.max(0, ...live.current.requisitions.map((x) => Number(x.id.slice(3)) || 0)) + 1;
      const id = `RQ-${String(next).padStart(4, '0')}`;
      const status = !submit ? 'Draft' : skipHod ? 'With Admin' : 'With HOD';
      const history: Requisition['history'] = [{ at, by: r.raisedBy, action: 'Raised' }, ...(submit && skipHod ? [{ at, by: r.raisedBy, action: 'HOD approved', note: 'Raised by the head of department' }] : [])];
      const req: Requisition = { ...r, id, status, raisedAt: at, movedAt: at, history };
      setRequisitions((all) => [req, ...all]);
      logAudit('Requisition', `${id} raised · ${r.department}`, r.raisedBy);
      return req;
    },
    [logAudit],
  );

  const actOnRequisition = useCallback<FinanceValue['actOnRequisition']>(
    (id, action, by, opts) => {
      const r = live.current.requisitions.find((x) => x.id === id);
      if (!r) return 'Requisition not found';
      const at = nowIso();
      const need: Record<RequisitionAction, Requisition['status'][]> = {
        submit: ['Draft'],
        hod: ['With HOD'],
        admin: ['With Admin'],
        approve: ['Awaiting approval'],
        reject: ['Draft', 'With HOD', 'With Admin', 'Awaiting approval'],
        pay: ['Approved'],
      };
      if (!need[action].includes(r.status)) return `Not possible while ${r.status.toLowerCase()}`;
      if (action === 'reject' && !opts?.note?.trim()) return 'Say why it is rejected';
      if (action === 'approve' && r.raisedBy === by) return 'You cannot approve your own requisition';
      if (action === 'pay') {
        const pay = opts?.payment;
        if (!pay?.payee.trim()) return 'Enter who was paid';
        if (pay.method !== 'Cash' && !pay.reference?.trim()) return 'Enter the payment reference';
        // The expense entry marks the requisition as paid (see addEntries).
        addEntries([
          { ledgerId: r.ledgerId, type: 'Expense', date: DEMO_TODAY, category: r.category, method: pay.method, network: pay.network, amount: requisitionTotal(r), payee: pay.payee.trim(), department: r.department, description: r.purpose, reference: pay.reference?.trim() || undefined, attachment: pay.attachment, requisitionId: r.id, source: 'Manual', recordedBy: by },
        ]);
        logAudit('Requisition', `${id} paid`, by);
        return '';
      }
      const next: Record<Exclude<RequisitionAction, 'pay'>, Requisition['status']> = { submit: 'With HOD', hod: 'With Admin', admin: 'Awaiting approval', approve: 'Approved', reject: 'Rejected' };
      const label: Record<Exclude<RequisitionAction, 'pay'>, string> = { submit: 'Submitted', hod: 'HOD approved', admin: 'Admin reviewed', approve: 'Approved', reject: 'Rejected' };
      setRequisitions((all) => all.map((x) => (x.id === id ? { ...x, status: next[action], movedAt: at, history: [...x.history, { at, by, action: label[action], note: opts?.note?.trim() || undefined }] } : x)));
      logAudit('Requisition', `${id} ${label[action].toLowerCase()}`, by);
      return '';
    },
    [addEntries, logAudit],
  );

  const isReconciled = useCallback<FinanceValue['isReconciled']>(
    (ledgerId, month) => ACCOUNTS.filter((a) => a.ledgerId === ledgerId).every((a) => reconciliations[`${a.id}|${month}`]?.status === 'Reconciled'),
    [reconciliations],
  );
  const saveReconciliation = useCallback<FinanceValue['saveReconciliation']>(
    (r) => {
      setReconciliations((all) => ({ ...all, [`${r.accountId}|${r.month}`]: r }));
      logAudit('Reconciled', `${ACCOUNTS.find((a) => a.id === r.accountId)?.kind} · ${monthLabel(r.month)}`, r.by ?? '');
    },
    [logAudit],
  );
  const updateReceipts = useCallback<FinanceValue['updateReceipts']>(
    (patch, by) => {
      setReceipts((cur) => ({ ...cur, ...patch }));
      logAudit('Receipt settings', Object.keys(patch).join(', '), by);
    },
    [logAudit],
  );

  const setBudgets = useCallback<FinanceValue['setBudgets']>(
    (changes, by, detail) => {
      setBudgetState((cur) => ({ ...cur, ...changes }));
      logAudit('Budget', detail, by);
    },
    [logAudit],
  );
  const saveProject = useCallback<FinanceValue['saveProject']>(
    (p, by) => {
      setProjects((all) => (all.some((x) => x.id === p.id) ? all.map((x) => (x.id === p.id ? p : x)) : [...all, p]));
      logAudit('Project', `${p.name} · ${p.status}`, by);
    },
    [logAudit],
  );
  const giveOnline = useCallback<FinanceValue['giveOnline']>(
    (g) => {
      const provider = g.provider ?? ONLINE_PROVIDER.name;
      const reference = g.reference ?? `${provider.slice(0, 3).toUpperCase()}${Date.now().toString().slice(-9)}`;
      const [entry] = addEntries([
        { ledgerId: g.ledgerId, type: 'Income', date: DEMO_TODAY, category: g.category, method: g.method ?? 'Payment link', amount: g.amount, giverId: g.giverId, giverName: g.giverName, pledgeId: g.pledgeId, reference, note: g.channel, source: 'Online', recordedBy: `${provider} (online giving)` },
      ]);
      logAudit('Online gift', `${g.giverName} · ${g.channel}`, `${provider} (online giving)`, { entryId: entry.id });
      if (!receipts.enabled[g.ledgerId]) return { entry };
      const receiptNo = formatReceiptNo(receipts.numberFormat, g.ledgerId, receipts.nextNumber);
      setReceipts((r) => ({ ...r, nextNumber: r.nextNumber + 1 }));
      return { entry, receiptNo };
    },
    [addEntries, logAudit, receipts],
  );

  // Online gifts go into the ledger only once the provider confirms them, and only once each.
  const giveOnlineLive = useRef(giveOnline);
  giveOnlineLive.current = giveOnline;
  useEffect(() => {
    const record = () => {
      const due = toRecord(readGiving().payments);
      if (!due.length) return;
      let payments = readGiving().payments;
      for (const p of due) {
        const provider = PROVIDERS[p.provider].name;
        const paidWith = p.kind === 'momo' ? `${p.network} MoMo ${p.phoneMasked}` : 'Card';
        const { entry, receiptNo } = giveOnlineLive.current({ ledgerId: p.ledgerId, category: p.category, amount: p.amount, giverId: p.giverId, giverName: p.giverName, pledgeId: p.pledgeId, channel: `Online · ${provider} · ${paidWith}${p.testMode ? ' · test' : ''}`, method: p.kind === 'momo' ? 'MoMo' : 'Payment link', reference: p.providerRef ?? p.reference, provider });
        payments = markRecorded(payments, p.id, entry.id, receiptNo);
      }
      writeGiving({ payments });
    };
    record();
    return subscribeGiving(record);
  }, []);

  // Settings > Finance rules, copied where the shared finance helpers read them. Done during
  // render so children see the new values in the same pass; the key makes consumers re-render.
  const { state: settingsState } = useSettings();
  settingsLive.current = settingsState;
  const rules = {
    reportDueDay: Object.fromEntries(['church', ...LEDGERS.map((l) => l.id)].map((id) => [id, String(getSetting(settingsState, 'finance.reportDeadline', id === 'church' ? 'church' : (id as ScopeId)).value)])),
    remittancePct: Number(getSetting(settingsState, 'finance.remittancePct', 'church').value),
    remittanceDay: Number(getSetting(settingsState, 'finance.remittanceDay', 'church').value),
    transferFlagDays: Number(getSetting(settingsState, 'finance.transferFlagDays', 'church').value),
    // Settings hold limits in GHS; entries are in pesewas.
    limits: {
      church: Number(getSetting(settingsState, 'finance.branchLimit', 'church').value) * 100,
      hq: Number(getSetting(settingsState, 'finance.hqLimit', 'hq').value) * 100,
      ...Object.fromEntries(LEDGERS.filter((l) => l.id !== 'hq').map((l) => [l.id, Number(getSetting(settingsState, 'finance.branchLimit', l.id as ScopeId).value) * 100])),
    },
  };
  setFinanceRules(rules);
  const rulesKey = JSON.stringify(rules);

  const value = useMemo(
    () => ({
      rulesKey,
      entries, reports, transfers, reversals, sheets, months, churchMonths, audit, level, setLevel, isLocked, addEntry, addEntries, reverseEntry, decideReversal, decideExpense,
      createSheet, updateSheet, postSheet, actOnReport, updateReportNotes, recordTransfer, confirmTransfer, closeMonth, advanceChurchMonth, logAudit,
      campaigns, pledges, addCampaign, addPledge, remindPledgers, linkPledgePayment, requisitions, createRequisition, actOnRequisition,
      reconciliations, isReconciled, saveReconciliation, receipts, updateReceipts, budgets, setBudgets, projects, saveProject, giveOnline,
    }),
    [
      rulesKey,
      entries, reports, transfers, reversals, sheets, months, churchMonths, audit, level, isLocked, addEntry, addEntries, reverseEntry, decideReversal, decideExpense,
      createSheet, updateSheet, postSheet, actOnReport, updateReportNotes, recordTransfer, confirmTransfer, closeMonth, advanceChurchMonth, logAudit,
      campaigns, pledges, addCampaign, addPledge, remindPledgers, linkPledgePayment, requisitions, createRequisition, actOnRequisition,
      reconciliations, isReconciled, saveReconciliation, receipts, updateReceipts, budgets, setBudgets, projects, saveProject, giveOnline,
    ],
  );
  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

/** Copy of an entry's posting fields, for building reversals and replacements. */
function stripEntry(e: FinanceEntry): NewEntry {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, recordedAt, status, reversedBy, reversalOf, ...rest } = e;
  return { ...rest, attachment: undefined, sheetId: undefined, source: 'Manual' };
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
