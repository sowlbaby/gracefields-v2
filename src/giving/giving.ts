import { IncomeCategory, LEDGERS, LedgerId, MOMO_NETWORKS, MomoNetwork } from '../data/financeData';

/**
 * Online giving (member spec M8, Phase 9, approved by the church on 29 Dec 2026).
 * Each branch has its own payment accounts with the providers the church uses. Treasury sets them up;
 * a second person approves any new account or changed payment details before members can use them,
 * so nobody can quietly send gifts to a different wallet.
 *
 * SERVER: holds every secret key, starts each payment with the provider, and records a gift only when the
 * provider confirms it to the server (webhook, then a status check). The app never sees a MoMo PIN or card
 * details. Until the server exists, a simulated provider stands in (see outcomeFor), and accounts run in test mode.
 */

/* ---------------- providers ---------------- */

export type ProviderId = 'momo-api' | 'paystack' | 'payswitch' | 'moolre';
export type PayKind = 'momo' | 'card';

export const PROVIDERS: Record<ProviderId, { name: string; kinds: PayKind[]; idLabel: string }> = {
  'momo-api': { name: 'MoMo API', kinds: ['momo'], idLabel: 'Collection account or merchant ID' },
  paystack: { name: 'Paystack', kinds: ['momo', 'card'], idLabel: 'Public key or subaccount code' },
  payswitch: { name: 'PaySwitch', kinds: ['momo', 'card'], idLabel: 'Merchant ID' },
  moolre: { name: 'Moolre', kinds: ['momo'], idLabel: 'Account number' },
};
export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

/* ---------------- accounts ---------------- */

export type AccountStatus = 'Live' | 'Waiting approval' | 'Off';

/** The payment details that move money. Changing any of them needs a second person's approval. */
export interface PayDetails {
  /** Public merchant or account id. Never a secret key. */
  merchantId: string;
  /** Where the provider pays the money out: bank account or wallet. */
  settlesTo: string;
  /** Mobile money networks this account takes (empty when it takes none). */
  networks: MomoNetwork[];
  card: boolean;
  /** Provider fee as a percentage of the gift. */
  feePercent: number;
  /** Who pays the fee: the church absorbs it, or the giver adds it on top. */
  feePaidBy: 'church' | 'giver';
}

export interface GivingAccount extends PayDetails {
  id: string;
  ledgerId: LedgerId;
  provider: ProviderId;
  status: AccountStatus;
  /** Test mode: the provider's sandbox. No real money moves. */
  testMode: boolean;
  /** Changes waiting for approval. The account keeps working with its current details until then. */
  pending?: { details: PayDetails; by: string; at: string };
  proposedBy?: string;
  history: { at: string; by: string; action: string }[];
}

export type Result<T> = { ok: true; value: T; accounts: GivingAccount[] } | { ok: false; why: string };

const DETAIL_KEYS: (keyof PayDetails)[] = ['merchantId', 'settlesTo', 'networks', 'card', 'feePercent', 'feePaidBy'];
export const detailsOf = (a: PayDetails): PayDetails => ({ merchantId: a.merchantId, settlesTo: a.settlesTo, networks: [...a.networks], card: a.card, feePercent: a.feePercent, feePaidBy: a.feePaidBy });
const sameDetails = (a: PayDetails, b: PayDetails) => DETAIL_KEYS.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

/** Checks a set of details against what the provider offers. Returns a plain reason, or null when fine. */
export function detailsProblem(provider: ProviderId, d: PayDetails): string | null {
  const p = PROVIDERS[provider];
  if (!d.merchantId.trim()) return `Enter the ${p.idLabel.toLowerCase()}.`;
  if (/^sk_|secret/i.test(d.merchantId)) return 'That looks like a secret key. Secret keys stay on the server; enter the public id only.';
  if (!d.settlesTo.trim()) return 'Enter where the money is paid out to.';
  if (d.networks.length && !p.kinds.includes('momo')) return `${p.name} does not take mobile money here.`;
  if (d.card && !p.kinds.includes('card')) return `${p.name} does not take cards.`;
  if (!d.networks.length && !d.card) return 'Choose at least one way to pay.';
  if (!(d.feePercent >= 0 && d.feePercent <= 10)) return 'The fee should be between 0 and 10 percent.';
  return null;
}

const put = (list: GivingAccount[], a: GivingAccount) => (list.some((x) => x.id === a.id) ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a]);
const logged = (a: GivingAccount, by: string, action: string, at: string): GivingAccount => ({ ...a, history: [...a.history, { at, by, action }] });

