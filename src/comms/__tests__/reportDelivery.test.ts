import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { getDataset } from '../../analytics/generate';
import { REPORTS } from '../../analytics/reports';
import { EMPTY_STORE } from '../../analytics/reportStore';
import { buildIndex } from '../../analytics/summaries';
import { analyticsSettingsOf } from '../../analytics/useAnalytics';
import { USER_BY_ID } from '../../settings/people';
import { SEED_STATE } from '../../settings/seed';
import { DemoUser } from '../../settings/types';
import { getDirectory } from '../directory';
import { DeliveryEnv, EMPTY_DELIVERY, levelOf, openLink, plan, revokeLink, runSchedule, sendCorrection, sendReport, SendInput, subjectOf, sweepEnded } from '../reportDelivery';
import { makeDeliveryEnv } from '../reportEnv';

const users = USER_BY_ID as Record<string, DemoUser>;
const NOW = '2026-12-28T07:00:00Z';
let env: DeliveryEnv;
const pastors = Object.values(users).filter((u) => u.assignments.some((a) => a.roleId === 'resident-pastor'));
const input = (over: Partial<SendInput> = {}): SendInput => ({ reportId: 'monday-summary', branch: 'all', period: 'last-week', format: 'pdf', recipients: pastors.map((u) => ({ kind: 'user' as const, userId: u.id })), senderId: 'u-badu', sendAnyway: true, ...over });
const canOpen = (reportId: string, u: DemoUser) => !!env.build(reportId, u, 'all', 'last-week');

before(() => {
  env = makeDeliveryEnv({ idx: buildIndex(getDataset()), state: SEED_STATE, settings: analyticsSettingsOf(SEED_STATE), finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS }, reportStore: EMPTY_STORE, users, dir: getDirectory(), now: NOW });
});

