import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  addAccount,
  applyOutcome,
  approveAccount,
  changeDetails,
  checkAgain,
  detailsOf,
  feeFor,
  markRecorded,
  optionsFor,
  outcomeFor,
  OnlinePayment,
  rejectAccount,
  Result,
  sampleAccounts,
  setOn,
  startPayment,
  StartInput,
  toRecord,
} from '../giving';

const AT = '2026-12-29T10:00:00.000Z';
const TREASURER = 'Mr. Kwame Adjei';
const GO = 'Rev. Kwabena Asante';
const BRANCH_TREASURER = 'Mr. Kofi Owusu';
const ok = <T,>(r: Result<T>) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as Extract<Result<T>, { ok: true }>;
};

describe('payment accounts per branch', () => {
  it('each branch has its own accounts; members of one branch never pay into another', () => {
    const list = sampleAccounts();
    const ahodwo = optionsFor(list, 'ahodwo');
    const b3 = optionsFor(list, 'branch-3');
    assert.ok(ahodwo.every((o) => o.account.ledgerId === 'ahodwo'));
    assert.ok(b3.every((o) => o.account.ledgerId === 'branch-3'));
    assert.deepEqual(b3.map((o) => o.key), ['momo-MTN', 'momo-Telecel', 'momo-AirtelTigo', 'card']);
  });

  it('routes each way to pay to the first live account that takes it; accounts waiting for approval are never offered', () => {
    const opts = optionsFor(sampleAccounts(), 'ahodwo');
    assert.equal(opts.find((o) => o.key === 'momo-MTN')!.account.provider, 'momo-api');
    assert.equal(opts.find((o) => o.key === 'momo-Telecel')!.account.provider, 'paystack');
    assert.equal(opts.find((o) => o.key === 'card')!.account.provider, 'paystack');
    assert.ok(!opts.some((o) => o.account.provider === 'moolre'), 'Moolre waits for approval');
  });

  it('a new account waits for someone else to approve it, and only church-level approvers can', () => {
    const list = sampleAccounts();
    const added = ok(addAccount(list, { ledgerId: 'branch-3', provider: 'moolre', testMode: true, merchantId: '10299', settlesTo: 'GCB · Branch 3', networks: ['MTN'], card: false, feePercent: 1, feePaidBy: 'church' }, TREASURER, AT));
    assert.equal(added.value.status, 'Waiting approval');
    assert.equal(approveAccount(added.accounts, added.value.id, TREASURER, true, AT).ok, false, 'not their own');
    assert.equal(approveAccount(added.accounts, added.value.id, BRANCH_TREASURER, false, AT).ok, false, 'branch treasurer cannot approve');
    const approved = ok(approveAccount(added.accounts, added.value.id, GO, true, AT));
    assert.equal(approved.value.status, 'Live');
  });

  it('changing where the money goes keeps the old details live until someone else approves', () => {
    const list = sampleAccounts();
    const a = list.find((x) => x.id === 'ga-branch-3-paystack')!;
    const changed = ok(changeDetails(list, a.id, { ...detailsOf(a), settlesTo: 'Someone else · 9999' }, TREASURER, AT));
    assert.equal(changed.value.settlesTo, a.settlesTo, 'still the approved account');
    assert.equal(optionsFor(changed.accounts, 'branch-3')[0].account.settlesTo, a.settlesTo);
    const refused = ok(rejectAccount(changed.accounts, a.id, GO, true, AT));
    assert.equal(refused.value.settlesTo, a.settlesTo);
    assert.equal(refused.value.status, 'Live');
    const again = ok(changeDetails(list, a.id, { ...detailsOf(a), settlesTo: 'GCB · new account 1234' }, TREASURER, AT));
    assert.equal(ok(approveAccount(again.accounts, a.id, GO, true, AT)).value.settlesTo, 'GCB · new account 1234');
  });

  it('refuses secret keys and ways to pay the provider does not offer', () => {
    const list = sampleAccounts();
    const base = { ledgerId: 'branch-1' as const, testMode: true, settlesTo: 'GCB', networks: [], card: true, feePercent: 1, feePaidBy: 'church' as const };
    assert.match((addAccount(list, { ...base, provider: 'paystack', merchantId: 'sk_live_abc' }, TREASURER, AT) as { why: string }).why, /secret key/);
    assert.equal(addAccount(list, { ...base, provider: 'moolre', merchantId: '1' }, TREASURER, AT).ok, false, 'Moolre takes no cards');
  });

  it('turning off is immediate; turning on again only for an approved account', () => {
    const list = sampleAccounts();
    const off = ok(setOn(list, 'ga-ahodwo-momo', false, TREASURER, AT));
    assert.ok(!optionsFor(off.accounts, 'ahodwo').some((o) => o.account.id === 'ga-ahodwo-momo'));
    assert.equal(optionsFor(off.accounts, 'ahodwo').find((o) => o.key === 'momo-MTN'), undefined, 'no other live account takes MTN at Ahodwo');
    ok(setOn(off.accounts, 'ga-ahodwo-momo', true, TREASURER, AT));
    assert.equal(setOn(list, 'ga-ahodwo-moolre', true, TREASURER, AT).ok, false);
  });
});