/** Treasury adds an account. It waits for approval before members can use it. */
export function addAccount(list: GivingAccount[], input: { ledgerId: LedgerId; provider: ProviderId; testMode: boolean } & PayDetails, by: string, at: string): Result<GivingAccount> {
  const why = detailsProblem(input.provider, input);
  if (why) return { ok: false, why };
  const a: GivingAccount = {
    id: `ga-${input.ledgerId}-${input.provider}-${list.length + 1}`,
    ledgerId: input.ledgerId,
    provider: input.provider,
    testMode: input.testMode,
    ...detailsOf(input),
    status: 'Waiting approval',
    proposedBy: by,
    history: [{ at, by, action: `Added ${PROVIDERS[input.provider].name}, waiting for approval` }],
  };
  return { ok: true, value: a, accounts: put(list, a) };
}

/** Treasury changes payment details. A live account keeps its current details until someone else approves. */
export function changeDetails(list: GivingAccount[], id: string, details: PayDetails, by: string, at: string): Result<GivingAccount> {
  const a = list.find((x) => x.id === id);
  if (!a) return { ok: false, why: 'Not found.' };
  const why = detailsProblem(a.provider, details);
  if (why) return { ok: false, why };
  if (sameDetails(a, details)) return { ok: false, why: 'Nothing changed.' };
  const next =
    a.status === 'Waiting approval'
      ? logged({ ...a, ...detailsOf(details), proposedBy: by }, by, 'Changed details before approval', at)
      : logged({ ...a, pending: { details: detailsOf(details), by, at } }, by, 'Changed payment details, waiting for approval', at);
  return { ok: true, value: next, accounts: put(list, next) };
}

/** What is waiting for this account's approver: a new account, or changed details. */
export const waitingApproval = (a: GivingAccount) => a.status === 'Waiting approval' || !!a.pending;
const proposerOf = (a: GivingAccount) => a.pending?.by ?? a.proposedBy;

/** Approval needs a different person from whoever proposed it. Only church-level approvers may approve. */
export function approveAccount(list: GivingAccount[], id: string, by: string, isApprover: boolean, at: string): Result<GivingAccount> {
  const a = list.find((x) => x.id === id);
  if (!a || !waitingApproval(a)) return { ok: false, why: 'Nothing is waiting for approval.' };
  if (!isApprover) return { ok: false, why: 'Only the Church Treasurer or the General Overseer can approve payment accounts.' };
  if (proposerOf(a) === by) return { ok: false, why: 'Someone else must approve a change you made.' };
  const next = a.pending
    ? logged({ ...a, ...a.pending.details, pending: undefined }, by, 'Approved the new payment details', at)
    : logged({ ...a, status: 'Live' }, by, 'Approved. Members can now give through it', at);
  return { ok: true, value: next, accounts: put(list, next) };
}

export function rejectAccount(list: GivingAccount[], id: string, by: string, isApprover: boolean, at: string): Result<GivingAccount> {
  const a = list.find((x) => x.id === id);
  if (!a || !waitingApproval(a)) return { ok: false, why: 'Nothing is waiting for approval.' };
  if (!isApprover) return { ok: false, why: 'Only the Church Treasurer or the General Overseer can approve payment accounts.' };
  const next = a.pending ? logged({ ...a, pending: undefined }, by, 'Refused the new payment details; the old ones stay', at) : logged({ ...a, status: 'Off' }, by, 'Refused the new account', at);
  return { ok: true, value: next, accounts: put(list, next) };
}

/** Turning off takes effect at once. Turning back on is allowed only for an account that was approved before. */
export function setOn(list: GivingAccount[], id: string, on: boolean, by: string, at: string): Result<GivingAccount> {
  const a = list.find((x) => x.id === id);
  if (!a) return { ok: false, why: 'Not found.' };
  if (on && !a.history.some((h) => h.action.startsWith('Approved'))) return { ok: false, why: 'This account has not been approved yet.' };
  if ((a.status === 'Live') === on) return { ok: false, why: 'Nothing changed.' };
  const next = logged({ ...a, status: on ? 'Live' : 'Off' }, by, on ? 'Turned on' : 'Turned off', at);
  return { ok: true, value: next, accounts: put(list, next) };
}

/* ---------------- what a member can use ---------------- */

export interface PayOption {
  key: string;
  kind: PayKind;
  network?: MomoNetwork;
  account: GivingAccount;
}

/** One option per way to pay for the branch: the first live account that takes it, in Treasury's order. */
export function optionsFor(list: GivingAccount[], ledgerId: LedgerId): PayOption[] {
  const live = list.filter((a) => a.ledgerId === ledgerId && a.status === 'Live');
  const out: PayOption[] = [];
  for (const n of MOMO_NETWORKS) {
    const a = live.find((x) => x.networks.includes(n));
    if (a) out.push({ key: `momo-${n}`, kind: 'momo', network: n, account: a });
  }
  const c = live.find((x) => x.card);
  if (c) out.push({ key: 'card', kind: 'card', account: c });
  return out;
}

