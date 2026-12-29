/**
 * Finance sample data. Money is held in whole pesewas (GHS x 100) so sums never drift;
 * format with fmtGhs at the edge. Dates are Africa/Accra (UTC+0, no DST).
 */

/* ---------------- ledgers ---------------- */

export type LedgerId = 'hq' | 'ahodwo' | `branch-${number}`;
export type LevelView = 'church' | LedgerId;

export interface Ledger {
  id: LedgerId;
  name: string;
  short: string;
  kind: 'hq' | 'branch';
  treasurer: string;
}

export const LEDGERS: Ledger[] = [
  { id: 'hq', name: 'HQ Central', short: 'HQ', kind: 'hq', treasurer: 'Mr. Kwame Adjei' },
  { id: 'ahodwo', name: 'Ahodwo (Main)', short: 'AH', kind: 'branch', treasurer: 'Mr. Kofi Owusu' },
  { id: 'branch-1', name: 'Branch 1', short: 'B1', kind: 'branch', treasurer: 'Mrs. Gifty Amponsah' },
  { id: 'branch-2', name: 'Branch 2', short: 'B2', kind: 'branch', treasurer: 'Mr. Emmanuel Kusi' },
  { id: 'branch-3', name: 'Branch 3', short: 'B3', kind: 'branch', treasurer: 'Mrs. Akosua Frimpong' },
  { id: 'branch-4', name: 'Branch 4', short: 'B4', kind: 'branch', treasurer: 'Mr. Richard Tetteh' },
  { id: 'branch-5', name: 'Branch 5', short: 'B5', kind: 'branch', treasurer: 'Mrs. Linda Nyarko' },
  { id: 'branch-6', name: 'Branch 6', short: 'B6', kind: 'branch', treasurer: 'Mr. Isaac Boakye' },
  { id: 'branch-7', name: 'Branch 7', short: 'B7', kind: 'branch', treasurer: 'Mrs. Comfort Ansah' },
  { id: 'branch-8', name: 'Branch 8', short: 'B8', kind: 'branch', treasurer: 'Mr. Daniel Appiah' },
];
export const BRANCH_LEDGERS = LEDGERS.filter((l) => l.kind === 'branch');
export const ledgerName = (id: LedgerId) => LEDGERS.find((l) => l.id === id)!.name;

/* ---------------- categories and methods ---------------- */

export const INCOME_CATEGORIES = [
  'General offerings',
  'Tithes',
  'Thanksgiving',
  'Missions/outreaches/crusades',
  'Pledges',
  'Welfare income',
  'Sundry income',
] as const;
/** Offered categories come from Settings > Finance; posted entries keep the name they were given. */
export type IncomeCategory = string;

export const EXPENSE_CATEGORIES = [
  'Administrative and general',
  'Hostess and hosting',
  'Employee and visiting pastor emoluments',
  'Missions/outreaches/crusades',
  'Training and development',
  'Departmental expenses',
  'Church anniversary',
  'Church programmes',
  'Maintenance and repairs',
  'Furnishings and decor',
  'Travel and transport',
  'Welfare',
  'Sundry payments',
  'Capital expenditure',
] as const;
export type ExpenseCategory = string;

/** Categories that are individual giving and should link to a person. */
export const INDIVIDUAL_CATEGORIES: IncomeCategory[] = ['Tithes', 'Thanksgiving', 'Pledges'];

export const METHODS = ['Cash', 'MoMo', 'POS', 'Bank transfer', 'Payment link'] as const;
/** Offered methods come from Settings > Finance > Payment methods. */
export type Method = string;
export const MOMO_NETWORKS = ['MTN', 'Telecel', 'AirtelTigo'] as const;
export type MomoNetwork = (typeof MOMO_NETWORKS)[number];

export const METHOD_COLORS: Record<Method, string> = {
  Cash: '#1B2A4E',
  MoMo: '#F0A23B',
  POS: '#5B84D6',
  'Bank transfer': '#A6CE39',
  'Payment link': '#7A6FD6',
};

/** What the reference field is called for each method. */
export const REFERENCE_LABEL: Record<Method, string> = {
  Cash: 'Receipt no. (optional)',
  MoMo: 'Transaction ID',
  POS: 'POS slip no.',
  'Bank transfer': 'Bank reference',
  'Payment link': 'Payment reference',
};

/* ---------------- money and dates ---------------- */

