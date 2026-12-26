import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { CareCtx } from '../access';
import { careTabsFor } from '../menu';
import { addUpdate, askPastor, markAnsweredByMember, markRecordReviewed, memberStatus, myRequests, passToPastor, recordRequestsFor, requestMyRecord, withdrawRequest } from '../portal';
import { careReport, shown, teamOverview } from '../reports';
import { approveTestimony, canOffer, offerTestimony, sharedTestimonies, withdrawTestimony } from '../testimonies';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';
import { CareStore } from '../types';

const u = (id: string) => USER_BY_ID[id];
const ctxOf = (s: CareStore, now = CARE_TODAY): CareCtx => ({ config: SAMPLE_CARE_CONFIG, grants: s.grants, now });
const ok = <T,>(r: { ok: true; store: CareStore; value: T } | { ok: false; why: string }) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as { ok: true; store: CareStore; value: T };
};
const req = (s: CareStore, id: string) => s.requests.find((r) => r.id === id)!;
const share = { text: 'I passed every exam. Thank you for praying.', where: ['Newsletter' as const], withName: false, until: '2027-06-30', consent: true };

describe('testimonies', () => {
  it('only after an answer, with consent; a pastor other than the writer approves; Media sees only approved words', () => {
    const s = sampleCare();
    const member = u('u-agyemang');
    assert.ok(canOffer(member, req(s, 'pr-108'), s, ctxOf(s)), 'the person may offer');
    assert.equal(canOffer(member, req(s, 'pr-101'), s, ctxOf(s)), false, 'not someone else’s');
    assert.equal(offerTestimony(member, req(s, 'pr-108'), { ...share, consent: false }, s, ctxOf(s)).ok, false, 'consent needed');
    const t = ok(offerTestimony(member, req(s, 'pr-108'), share, s, ctxOf(s)));
    assert.equal(t.value.name, undefined, 'no name when shared without one');
    assert.equal(sharedTestimonies(u('u-tetteh'), t.store, ctxOf(t.store)).some((x) => x.id === t.value.id), false, 'waiting is not shared');
    const a = ok(approveTestimony(u('u-mensah-d'), t.value, req(t.store, 'pr-108'), t.store, ctxOf(t.store)));
    const media = sharedTestimonies(u('u-tetteh'), a.store, ctxOf(a.store));
    assert.ok(media.some((x) => x.text === share.text && x.name === 'Shared without a name'));
    assert.ok(a.store.alerts.some((x) => x.userId === 'u-tetteh'));
    assert.deepEqual(sharedTestimonies(u('u-osei'), a.store, ctxOf(a.store)), [], 'secretary sees none');
  });

  it('the writer cannot approve their own; withdrawing removes the words and tells Media', () => {
    const s = sampleCare();
    const t = ok(offerTestimony(u('u-mensah-d'), req(s, 'pr-108'), share, s, ctxOf(s)));
    assert.equal(approveTestimony(u('u-mensah-d'), t.value, req(t.store, 'pr-108'), t.store, ctxOf(t.store)).ok, false);
    const before = s.alerts.length;
    assert.equal(withdrawTestimony(u('u-agyemang'), s.testimonies[0], req(s, 'pr-111'), s, ctxOf(s)).ok, false, 'not their testimony');
    const shared = sampleCare();
    const withdrawn = ok(withdrawTestimony(u('u-mensah-d'), shared.testimonies[0], req(shared, 'pr-111'), shared, ctxOf(shared)));
    assert.equal(withdrawn.value.text, '');
    assert.equal(sharedTestimonies(u('u-tetteh'), withdrawn.store, ctxOf(withdrawn.store)).length, 0);
    assert.ok(withdrawn.store.alerts.length > before && withdrawn.store.alerts.every((a) => !JSON.stringify(a).includes('hospital')));
  });
});

