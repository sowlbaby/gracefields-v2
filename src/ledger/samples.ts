import { Campaign, Pledge } from '../data/financeData';
import { Ctx, Result, addForMember, changeRate, confirm, askDetails, decideReversal, emptyState, logPayment, recordFromIncome, requestReversal } from './rules';
import { Actor, GivingState, Income } from './types';

/**
 * Sample giving, built by running the real rules so it obeys them. Invented names only.
 * - Abena Owusu: fully up to date (tithe, welfare dues and pledge each month)
 * - Kofi Agyemang: a GHS 500 split payment waiting (300 tithe + 50 welfare + 150 pledge)
 * - Kwame Boakye (visitor): pledge to the Ahodwo children's block, part paid
 * - Yaw Mensah: a bank transfer finance needs more details on
 * - Efua Mensah: a cash tithe logged after the treasurer already entered it (possible duplicate)
 * - Ama Boateng: a tithe confirmed, then reversed and corrected
 * - Projects: Ahodwo children's block (branch) and Building fund (whole church)
 */

export const SAMPLE_ACTORS = {
  treasurer: { name: 'Mr. Kofi Owusu', personId: 'pt-kofi-owusu', role: 'branch-treasurer', branchId: 'ahodwo' },
  hq: { name: 'Mr. Kwame Adjei', personId: 'pt-kwame-adjei', role: 'hq-finance' },
  go: { name: 'Rev. Kwabena Asante', personId: 'pt-kwabena-asante', role: 'hq-finance' },
} satisfies Record<string, Actor>;

const member = (personId: string, name: string): Actor => ({ name, personId, role: 'member' });
const ABENA = member('pm-abena', 'Abena Owusu');
const KOFI = member('p-5', 'Kofi Agyemang');
const YAW = member('pm-yaw', 'Yaw Mensah');
const EFUA = member('pm-efua', 'Efua Mensah');
const AMA = member('pm-ama', 'Ama Boateng');

export const SAMPLE_DUES_PLAN = 'dues-welfare';

function must<T>(r: Result<T>): Extract<Result<T>, { ok: true }> {
  if (!r.ok) throw new Error(`Sample giving: ${r.why}`);
  return r as Extract<Result<T>, { ok: true }>;
}

export interface SampleGiving {
  state: GivingState;
  /** Income records the samples created, to add to Finance's entries. */
  income: Income[];
}

/** Every named tithe, welfare and pledge income already in Finance becomes a ledger line (entered by treasurers). */
function fromExisting(s: GivingState, entries: Income[]): GivingState {
  let state = s;
  // Originals first, so reversals find the line they correct.
  const named = entries.filter((e) => e.type === 'Income' && e.giverId && !e.anonymous && e.status === 'Posted').sort((a, b) => Number(!!a.reversalOf) - Number(!!b.reversalOf));
  for (const e of named) {
    const r = recordFromIncome(state, e, { name: e.recordedBy, role: 'hq-finance' }, e.recordedAt);
    if (r.ok) state = r.state;
  }
  // Seeding is not something a person did: keep the audit log for real actions.
  return { ...state, audit: s.audit };
}