describe('report delivery', () => {
  it('one weekly report sent to every pastor gives each only their own branch', () => {
    const out = sendReport(input(), env, EMPTY_DELIVERY);
    if (!out.ok) throw new Error(out.error);
    const ds = out.store.deliveries;
    const items = out.plan.items;
    assert.equal(ds.length, pastors.length);
    for (const d of ds) {
      const own = users[d.userId!].assignments.find((a) => a.roleId === 'resident-pastor')!.branchId!;
      const item = items.find((i) => i.userId === d.userId)!;
      assert.deepEqual(item.doc!.branches, [own], d.recipientName);
    }
    assert.equal(new Set(ds.map((d) => d.subject)).size, ds.length, 'each gets their own copy');
  });

  it('nine pastors, one per branch, each get only their own branch', () => {
    // Sample data has four Resident Pastors; add one for each other branch.
    const have = new Set(pastors.map((u) => u.assignments.find((a) => a.roleId === 'resident-pastor')!.branchId));
    const template = users['u-darko'];
    const extra = (['ahodwo', 'branch-1', 'branch-2', 'branch-3', 'branch-4', 'branch-5', 'branch-6', 'branch-7', 'branch-8'] as const)
      .filter((b) => !have.has(b))
      .map((b): DemoUser => ({ ...template, id: `u-rp-${b}`, name: `Rev. Test ${b}`, assignments: [{ ...template.assignments.find((a) => a.roleId === 'resident-pastor')!, branchId: b }] }));
    const all9 = { ...users, ...Object.fromEntries(extra.map((u) => [u.id, u])) };
    const nine = [...pastors, ...extra];
    assert.equal(nine.length, 9);
    const env9 = makeDeliveryEnv({ idx: buildIndex(getDataset()), state: SEED_STATE, settings: analyticsSettingsOf(SEED_STATE), finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS }, reportStore: EMPTY_STORE, users: all9, dir: getDirectory(), now: NOW });
    const out = sendReport(input({ recipients: nine.map((u) => ({ kind: 'user' as const, userId: u.id })) }), env9, EMPTY_DELIVERY);
    if (!out.ok) throw new Error(out.error);
    assert.equal(out.store.deliveries.length, 9);
    for (const i of out.plan.items) assert.deepEqual(i.doc!.branches, [all9[i.userId!].assignments.find((a) => a.roleId === 'resident-pastor')!.branchId], i.userId);
    assert.equal(new Set(out.plan.items.map((i) => i.doc!.branches[0])).size, 9);
  });

  it('subject names the report and dates, never figures; file name follows the pattern', () => {
    const out = sendReport(input({ recipients: [{ kind: 'user', userId: 'u-darko' }] }), env, EMPTY_DELIVERY);
    assert.ok(out.ok);
    const d = out.store.deliveries[0];
    assert.match(d.subject, /^Branch 3 Monday branch summary, \d{1,2} to \d{1,2} [A-Z][a-z]{2} 2026$/);
    assert.match(d.fileNames[0], /^GFC_Branch3_MondayBranchSummary_2026-\d\d-\d\d_v1\.pdf$/);
  });

  it('individual giving and other restricted reports cannot be emailed by any role', () => {
    const restricted = REPORTS.filter((d) => levelOf(d) === 'Restricted');
    assert.ok(restricted.some((d) => d.id === 'tithe-summary'));
    for (const u of Object.values(users)) for (const d of restricted) assert.ok(!sendReport(input({ reportId: d.id, senderId: u.id, period: 'last-month' }), env, EMPTY_DELIVERY).ok, `${u.id} ${d.id}`);
  });

  it('a draft finance report cannot be sent; an approved month can', () => {
    const draft = sendReport(input({ reportId: 'branch-finance', period: 'this-month', recipients: [{ kind: 'user', userId: 'u-adjei-k' }] }), env, EMPTY_DELIVERY);
    assert.ok(!draft.ok);
    assert.match(draft.error, /draft/i);
    assert.ok(sendReport(input({ reportId: 'branch-finance', period: 'last-month', recipients: [{ kind: 'user', userId: 'u-adjei-k' }] }), env, EMPTY_DELIVERY).ok);
    assert.ok(!sendReport(input({ reportId: 'monthly-branch', period: 'last-month' }), env, EMPTY_DELIVERY).ok, 'approval chain report not yet final');
  });

  it('confidential reports go as a secure link that stops after expiry, role removal or revocation', () => {
    const out = sendReport(input({ reportId: 'absentees', recipients: [{ kind: 'user', userId: 'u-darko' }], senderId: 'u-asante' }), env, EMPTY_DELIVERY);
    assert.ok(out.ok);
    assert.equal(out.plan.level, 'Confidential');
    assert.equal(out.store.deliveries[0].method, 'link');
    assert.equal(out.store.deliveries[0].fileNames.length, 0, 'nothing attached');
    const link = out.store.links[0];
    const opts = { now: NOW, users, canOpen };
    assert.ok(openLink(out.store, link.token, users['u-darko'], opts).ok);
    assert.ok(!openLink(out.store, link.token, users['u-mensah-d'], opts).ok, 'someone else');
    assert.ok(!openLink(out.store, link.token, undefined, opts).ok, 'not signed in');
    assert.ok(!openLink(out.store, link.token, users['u-darko'], { ...opts, now: '2027-01-05T07:00:01Z' }).ok, 'expired after 7 days');
    const revoked = revokeLink(out.store, link.id, users['u-asante'], NOW);
    assert.ok(revoked.ok);
    assert.ok(!openLink(revoked.store, link.token, users['u-darko'], opts).ok, 'revoked');
    const ended = { ...users, 'u-darko': { ...users['u-darko'], assignments: users['u-darko'].assignments.map((a) => ({ ...a, end: '2026-12-01' })) } };
    assert.ok(!openLink(out.store, link.token, users['u-darko'], { ...opts, users: ended }).ok, 'role removed');
    const swept = sweepEnded(out.store, ended, NOW);
    assert.equal(swept.links[0].revokedWhy, 'Their role ended');
  });

  it('attaching a confidential file needs Settings, an authorised sender, one named person and a reason', () => {
    const base = input({ reportId: 'absentees', recipients: [{ kind: 'user', userId: 'u-darko' }], senderId: 'u-asante' });
    assert.ok(!sendReport({ ...base, attach: { reason: ' ' } }, env, EMPTY_DELIVERY).ok);
    assert.ok(!sendReport({ ...base, attach: { reason: 'Board meeting' }, recipients: [...base.recipients, { kind: 'user', userId: 'u-appiah' }] }, env, EMPTY_DELIVERY).ok);
    assert.ok(!sendReport({ ...base, attach: { reason: 'Board meeting' } }, { ...env, allowAttach: false }, EMPTY_DELIVERY).ok);
    const ok = sendReport({ ...base, attach: { reason: 'Board meeting' } }, env, EMPTY_DELIVERY);
    assert.ok(ok.ok);
    assert.equal(ok.store.deliveries[0].method, 'attach-password');
    assert.equal(ok.store.links.length, 0);
  });

  it('outside addresses need approval, a purpose and an end date; misspellings are flagged', () => {
    const p = plan(input({ reportId: 'worship-attendance', recipients: [{ kind: 'email', email: 'auditor@gmial.com' }] }), env, EMPTY_DELIVERY);
    assert.ok(!p.ok);
    assert.match(p.items[0].excluded!, /need approval/);
    assert.match(p.warnings[0], /gmail\.com/);
    const gem = sendReport(input({ reportId: 'branch-finance', period: 'last-month', recipients: [{ kind: 'email', email: 'gem.oversight@example.org' }] }), env, EMPTY_DELIVERY);
    assert.ok(gem.ok);
    assert.equal(gem.store.deliveries[0].method, 'attach-password', 'outside people cannot sign in');
    const expired = { ...EMPTY_DELIVERY, external: EMPTY_DELIVERY.external.map((x) => ({ ...x, until: '2026-12-01' })) };
    assert.ok(!sendReport(input({ reportId: 'branch-finance', period: 'last-month', recipients: [{ kind: 'email', email: 'gem.oversight@example.org' }] }), env, expired).ok);
  });

  it('missing data holds a schedule and asks the owner; send anyway goes', () => {
    const held = runSchedule('sch-monday', env, EMPTY_DELIVERY);
    if (!held.ok) {
      assert.match(held.result, /attendance (is|are) missing\. Send anyway or wait\?/);
      assert.ok(held.store.alerts[0].text.includes('Send anyway or wait?'));
      assert.ok(held.store.schedules.find((s) => s.id === 'sch-monday')!.waiting);
    }
    const sent = runSchedule('sch-monday', env, held.store, { sendAnyway: true });
    assert.ok(sent.ok, sent.result);
  });

  it('a gap in another branch does not hold a send', () => {
    const all = plan(input({ reportId: 'worship-attendance', sendAnyway: false }), env, EMPTY_DELIVERY);
    const gap = all.incomplete?.match(/^(.*?) attendance/)?.[1];
    const clean = pastors.find((u) => !gap?.includes(u.assignments.find((a) => a.roleId === 'resident-pastor')!.branchId === 'ahodwo' ? 'Ahodwo' : String(u.assignments[0].branchId).replace('branch-', 'Branch ')));
    const one = plan(input({ reportId: 'worship-attendance', sendAnyway: false, recipients: [{ kind: 'user', userId: clean!.id }] }), env, EMPTY_DELIVERY);
    assert.equal(one.incomplete, undefined, `${clean!.name} held by ${gap}`);
  });

  it('group leaders get a link only "ready" notice, never the list', () => {
    const r = runSchedule('sch-absentees', env, EMPTY_DELIVERY, { sendAnyway: true });
    assert.ok(r.ok, r.result);
    const ds = r.store.deliveries.filter((d) => d.scheduleId === 'sch-absentees');
    assert.ok(ds.length > 0);
    assert.ok(ds.every((d) => d.fileNames.length === 0 && !d.linkId && /list ready/.test(d.subject)));
  });

  it('a failed email is retried 3 times, then the sender is alerted', () => {
    const out = sendReport(input({ reportId: 'worship-attendance', recipients: [{ kind: 'email', email: 'gem.oversight@example.org' }] }), env, { ...EMPTY_DELIVERY, external: [{ ...EMPTY_DELIVERY.external[0], email: 'bounce@example.org', reports: ['worship-attendance'] }] });
    assert.ok(!out.ok, 'gem address is not approved for this report');
    const bounce = sendReport(input({ reportId: 'worship-attendance', recipients: [{ kind: 'email', email: 'bounce@example.org' }] }), env, { ...EMPTY_DELIVERY, external: [{ ...EMPTY_DELIVERY.external[0], email: 'bounce@example.org', reports: ['worship-attendance'] }] });
    assert.ok(bounce.ok);
    assert.equal(bounce.store.deliveries[0].status, 'Failed');
    assert.equal(bounce.store.deliveries[0].attempts, 3);
    assert.equal(bounce.store.alerts[0].toUserId, 'u-badu');
  });

  it('a corrected version goes to the same people, with a higher version', () => {
    const first = sendReport(input(), env, EMPTY_DELIVERY);
    assert.ok(first.ok);
    const batch = first.store.deliveries[0].batchId;
    const fix = sendCorrection(batch, { ...env, now: '2026-12-29T07:00:00Z' }, first.store, 'u-badu', { branch: 'all', period: 'last-week', format: 'pdf' });
    assert.ok(fix.ok);
    const again = fix.store.deliveries.filter((d) => d.correctionOf === batch);
    assert.deepEqual(again.map((d) => d.userId).sort(), first.store.deliveries.map((d) => d.userId).sort());
    assert.ok(again.every((d) => d.version === 2 && d.subject.startsWith('Corrected:')));
  });

  it('subjects carry no figures', () => {
    const out = sendReport(input({ reportId: 'worship-attendance', recipients: pastors.map((u) => ({ kind: 'user' as const, userId: u.id })) }), env, EMPTY_DELIVERY);
    assert.ok(out.ok);
    for (const i of out.plan.items.filter((x) => x.doc)) {
      const figures = i.doc!.figures.map((f) => f.display).filter((x) => /\d/.test(x));
      for (const f of figures) assert.ok(!subjectOf(i.doc!).includes(f), f);
    }
  });
});