/** Fee in pesewas, and what the giver pays in total. */
export function feeFor(a: PayDetails, amount: number) {
  const fee = Math.round((amount * a.feePercent) / 100);
  return { fee, total: a.feePaidBy === 'giver' ? amount + fee : amount };
}

/* ---------------- payments ---------------- */

export type PayState = 'waiting' | 'successful' | 'failed' | 'cancelled' | 'checking';

export interface OnlinePayment {
  id: string;
  /** One per review screen: a second tap returns the same payment instead of charging again. */
  key: string;
  ledgerId: LedgerId;
  accountId: string;
  provider: ProviderId;
  kind: PayKind;
  network?: MomoNetwork;
  /** MoMo number shown masked; the full number goes only to the provider. */
  phoneMasked?: string;
  amount: number;
  fee: number;
  total: number;
  category: IncomeCategory;
  giverId: string;
  giverName: string;
  pledgeId?: string;
  /** Our reference, sent to the provider. Never contains a name. */
  reference: string;
  providerRef?: string;
  state: PayState;
  reason?: string;
  testMode: boolean;
  createdAt: string;
  updatedAt: string;
  /** The finance entry, once the gift is recorded. Recorded once only. */
  entryId?: string;
  receiptNo?: string;
  /** Simulated provider only: the full number, to decide the test outcome. Not kept by the server. */
  testPhone?: string;
}

export const mask = (digits: string) => `${digits.slice(0, 3)} *** ${digits.slice(-4)}`;
const shortOf = (l: LedgerId) => LEDGERS.find((x) => x.id === l)?.short ?? 'GF';

export interface StartInput {
  key: string;
  option: PayOption;
  amount: number;
  category: IncomeCategory;
  giverId: string;
  giverName: string;
  phone?: string;
  pledgeId?: string;
}

export type StartResult = { ok: true; payment: OnlinePayment; payments: OnlinePayment[]; again: boolean } | { ok: false; why: string };

/** Starts a payment. The same key never starts a second one. */
export function startPayment(payments: OnlinePayment[], input: StartInput, at: string, seq = payments.length + 1): StartResult {
  const same = payments.find((p) => p.key === input.key);
  if (same) return { ok: true, payment: same, payments, again: true };
  if (!(input.amount > 0)) return { ok: false, why: 'Choose or enter an amount above 0.' };
  if (input.amount > 5_000_000) return { ok: false, why: 'For gifts over GHS 50,000, please speak to the Treasurer.' };
  const a = input.option.account;
  if (a.status !== 'Live') return { ok: false, why: 'This way to pay is not available right now.' };
  const digits = (input.phone ?? '').replace(/\D/g, '');
  if (input.option.kind === 'momo' && !/^0\d{9}$/.test(digits)) return { ok: false, why: 'Enter a 10 digit MoMo number, for example 055 219 4012.' };
  const { fee, total } = feeFor(a, input.amount);
  const p: OnlinePayment = {
    id: `op-${seq}`,
    key: input.key,
    ledgerId: a.ledgerId,
    accountId: a.id,
    provider: a.provider,
    kind: input.option.kind,
    network: input.option.network,
    phoneMasked: input.option.kind === 'momo' ? mask(digits) : undefined,
    amount: input.amount,
    fee,
    total,
    category: input.category,
    giverId: input.giverId,
    giverName: input.giverName,
    pledgeId: input.pledgeId,
    reference: `GF-${shortOf(a.ledgerId)}-${at.replace(/\D/g, '').slice(2, 12)}-${seq}`,
    state: 'waiting',
    testMode: a.testMode,
    createdAt: at,
    updatedAt: at,
    testPhone: input.option.kind === 'momo' ? digits : undefined,
  };
  return { ok: true, payment: p, payments: [...payments, p], again: false };
}

/**
 * The simulated provider's answer. Test numbers, as providers' sandboxes use:
 * ending 0000 fails (not enough money), 1111 is cancelled on the phone, 2222 stays unconfirmed until checked.
 */
export function outcomeFor(p: OnlinePayment): { state: PayState; reason?: string } {
  const tail = p.testPhone?.slice(-4);
  if (tail === '0000') return { state: 'failed', reason: 'Not enough money in the wallet.' };
  if (tail === '1111') return { state: 'cancelled', reason: 'The prompt was declined on the phone.' };
  if (tail === '2222') return { state: 'checking' };
  return { state: 'successful' };
}

const PREFIX: Record<ProviderId, string> = { 'momo-api': 'MM', paystack: 'PSK', payswitch: 'PSW', moolre: 'MLR' };