export function sampleGiving(entries: Income[], pledges: Pledge[], campaigns: Campaign[]): SampleGiving {
  const { treasurer, hq, go } = SAMPLE_ACTORS;
  let state: GivingState = {
    ...emptyState(),
    projects: {
      'camp-building': { status: 'Open', branches: 'all', treasury: 'hq', art: 'building', showProgress: true, suggested: [50000, 100000, 200000] },
      'camp-missions': { status: 'Closed', branches: 'all', treasury: 'hq', art: 'missions', showProgress: true },
      'camp-anniversary': { status: 'Open', branches: 'all', treasury: 'hq', art: 'celebration', showProgress: false },
      'camp-ahodwo-children': { status: 'Open', branches: ['ahodwo'], treasury: 'ahodwo', art: 'children', showProgress: true, minimum: 5000 },
    },
    pledgeTerms: {
      'pl-member-kofi': { schedule: 'monthly', reminders: true },
      'pl-member-abena': { schedule: 'monthly', reminders: false },
      'pl-member-kwame': { schedule: 'monthly', reminders: true },
    },
    duesPlans: [{ id: SAMPLE_DUES_PLAN, name: 'Welfare dues', rates: [{ from: '2026-10', amount: 2500 }], covers: 'Support for members at bereavement, hospital stays and weddings', start: '2026-10', branches: 'all' }],
  };
  state = fromExisting(state, entries);
  const income: Income[] = [];
  const ctxAt = (today: string): Ctx => ({ today, pledges, campaigns, income: [...entries, ...income], isLocked: () => false, memberBranch: () => 'ahodwo' });
  const base = { branchId: 'ahodwo' as const };

  // Abena: tithe, welfare dues and her pledge each month, confirmed the next day.
  (
    [
      ['2026-10-04', '2026-10', 'MP261004.0915.A10441'],
      ['2026-11-01', '2026-11', 'MP261101.0907.A10872'],
      ['2026-12-06', '2026-12', 'MP261206.0930.A11205'],
    ] as const
  ).forEach(([date, month, reference], i) => {
    const logged = must(logPayment(state, { ...base, clientKey: `seed-abena-${i}`, memberId: 'pm-abena', memberName: 'Abena Owusu', method: 'momo', datePaid: date, reference, total: 42500, items: [{ purpose: 'tithe', amount: 30000, month }, { purpose: 'welfare', amount: 2500, months: [month] }, { purpose: 'pledge', amount: 10000, pledgeId: 'pl-member-abena' }] }, ABENA, ctxAt(date), `${date}T12:00:00.000Z`));
    const next = `${date.slice(0, 8)}${String(Number(date.slice(8)) + 1).padStart(2, '0')}`;
    const done = must(confirm(logged.state, logged.submission.id, treasurer, ctxAt(next), `${next}T09:30:00.000Z`));
    state = done.state;
    income.push(...done.income);
  });

  // A dues rate change from January: October to December keep GHS 25.
  state = must(changeRate(state, SAMPLE_DUES_PLAN, '2027-01', 3000, hq, '2026-12-01T10:00:00.000Z', '2026-12-01')).state;

  // Kwame pledged in church as a visitor; the treasurer records what he pays in cash.
  for (const [date, service] of [['2026-10-11', 'Sunday first service'], ['2026-11-08', 'Sunday first service']] as const) {
    const r = must(addForMember(state, { ...base, memberId: 'pm-kwame', memberName: 'Kwame Boakye', method: 'cash', datePaid: date, service, total: 40000, items: [{ purpose: 'pledge', amount: 40000, pledgeId: 'pl-member-kwame' }] }, treasurer, ctxAt(date), `${date}T13:00:00.000Z`));
    state = r.state;
    income.push(...r.income);
  }

  // Ama: a tithe confirmed at the wrong amount, reversed with a second person's approval, then the correct entry.
  {
    const logged = must(logPayment(state, { ...base, clientKey: 'seed-ama', memberId: 'pm-ama', memberName: 'Ama Boateng', method: 'momo', datePaid: '2026-11-15', reference: 'MP261115.0902.C55120', total: 20000, items: [{ purpose: 'tithe', amount: 20000, month: '2026-11' }] }, AMA, ctxAt('2026-11-15'), '2026-11-15T10:00:00.000Z'));
    const done = must(confirm(logged.state, logged.submission.id, treasurer, ctxAt('2026-11-16'), '2026-11-16T09:00:00.000Z'));
    income.push(...done.income);
    const line = done.state.ledger.find((l) => l.submissionId === logged.submission.id)!;
    const asked = must(requestReversal(done.state, line.id, 'Wrong amount: the statement shows GHS 150, not GHS 200', treasurer, '2026-11-19T15:00:00.000Z', { purpose: 'tithe', amount: 15000, month: '2026-11' }));
    const decided = must(decideReversal(asked.state, asked.reversal.id, true, go, ctxAt('2026-11-20'), '2026-11-20T08:45:00.000Z'));
    state = decided.state;
    income.push(...decided.income);
    const orig = income.findIndex((e) => e.id === decided.reversedIncome?.id);
    if (orig >= 0) income[orig] = { ...income[orig], reversedBy: decided.reversedIncome!.reversedBy };
  }

  // Yaw: a bank transfer finance cannot find yet.
  {
    const logged = must(logPayment(state, { ...base, clientKey: 'seed-yaw', memberId: 'pm-yaw', memberName: 'Yaw Mensah', method: 'bank', datePaid: '2026-12-14', reference: 'GCB-TRF-88213', total: 20000, items: [{ purpose: 'tithe', amount: 20000, month: '2026-12' }] }, YAW, ctxAt('2026-12-14'), '2026-12-14T19:20:00.000Z'));
    state = must(askDetails(logged.state, logged.submission.id, 'We cannot find this reference on the bank statement yet. Please add the screenshot of the transfer.', treasurer, '2026-12-16T10:05:00.000Z')).state;
  }

  // Efua: the treasurer entered her cash tithe at church; she logs it too, so it shows as a possible duplicate.
  {
    const r = must(addForMember(state, { ...base, memberId: 'pm-efua', memberName: 'Efua Mensah', method: 'cash', datePaid: '2026-12-20', service: 'Sunday first service', envelope: 'ENV 0412', total: 15000, items: [{ purpose: 'tithe', amount: 15000, month: '2026-12' }] }, treasurer, ctxAt('2026-12-20'), '2026-12-20T13:10:00.000Z'));
    state = r.state;
    income.push(...r.income);
    state = must(logPayment(state, { ...base, clientKey: 'seed-efua', memberId: 'pm-efua', memberName: 'Efua Mensah', method: 'cash', datePaid: '2026-12-20', service: 'Sunday first service', total: 15000, items: [{ purpose: 'tithe', amount: 15000, month: '2026-12' }], sure: true }, EFUA, ctxAt('2026-12-20'), '2026-12-20T18:40:00.000Z')).state;
  }

  // Kofi: GHS 500 split three ways, waiting for finance.
  state = must(logPayment(state, { ...base, clientKey: 'seed-kofi', memberId: 'p-5', memberName: 'Kofi Agyemang', method: 'momo', datePaid: '2026-12-21', reference: 'MP261221.1432.A10077', senderName: 'Akosua Agyemang', total: 50000, items: [{ purpose: 'tithe', amount: 30000, month: '2026-12' }, { purpose: 'welfare', amount: 5000, months: ['2026-11', '2026-12'] }, { purpose: 'pledge', amount: 15000, pledgeId: 'pl-member-kofi' }] }, KOFI, ctxAt('2026-12-21'), '2026-12-21T15:02:00.000Z')).state;

  return { state, income };
}
