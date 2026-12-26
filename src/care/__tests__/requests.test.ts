import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx } from '../access';
import { accept, assign, changePrivacy, createRequest, displayName, filterRequests, logCaseContact, logContact, NewRequest, passOn, setStatus, todayFor } from '../requests';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';
import { CareStore } from '../types';

const u = (id: string) => USER_BY_ID[id];
const base = (): CareStore => sampleCare();
const ctxOf = (s: CareStore): CareCtx => ({ config: SAMPLE_CARE_CONFIG, grants: s.grants, now: CARE_TODAY });
const named: NewRequest = { personId: 'p-new', personName: 'Esi Owusu', anonymous: false, category: 'Health', text: 'Strength this week.', privacy: 'pastors', wantsContact: true, contactBy: 'Call', source: 'Pastor', branchId: 'ahodwo' };
const ok = <T,>(r: { ok: true; store: CareStore; value: T } | { ok: false; why: string }) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as { ok: true; store: CareStore; value: T };
};

describe('prayer requests', () => {
  it('an anonymous request keeps no name, person, submitter or contact, even if they were passed in', () => {
    const r = ok(createRequest(u('u-agyemang'), { ...named, anonymous: true, privacy: 'pastors' }, base(), CARE_TODAY)).value;
    assert.equal(r.privacy, 'anonymous');
    for (const k of ['personId', 'personName', 'submittedBy', 'contactBy', 'sentTo'] as const) assert.equal(r[k], undefined, k);
    assert.equal(r.wantsContact, false);
    assert.equal(r.activity[0].by, 'anonymous', 'not even in its activity');
    assert.ok(!JSON.stringify(r).includes('u-agyemang') && !JSON.stringify(r).includes('Esi Owusu'));
  });

  it('a ministry head can send a request but cannot read it afterwards', () => {
    const res = ok(createRequest(u('u-tetteh'), named, base(), CARE_TODAY));
    assert.equal(res.value.submittedBy, 'u-tetteh');
    assert.equal(canViewCare(u('u-tetteh'), res.value, ctxOf(res.store)), false);
    assert.equal(canViewCare(u('u-mensah-d'), res.value, ctxOf(res.store)), true, 'waits with the Resident Pastor');
  });

  it('a member sending their own request is the person, not a submitter, and sees it', () => {
    const me = u('u-agyemang');
    const res = ok(createRequest(me, { ...named, personId: me.personId, personName: me.name, source: 'Member portal', privacy: 'team' }, base(), CARE_TODAY));
    assert.equal(res.value.submittedBy, undefined);
    assert.equal(canViewCare(me, res.value, ctxOf(res.store)), true);
  });

  it('private goes straight to the chosen pastor; the Resident Pastor cannot see it', () => {
    assert.equal(createRequest(u('u-osei'), { ...named, privacy: 'private' }, base(), CARE_TODAY).ok, false, 'needs a pastor');
    assert.equal(createRequest(u('u-osei'), { ...named, privacy: 'private', sentTo: 'u-ampong' }, base(), CARE_TODAY).ok, false, 'a minister is not a pastor');
    const res = ok(createRequest(u('u-osei'), { ...named, privacy: 'private', sentTo: 'u-nkansah' }, base(), CARE_TODAY));
    assert.equal(res.value.ownerId, 'u-nkansah');
    assert.equal(canViewCare(u('u-mensah-d'), res.value, ctxOf(res.store)), false);
    assert.equal(canViewCare(u('u-osei'), res.value, ctxOf(res.store)), false, 'the Secretary who typed it');
  });

  it('references go up by one and text is required and short', () => {
    const s = base();
    assert.equal(ok(createRequest(u('u-mensah-d'), named, s, CARE_TODAY)).value.ref, 'PR-0112');
    assert.equal(createRequest(u('u-mensah-d'), { ...named, text: '  ' }, s, CARE_TODAY).ok, false);
    assert.equal(createRequest(u('u-mensah-d'), { ...named, text: 'x'.repeat(501) }, s, CARE_TODAY).ok, false);
  });

  it('assign, accept, pass on: only the Resident Pastor or the owner; private stays with its pastor', () => {
    const s = base();
    const r = s.requests.find((x) => x.id === 'pr-110')!;
    assert.equal(assign(u('u-ampong'), r, 'u-ampong', s, ctxOf(s)).ok, false, 'a minister cannot take it');
    assert.equal(assign(u('u-mensah-d'), r, 'u-adjei-k', s, ctxOf(s)).ok, false, 'not a carer in this branch');
    const a = ok(assign(u('u-mensah-d'), r, 'u-ampong', s, ctxOf(s)));
    assert.equal(canViewCare(u('u-ampong'), a.value, ctxOf(a.store)), true, 'the new owner can now open it');
    assert.equal(todayFor(u('u-ampong'), a.store, ctxOf(a.store)).newToYou.some((x) => x.id === 'pr-110'), true);
    const acc = ok(accept(u('u-ampong'), a.value, a.store, ctxOf(a.store)));
    assert.ok(acc.value.acceptedAt);
    const back = ok(passOn(u('u-ampong'), acc.value, acc.store, ctxOf(acc.store)));
    assert.equal(back.value.ownerId, undefined);
    assert.equal(canViewCare(u('u-ampong'), back.value, ctxOf(back.store)), false, 'access ends when passed on');
    const priv = s.requests.find((x) => x.id === 'pr-103')!;
    assert.equal(passOn(u('u-nkansah'), priv, s, ctxOf(s)).ok, false);
    assert.equal(assign(u('u-nkansah'), priv, 'u-mensah-d', s, ctxOf(s)).ok, false);
  });

  it('log contact in three taps moves the status and sets the next date; nobody else can log', () => {
    const s = base();
    const r = s.requests.find((x) => x.id === 'pr-102')!;
    assert.equal(logContact(u('u-nkansah'), r, { what: 'Called', how: 'Went well', nextDays: 3 }, s, ctxOf(s)).ok, false);
    const res = ok(logContact(u('u-mensah-d'), r, { what: 'Called', how: 'Went well', nextDays: 3 }, s, ctxOf(s)));
    assert.equal(res.value.status, 'Followed up');
    assert.equal(res.value.nextDate, '2026-12-28');
    assert.equal(res.value.activity.at(-1)!.action, 'Called · Went well', 'activity says what happened, not what was said');
    const c = s.cases.find((x) => x.id === 'cc-202')!;
    assert.equal(ok(logCaseContact(u('u-mensah-d'), c, { what: 'Visited', how: 'Needs more care', nextDays: 7 }, s, ctxOf(s))).value.nextDate, '2027-01-01');
    assert.equal(logCaseContact(u('u-mensah-d'), s.cases.find((x) => x.id === 'cc-201')!, { what: 'Visited', how: 'Went well', nextDays: 1 }, s, ctxOf(s)).ok, false, 'overview only');
  });

  it('answer, close with a reason, reopen', () => {
    const s = base();
    const r = s.requests.find((x) => x.id === 'pr-102')!;
    const ans = ok(setStatus(u('u-mensah-d'), r, 'Answered', s, ctxOf(s)));
    assert.equal(setStatus(u('u-mensah-d'), ans.value, 'Closed', ans.store, ctxOf(ans.store)).ok, false, 'needs a reason');
    const closed = ok(setStatus(u('u-mensah-d'), ans.value, 'Closed', ans.store, ctxOf(ans.store), 'Prayer answered'));
    assert.equal(logContact(u('u-mensah-d'), closed.value, { what: 'Called', how: 'Went well', nextDays: 0 }, closed.store, ctxOf(closed.store)).ok, false, 'closed is read only');
    assert.equal(ok(setStatus(u('u-mensah-d'), closed.value, 'Reopen', closed.store, ctxOf(closed.store))).value.status, 'Open');
  });

  it('more private is allowed; less private needs recorded consent; anonymous never changes', () => {
    const s = base();
    const r = s.requests.find((x) => x.id === 'pr-102')!;
    assert.equal(changePrivacy(u('u-mensah-d'), r, 'team', s, ctxOf(s)).ok, false);
    const less = ok(changePrivacy(u('u-mensah-d'), r, 'team', s, ctxOf(s), 'Kojo agreed on the phone'));
    assert.equal(less.value.consent.length, 1);
    const more = ok(changePrivacy(u('u-mensah-d'), r, 'private', s, ctxOf(s)));
    assert.equal(more.value.sentTo, 'u-mensah-d');
    assert.equal(changePrivacy(u('u-mensah-d'), s.requests.find((x) => x.id === 'pr-104')!, 'pastors', s, ctxOf(s), 'x').ok, false);
  });

  it('the prayer team sees the name only when the person allowed it', () => {
    const s = base();
    const team = u('u-danso');
    assert.equal(displayName(team, s.requests.find((x) => x.id === 'pr-105')!, ctxOf(s)), 'Name withheld');
    assert.equal(displayName(team, s.requests.find((x) => x.id === 'pr-101')!, ctxOf(s)), 'Ama Serwaa');
    assert.equal(displayName(u('u-mensah-d'), s.requests.find((x) => x.id === 'pr-105')!, ctxOf(s)), 'Akua Frempong');
  });

  it('Today: urgent and overdue first, new to accept, coming up this week; only the carer’s own items', () => {
    const s = base();
    const t = todayFor(u('u-mensah-d'), s, ctxOf(s));
    assert.deepEqual(t.newToYou.map((r) => r.id), ['pr-109']);
    assert.ok(t.needsNow.some((r) => r.id === 'pr-102'), 'overdue call');
    assert.ok(t.needsNow.some((r) => r.id === 'cc-203'), 'urgent case');
    assert.ok(t.comingUp.some((r) => r.id === 'cc-202'));
    const all = [...t.needsNow, ...t.today, ...t.newToYou, ...t.comingUp].map((r) => r.id);
    assert.ok(!all.includes('pr-103') && !all.includes('pr-101') && !all.includes('cc-201'), 'not other carers’ items');
    assert.equal(t.people, 3);
  });

  it('filters run over visible requests only', () => {
    const s = base();
    const f = filterRequests(s.requests, { category: 'Family', branch: 'ahodwo' }, CARE_TODAY).map((r) => r.id).sort();
    assert.deepEqual(f, ['pr-103', 'pr-110']);
    assert.deepEqual(filterRequests(s.requests, { owner: 'none' }, CARE_TODAY).map((r) => r.id).sort(), ['pr-104', 'pr-105', 'pr-110']);
  });
});