describe('member portal', () => {
  it('sees own named requests and a plain status; update, answered, withdraw, ask for a call', () => {
    let s = sampleCare();
    const m = u('u-agyemang');
    assert.deepEqual(myRequests(m, s).map((r) => r.id), ['pr-108']);
    const asked = ok(askPastor(m, 'Visit', undefined, s, CARE_TODAY, 'ahodwo', 'Kofi Agyemang'));
    s = asked.store;
    assert.equal(asked.value.privacy, 'pastors');
    assert.equal(memberStatus(asked.value), 'Received');
    s = ok(addUpdate(m, req(s, asked.value.id), 'My mother is home now.', s, CARE_TODAY)).store;
    assert.equal(req(s, asked.value.id).updates?.length, 1);
    s = ok(markAnsweredByMember(m, req(s, asked.value.id), s, CARE_TODAY)).store;
    assert.equal(req(s, asked.value.id).status, 'Answered');
    assert.equal(withdrawRequest(m, req(s, 'pr-101'), s, CARE_TODAY).ok, false, 'not someone else’s');
    const w = ok(withdrawRequest(m, req(s, asked.value.id), s, CARE_TODAY));
    assert.equal(memberStatus(w.value), 'Withdrawn');
  });

  it('asking to see my record goes to Administration, who pass it to the Resident Pastor to review', () => {
    const s0 = sampleCare();
    const m = u('u-agyemang');
    const r = ok(requestMyRecord(m, 'Kofi Agyemang', 'ahodwo', s0, CARE_TODAY));
    assert.equal(requestMyRecord(m, 'Kofi Agyemang', 'ahodwo', r.store, CARE_TODAY).ok, false, 'one at a time');
    assert.ok(recordRequestsFor(u('u-osei'), r.store).length === 1);
    assert.equal(recordRequestsFor(u('u-mensah-d'), r.store).length, 0, 'pastor sees it only once passed on');
    assert.equal(passToPastor(u('u-mensah-d'), r.value, r.store, CARE_TODAY).ok, false);
    const p = ok(passToPastor(u('u-osei'), r.value, r.store, CARE_TODAY));
    assert.equal(p.value.pastorId, 'u-mensah-d');
    ok(markRecordReviewed(u('u-mensah-d'), p.value, p.store, CARE_TODAY));
  });
});

describe('team overview and reports', () => {
  it('the Resident Pastor’s overview never counts a request private to another pastor (check 2)', () => {
    const s = sampleCare();
    const t = teamOverview(u('u-mensah-d'), s, ctxOf(s), 'Last Tuesday');
    assert.equal(t.workload.find((w) => w.userId === 'u-nkansah')?.requests ?? 0, s.requests.filter((r) => r.ownerId === 'u-nkansah' && r.privacy !== 'private' && r.status !== 'Closed' && r.status !== 'Answered').length);
    assert.ok(!t.unassigned.some((r) => r.privacy === 'private'));
    const rep = careReport(u('u-mensah-d'), s, ctxOf(s), { rule: 'Last Tuesday', welfareBudget: 0 });
    assert.equal(rep.byStatus.reduce((n, x) => n + x.value, 0), s.requests.filter((r) => r.branchId === 'ahodwo' && r.privacy !== 'private').length);
    assert.equal(rep.safeguarding, undefined, 'no safeguarding outside the lead’s report');
  });

  it('under 5 is hidden; safeguarding only in the lead’s report; tabs', () => {
    assert.equal(shown(3), 'Fewer than 5');
    assert.equal(shown(0), '0');
    assert.equal(shown(12), '12');
    const s = sampleCare();
    const lead = careReport(u('u-badu'), s, ctxOf(s), { rule: 'Last Tuesday', welfareBudget: 0 });
    assert.ok(lead.safeguarding && !lead.pastoral);
    const tabs = (id: string) => careTabsFor(u(id), ctxOf(s), s).map((t) => t.id);
    assert.deepEqual(tabs('u-tetteh'), ['testimonies']);
    assert.ok(tabs('u-osei').includes('records') && !tabs('u-osei').includes('reports'));
    assert.ok(careTabsFor(u('u-mensah-d'), ctxOf(s), s)[0].pages.some((p) => p.id === 'team'));
    assert.ok(!careTabsFor(u('u-nkansah'), ctxOf(s), s)[0].pages.some((p) => p.id === 'team'));
  });
});