describe('giving online', () => {
  const opt = (key: string) => optionsFor(sampleAccounts(), 'ahodwo').find((o) => o.key === key)!;
  const input = (over: Partial<StartInput> = {}): StartInput => ({ key: 'k1', option: opt('momo-MTN'), amount: 10000, category: 'Tithes', giverId: 'p-5', giverName: 'Kofi Agyemang', phone: '0552194012', ...over });

  it('shows the fee: absorbed by the church, or added for the giver', () => {
    assert.deepEqual(feeFor(opt('momo-MTN').account, 10000), { fee: 100, total: 10000 });
    assert.deepEqual(feeFor(opt('card').account, 10000), { fee: 195, total: 10195 });
  });

  it('a second tap never charges twice', () => {
    const first = startPayment([], input(), AT);
    assert.ok(first.ok);
    const second = startPayment(first.payments, input(), AT);
    assert.ok(second.ok && second.again);
    assert.equal(second.ok && second.payments.length, 1);
  });

  it('checks the amount and the MoMo number; the reference never has a name and the number is masked', () => {
    assert.equal(startPayment([], input({ amount: 0 }), AT).ok, false);
    assert.equal(startPayment([], input({ phone: '12345' }), AT).ok, false);
    const r = startPayment([], input(), AT);
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.doesNotMatch(r.payment.reference, /kofi|agyemang/i);
    assert.equal(r.payment.phoneMasked, '055 *** 4012');
    assert.equal(r.payment.state, 'waiting');
  });

  it('every state: successful, failed, cancelled and still checking, then confirmed on check', () => {
    const run = (phone: string) => {
      const r = startPayment([], input({ phone }), AT);
      assert.ok(r.ok);
      if (!r.ok) throw new Error();
      return applyOutcome(r.payments, r.payment.id, outcomeFor(r.payment), AT)[0];
    };
    assert.equal(run('0552194012').state, 'successful');
    assert.equal(run('0550000000').state, 'failed');
    assert.equal(run('0551111111').state, 'cancelled');
    const checking = run('0552222222');
    assert.equal(checking.state, 'checking');
    assert.equal(checkAgain([checking], checking.id, AT)[0].state, 'successful');
  });

  it('a settled payment never changes, and a gift is recorded once only', () => {
    const r = startPayment([], input(), AT);
    if (!r.ok) throw new Error();
    let list: OnlinePayment[] = applyOutcome(r.payments, r.payment.id, { state: 'successful' }, AT);
    assert.equal(applyOutcome(list, r.payment.id, { state: 'failed' }, AT)[0].state, 'successful');
    assert.equal(toRecord(list).length, 1);
    assert.ok(list[0].providerRef?.startsWith('MM'));
    list = markRecorded(list, r.payment.id, 'e-1');
    list = markRecorded(list, r.payment.id, 'e-2');
    assert.equal(list[0].entryId, 'e-1');
    assert.equal(toRecord(list).length, 0);
  });

  it('only live accounts take payments', () => {
    const o = opt('momo-MTN');
    assert.equal(startPayment([], input({ option: { ...o, account: { ...o.account, status: 'Off' } } }), AT).ok, false);
  });

  it('the app never asks for a MoMo PIN or card details, and giving is not saved in the browser', () => {
    const screens = ['src/pages/member/GiveFlow.tsx', 'src/giving/giving.ts', 'src/giving/store.ts', 'src/pages/GivingAccountsPage.tsx'].map((f) => readFileSync(f, 'utf8'));
    for (const s of screens) {
      assert.doesNotMatch(s, /(localStorage|sessionStorage|indexedDB)\s*\.\s*(setItem|open)/);
      assert.doesNotMatch(s, /aria-label="(MoMo )?PIN"|cvv|card number|expiry/i);
    }
  });
});