export const fmtGhs = (pesewas: number) =>
  `GHS ${(pesewas / 100).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Short form for chart axes: GHS 45.2k */
export const fmtGhsShort = (pesewas: number) => {
  const c = Math.abs(pesewas / 100);
  const sign = pesewas < 0 ? '-' : '';
  return c >= 1000 ? `GHS ${sign}${(c / 1000).toFixed(c >= 100000 ? 0 : 1)}k` : `GHS ${sign}${Math.round(c)}`;
};
/** Parses "1,250.5" into pesewas; null when not a positive amount with at most 2 decimals. */
export const parseGhs = (text: string): number | null => {
  const clean = text.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, frac = ''] = clean.split('.');
  const p = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return p > 0 ? p : null;
};

export const DEMO_NOW = '2026-12-23T10:30:00Z';
export const DEMO_TODAY = '2026-12-23';
export const CURRENT_WEEK = 52;
export const REPORT_WEEK = 51;

/** ISO week w of 2026 starts on Monday 29 Dec 2025 + (w - 1) weeks. */
export const weekStart = (w: number) => {
  const d = new Date(Date.UTC(2025, 11, 29));
  d.setUTCDate(d.getUTCDate() + (w - 1) * 7);
  return d;
};
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const weekOf = (isoDate: string) => {
  const diff = (Date.UTC(+isoDate.slice(0, 4), +isoDate.slice(5, 7) - 1, +isoDate.slice(8, 10)) - weekStart(1).getTime()) / 86400000;
  return Math.floor(diff / 7) + 1;
};
// Formatters are made once: toLocaleDateString with options builds a new one on every call, which is slow.
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });
const DATE = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Accra' });
const DATE_TIME = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
const dayMonth = (d: Date) => DAY_MONTH.format(d);
export const weekLabel = (w: number) => {
  const s = weekStart(w);
  const e = new Date(s);
  e.setUTCDate(s.getUTCDate() + 6);
  return `Week ${w}, ${s.getUTCDate()} to ${dayMonth(e)}`;
};
export const fmtDate = (isoDate: string) => DATE.format(new Date(`${isoDate}T12:00:00Z`));
export const fmtDateTime = (isoTs: string) => DATE_TIME.format(new Date(isoTs));
/** Report for week w is due on the Tuesday after it ends. */
/**
 * Rules from Settings > Finance. FinanceProvider copies the published values in here on every
 * settings change, so the plain helpers below follow them without each caller passing them in.
 */
export const FINANCE_RULES = {
  /** Day after the week ends when the report is due, per ledger (falls back to `church`). */
  reportDueDay: { church: 'Tuesday' } as Record<string, string>,
  remittancePct: 10,
  remittanceDay: 5,
  transferFlagDays: 7,
  /** Expense approval limit in pesewas per ledger; `church` is the branch default, `hq` is HQ Central. */
  limits: { church: 1000000, hq: 5000000 } as Record<string, number>,
};
export const setFinanceRules = (r: typeof FINANCE_RULES) => Object.assign(FINANCE_RULES, r);
const DUE_OFFSET: Record<string, number> = { Monday: 0, Tuesday: 1, Wednesday: 2 };

export const reportDue = (w: number, ledgerId?: string) => {
  const d = weekStart(w + 1);
  const day = (ledgerId && FINANCE_RULES.reportDueDay[ledgerId]) || FINANCE_RULES.reportDueDay.church;
  d.setUTCDate(d.getUTCDate() + (DUE_OFFSET[day] ?? 1));
  return d;
};

/* ---------------- entries ---------------- */

export type EntrySource = 'Manual' | 'Collection sheet' | 'Bulk tithe' | 'Online' | 'Member portal';
export type EntryStatus = 'Posted' | 'Reversed' | 'Pending approval' | 'Rejected';

export interface Attachment {
  name: string;
  sizeKb: number;
  kind: 'pdf' | 'image';
}

export interface FinanceEntry {
  id: string;
  ledgerId: LedgerId;
  /** Transfers move money between ledgers and are never income or expense. */
  type: 'Income' | 'Expense' | 'Transfer';
  date: string;
  category: IncomeCategory | ExpenseCategory;
  method: Method;
  network?: MomoNetwork;
  amount: number;
  /** Individual giving: person id when known, plus display name. Never set when anonymous. */
  giverId?: string;
  giverName?: string;
  anonymous?: boolean;
  service?: string;
  payee?: string;
  description?: string;
  reference?: string;
  note?: string;
  attachment?: Attachment;
  source: EntrySource;
  /** Collection sheet the entry was posted from. */
  sheetId?: string;
  /** Department charged (expenses). */
  department?: string;
  /** Transfers: money leaving or arriving in this ledger, and the transfer it belongs to. */
  direction?: 'in' | 'out';
  transferId?: string;
  /** A reversal entry points at the original; the original points back once reversed. */
  reversalOf?: string;
  reversedBy?: string;
  /** Pledge income: the pledge this payment counts towards. */
  pledgeId?: string;
  /** Giving to a pledge project above what was pledged (no pledge to link). */
  projectId?: string;
  /** Expense paid from an approved requisition. */
  requisitionId?: string;
  /** Welfare payment: Pastoral care case reference only; case details stay with Pastoral care. */
  welfareRef?: string;
  status: EntryStatus;
  recordedBy: string;
  /** Steps of the expense approval chain already approved, in order. */
  approvals?: { position: string; by: string; at: string }[];
  recordedAt: string;
}

export type ReportStatus = 'Draft' | 'Submitted' | 'Checked' | 'Approved' | 'Locked' | 'Returned';

export interface ReportComment {
  by: string;
  at: string;
  text: string;
}

export interface WeeklyReport {
  ledgerId: LedgerId;
  week: number;
  status: ReportStatus;
  preparedBy?: string;
  submittedBy?: string;
  submittedAt?: string;
  checkedBy?: string;
  checkedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  /** Latest return comment, shown on the dashboard. */
  comment?: string;
  comments: ReportComment[];
  notes?: string;
  attachments?: Attachment[];
}

export type TransferType = 'Remittance' | 'Disbursement' | 'Project funding' | 'Refund';
export interface Transfer {
  id: string;
  type: TransferType;
  from: LedgerId;
  to: LedgerId;
  amount: number;
  /** Month the money relates to, as YYYY-MM. */
  period: string;
  method: Method;
  reference: string;
  sentAt: string;
  sentBy: string;
  status: 'Pending' | 'Confirmed';
  confirmedAmount?: number;
  confirmedAt?: string;
  confirmedBy?: string;
  note?: string;
  attachment?: Attachment;
}

export interface ReversalRequest {
  id: string;
  entryId: string;
  ledgerId: LedgerId;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  /** Optional corrected entry posted alongside the reversal. */
  replacement?: { amount: number; category: IncomeCategory | ExpenseCategory };
  decidedBy?: string;
  decidedAt?: string;
  decisionNote?: string;
  reversalEntryId?: string;
  replacementEntryId?: string;
}

export const UNALLOCATED = 'Unallocated';
export type SheetRow = IncomeCategory | typeof UNALLOCATED;
export const SHEET_ROWS: SheetRow[] = [...INCOME_CATEGORIES, UNALLOCATED];
/** Amounts in pesewas by row then method. */
export type SheetGrid = Partial<Record<SheetRow, Record<Method, number>>>;

export const DENOMINATIONS = [200, 100, 50, 20, 10, 5, 2, 1] as const;
export interface Signature {
  name: string;
  at: string;
}

export interface CollectionSheet {
  id: string;
  ledgerId: LedgerId;
  service: string;
  date: string;
  status: 'Counting' | 'Signed' | 'Posted';
  grid: SheetGrid;
  /** Note counts per denomination, plus coins as an amount in pesewas. */
  denominations?: { notes: Partial<Record<(typeof DENOMINATIONS)[number], number>>; coins: number };
  counters: [Signature | null, Signature | null];
  createdBy: string;
  postedBy?: string;
  postedAt?: string;
}

/** Every row on the sheet counts, including categories added in Settings. */
export const sheetTotal = (grid: SheetGrid, method?: Method) =>
  Object.values(grid).reduce((a, row) => a + (method ? row?.[method] ?? 0 : Object.values(row ?? {}).reduce((x, v) => x + (v ?? 0), 0)), 0);
export const denominationTotal = (d: NonNullable<CollectionSheet['denominations']>) =>
  DENOMINATIONS.reduce((a, v) => a + (d.notes[v] ?? 0) * v * 100, 0) + d.coins;

/* ---------------- people on the finance desk ---------------- */

export interface Counter {
  name: string;
  /** Sample PIN; a real system stores only a hash. */
  pin: string;
}
const crew = (names: string[], seed: number): Counter[] => names.map((name, i) => ({ name, pin: String(1000 + ((seed * 7 + i * 1373) % 9000)) }));
export const COUNTERS: Record<LedgerId, Counter[]> = {
  hq: crew(['Ms. Abena Nyarko', 'Mr. Kwame Adjei'], 1),
  ahodwo: [
    { name: 'Mrs. Esi Ampofo', pin: '2580' },
    { name: 'Mr. Samuel Osei', pin: '1357' },
    { name: 'Deacon Francis Amoako', pin: '4682' },
    { name: 'Mrs. Grace Antwi', pin: '9024' },
  ],
  'branch-1': crew(['Mrs. Joyce Badu', 'Mr. Eric Mensah', 'Ms. Vivian Addo'], 2),
  'branch-2': crew(['Mr. Michael Darko', 'Mrs. Mavis Acheampong'], 3),
  'branch-3': crew(['Mrs. Rita Asantewaa', 'Mr. Yaw Owusu', 'Mrs. Gloria Ankomah'], 4),
  'branch-4': crew(['Mr. Kofi Boateng', 'Mrs. Patience Amoah'], 5),
  'branch-5': crew(['Mrs. Beatrice Osei', 'Mr. Daniel Appiah'], 6),
  'branch-6': crew(['Mrs. Abigail Asante', 'Mr. Richard Tetteh'], 7),
  'branch-7': crew(['Mrs. Adwoa Mensah', 'Mr. Emmanuel Kusi'], 8),
  'branch-8': crew(['Mrs. Nana Ama Serwaa', 'Mr. Francis Amoako'], 9),
};

export const DEPARTMENTS = ['General', 'Choir', 'Ushering', "Children's ministry", 'Media', 'Protocol', 'Youth', 'Welfare', 'Evangelism', 'Building committee'];

/* ---------------- sample generation ---------------- */

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Typical weekly income per ledger in GHS. */
const WEEKLY_BASE: Record<LedgerId, number> = {
  hq: 9200,
  ahodwo: 47500,
  'branch-1': 12400,
  'branch-2': 8300,
  'branch-3': 14100,
  'branch-4': 6200,
  'branch-5': 9700,
  'branch-6': 4700,
  'branch-7': 11100,
  'branch-8': 7400,
};
const CATEGORY_MIX: [IncomeCategory, number][] = [
  ['Tithes', 0.43],
  ['General offerings', 0.28],
  ['Thanksgiving', 0.12],
  ['Missions/outreaches/crusades', 0.08],
  ['Pledges', 0.04],
  ['Welfare income', 0.03],
  ['Sundry income', 0.02],
];
const METHOD_MIX: [Method, number][] = [
  ['Cash', 0.45],
  ['MoMo', 0.35],
  ['Bank transfer', 0.12],
  ['POS', 0.06],
  ['Payment link', 0.02],
];
const GIVERS = [
  'Ama Owusu', 'Kwame Asare', 'Gifty Amponsah', 'Emmanuel Kusi', 'Comfort Ansah', 'Priscilla Adjei', 'Richard Tetteh',
  'Esi Ampofo', 'Kofi Boateng', 'Akosua Frimpong', 'Samuel Osei', 'Efua Mensah', 'Yaw Owusu', 'Adwoa Mensah',
  'Nana Ama Serwaa', 'Daniel Appiah', 'Grace Antwi', 'Beatrice Osei', 'Michael Darko', 'Abigail Asante', 'Patience Amoah',
  'Rita Asantewaa', 'Eric Mensah', 'Francis Amoako', 'Gloria Ankomah', 'Mavis Acheampong', 'Joyce Badu', 'Vivian Addo',
];
const EXPENSES: { category: ExpenseCategory; payees: string[]; min: number; max: number; weight: number }[] = [
  { category: 'Administrative and general', payees: ['ECG prepaid', 'Ghana Water Ltd', 'Telecel Broadband', 'Kumasi Stationers'], min: 180, max: 1900, weight: 5 },
  { category: 'Hostess and hosting', payees: ['Royal Taste Catering', 'Golden Tulip Kumasi'], min: 400, max: 2600, weight: 2 },
  { category: 'Employee and visiting pastor emoluments', payees: ['Visiting minister honorarium', 'Staff salaries', 'Resident pastor allowance'], min: 1200, max: 9000, weight: 4 },
  { category: 'Missions/outreaches/crusades', payees: ['Crusade logistics', 'Outreach sound hire'], min: 500, max: 4200, weight: 2 },
  { category: 'Training and development', payees: ['Leadership retreat venue', 'Teachers training materials'], min: 300, max: 2500, weight: 1 },
  { category: 'Departmental expenses', payees: ['Choir department', 'Ushering department', "Children's ministry"], min: 150, max: 1400, weight: 2 },
  { category: 'Church programmes', payees: ['Christmas programme decor', 'Carols night logistics'], min: 600, max: 5200, weight: 2 },
  { category: 'Maintenance and repairs', payees: ['Kumasi Electrical Supplies', 'Asante Plumbing Works', 'Generator servicing'], min: 250, max: 3800, weight: 3 },
  { category: 'Furnishings and decor', payees: ['Asafo Furniture Mart', 'Adum Fabrics'], min: 300, max: 3000, weight: 1 },
  { category: 'Travel and transport', payees: ['Fuel: church bus', 'Trotro and taxi refunds'], min: 120, max: 1600, weight: 3 },
  { category: 'Welfare', payees: ['Welfare support (case W-0412)', 'Bereavement support (case W-0419)'], min: 300, max: 2000, weight: 2 },
  { category: 'Sundry payments', payees: ['Bank charges', 'Sundry purchases'], min: 40, max: 600, weight: 2 },
];
const HQ_EXPENSES: { category: ExpenseCategory; payee: string; min: number; max: number }[] = [
  { category: 'Administrative and general', payee: "GO's office administration", min: 1500, max: 4200 },
  { category: 'Church programmes', payee: 'National programmes secretariat', min: 1200, max: 5600 },
  { category: 'Employee and visiting pastor emoluments', payee: 'Visiting ministers (national convention)', min: 2000, max: 7000 },
  { category: 'Travel and transport', payee: "GO's travel: branch visits", min: 400, max: 1800 },
];

const pick = <T,>(rand: () => number, mix: [T, number][]) => {
  let r = rand();
  for (const [v, w] of mix) if ((r -= w) <= 0) return v;
  return mix[0][0];
};
const timeOn = (isoDate: string, hh: number, mm: number) => `${isoDate}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`;
const momoRef = (rand: () => number) => `32${Math.floor(10000000 + rand() * 89999999)}`;
const refFor = (m: Method, rand: () => number) =>
  m === 'MoMo' ? momoRef(rand) : m === 'POS' ? `POS-${Math.floor(100000 + rand() * 899999)}` : m === 'Bank transfer' ? `GCB${Math.floor(1000000 + rand() * 8999999)}` : m === 'Payment link' ? `PL-${Math.floor(10000 + rand() * 89999)}` : undefined;
const cedis = (n: number, rand: () => number, pesewas = false) => Math.round(n) * 100 + (pesewas && rand() < 0.3 ? Math.floor(rand() * 100) : 0);

function generateEntries(): { entries: FinanceEntry[]; sheets: CollectionSheet[] } {
  const out: FinanceEntry[] = [];
  const sheets = new Map<string, CollectionSheet>();
  let n = 0;
  const push = (e: Omit<FinanceEntry, 'id' | 'status'> & { status?: EntryStatus }) => out.push({ status: 'Posted', ...e, id: `fe-${++n}` });

  for (const ledger of LEDGERS) {
    for (let w = CURRENT_WEEK - 11; w <= CURRENT_WEEK; w++) {
      const rand = seeded(`${ledger.id}-${w}`);
      const monday = weekStart(w);
      // Each date is worked out once per week: this runs for every sample entry while the app starts.
      const days = new Map<number, string>();
      const day = (k: number) => {
        let out = days.get(k);
        if (out === undefined) {
          const d = new Date(monday);
          d.setUTCDate(d.getUTCDate() + k);
          days.set(k, (out = iso(d)));
        }
        return out;
      };
      // December uplift and slow growth over the quarter.
      const uplift = (w >= 49 ? 1.12 : 1) * (1 + (w - 41) * 0.006) * (0.9 + rand() * 0.2);
      const weekly = WEEKLY_BASE[ledger.id] * uplift;
      const current = w === CURRENT_WEEK;
      const by = ledger.treasurer;

      if (ledger.kind === 'branch') {
        const services =
          ledger.id === 'ahodwo'
            ? [
                { name: 'Sunday First Service', day: 6, share: 0.33, hh: 9 },
                { name: 'Sunday Second Service', day: 6, share: 0.42, hh: 12 },
                { name: 'Midweek Service', day: 2, share: 0.1, hh: 20 },
              ]
            : [
                { name: 'Sunday First Service', day: 6, share: 0.72, hh: 11 },
                { name: 'Midweek Service', day: 2, share: 0.12, hh: 20 },
              ];
        for (const svc of services) {
          // This week only Monday to Wednesday has happened; Ahodwo's midweek sheet is still being counted.
          if (current && (svc.day > 2 || ledger.id === 'ahodwo')) continue;
          const total = weekly * svc.share;
          const sheetId = `cs-${ledger.id}-${day(svc.day)}-${svc.name.toLowerCase().replace(/[^a-z]+/g, '-')}`;
          const crew = COUNTERS[ledger.id];
          const k0 = Math.floor(rand() * crew.length);
          const sheet: CollectionSheet = {
            id: sheetId,
            ledgerId: ledger.id,
            service: svc.name,
            date: day(svc.day),
            status: 'Posted',
            grid: {},
            counters: [
              { name: crew[k0].name, at: timeOn(day(svc.day), svc.hh + 2, 5) },
              { name: crew[(k0 + 1) % crew.length].name, at: timeOn(day(svc.day), svc.hh + 2, 8) },
            ],
            createdBy: by,
            postedBy: by,
            postedAt: timeOn(day(svc.day), svc.hh + 2, 15),
          };
          sheets.set(sheetId, sheet);
          for (const [category, cShare] of CATEGORY_MIX) {
            // Collections carry the envelope part of tithes; named tithes are posted separately.
            const catTotal = total * cShare * (category === 'Tithes' ? 0.45 : 1);
            const methods = METHOD_MIX.filter(([m]) => m !== 'Payment link').slice(0, category === 'Tithes' || category === 'General offerings' ? 4 : 2);
            const sum = methods.reduce((a, [, s]) => a + s, 0);
            methods.forEach(([method, mShare], i) => {
              const amount = cedis((catTotal * mShare) / sum * (0.85 + rand() * 0.3), rand);
              if (amount < 500) return;
              sheet.grid[category] = { ...sheet.grid[category], [method]: amount };
              push({
                ledgerId: ledger.id,
                type: 'Income',
                date: day(svc.day),
                category,
                method,
                network: method === 'MoMo' ? 'MTN' : undefined,
                amount,
                service: svc.name,
                reference: method === 'Cash' ? undefined : `${svc.name.split(' ').map((s) => s[0]).join('')}-${day(svc.day).slice(5).replace('-', '')}-${i + 1}`,
                source: 'Collection sheet',
                sheetId,
                recordedBy: by,
                recordedAt: timeOn(day(svc.day), svc.hh + 2, 15),
              });
            });
          }
        }
      } else {
        // HQ Central: national events and online giving (remittances are transfers, not income).
        const events: [IncomeCategory, string, number][] = [
          ['Sundry income', 'National convention registration', 0.35],
          ['Missions/outreaches/crusades', 'National missions offering', 0.3],
          ['General offerings', 'HQ prayer meeting offering', 0.2],
        ];
        for (const [category, note, share] of events) {
          // So far this week only the Tuesday prayer meeting offering is in.
          if (current && category !== 'General offerings') continue;
          const method: Method = rand() < 0.5 ? 'Bank transfer' : 'MoMo';
          push({ ledgerId: 'hq', type: 'Income', date: day(current ? 1 : 3 + Math.floor(rand() * 3)), category, method, network: method === 'MoMo' ? 'Telecel' : undefined, amount: cedis(weekly * share, rand, true), note, reference: refFor(method, rand), source: 'Manual', recordedBy: 'Ms. Abena Nyarko', recordedAt: timeOn(day(3), 14, 5) });
        }
      }

      // Named individual giving: bulk tithes on Sunday plus MoMo and bank gifts in the week.
      if (ledger.kind === 'branch') {
        const named = (ledger.id === 'ahodwo' ? 14 : 6) + Math.floor(rand() * 4);
        const tithePool = weekly * 0.43 * 0.55 + weekly * 0.12 * 0.3;
        for (let i = 0; i < named; i++) {
          const weekday = !current ? (rand() < 0.65 ? 6 : Math.floor(rand() * 5)) : Math.floor(rand() * 3);
          if (current && i > named / 3) break;
          const category: IncomeCategory = rand() < 0.8 ? 'Tithes' : rand() < 0.7 ? 'Thanksgiving' : 'Pledges';
          const method: Method = weekday === 6 ? pick(rand, [['Cash', 0.5], ['MoMo', 0.3], ['Bank transfer', 0.2]]) : pick(rand, [['MoMo', 0.6], ['Bank transfer', 0.3], ['Payment link', 0.1]]);
          const anonymous = rand() < 0.08;
          const giver = GIVERS[Math.floor(rand() * GIVERS.length)];
          push({
            ledgerId: ledger.id,
            type: 'Income',
            date: day(weekday),
            category,
            method,
            network: method === 'MoMo' ? pick(rand, [['MTN', 0.7], ['Telecel', 0.2], ['AirtelTigo', 0.1]]) : undefined,
            amount: cedis((tithePool / named) * (0.4 + rand() * 1.2), rand, method !== 'Cash'),
            ...(anonymous ? { anonymous: true } : { giverName: giver, giverId: `giver-${giver.toLowerCase().replace(/\s+/g, '-')}` }),
            reference: refFor(method, rand),
            source: weekday === 6 && method === 'Cash' ? 'Bulk tithe' : method === 'Payment link' ? 'Online' : 'Manual',
            recordedBy: by,
            recordedAt: timeOn(day(weekday), weekday === 6 ? 15 : 10 + Math.floor(rand() * 7), Math.floor(rand() * 59)),
          });
        }
      }

      // Expenses: 55 to 80 percent of income.
      const target = weekly * (0.55 + rand() * 0.25) * (current ? 0.35 : 1);
      let spent = 0;
      let k = 0;
      while (spent < target && k < 12) {
        k++;
        const daysAvail = current ? 3 : 7;
        const date = day(Math.floor(rand() * daysAvail));
        if (ledger.kind === 'hq') {
          const x = HQ_EXPENSES[Math.floor(rand() * HQ_EXPENSES.length)];
          const amount = cedis(x.min + rand() * (x.max - x.min), rand, true);
          spent += amount / 100;
          push({ ledgerId: 'hq', type: 'Expense', date, category: x.category, method: 'Bank transfer', amount, payee: x.payee, department: 'General', reference: refFor('Bank transfer', rand), attachment: { name: `invoice-${n + 1}.pdf`, sizeKb: 180 + Math.floor(rand() * 600), kind: 'pdf' }, source: 'Manual', recordedBy: 'Ms. Abena Nyarko', recordedAt: timeOn(date, 11, 20) });
          continue;
        }
        const totalWeight = EXPENSES.reduce((a, e) => a + e.weight, 0);
        let r = rand() * totalWeight;
        const x = EXPENSES.find((e) => (r -= e.weight) <= 0) ?? EXPENSES[0];
        const scale = ledger.id === 'ahodwo' ? 1 : 0.45;
        const amount = cedis((x.min + rand() * (x.max - x.min)) * scale, rand, true);
        spent += amount / 100;
        const method: Method = amount > 150000 ? 'Bank transfer' : rand() < 0.55 ? 'Cash' : 'MoMo';
        const payee = x.payees[Math.floor(rand() * x.payees.length)];
        push({
          ledgerId: ledger.id,
          type: 'Expense',
          date,
          category: x.category,
          method,
          network: method === 'MoMo' ? 'MTN' : undefined,
          amount,
          payee,
          department: x.category === 'Departmental expenses' ? payee.replace(' department', '') : x.category === 'Welfare' ? 'Welfare' : 'General',
          reference: refFor(method, rand),
          attachment: { name: rand() < 0.5 ? `receipt-${n + 1}.jpg` : `invoice-${n + 1}.pdf`, sizeKb: 120 + Math.floor(rand() * 900), kind: rand() < 0.5 ? 'image' : 'pdf' },
          source: 'Manual',
          recordedBy: by,
          recordedAt: timeOn(date, 13, 40),
        });
      }
    }
  }

  // Scenario entries from the spec.
  push({ ledgerId: 'ahodwo', type: 'Expense', date: '2026-12-22', category: 'Administrative and general', method: 'MoMo', network: 'MTN', amount: 85000, payee: 'ECG prepaid', department: 'General', description: 'Prepaid units for main auditorium', reference: '3245678901', source: 'Manual', recordedBy: 'Mr. Kofi Owusu', recordedAt: '2026-12-22T16:05:00Z' });
  push({ ledgerId: 'branch-6', type: 'Expense', date: '2026-12-22', category: 'Capital expenditure', method: 'Bank transfer', amount: 1850000, payee: 'Kumasi Roofing Ltd', department: 'Building committee', description: 'Roofing sheets: building project', reference: 'GCB7741203', attachment: { name: 'roofing-quote.pdf', sizeKb: 410, kind: 'pdf' }, source: 'Manual', status: 'Pending approval', recordedBy: 'Mr. Isaac Boakye', recordedAt: '2026-12-22T11:30:00Z' });
  push({ ledgerId: 'ahodwo', type: 'Income', date: '2026-12-23', category: 'Tithes', method: 'MoMo', network: 'MTN', amount: 120000, giverName: 'Kwabena Frimpong', giverId: 'giver-kwabena-frimpong', reference: '3245678901', source: 'Manual', recordedBy: 'Mr. Kofi Owusu', recordedAt: '2026-12-23T09:12:00Z' });

  // Member portal persona: Kofi Agyemang (Branch 2) gives monthly by MoMo and pays a building pledge.
  const kofi = { giverName: 'Kofi Agyemang', giverId: 'p-5', source: 'Manual' as const, recordedBy: 'Mr. Emmanuel Kusi' };
  ([
    ['2026-10-04', 'Tithes', 25000, '3245011201'],
    ['2026-10-18', 'Pledges', 20000, '3245011877'],
    ['2026-11-01', 'Tithes', 25000, '3245013340'],
    ['2026-11-15', 'Thanksgiving', 10000, '3245014102'],
    ['2026-11-29', 'Pledges', 20000, '3245015561'],
    ['2026-12-06', 'Tithes', 27500, '3245016620'],
  ] as const).forEach(([date, category, amount, reference]) =>
    push({ ledgerId: 'branch-2', type: 'Income', date, category, method: 'MoMo', network: 'MTN', amount, reference, ...kofi, recordedAt: `${date}T14:20:00Z` }),
  );

  return { entries: out.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)), sheets: [...sheets.values()].sort((a, b) => b.date.localeCompare(a.date)) };
}

const GENERATED = generateEntries();

/** First week of the 18 months of history: Monday 30 Jun 2025. */
export const HISTORY_START_WEEK = -25;

/**
 * Earlier books (Jul 2025 to Sep 2026), brought forward so analytics has 18 months. Same rates
 * and mixes as the live weeks, with Easter and Christmas higher and August lower. These weeks
 * count as closed (see isLocked) and carry no collection sheets. Ids start with "fh-" so the
 * live entries keep their numbers.
 */
function generateHistory(): FinanceEntry[] {
  const out: FinanceEntry[] = [];
  let n = 0;
  const push = (e: Omit<FinanceEntry, 'id' | 'status'>) => e.date >= '2025-07-01' && out.push({ status: 'Posted', ...e, id: `fh-${++n}` });
  const august = (w: number) => (w >= -22 && w <= -18) || (w >= 31 && w <= 35);
  const season = (w: number) => (w === 14 ? 1.3 : w === 0 ? 1.25 : w === 1 ? 1.1 : august(w) ? 0.9 : 1);
  for (const ledger of LEDGERS) {
    for (let w = HISTORY_START_WEEK; w < CURRENT_WEEK - 11; w++) {
      const rand = seeded(`hist-${ledger.id}-${w}`);
      const monday = weekStart(w);
      // Each date is worked out once per week: this runs for every sample entry while the app starts.
      const days = new Map<number, string>();
      const day = (k: number) => {
        let out = days.get(k);
        if (out === undefined) {
          const d = new Date(monday);
          d.setUTCDate(d.getUTCDate() + k);
          days.set(k, (out = iso(d)));
        }
        return out;
      };
      const growth = 0.9 + ((w - HISTORY_START_WEEK) / (CURRENT_WEEK - 11 - HISTORY_START_WEEK)) * 0.1;
      const weekly = WEEKLY_BASE[ledger.id] * season(w) * growth * (0.9 + rand() * 0.2);
      const by = ledger.treasurer;
      const note = 'Brought forward from the books';
      if (ledger.kind === 'branch') {
        const services = ledger.id === 'ahodwo' ? [['Sunday First Service', 6, 0.33], ['Sunday Second Service', 6, 0.42], ['Midweek Service', 2, 0.1]] as const : [['Sunday First Service', 6, 0.72], ['Midweek Service', 2, 0.12]] as const;
        for (const [service, d, share] of services) {
          for (const [category, cShare] of CATEGORY_MIX) {
            const catTotal = weekly * share * cShare * (category === 'Tithes' ? 0.45 : 1);
            for (const [method, mShare] of METHOD_MIX.slice(0, 2)) {
              const amount = cedis(catTotal * (mShare / 0.8) * (0.85 + rand() * 0.3), rand);
              if (amount >= 500) push({ ledgerId: ledger.id, type: 'Income', date: day(d), category, method, network: method === 'MoMo' ? 'MTN' : undefined, amount, service, note, source: 'Manual', recordedBy: by, recordedAt: timeOn(day(d), 15, 0) });
            }
          }
        }
        const named = (ledger.id === 'ahodwo' ? 14 : 6) + Math.floor(rand() * 4);
        const tithePool = weekly * 0.43 * 0.55 + weekly * 0.12 * 0.3;
        for (let i = 0; i < named; i++) {
          const weekday = rand() < 0.65 ? 6 : Math.floor(rand() * 5);
          const method: Method = weekday === 6 ? pick(rand, [['Cash', 0.5], ['MoMo', 0.3], ['Bank transfer', 0.2]]) : pick(rand, [['MoMo', 0.6], ['Bank transfer', 0.4]]);
          const giver = GIVERS[Math.floor(rand() * GIVERS.length)];
          push({ ledgerId: ledger.id, type: 'Income', date: day(weekday), category: rand() < 0.85 ? 'Tithes' : 'Thanksgiving', method, network: method === 'MoMo' ? 'MTN' : undefined, amount: cedis((tithePool / named) * (0.4 + rand() * 1.2), rand, method !== 'Cash'), giverName: giver, giverId: `giver-${giver.toLowerCase().replace(/\s+/g, '-')}`, reference: refFor(method, rand), note, source: 'Manual', recordedBy: by, recordedAt: timeOn(day(weekday), 16, 0) });
        }
      } else {
        for (const [category, share] of [['Sundry income', 0.35], ['Missions/outreaches/crusades', 0.3], ['General offerings', 0.2]] as const) {
          push({ ledgerId: 'hq', type: 'Income', date: day(3 + Math.floor(rand() * 3)), category, method: 'Bank transfer', amount: cedis(weekly * share, rand, true), reference: refFor('Bank transfer', rand), note, source: 'Manual', recordedBy: 'Ms. Abena Nyarko', recordedAt: timeOn(day(3), 14, 5) });
        }
      }
      const target = weekly * (0.55 + rand() * 0.25);
      let spent = 0;
      for (let k = 0; spent < target && k < 8; k++) {
        const date = day(Math.floor(rand() * 7));
        if (ledger.kind === 'hq') {
          const x = HQ_EXPENSES[Math.floor(rand() * HQ_EXPENSES.length)];
          const amount = cedis(x.min + rand() * (x.max - x.min), rand, true);
          spent += amount / 100;
          push({ ledgerId: 'hq', type: 'Expense', date, category: x.category, method: 'Bank transfer', amount, payee: x.payee, department: 'General', reference: refFor('Bank transfer', rand), note, source: 'Manual', recordedBy: 'Ms. Abena Nyarko', recordedAt: timeOn(date, 11, 20) });
          continue;
        }
        const totalWeight = EXPENSES.reduce((a, e) => a + e.weight, 0);
        let r = rand() * totalWeight;
        const x = EXPENSES.find((e) => (r -= e.weight) <= 0) ?? EXPENSES[0];
        const amount = cedis((x.min + rand() * (x.max - x.min)) * (ledger.id === 'ahodwo' ? 1 : 0.45), rand, true);
        spent += amount / 100;
        const method: Method = amount > 150000 ? 'Bank transfer' : rand() < 0.55 ? 'Cash' : 'MoMo';
        push({ ledgerId: ledger.id, type: 'Expense', date, category: x.category, method, network: method === 'MoMo' ? 'MTN' : undefined, amount, payee: x.payees[Math.floor(rand() * x.payees.length)], department: 'General', reference: refFor(method, rand), note, source: 'Manual', recordedBy: by, recordedAt: timeOn(date, 13, 40) });
      }
    }
  }
  return out;
}

const BASE_ENTRIES = [...GENERATED.entries, ...generateHistory()];

/* ---------------- months and periods ---------------- */

/** A week belongs to the month its Thursday falls in (ISO rule). */
/** A week can be submitted from the Monday after it ends. */
export const weekEnded = (w: number, today = DEMO_TODAY) => {
  const next = weekStart(w + 1);
  return iso(next) <= today;
};
export const monthOfWeek = (w: number) => {
  const d = weekStart(w);
  d.setUTCDate(d.getUTCDate() + 3);
  return iso(d).slice(0, 7);
};
export const MONTHS = ['2026-10', '2026-11', '2026-12'];
export const monthLabel = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
export const weeksOfMonth = (m: string) => Array.from({ length: 12 }, (_, i) => 41 + i).filter((w) => monthOfWeek(w) === m);
/** Remittance for a month is due on the set day of the next month (Settings > Finance). */
export const remittanceDue = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return iso(new Date(Date.UTC(mo === 12 ? y + 1 : y, mo === 12 ? 0 : mo, FINANCE_RULES.remittanceDay)));
};

export type MonthStatus = 'Open' | 'Closed';
export type ChurchMonthStatus = 'Open' | 'Awaiting GO' | 'Closed';
/** October is closed everywhere; November is closed in the branches but HQ Central is still open. */
export const INITIAL_MONTHS: Record<string, MonthStatus> = Object.fromEntries(
  LEDGERS.flatMap((l) => MONTHS.map((m) => [`${l.id}|${m}`, m === '2026-10' || (m === '2026-11' && l.kind === 'branch') ? 'Closed' : 'Open'] as const)),
);
export const INITIAL_CHURCH_MONTHS: Record<string, ChurchMonthStatus> = { '2026-10': 'Closed', '2026-11': 'Open', '2026-12': 'Open' };

/** Cash and bank on hand at the start of week 41, in pesewas. */
export const OPENING_BALANCE: Record<LedgerId, number> = {
  hq: 18500000,
  ahodwo: 9650000,
  'branch-1': 2240000,
  'branch-2': 1310000,
  'branch-3': 2870000,
  'branch-4': 860000,
  'branch-5': 1540000,
  'branch-6': 720000,
  'branch-7': 1980000,
  'branch-8': 1120000,
};

/* ---------------- weekly reports ---------------- */

/** Week 51 reports by ledger; weeks 41 to 50 are all approved and locked. */
const WEEK51: Partial<Record<LedgerId, Partial<WeeklyReport>>> = {
  hq: { status: 'Submitted', preparedBy: 'Ms. Abena Nyarko', submittedBy: 'Mr. Kwame Adjei', submittedAt: '2026-12-22T09:40:00Z' },
  ahodwo: { status: 'Draft' },
  'branch-1': { status: 'Approved', submittedBy: 'Mrs. Gifty Amponsah', submittedAt: '2026-12-21T18:02:00Z', checkedBy: 'Mrs. Joyce Badu', approvedBy: 'Mr. Kwame Adjei' },
  'branch-2': {
    status: 'Returned',
    submittedBy: 'Mr. Emmanuel Kusi',
    submittedAt: '2026-12-22T08:30:00Z',
    checkedBy: 'Mrs. Joyce Badu',
    comment: 'Thanksgiving MoMo total does not match the Sunday 20 Dec collection sheet. Please recheck and resubmit.',
    comments: [{ by: 'Mrs. Joyce Badu', at: '2026-12-22T11:05:00Z', text: 'Thanksgiving MoMo total does not match the Sunday 20 Dec collection sheet. Please recheck and resubmit.' }],
  },
  'branch-3': { status: 'Checked', submittedBy: 'Mrs. Akosua Frimpong', submittedAt: '2026-12-21T20:15:00Z', checkedBy: 'Mrs. Joyce Badu', checkedAt: '2026-12-22T09:10:00Z' },
  'branch-4': { status: 'Draft' },
  'branch-5': { status: 'Approved', submittedBy: 'Mrs. Linda Nyarko', submittedAt: '2026-12-22T10:00:00Z', checkedBy: 'Mrs. Joyce Badu', approvedBy: 'Mr. Kwame Adjei' },
  'branch-6': { status: 'Submitted', submittedBy: 'Mr. Isaac Boakye', submittedAt: '2026-12-22T17:45:00Z', notes: 'Roofing sheets for the building project paid from the HQ project funding received on 15 Dec.' },
  'branch-7': { status: 'Draft' },
  'branch-8': { status: 'Approved', submittedBy: 'Mr. Daniel Appiah', submittedAt: '2026-12-21T16:20:00Z', checkedBy: 'Mrs. Joyce Badu', approvedBy: 'Mr. Kwame Adjei' },
};

export const INITIAL_REPORTS: WeeklyReport[] = LEDGERS.flatMap((l) => [
  ...Array.from({ length: 10 }, (_, i): WeeklyReport => ({
    ledgerId: l.id,
    week: 41 + i,
    status: 'Locked',
    preparedBy: l.kind === 'hq' ? 'Ms. Abena Nyarko' : undefined,
    submittedBy: l.kind === 'hq' ? 'Mr. Kwame Adjei' : l.treasurer,
    checkedBy: l.kind === 'hq' ? undefined : 'Mrs. Joyce Badu',
    approvedBy: l.kind === 'hq' ? 'Rev. Kwabena Asante' : 'Mr. Kwame Adjei',
    comments: [],
  })),
  { ledgerId: l.id, week: 51, status: 'Draft', comments: [], ...WEEK51[l.id] },
  { ledgerId: l.id, week: 52, status: 'Draft', comments: [] },
]);

/* ---------------- transfers ---------------- */

const tithesIn = (ledgerId: LedgerId, m: string) =>
  BASE_ENTRIES.filter((e) => e.ledgerId === ledgerId && e.type === 'Income' && e.category === 'Tithes' && e.date.startsWith(m) && e.status === 'Posted').reduce((a, e) => a + e.amount, 0);
/** Expected remittance for a branch and month under the sample basis. */
export const expectedRemittance = (ledgerId: LedgerId, m: string, list: FinanceEntry[] = BASE_ENTRIES) =>
  Math.round(
    (list.filter((e) => e.ledgerId === ledgerId && e.type === 'Income' && e.category === 'Tithes' && e.date.startsWith(m) && e.status === 'Posted').reduce((a, e) => a + e.amount, 0) * FINANCE_RULES.remittancePct) / 10000,
  ) * 100;
const REMITTANCE_BASIS_RATE = 0.1;

/**
 * October remittances: all paid and confirmed. November: sent in December, with Branch 5 and Branch 8 awaiting
 * HQ confirmation and Branch 2 confirmed GHS 50 short. Plus HQ project funding to Branch 6.
 */
export const INITIAL_TRANSFERS: Transfer[] = [
  ...BRANCH_LEDGERS.flatMap((l, i): Transfer[] => {
    const oct = Math.round((tithesIn(l.id, '2026-10') * REMITTANCE_BASIS_RATE) / 100) * 100;
    const nov = Math.round((tithesIn(l.id, '2026-11') * REMITTANCE_BASIS_RATE) / 100) * 100;
    const pending = l.id === 'branch-5' || l.id === 'branch-8';
    const mismatch = l.id === 'branch-2';
    const method: Method = i % 3 === 0 ? 'Bank transfer' : 'MoMo';
    const ref = (k: number) => (method === 'Bank transfer' ? `GCB55${1200 + i * 10 + k}` : `32458${10000 + i * 731 + k}`);
    return [
      { id: `tr-rem-${l.id}-2026-10`, type: 'Remittance', from: l.id, to: 'hq', amount: oct, period: '2026-10', method, reference: ref(0), sentAt: `2026-11-0${2 + (i % 3)}T10:00:00Z`, sentBy: l.treasurer, status: 'Confirmed', confirmedAmount: oct, confirmedAt: `2026-11-0${4 + (i % 3)}T12:00:00Z`, confirmedBy: 'Ms. Abena Nyarko' },
      {
        id: `tr-rem-${l.id}`,
        type: 'Remittance',
        from: l.id,
        to: 'hq',
        amount: nov,
        period: '2026-11',
        method,
        reference: ref(1),
        // Pending ones were sent in the last few days, so they are not yet past the 7 day confirmation window.
        sentAt: pending ? `2026-12-${l.id === 'branch-5' ? 21 : 22}T10:00:00Z` : `2026-12-${String(3 + i).padStart(2, '0')}T10:00:00Z`,
        sentBy: l.treasurer,
        status: pending ? 'Pending' : 'Confirmed',
        confirmedAmount: pending ? undefined : mismatch ? nov - 5000 : nov,
        confirmedAt: pending ? undefined : `2026-12-${String(5 + i).padStart(2, '0')}T12:00:00Z`,
        confirmedBy: pending ? undefined : 'Ms. Abena Nyarko',
      },
    ];
  }),
  { id: 'tr-disb-b6', type: 'Project funding', from: 'hq', to: 'branch-6', amount: 2500000, period: '2026-12', method: 'Bank transfer', reference: 'GCB9910445', sentAt: '2026-12-14T09:00:00Z', sentBy: 'Mr. Kwame Adjei', status: 'Confirmed', confirmedAmount: 2500000, confirmedAt: '2026-12-15T11:20:00Z', confirmedBy: 'Mr. Isaac Boakye', note: 'Building project: phase 1 roofing' },
];

/** Ledger entries a transfer creates: money out when sent, money in when the other side confirms. */
export function transferEntries(t: Transfer): FinanceEntry[] {
  const out: FinanceEntry = {
    id: `fe-${t.id}-out`,
    ledgerId: t.from,
    type: 'Transfer',
    direction: 'out',
    transferId: t.id,
    date: t.sentAt.slice(0, 10),
    category: 'Sundry income',
    method: t.method,
    amount: t.amount,
    payee: ledgerName(t.to),
    description: `${t.type} to ${ledgerName(t.to)} · ${monthLabel(t.period)}`,
    reference: t.reference,
    source: 'Manual',
    status: 'Posted',
    recordedBy: t.sentBy,
    recordedAt: t.sentAt,
  };
  if (t.status !== 'Confirmed' || t.confirmedAmount === undefined) return [out];
  return [
    out,
    { ...out, id: `fe-${t.id}-in`, ledgerId: t.to, direction: 'in', amount: t.confirmedAmount, payee: ledgerName(t.from), description: `${t.type} from ${ledgerName(t.from)} · ${monthLabel(t.period)}`, date: t.confirmedAt!.slice(0, 10), recordedBy: t.confirmedBy ?? '', recordedAt: t.confirmedAt! },
  ];
}


export const INITIAL_REVERSALS: ReversalRequest[] = [
  { id: 'rv-1', entryId: BASE_ENTRIES.find((e) => e.ledgerId === 'ahodwo' && e.category === 'Tithes' && e.giverName && weekOf(e.date) === 50)?.id ?? '', ledgerId: 'ahodwo', reason: 'Tithe posted twice for the same giver on 13 Dec.', requestedBy: 'Mr. Kofi Owusu', requestedAt: '2026-12-21T12:10:00Z', status: 'Pending' },
];

/** Tonight's Ahodwo midweek offering is still being counted; everything else is posted. */
export const INITIAL_SHEETS: CollectionSheet[] = [
  {
    id: 'cs-ahodwo-2026-12-23-midweek-service',
    ledgerId: 'ahodwo',
    service: 'Midweek Service',
    date: '2026-12-23',
    status: 'Counting',
    grid: {
      'General offerings': { Cash: 186000, MoMo: 92050 },
      Tithes: { Cash: 98000, MoMo: 64000 },
      Thanksgiving: { Cash: 42000 },
      Unallocated: { Cash: 3500 },
    },
    denominations: { notes: { 200: 6, 100: 9, 50: 12, 20: 18, 10: 7, 5: 9, 2: 6, 1: 3 }, coins: 1500 },
    counters: [null, null],
    createdBy: 'Mr. Kofi Owusu',
  },
  ...GENERATED.sheets,
];

/** Remittance basis is still to be confirmed by the church; the rate and day come from Settings > Finance. */
export const remittanceBasis = () => ({ label: `${FINANCE_RULES.remittancePct}% of tithes`, rate: FINANCE_RULES.remittancePct / 100, toConfirm: true, dueDay: FINANCE_RULES.remittanceDay });
/** Expense approval limits per level, in pesewas, from Settings > Finance. */
export const APPROVAL_LIMITS = {
  get branch() {
    return FINANCE_RULES.limits.church;
  },
  get hq() {
    return FINANCE_RULES.limits.hq;
  },
};
/** The limit for one ledger: a branch may have its own, otherwise the church default. */
export const approvalLimit = (ledgerId: string) => FINANCE_RULES.limits[ledgerId] ?? (ledgerId === 'hq' ? FINANCE_RULES.limits.hq : FINANCE_RULES.limits.church);
/** Sample services a single income entry can link to. */
export const SERVICE_OPTIONS = ['Sunday First Service', 'Sunday Second Service', 'Midweek Service', 'Christmas Service (25 Dec)', 'Watch Night (31 Dec)'];

export type TransferFlag = 'ok' | 'pending' | 'mismatch' | 'overdue';
/** Red flag when amounts differ, or when a transfer sits unconfirmed longer than the Settings limit. */
export function transferFlag(t: Transfer, now = DEMO_NOW): TransferFlag {
  if (t.status === 'Confirmed') return t.confirmedAmount === t.amount ? 'ok' : 'mismatch';
  return Date.parse(now) - Date.parse(t.sentAt) > FINANCE_RULES.transferFlagDays * 86400000 ? 'overdue' : 'pending';
}
/** Day within the ISO week, 0 = Monday. */
export const dayOfWeek = (isoDate: string) => (new Date(`${isoDate}T12:00:00Z`).getUTCDay() + 6) % 7;

/* ---------------- member giving ---------------- */

const plainName = (n: string) => n.replace(/^(mr|mrs|ms|miss|dr|rev|deacon|deaconess|elder|pastor|prof)\.?\s+/i, '').trim().toLowerCase();
/** A gift belongs to a person by id, or by name for entries keyed before the person was linked. */
export const isGiftOf = (e: FinanceEntry, person: { id: string; fullName: string }) =>
  !e.anonymous && e.type === 'Income' && (e.giverId === person.id || (!!e.giverName && plainName(e.giverName) === plainName(person.fullName)));

export interface HistoryMonth {
  month: string;
  tithes: number;
  other: number;
}
/** System records start in October 2026; January to September come from the imported paper books (monthly totals only). */
export function importedGivingHistory(fullName: string): HistoryMonth[] {
  const rand = seeded(`history-${plainName(fullName)}`);
  const base = 80 + Math.floor(rand() * 420);
  const regular = rand();
  return Array.from({ length: 9 }, (_, i) => {
    const month = `2026-${String(i + 1).padStart(2, '0')}`;
    const paid = rand() < 0.45 + regular * 0.5;
    return { month, tithes: paid ? Math.round(base * (0.8 + rand() * 0.5)) * 100 : 0, other: rand() < 0.5 ? Math.round(10 + rand() * 90) * 100 : 0 };
  });
}

/* ================= Phase 2: pledges and campaigns ================= */

export interface Campaign {
  id: string;
  name: string;
  purpose: string;
  target: number;
  start: string;
  end: string;
}
export type PledgeFrequency = 'Weekly' | 'Monthly' | 'Quarterly' | 'One-off';
export interface Pledge {
  id: string;
  campaignId: string;
  personId: string;
  personName: string;
  amount: number;
  frequency: PledgeFrequency;
  start: string;
  end: string;
  /** Paid before the system started (October 2026), from the paper pledge cards. */
  paidBefore: number;
  createdBy: string;
  createdAt: string;
  lastReminder?: string;
}

export const INITIAL_CAMPAIGNS: Campaign[] = [
  { id: 'camp-building', name: 'Building fund', purpose: 'New Ahodwo auditorium and Branch 6 roofing', target: 50000000, start: '2026-01-01', end: '2027-06-30' },
  { id: 'camp-missions', name: 'Missions 2026', purpose: 'Northern outreach crusades and church plants', target: 12000000, start: '2026-03-01', end: '2026-12-31' },
  { id: 'camp-anniversary', name: '40th Anniversary', purpose: 'Anniversary celebrations, March 2027', target: 8000000, start: '2026-09-01', end: '2027-03-31' },
  { id: 'camp-ahodwo-children', name: "Ahodwo children's block", purpose: 'Two classrooms and a crèche for Sunday school', target: 6000000, start: '2026-10-01', end: '2027-09-30' },
];

const giverKey = (n: string) => `giver-${n.toLowerCase().replace(/\s+/g, '-')}`;
const seedPledges = (): Pledge[] => {
  const rand = seeded('pledges');
  const list: Pledge[] = [];
  const add = (campaignId: string, names: string[], min: number, max: number, start: string, end: string) =>
    names.forEach((n, i) => {
      const amount = Math.round(min + rand() * (max - min)) * 100;
      const freq: PledgeFrequency = rand() < 0.6 ? 'Monthly' : rand() < 0.6 ? 'Quarterly' : 'One-off';
      // A spread of pledgers: some ahead, most roughly on schedule, a few behind.
      const share = Math.max(0, Math.min(1, (Date.parse('2026-10-01') - Date.parse(start)) / (Date.parse(end) - Date.parse(start))));
      const factor = i % 5 === 0 ? 0.35 : i % 7 === 0 ? 1.4 : 0.85 + rand() * 0.25;
      list.push({ id: `pl-${campaignId.slice(5)}-${i + 1}`, campaignId, personId: giverKey(n), personName: n, amount, frequency: freq, start, end, paidBefore: Math.min(amount, Math.round((amount * share * factor) / 100) * 100), createdBy: 'Mr. Kwame Adjei', createdAt: `${start}T10:00:00Z` });
    });
  add('camp-building', GIVERS.slice(0, 16), 1200, 9000, '2026-01-01', '2027-06-30');
  add('camp-missions', GIVERS.slice(10, 20), 600, 3000, '2026-03-01', '2026-12-31');
  add('camp-anniversary', GIVERS.slice(18, 26), 400, 2000, '2026-09-01', '2027-03-31');
  list.push({ id: 'pl-member-kofi', campaignId: 'camp-building', personId: 'p-5', personName: 'Kofi Agyemang', amount: 240000, frequency: 'Monthly', start: '2026-01-01', end: '2026-12-31', paidBefore: 160000, createdBy: 'Mr. Emmanuel Kusi', createdAt: '2026-01-04T10:00:00Z' });
  // Member giving samples: one pledge kept up to date, and a visitor's pledge part paid.
  list.push({ id: 'pl-member-abena', campaignId: 'camp-anniversary', personId: 'pm-abena', personName: 'Abena Owusu', amount: 70000, frequency: 'Monthly', start: '2026-09-01', end: '2027-03-31', paidBefore: 10000, createdBy: 'Abena Owusu', createdAt: '2026-09-06T10:00:00.000Z' });
  list.push({ id: 'pl-member-kwame', campaignId: 'camp-ahodwo-children', personId: 'pm-kwame', personName: 'Kwame Boakye', amount: 200000, frequency: 'Monthly', start: '2026-10-01', end: '2027-02-28', paidBefore: 0, createdBy: 'Mr. Kofi Owusu', createdAt: '2026-10-04T11:30:00.000Z' });
  return list;
};
export const INITIAL_PLEDGES: Pledge[] = seedPledges();

/** Named "Pledges" income links to the giver's first open pledge; any left over show as unlinked. */
export function linkPledgePayments(entries: FinanceEntry[], pledges: Pledge[]): FinanceEntry[] {
  return entries.map((e) => {
    if (e.type !== 'Income' || e.category !== 'Pledges' || e.pledgeId || e.anonymous || !e.giverName) return e;
    const p = pledges.find((x) => x.personId === e.giverId || x.personName === e.giverName);
    return p ? { ...e, pledgeId: p.id } : e;
  });
}

export function pledgeProgress(p: Pledge, entries: FinanceEntry[], today = DEMO_TODAY) {
  const paid = p.paidBefore + entries.filter((e) => e.pledgeId === p.id && e.status === 'Posted').reduce((a, e) => a + e.amount, 0);
  const span = Date.parse(p.end) - Date.parse(p.start);
  const elapsed = Math.max(0, Math.min(1, (Date.parse(today) - Date.parse(p.start)) / span));
  const expected = p.frequency === 'One-off' ? (today >= p.end ? p.amount : 0) : Math.round(p.amount * elapsed);
  const status: 'Completed' | 'On track' | 'Behind' = paid >= p.amount ? 'Completed' : paid >= expected * 0.9 ? 'On track' : 'Behind';
  return { paid, balance: Math.max(0, p.amount - paid), expected, status };
}

/* ================= Phase 2: requisitions ================= */

export type RequisitionStatus = 'Draft' | 'With HOD' | 'With Admin' | 'Awaiting approval' | 'Approved' | 'Paid' | 'Rejected';
export const REQUISITION_COLUMNS: RequisitionStatus[] = ['Draft', 'With HOD', 'With Admin', 'Awaiting approval', 'Approved', 'Paid', 'Rejected'];
export interface RequisitionItem {
  description: string;
  amount: number;
}
export interface Requisition {
  id: string;
  ledgerId: LedgerId;
  department: string;
  purpose: string;
  category: ExpenseCategory;
  items: RequisitionItem[];
  neededBy: string;
  attachments: Attachment[];
  status: RequisitionStatus;
  raisedBy: string;
  raisedAt: string;
  /** When it entered its current column, for the age shown on cards. */
  movedAt: string;
  history: { at: string; by: string; action: string; note?: string }[];
  expenseEntryId?: string;
}
export const requisitionTotal = (r: Pick<Requisition, 'items'>) => r.items.reduce((a, i) => a + i.amount, 0);

/** Final approver by amount (thresholds to confirm with the church). */
export const REQUISITION_THRESHOLDS = { pastor: 100000, treasurer: 1000000, toConfirm: true };
export const requisitionApprover = (total: number) =>
  total <= REQUISITION_THRESHOLDS.pastor ? 'Resident Pastor' : total <= REQUISITION_THRESHOLDS.treasurer ? 'Church Treasurer' : 'General Overseer';

const rq = (
  id: string,
  ledgerId: LedgerId,
  department: string,
  purpose: string,
  category: ExpenseCategory,
  items: [string, number][],
  status: RequisitionStatus,
  raisedBy: string,
  raisedAt: string,
  movedAt: string,
  history: Requisition['history'],
  extra: Partial<Requisition> = {},
): Requisition => ({
  id, ledgerId, department, purpose, category, items: items.map(([description, amount]) => ({ description, amount: amount * 100 })), neededBy: '2027-01-10', attachments: [], status, raisedBy, raisedAt, movedAt,
  history: [{ at: raisedAt, by: raisedBy, action: 'Raised' }, ...history], ...extra,
});
export const INITIAL_REQUISITIONS: Requisition[] = [
  rq('RQ-0141', 'ahodwo', 'Media', 'Replace two wireless microphones', 'Departmental expenses', [['Shure wireless microphone × 2', 3600], ['Rechargeable batteries', 150]], 'With HOD', 'Bro. Kweku Mensah', '2026-12-21T09:00:00Z', '2026-12-21T09:00:00Z', [], { attachments: [{ name: 'mic-quote.pdf', sizeKb: 220, kind: 'pdf' }] }),
  rq('RQ-0142', 'ahodwo', 'Media', 'Projector bulb for the overflow room', 'Maintenance and repairs', [['Epson projector lamp', 950]], 'Draft', 'Bro. Richard Tetteh', '2026-12-22T15:00:00Z', '2026-12-22T15:00:00Z', []),
  rq('RQ-0138', 'ahodwo', 'Choir', 'Christmas cantata costumes', 'Church programmes', [['Robes × 24', 1920], ['Tailoring', 480]], 'With Admin', 'Sis. Abena Serwaa', '2026-12-15T10:00:00Z', '2026-12-17T12:00:00Z', [{ at: '2026-12-17T12:00:00Z', by: 'Mrs. Gloria Ankomah', action: 'HOD approved' }]),
  rq('RQ-0135', 'ahodwo', 'Ushering', 'Name badges and sashes', 'Departmental expenses', [['Printed badges × 40', 400], ['Sashes × 12', 240]], 'Awaiting approval', 'Bro. Eric Mensah', '2026-12-10T09:00:00Z', '2026-12-18T09:30:00Z', [
    { at: '2026-12-12T11:00:00Z', by: 'Deacon Francis Amoako', action: 'HOD approved' },
    { at: '2026-12-18T09:30:00Z', by: 'Mrs. Joyce Badu', action: 'Admin reviewed' },
  ]),
  rq('RQ-0133', 'ahodwo', "Children's ministry", 'Christmas party supplies', 'Church programmes', [['Gift packs × 150', 3750], ['Decorations', 600], ['Cake and drinks', 500]], 'Awaiting approval', 'Mrs. Vivian Addo', '2026-12-08T09:00:00Z', '2026-12-16T14:00:00Z', [
    { at: '2026-12-09T10:00:00Z', by: 'Mrs. Patience Amoah', action: 'HOD approved' },
    { at: '2026-12-16T14:00:00Z', by: 'Mrs. Joyce Badu', action: 'Admin reviewed' },
  ]),
  rq('RQ-0129', 'hq', 'Building committee', 'Scaffolding hire, auditorium phase 2', 'Capital expenditure', [['Scaffolding hire, 6 weeks', 14500], ['Transport and set up', 3500]], 'Awaiting approval', 'Elder Michael Darko', '2026-12-02T09:00:00Z', '2026-12-14T10:00:00Z', [
    { at: '2026-12-04T09:00:00Z', by: 'Elder Michael Darko', action: 'HOD approved' },
    { at: '2026-12-14T10:00:00Z', by: 'Mrs. Joyce Badu', action: 'Admin reviewed' },
  ], { attachments: [{ name: 'scaffold-quote.pdf', sizeKb: 380, kind: 'pdf' }] }),
  rq('RQ-0127', 'ahodwo', 'Youth', 'Youth camp transport deposit', 'Travel and transport', [['Bus hire deposit, 2 buses', 3200]], 'Approved', 'Bro. Yaw Owusu', '2026-12-01T09:00:00Z', '2026-12-19T16:00:00Z', [
    { at: '2026-12-03T09:00:00Z', by: 'Bro. Samuel Osei', action: 'HOD approved' },
    { at: '2026-12-10T10:00:00Z', by: 'Mrs. Joyce Badu', action: 'Admin reviewed' },
    { at: '2026-12-19T16:00:00Z', by: 'Mr. Kwame Adjei', action: 'Approved' },
  ]),
  rq('RQ-0122', 'ahodwo', 'Protocol', 'Guest speaker hospitality', 'Hostess and hosting', [['Hotel, 2 nights', 900], ['Meals', 350]], 'Paid', 'Mrs. Rita Asantewaa', '2026-11-25T09:00:00Z', '2026-12-09T11:00:00Z', [
    { at: '2026-11-26T09:00:00Z', by: 'Mrs. Rita Asantewaa', action: 'HOD approved' },
    { at: '2026-11-30T10:00:00Z', by: 'Mrs. Joyce Badu', action: 'Admin reviewed' },
    { at: '2026-12-02T10:00:00Z', by: 'Mr. Kwame Adjei', action: 'Approved' },
    { at: '2026-12-09T11:00:00Z', by: 'Mr. Kofi Owusu', action: 'Paid' },
  ], { expenseEntryId: 'fe-rq-0122' }),
  rq('RQ-0118', 'ahodwo', 'Welfare', 'Hospital bill support for a member', 'Welfare', [['Hospital bill', 2000]], 'Rejected', 'Deaconess Comfort Ansah', '2026-11-20T09:00:00Z', '2026-11-24T10:00:00Z', [
    { at: '2026-11-24T10:00:00Z', by: 'Mrs. Joyce Badu', action: 'Rejected', note: 'Welfare support goes through a Pastoral care welfare request, not a department requisition.' },
  ]),
];
const PAID_REQUISITION_ENTRY: FinanceEntry = {
  id: 'fe-rq-0122', ledgerId: 'ahodwo', type: 'Expense', date: '2026-12-09', category: 'Hostess and hosting', method: 'MoMo', network: 'MTN', amount: 125000, payee: 'Golden Tulip Kumasi', department: 'Protocol',
  description: 'Guest speaker hospitality', reference: '3245099120', requisitionId: 'RQ-0122', attachment: { name: 'hotel-invoice.pdf', sizeKb: 190, kind: 'pdf' }, source: 'Manual', status: 'Posted', recordedBy: 'Mr. Kofi Owusu', recordedAt: '2026-12-09T11:00:00Z',
};

/** Pastoral care welfare cases finance may pay against: reference and amount only. */

/* ================= Phase 2: reconciliation ================= */

export type AccountKind = 'MoMo wallet' | 'POS merchant' | 'Bank account';
export interface Account {
  id: string;
  ledgerId: LedgerId;
  kind: AccountKind;
  name: string;
  masked: string;
}
/** Which ledger methods settle into each account. Cash is counted, not reconciled. */
export const ACCOUNT_METHODS: Record<AccountKind, Method[]> = { 'MoMo wallet': ['MoMo'], 'POS merchant': ['POS'], 'Bank account': ['Bank transfer', 'Payment link'] };
export const ACCOUNTS: Account[] = LEDGERS.flatMap((l, i) => [
  { id: `${l.id}-momo`, ledgerId: l.id, kind: 'MoMo wallet' as const, name: 'MTN MoMo merchant', masked: `024 *** ${String(4581 + i * 37).slice(-4)}` },
  { id: `${l.id}-pos`, ledgerId: l.id, kind: 'POS merchant' as const, name: 'GCB POS terminal', masked: `**** ${String(2207 + i * 53).slice(-4)}` },
  { id: `${l.id}-bank`, ledgerId: l.id, kind: 'Bank account' as const, name: l.kind === 'hq' ? 'GCB Bank, Adum' : 'GCB Bank, branch account', masked: `**** ${String(5512 + i * 71).slice(-4)}` },
]);

export interface Reconciliation {
  accountId: string;
  month: string;
  status: 'Reconciled' | 'Not started';
  statementTotal: number;
  ledgerTotal: number;
  matched: number;
  unmatched: { side: 'statement' | 'ledger'; label: string; amount: number; reason: string }[];
  by?: string;
  at?: string;
}
/** October and November are reconciled everywhere except the HQ Central MoMo wallet for November. */
export const INITIAL_RECONCILIATIONS: Record<string, Reconciliation> = Object.fromEntries(
  ACCOUNTS.flatMap((a) =>
    ['2026-10', '2026-11'].map((m): [string, Reconciliation] => {
      const open = a.id === 'hq-momo' && m === '2026-11';
      return [`${a.id}|${m}`, { accountId: a.id, month: m, status: open ? 'Not started' : 'Reconciled', statementTotal: 0, ledgerTotal: 0, matched: 0, unmatched: [], by: open ? undefined : a.ledgerId === 'hq' ? 'Ms. Abena Nyarko' : LEDGERS.find((l) => l.id === a.ledgerId)!.treasurer, at: open ? undefined : `${m === '2026-10' ? '2026-11' : '2026-12'}-04T15:00:00Z` }];
    }),
  ),
);

export interface StatementLine {
  id: string;
  date: string;
  description: string;
  reference: string;
  amount: number;
}
/** Sample provider statement built from the ledger, with the usual real-world differences. */
export function sampleStatement(account: Account, month: string, entries: FinanceEntry[]): StatementLine[] {
  const rand = seeded(`stmt-${account.id}-${month}`);
  const methods = ACCOUNT_METHODS[account.kind];
  const mine = entries
    .filter((e) => e.ledgerId === account.ledgerId && e.status === 'Posted' && methods.includes(e.method) && e.date.startsWith(month) && e.amount > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const shift = (d: string, n: number) => {
    const x = new Date(`${d}T12:00:00Z`);
    x.setUTCDate(x.getUTCDate() + n);
    const out = x.toISOString().slice(0, 10);
    return out.startsWith(month) ? out : d;
  };
  const lines: StatementLine[] = [];
  mine.forEach((e, i) => {
    if (i === 3 || i === mine.length - 2) return; // Not yet on the statement (timing).
    const sign = e.type === 'Expense' || (e.type === 'Transfer' && e.direction === 'out') ? -1 : 1;
    const amount = i === 7 ? e.amount - 1000 : e.amount; // One line settled GHS 10 short.
    lines.push({ id: `st-${i}`, date: shift(e.date, rand() < 0.4 ? 1 : 0), description: sign > 0 ? `Credit ${e.giverName ?? e.payee ?? e.category}`.slice(0, 40) : `Debit ${e.payee ?? e.category}`.slice(0, 40), reference: e.reference ?? '', amount: sign * amount });
  });
  lines.push({ id: 'st-fee', date: `${month}-28`, description: account.kind === 'Bank account' ? 'Monthly account maintenance fee' : 'Merchant service charge', reference: `CHG${month.replace('-', '')}`, amount: -(account.kind === 'Bank account' ? 2500 : 1850) });
  lines.push({ id: 'st-unknown', date: `${month}-19`, description: 'Credit unidentified deposit', reference: `${account.kind === 'MoMo wallet' ? '32' : 'GCB'}88${Math.floor(rand() * 900000 + 100000)}`, amount: 15000 });
  return lines.sort((a, b) => a.date.localeCompare(b.date));
}
export const statementCsv = (lines: StatementLine[]) =>
  ['Txn date,Narration,Ref no,Amount (GHS)', ...lines.map((l) => [l.date, `"${l.description}"`, l.reference, (l.amount / 100).toFixed(2)].join(','))].join('\n');

/* ================= Phase 2: receipts ================= */

export interface ReceiptSettings {
  enabled: Record<LedgerId, boolean>;
  sms: string;
  header: { name: string; address: string; phone: string };
  numberFormat: string;
  nextNumber: number;
  churchApproved: boolean;
}
export const INITIAL_RECEIPTS: ReceiptSettings = {
  enabled: Object.fromEntries(LEDGERS.map((l) => [l.id, false])) as Record<LedgerId, boolean>,
  sms: 'Dear {first_name}, thank you for your {category} of GHS {amount} on {date}. Ref {ref}. God bless you. Gracefields Chapel',
  header: { name: 'Gracefields Chapel International', address: 'P.O. Box AH 1234, Ahodwo, Kumasi', phone: '+233 32 202 4455' },
  numberFormat: '{branch}-{yyyy}-{seq:5}',
  nextNumber: 418,
  churchApproved: false,
};
const BRANCH_CODES: Record<LedgerId, string> = { hq: 'HQC', ahodwo: 'AHD', 'branch-1': 'BR1', 'branch-2': 'BR2', 'branch-3': 'BR3', 'branch-4': 'BR4', 'branch-5': 'BR5', 'branch-6': 'BR6', 'branch-7': 'BR7', 'branch-8': 'BR8' };
export const formatReceiptNo = (format: string, ledgerId: LedgerId, seq: number, date = DEMO_TODAY) =>
  format
    .replace('{branch}', BRANCH_CODES[ledgerId])
    .replace('{yyyy}', date.slice(0, 4))
    .replace('{mm}', date.slice(5, 7))
    .replace(/\{seq(?::(\d))?\}/, (_, n) => String(seq).padStart(Number(n ?? 4), '0'));
export const fillSms = (tpl: string, v: { first_name: string; amount: string; category: string; date: string; ref: string }) =>
  tpl.replace(/\{(first_name|amount|category|date|ref)\}/g, (_, k: keyof typeof v) => v[k]);

/* Defined last: it draws on the transfers, pledges and requisitions above. */
export const INITIAL_ENTRIES: FinanceEntry[] = linkPledgePayments(
  [...BASE_ENTRIES, ...INITIAL_TRANSFERS.flatMap(transferEntries), PAID_REQUISITION_ENTRY],
  INITIAL_PLEDGES,
).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

/* ================= Phase 3: budgets ================= */

/** Monthly budget amounts in pesewas, keyed `${ledgerId}|${department}|${category}|${YYYY-MM}`. */
export type Budgets = Record<string, number>;
export const budgetKey = (ledgerId: LedgerId, department: string, category: ExpenseCategory, month: string) => `${ledgerId}|${department}|${category}|${month}`;
export const BUDGET_PERIODS: { id: string; label: string; months: string[] }[] = [
  { id: 'q4', label: 'Q4 2026 (Oct to Dec)', months: ['2026-10', '2026-11', '2026-12'] },
  ...MONTHS.map((m) => ({ id: m, label: monthLabel(m), months: [m] })),
];

/** Sample budgets: each line's average October/November spend plus 10 to 40%, with a few lines set tight. */
export const INITIAL_BUDGETS: Budgets = (() => {
  const rand = seeded('budgets');
  const sums = new Map<string, number>();
  for (const e of BASE_ENTRIES) {
    if (e.type !== 'Expense' || e.status !== 'Posted' || !(e.date.startsWith('2026-10') || e.date.startsWith('2026-11'))) continue;
    const k = `${e.ledgerId}|${e.department ?? 'General'}|${e.category}`;
    sums.set(k, (sums.get(k) ?? 0) + e.amount);
  }
  const out: Budgets = {};
  sums.forEach((total, k) => {
    const factor = rand() < 0.15 ? 0.85 : 1.1 + rand() * 0.3;
    const monthly = Math.round((total / 2) * factor / 10000) * 10000;
    if (monthly > 0) MONTHS.forEach((m) => (out[`${k}|${m}`] = monthly));
  });
  return out;
})();
export const budgetTone = (pct: number) => (pct > 100 ? 'over' : pct >= 80 ? 'near' : 'ok');

/* ================= Phase 3: projects and investments ================= */

export type ProjectStatus = 'Planned' | 'In progress' | 'Completed';
export interface Project {
  id: string;
  kind: 'Project' | 'Investment';
  name: string;
  ledgerId: LedgerId;
  /** Project: approved budget. Investment: amount placed. */
  budget: number;
  /** Spent before October 2026 (projects) or current value (investments). */
  spentBefore: number;
  status: ProjectStatus;
  start: string;
  end?: string;
  note?: string;
  /** Expense entries from October count towards a project when they match. */
  match?: { department?: string; payee?: string; category?: ExpenseCategory };
}
export const INITIAL_PROJECTS: Project[] = [
  { id: 'prj-auditorium', kind: 'Project', name: 'Ahodwo auditorium, phase 2', ledgerId: 'hq', budget: 120000000, spentBefore: 41850000, status: 'In progress', start: '2026-02-01', end: '2027-09-30', note: 'Roof structure, scaffolding and finishing.', match: { department: 'Building committee' } },
  { id: 'prj-br6-roof', kind: 'Project', name: 'Branch 6 roofing', ledgerId: 'branch-6', budget: 4500000, spentBefore: 1200000, status: 'In progress', start: '2026-09-01', end: '2027-01-31', match: { payee: 'Kumasi Roofing Ltd' } },
  { id: 'prj-mission-house', kind: 'Project', name: 'Mission house, Tamale', ledgerId: 'hq', budget: 35000000, spentBefore: 0, status: 'Planned', start: '2027-03-01', note: 'Waiting for land documents.' },
  { id: 'prj-sound', kind: 'Project', name: 'Main auditorium sound system', ledgerId: 'ahodwo', budget: 9800000, spentBefore: 9640000, status: 'Completed', start: '2026-03-01', end: '2026-07-31' },
  { id: 'inv-fd-gcb', kind: 'Investment', name: 'GCB fixed deposit, 1 year', ledgerId: 'hq', budget: 25000000, spentBefore: 27375000, status: 'In progress', start: '2026-04-15', end: '2027-04-15', note: '19% per year, rolls over at maturity.' },
  { id: 'inv-tbill', kind: 'Investment', name: '182-day Treasury bills', ledgerId: 'hq', budget: 10000000, spentBefore: 10540000, status: 'In progress', start: '2026-09-01', end: '2027-03-02' },
];
export const matchesProject = (p: Project, e: FinanceEntry) =>
  !!p.match &&
  e.type === 'Expense' &&
  e.ledgerId === p.ledgerId &&
  e.status === 'Posted' &&
  (!p.match.department || e.department === p.match.department) &&
  (!p.match.payee || e.payee === p.match.payee) &&
  (!p.match.category || e.category === p.match.category);

/* ================= Phase 3: online giving ================= */

export const ONLINE_PROVIDER = { name: 'Hubtel', alternatives: ['Paystack', 'ExpressPay'], toConfirm: true };
export const ONLINE_CATEGORIES: IncomeCategory[] = ['Tithes', 'General offerings', 'Thanksgiving', 'Missions/outreaches/crusades', 'Pledges', 'Welfare income'];