/** The provider's confirmation. Only waiting or checking payments move; a settled one never changes again. */
export function applyOutcome(payments: OnlinePayment[], id: string, outcome: { state: PayState; reason?: string }, at: string): OnlinePayment[] {
  return payments.map((p) => {
    if (p.id !== id || (p.state !== 'waiting' && p.state !== 'checking')) return p;
    const providerRef = outcome.state === 'successful' ? `${PREFIX[p.provider]}${p.reference.replace(/\D/g, '').slice(-9)}` : p.providerRef;
    return { ...p, state: outcome.state, reason: outcome.reason, providerRef, updatedAt: at, testPhone: outcome.state === 'checking' ? p.testPhone : undefined };
  });
}

/** "Check again" on an unconfirmed payment asks the provider for its status. The test provider confirms it then. */
export const checkAgain = (payments: OnlinePayment[], id: string, at: string) => applyOutcome(payments, id, { state: 'successful' }, at);

/** Successful payments not yet in the ledger. */
export const toRecord = (payments: OnlinePayment[]) => payments.filter((p) => p.state === 'successful' && !p.entryId);

export const markRecorded = (payments: OnlinePayment[], id: string, entryId: string, receiptNo?: string) => payments.map((p) => (p.id === id && !p.entryId ? { ...p, entryId, receiptNo } : p));

export const STATE_WORDS: Record<PayState, string> = {
  waiting: 'Waiting',
  successful: 'Successful',
  failed: 'Failed',
  cancelled: 'Cancelled',
  checking: 'Still checking',
};

/* ---------------- sample accounts ---------------- */

const AT = '2026-12-29T08:00:00.000Z';
const live = (a: Omit<GivingAccount, 'status' | 'history' | 'testMode'>): GivingAccount => ({
  ...a,
  status: 'Live',
  testMode: true,
  proposedBy: 'Mr. Kwame Adjei',
  history: [
    { at: AT, by: 'Mr. Kwame Adjei', action: `Added ${PROVIDERS[a.provider].name}, waiting for approval` },
    { at: AT, by: 'Rev. Kwabena Asante', action: 'Approved. Members can now give through it' },
  ],
});

/** Every branch has its own accounts. Ahodwo uses all four providers to show the choices; Moolre waits for approval. */
export function sampleAccounts(): GivingAccount[] {
  const out: GivingAccount[] = [
    live({ id: 'ga-ahodwo-momo', ledgerId: 'ahodwo', provider: 'momo-api', merchantId: 'GFC-AHODWO-COLL', settlesTo: 'MTN MoMo wallet 055 000 0000 · Gracefields Chapel Ahodwo', networks: ['MTN'], card: false, feePercent: 1, feePaidBy: 'church' }),
    live({ id: 'ga-ahodwo-paystack', ledgerId: 'ahodwo', provider: 'paystack', merchantId: 'ACCT_ahodwo01', settlesTo: 'GCB Adum · Gracefields Chapel Ahodwo · 1021 3040 5060', networks: ['Telecel', 'AirtelTigo'], card: true, feePercent: 1.95, feePaidBy: 'giver' }),
    live({ id: 'ga-ahodwo-payswitch', ledgerId: 'ahodwo', provider: 'payswitch', merchantId: 'TTM-00412', settlesTo: 'Ecobank Kejetia · Gracefields Chapel Ahodwo · 1441 0000 2210', networks: [], card: true, feePercent: 1.5, feePaidBy: 'church' }),
    {
      id: 'ga-ahodwo-moolre',
      ledgerId: 'ahodwo',
      provider: 'moolre',
      merchantId: '10234455',
      settlesTo: 'GCB Adum · Gracefields Chapel Ahodwo · 1021 3040 5060',
      networks: ['MTN', 'Telecel', 'AirtelTigo'],
      card: false,
      feePercent: 1,
      feePaidBy: 'church',
      status: 'Waiting approval',
      testMode: true,
      proposedBy: 'Mr. Kofi Owusu',
      history: [{ at: AT, by: 'Mr. Kofi Owusu', action: 'Added Moolre, waiting for approval' }],
    },
  ];
  for (const l of LEDGERS.filter((x) => x.id !== 'ahodwo')) {
    const n = l.short.replace(/\D/g, '') || '0';
    out.push(live({ id: `ga-${l.id}-paystack`, ledgerId: l.id, provider: 'paystack', merchantId: `ACCT_${l.id.replace('-', '')}`, settlesTo: `GCB · Gracefields Chapel ${l.name} · 1021 3040 50${n.padStart(2, '0')}`, networks: ['MTN', 'Telecel', 'AirtelTigo'], card: true, feePercent: 1.95, feePaidBy: 'giver' }));
  }
  return out;
}
