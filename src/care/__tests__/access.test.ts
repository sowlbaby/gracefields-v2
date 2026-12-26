import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { canViewCare, careFor, CareCtx, emergencyAccess, visibleCare } from '../access';
import { careTabsFor } from '../menu';
import { viewLine } from '../log';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';

const store = sampleCare();
const ctx: CareCtx = { config: SAMPLE_CARE_CONFIG, grants: store.grants, now: CARE_TODAY };
const u = (id: string) => {
  const user = USER_BY_ID[id];
  assert.ok(user, `sample user ${id}`);
  return user;
};
const req = (id: string) => store.requests.find((r) => r.id === id)!;
const kase = (id: string) => store.cases.find((c) => c.id === id)!;
const ids = (list: { id: string }[]) => list.map((x) => x.id).sort();

describe('care access: per record, never by title', () => {
  it('a minister sees only items assigned to them or covered by a grant', () => {
    const mine = careFor(u('u-ampong'), store, ctx);
    assert.deepEqual(ids(mine.requests), ['pr-106']);
    assert.deepEqual(ids(mine.caseContent), ['cc-201'], 'the hospital visit, through cover');
    assert.equal(mine.journal.length, 0);
    assert.equal(mine.safeguarding.length, 0);
  });

  it('the Resident Pastor cannot see a request private to another pastor, in lists, counts or search', () => {
    const rp = u('u-mensah-d');
    assert.equal(canViewCare(rp, req('pr-103'), ctx), false);
    const seen = visibleCare(rp, store.requests, ctx);
    assert.ok(!seen.some((r) => r.id === 'pr-103'));
    // Search runs over visible records only, so the name cannot be found.
    assert.ok(!seen.some((r) => (r.personName ?? '').includes('Larbi') || r.text.includes('Peace at home')));
    assert.equal(seen.length, store.requests.filter((r) => r.branchId === 'ahodwo').length - 1, 'the total leaves it out');
    assert.equal(canViewCare(u('u-nkansah'), req('pr-103'), ctx), true, 'the pastor it was sent to sees it');
  });

  it('the Resident Pastor sees an anonymous request only until someone owns it', () => {
    const rp = u('u-mensah-d');
    assert.equal(canViewCare(rp, req('pr-104'), ctx), true);
    const owned = { ...req('pr-104'), ownerId: 'u-nkansah' };
    assert.equal(canViewCare(rp, owned, ctx), false);
    assert.equal(canViewCare(u('u-nkansah'), owned, ctx), true);
  });

  it('an anonymous request stores no name, person, account or submitter, and its log line holds no content', () => {
    const a = req('pr-104');
    assert.equal(a.personId, undefined);
    assert.equal(a.personName, undefined);
    assert.equal(a.submittedBy, undefined);
    const line = viewLine(a, 'Chrome on Android');
    assert.equal(line.what, 'Prayer request');
    assert.equal(line.record, 'PR-0104 · Chrome on Android');
  });

  it('every log line names only the kind, reference and device: never the person, need or category', () => {
    const records = [...store.requests, ...store.cases, ...store.safeguarding, ...store.welfare];
    for (const r of records) {
      const { what, record } = viewLine(r, 'Safari on iPhone');
      const text = `${what} ${record}`;
      const name = 'personName' in r ? r.personName : undefined;
      if (name) assert.ok(!text.includes(name), `${r.id} name`);
      if ('text' in r) assert.ok(!text.includes(r.text), `${r.id} text`);
      if ('category' in r) assert.ok(!text.includes(r.category), `${r.id} category`);
      if ('type' in r) assert.ok(!text.includes(r.type), `${r.id} type`);
      if ('need' in r) assert.ok(!text.includes(r.need), `${r.id} need`);
    }
  });

  it('someone named in a safeguarding concern cannot see it; the lead and deputy can; emergency access never opens it', () => {
    const sg = store.safeguarding[0];
    assert.equal(canViewCare(u('u-boadu'), sg, ctx), false, 'named deacon');
    assert.equal(canViewCare(u('u-badu'), sg, ctx), true, 'lead');
    assert.equal(canViewCare(u('u-darko'), sg, ctx), true, 'deputy');
    assert.equal(canViewCare(u('u-mensah-d'), sg, ctx), false, 'reporter has no access afterwards');
    assert.equal(emergencyAccess(u('u-mensah-d'), sg, 'Urgent: someone is at risk now', ctx).ok, false);
    // Even the lead is blocked when the concern is about them.
    assert.equal(canViewCare(u('u-badu'), { ...sg, namedUserIds: ['u-badu'], recipientId: 'u-darko' }, ctx), false);
  });

  it('Super Admin cannot open a journal or read a case; journals belong only to their owner', () => {
    const sa = u('u-sarfo');
    const all = careFor(sa, store, ctx);
    assert.equal(all.requests.length + all.cases.length + all.journal.length + all.safeguarding.length + all.welfare.length, 0);
    for (const j of store.journal) {
      for (const id of ['u-sarfo', 'u-asante', 'u-badu', 'u-mensah-d', 'u-nkansah'].filter((x) => x !== j.ownerId)) {
        assert.equal(canViewCare(u(id), j, ctx), false, `${id} opened ${j.id}`);
      }
      assert.equal(canViewCare(u(j.ownerId), j, ctx), true);
    }
    assert.equal(emergencyAccess(u('u-mensah-d'), store.journal[2], 'Urgent pastoral situation', ctx).ok, false);
  });

  it('Head of Administration, Church Secretary, Treasurers, HOD and Homecell leaders see no content', () => {
    for (const id of ['u-badu', 'u-osei', 'u-owusu-k', 'u-adjei-k', 'u-tetteh', 'u-adjei-y', 'u-mensah-e']) {
      const seen = careFor(u(id), store, ctx);
      assert.equal(seen.requests.length + seen.cases.length + seen.journal.length + seen.welfare.length, 0, id);
    }
  });

  it('a ministry head who submitted a request cannot read it afterwards', () => {
    assert.equal(req('pr-106').submittedBy, 'u-tetteh');
    assert.equal(canViewCare(u('u-tetteh'), req('pr-106'), ctx), false);
  });

  it('the General Overseer sees content only through a specific grant, and only until it ends', () => {
    const go = u('u-asante');
    assert.deepEqual(ids(careFor(go, store, ctx).caseContent), ['cc-202']);
    assert.equal(careFor(go, store, ctx).requests.length, 0);
    assert.equal(canViewCare(go, kase('cc-202'), { ...ctx, now: '2027-02-01T00:00:00.000Z' }), false, 'grant ended');
  });

  it('case notes: only the carers named on the case; the Resident Pastor gets an overview, never private cases', () => {
    const rp = u('u-mensah-d');
    assert.equal(canViewCare(rp, kase('cc-201'), ctx, 'read'), false, 'no notes');
    assert.equal(canViewCare(rp, kase('cc-201'), ctx, 'list'), true, 'overview');
    assert.equal(canViewCare(u('u-boadu'), kase('cc-201'), ctx), true, 'support carer');
    // Reassigned: the previous lead lost access at handover.
    assert.equal(canViewCare(u('u-nkansah'), kase('cc-204'), ctx, 'list'), false);
    const privateElsewhere = { ...kase('cc-204'), leadId: 'u-nkansah', previousLeadId: undefined };
    assert.equal(canViewCare(rp, privateElsewhere, ctx, 'list'), false, 'private case not even listed');
  });

  it('cover ends when the carer returns', () => {
    assert.equal(canViewCare(u('u-ampong'), kase('cc-201'), { ...ctx, now: '2027-01-11T00:00:00.000Z' }), false);
  });

  it('a Treasurer cannot open a welfare request; approvers can', () => {
    const w = store.welfare[0];
    assert.equal(canViewCare(u('u-owusu-k'), w, ctx, 'read', store), false);
    assert.equal(canViewCare(u('u-mensah-d'), w, ctx, 'read', store), true);
    assert.equal(canViewCare(u('u-asante'), w, ctx, 'read', store), true, 'above the branch limit: HQ');
  });

  it('emergency access: designated senior pastors only, with a reason, for 24 hours, alerting the owner and reviewer', () => {
    assert.equal(emergencyAccess(u('u-ampong'), req('pr-103'), 'Urgent: cannot reach the family', ctx).ok, false, 'not designated');
    assert.equal(emergencyAccess(u('u-mensah-d'), req('pr-103'), 'short', ctx).ok, false, 'reason too short');
    const r = emergencyAccess(u('u-mensah-d'), req('pr-103'), 'Urgent: cannot reach the family', ctx);
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.deepEqual(r.alert.sort(), ['u-badu', 'u-nkansah']);
    const withGrant = { ...ctx, grants: [...ctx.grants, r.grant] };
    assert.equal(canViewCare(u('u-mensah-d'), req('pr-103'), withGrant), true);
    assert.equal(canViewCare(u('u-mensah-d'), req('pr-103'), { ...withGrant, now: '2026-12-26T09:00:01.000Z' }), false, 'ends after 24 hours');
  });

  it('a member sees only their own named requests', () => {
    const m = u('u-agyemang');
    assert.deepEqual(ids(careFor(m, store, ctx).requests), ['pr-108']);
  });

  it('tabs: ministers and deacons see My care and Welfare (their own requests); Head of Administration sees Safeguarding, its counts and record requests; Super Admin sees none', () => {
    const tabs = (id: string) => careTabsFor(u(id), ctx).map((t) => t.id);
    assert.deepEqual(tabs('u-boadu'), ['my-care', 'welfare']);
    assert.deepEqual(tabs('u-ampong'), ['my-care', 'welfare', 'journal']);
    assert.deepEqual(tabs('u-badu'), ['safeguarding', 'reports', 'records']);
    assert.deepEqual(tabs('u-sarfo'), []);
    assert.deepEqual(tabs('u-owusu-k'), []);
    assert.deepEqual(tabs('u-danso'), ['my-care', 'prayer']);
    assert.deepEqual(tabs('u-mensah-d'), ['my-care', 'prayer', 'cases', 'visits', 'welfare', 'journal', 'reports']);
    assert.deepEqual(tabs('u-darko'), ['my-care', 'prayer', 'cases', 'visits', 'welfare', 'safeguarding', 'journal', 'reports']);
  });

  it('suspended people lose access at once', () => {
    assert.equal(canViewCare({ ...u('u-nkansah'), status: 'Suspended' }, req('pr-103'), ctx), false);
  });
});
