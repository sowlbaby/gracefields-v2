import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  addAccount,
  approveAccount,
  changeDetails,
  detailsOf,
  feeFor,
  optionsFor,
  rejectAccount,
  Result,
  sampleAccounts,
  setOn,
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

describe('no online payment yet', () => {
  it('fees are worked out for when a provider is connected', () => {
    const a = optionsFor(sampleAccounts(), 'ahodwo').find((o) => o.key === 'card')!.account;
    assert.deepEqual(feeFor(a, 10000), { fee: 195, total: 10195 });
  });

  it('nothing in the app starts or fakes a payment, asks for a PIN or card details, or saves giving in the browser', () => {
    const files = ['src/giving/giving.ts', 'src/giving/store.ts', 'src/pages/GivingAccountsPage.tsx', 'src/ledger/rules.ts', 'src/ledger/store.ts', 'src/ledger/useLedger.ts', 'src/pages/member/GivingTab.tsx', 'src/pages/member/LogPayment.tsx', 'src/pages/member/LedgerTab.tsx'];
    for (const f of files) {
      const s = readFileSync(f, 'utf8');
      assert.doesNotMatch(s, /(localStorage|sessionStorage|indexedDB)\s*\.\s*(setItem|open)/, f);
      assert.doesNotMatch(s, /aria-label="(MoMo )?PIN"|cvv|card number"|expiry|simulateProvider|startPayment/i, f);
    }
    assert.ok(!existsSync('src/pages/member/GiveFlow.tsx'));
  });
});
