import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeSetupIssues, branchStatus } from '../issues';
import { positionsOf } from '../org';
import { DEMO_USERS, SENSITIVE_GRANTS, USER_BY_ID } from '../people';
import { can, getSetting, isFeatureOn, reachableScopes } from '../resolver';
import { searchSettings } from '../search';
import { SEED_STATE } from '../seed';
import { ConflictError, createSettingsStore, ValidationError } from '../store';

const actor = { name: 'Test Admin', device: 'node' };
const fresh = () => createSettingsStore(SEED_STATE);

describe('getSetting', () => {
  it('returns the registry default at church level when nothing is stored', () => {
    const r = getSetting(SEED_STATE, 'attendance.absentWorship');
    assert.deepEqual(r, { value: 2, source: 'church', churchValue: 2 });
  });

  it('shows inherited, customised and locked states for branches', () => {
    assert.equal(getSetting(SEED_STATE, 'followUp.firstContactHours', 'branch-4').source, 'inherited');
    assert.deepEqual(getSetting(SEED_STATE, 'followUp.firstContactHours', 'branch-3'), { value: 48, source: 'customised', churchValue: 72 });
    assert.equal(getSetting(SEED_STATE, 'activity.minTrue', 'branch-3').source, 'locked');
    assert.equal(getSetting(SEED_STATE, 'security.twoFactor', 'ahodwo').source, 'locked');
  });

  it('ignores a branch value once HQ locks the setting', () => {
    const store = fresh();
    store.setOpen('followUp.firstContactHours', false, actor);
    const r = getSetting(store.get(), 'followUp.firstContactHours', 'branch-3');
    assert.equal(r.value, 72);
    assert.equal(r.source, 'locked');
  });

  it('only lets finance settings hold an HQ Central value', () => {
    const store = fresh();
    assert.throws(() => store.stage('attendance.correctionDays', 'hq', 3, actor), ValidationError);
    assert.equal(store.stage('finance.hqLimit', 'hq', 60000, actor), 'drafted');
  });
});

describe('Part 8 check 2: changing a church default', () => {
  it('moves inheriting branches and leaves a customised branch alone', () => {
    const store = fresh();
    assert.equal(store.stage('followUp.firstContactHours', 'church', 48, actor), 'drafted');
    // Not live until published.
    assert.equal(getSetting(store.get(), 'followUp.firstContactHours', 'branch-4').value, 72);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Faster follow up', actor });
    const s = store.get();
    assert.equal(getSetting(s, 'followUp.firstContactHours', 'branch-4').value, 48);
    assert.equal(getSetting(s, 'followUp.firstContactHours', 'branch-4').source, 'inherited');
    store.stage('followUp.firstContactHours', 'church', 24, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Even faster', actor });
    assert.equal(getSetting(store.get(), 'followUp.firstContactHours', 'branch-4').value, 24);
    assert.equal(getSetting(store.get(), 'followUp.firstContactHours', 'branch-3').value, 48);
  });
});

describe('isFeatureOn', () => {
  it('treats always on features as on and unbuilt features as off', () => {
    assert.equal(isFeatureOn(SEED_STATE, 'people', 'branch-8'), true);
    assert.equal(isFeatureOn(SEED_STATE, 'care', 'ahodwo'), false);
  });

  it('turns sub features off with their parent', () => {
    assert.equal(isFeatureOn(SEED_STATE, 'events', 'branch-6'), false);
    assert.equal(isFeatureOn(SEED_STATE, 'events.fees', 'branch-6'), false);
    assert.equal(isFeatureOn(SEED_STATE, 'events.fees', 'branch-5'), true);
  });

  it('Part 8 check 1 (engine): Homecells off for Branch 4 only, and back again', () => {
    const store = fresh();
    store.stage('feature.groups.homecells', 'branch-4', false, actor);
    // Homecell hand off needs Homecells, so both go off together.
    store.stage('feature.visitors.handoff', 'branch-4', false, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Branch 4 uses departments only', actor });
    assert.equal(isFeatureOn(store.get(), 'groups.homecells', 'branch-4'), false);
    assert.equal(isFeatureOn(store.get(), 'groups.homecells', 'branch-5'), true);
    store.stage('feature.groups.homecells', 'branch-4', undefined, actor);
    store.stage('feature.visitors.handoff', 'branch-4', undefined, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Homecells restarted', actor });
    assert.equal(isFeatureOn(store.get(), 'groups.homecells', 'branch-4'), true);
  });
});

describe('dependencies', () => {
  it('blocks turning a feature off while another needs it', () => {
    const store = fresh();
    store.stage('feature.groups.homecells', 'branch-2', false, actor);
    // Homecell hand off needs Homecells; it is on in Branch 2.
    assert.throws(() => store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'x', actor }), (e: unknown) => e instanceof ValidationError && /Homecell hand off/.test(e.message));
  });

  it('blocks turning a feature on without what it needs, and allows both together', () => {
    const store = fresh();
    // Branch 8 has the portal off; self check in needs it.
    store.stage('feature.attendance.self', 'branch-8', true, actor);
    assert.throws(() => store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'x', actor }), /needs Member portal/);
    store.stage('feature.portal', 'branch-8', true, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Turn on both', actor });
    assert.equal(isFeatureOn(store.get(), 'attendance.self', 'branch-8'), true);
  });

  it('checks inheriting branches when a church default changes', () => {
    const store = fresh();
    store.stage('feature.visitors', 'church', false, actor);
    assert.throws(() => store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'x', actor }), /Assimilation/);
  });
});

describe('can()', () => {
  const B3T = USER_BY_ID['u-frimpong-a'];
  const opts = { grants: SENSITIVE_GRANTS };

  it('Part 8 check 3: a Branch 3 Treasurer cannot reach Branch 5 or HQ Central', () => {
    assert.equal(can(SEED_STATE, B3T, 'view', 'finance', 'branch-3', opts).allowed, true);
    assert.equal(can(SEED_STATE, B3T, 'view', 'finance', 'branch-5', opts).reason, 'out-of-scope');
    assert.equal(can(SEED_STATE, B3T, 'view', 'finance', 'hq', opts).reason, 'out-of-scope');
    assert.equal(can(SEED_STATE, B3T, 'view', 'finance', 'church', opts).reason, 'out-of-scope');
    assert.deepEqual(reachableScopes(B3T, ['church', 'hq', 'ahodwo', 'branch-3', 'branch-5']), ['branch-3']);
  });

  it('Part 8 check 4: Head of Administration needs a grant for private prayer and individual giving', () => {
    const ha = USER_BY_ID['u-badu'];
    assert.equal(can(SEED_STATE, ha, 'view', 'prayer', 'ahodwo', opts).allowed, true);
    assert.equal(can(SEED_STATE, ha, 'view', 'prayer.private', 'ahodwo', opts).reason, 'needs-grant');
    assert.equal(can(SEED_STATE, ha, 'view', 'finance.individual', 'ahodwo', opts).reason, 'needs-grant');
    const withGrant = { grants: [...SENSITIVE_GRANTS, { id: 'g-x', userId: 'u-badu', resource: 'prayer.private' as const, scope: 'ahodwo' as const, reason: 'Covering for pastor on leave', approvedBy: 'Rev. Kwabena Asante', start: '2026-12-01', end: '2026-12-31' }] };
    const ok = can(SEED_STATE, ha, 'view', 'prayer.private', 'ahodwo', withGrant);
    assert.equal(ok.allowed, true);
    assert.equal(ok.via?.grantId, 'g-x');
    // An expired grant gives nothing.
    const expired = { grants: [{ ...withGrant.grants.at(-1)!, end: '2026-12-01' }] };
    assert.equal(can(SEED_STATE, ha, 'view', 'prayer.private', 'ahodwo', expired).reason, 'needs-grant');
  });

  it('grants do not add together across branches', () => {
    // Branch 3 Treasurer's giving grant is for Branch 3 only.
    assert.equal(can(SEED_STATE, B3T, 'view', 'finance.individual', 'branch-3', opts).allowed, true);
    const twoBranches = { ...B3T, assignments: [...B3T.assignments, { roleId: 'branch-treasurer', scope: 'own-branch' as const, branchId: 'branch-5' as const, start: '2026-01-01' }] };
    assert.equal(can(SEED_STATE, twoBranches, 'view', 'finance', 'branch-5', opts).allowed, true);
    assert.equal(can(SEED_STATE, twoBranches, 'view', 'finance.individual', 'branch-5', opts).reason, 'needs-grant');
  });

  it('Part 8 check 5: nobody approves their own work', () => {
    const ct = USER_BY_ID['u-adjei-k'];
    assert.equal(can(SEED_STATE, ct, 'approve', 'finance', 'branch-3', { ...opts, record: { submittedBy: 'u-frimpong-a' } }).allowed, true);
    assert.equal(can(SEED_STATE, ct, 'approve', 'finance', 'hq', { ...opts, record: { submittedBy: 'u-adjei-k' } }).reason, 'own-work');
    assert.equal(can(SEED_STATE, ct, 'approve', 'finance', 'hq', { ...opts, record: { counterparts: ['u-adjei-k'] } }).reason, 'own-work');
    // A branch treasurer cannot approve at all.
    assert.equal(can(SEED_STATE, B3T, 'approve', 'finance', 'branch-3', opts).reason, 'no-permission');
  });

  it('checks the feature before the permission', () => {
    const rp = USER_BY_ID['u-frimpong-e'];
    assert.equal(can(SEED_STATE, rp, 'view', 'events', 'branch-6', opts).reason, 'feature-off');
  });

  it('narrow scopes need the record to belong to the person', () => {
    const leader = USER_BY_ID['u-adjei-y'];
    assert.equal(can(SEED_STATE, leader, 'edit', 'groups', 'ahodwo', { record: { groupId: 'hc-nhyiaeso-3' } }).allowed, true);
    assert.equal(can(SEED_STATE, leader, 'edit', 'groups', 'ahodwo', { record: { groupId: 'hc-santasi-1' } }).reason, 'out-of-scope');
    const member = USER_BY_ID['u-agyemang'];
    assert.equal(can(SEED_STATE, member, 'view', 'portal', 'ahodwo', { record: { personId: 'm-0412' } }).allowed, true);
    assert.equal(can(SEED_STATE, member, 'view', 'portal', 'ahodwo', { record: { personId: 'm-0001' } }).reason, 'out-of-scope');
  });

  it('denies by default', () => {
    assert.equal(can(SEED_STATE, undefined, 'view', 'people', 'ahodwo').allowed, false);
    assert.equal(can(SEED_STATE, USER_BY_ID['u-ampofo'], 'view', 'people', 'ahodwo').reason, 'no-permission');
  });
});

describe('store: drafts, versions, restore, conflicts', () => {
  it('saves simple settings straight away and versions them', () => {
    const store = fresh();
    const before = store.get().versions.length;
    assert.equal(store.stage('targets.checkIn', 'church', 90, actor), 'saved');
    assert.equal(store.get().versions.length, before + 1);
    assert.equal(store.get().audit[0].to, '90%');
  });

  it('requires a reason to publish', () => {
    const store = fresh();
    store.stage('attendance.absentWorship', 'church', 3, actor);
    assert.throws(() => store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: '  ', actor }), ValidationError);
  });

  it('rejects invalid values', () => {
    const store = fresh();
    assert.throws(() => store.stage('targets.checkIn', 'church', 140, actor), /100 or less/);
    assert.throws(() => store.stage('security.idleMinutes', 'ahodwo', 10, actor), ValidationError);
  });

  it('Part 8 check 7: every publish is in history and can be restored as a new version', () => {
    const store = fresh();
    const start = store.get().versions[0];
    store.stage('attendance.absentWorship', 'church', 4, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Try a looser limit', actor });
    assert.equal(getSetting(store.get(), 'attendance.absentWorship', 'branch-1').value, 4);
    assert.ok(store.get().audit.some((a) => a.what === 'Missed Sundays before flagging' && a.reason === 'Try a looser limit'));
    const count = store.get().versions.length;
    const v = store.restore(start.id, 'Back to 2', actor);
    assert.equal(v.kind, 'restore');
    assert.equal(store.get().versions.length, count + 1);
    assert.equal(getSetting(store.get(), 'attendance.absentWorship', 'branch-1').value, 2);
    // Branch 6's own value survives because it existed in the restored version too.
    assert.equal(getSetting(store.get(), 'attendance.absentWorship', 'branch-6').value, 3);
  });

  it('warns instead of overwriting when someone else published first', () => {
    const a = fresh();
    a.stage('attendance.absentWorship', 'church', 3, actor);
    const draftIds = a.get().drafts.map((d) => d.id);
    // Another admin publishes a different value meanwhile.
    const other = createSettingsStore(a.get());
    other.discard();
    other.stage('attendance.absentWorship', 'church', 5, { name: 'Other Admin', device: 'x' });
    other.publish({ draftIds: other.get().drafts.map((d) => d.id), reason: 'Other change', actor });
    a.replace({ ...other.get(), drafts: a.get().drafts });
    assert.throws(() => a.publish({ draftIds, reason: 'Mine', actor }), (e: unknown) => e instanceof ConflictError && e.conflicts[0].current === 5);
  });

  it('holds scheduled changes until their date', () => {
    const store = fresh();
    store.stage('attendance.absentWorship', 'church', 3, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'From January', actor, effectiveAt: '2099-01-01T00:00:00Z' });
    assert.equal(getSetting(store.get(), 'attendance.absentWorship').value, 2);
    assert.equal(store.get().versions[0].status, 'scheduled');
    store.applyDue('2099-01-02T00:00:00Z');
    assert.equal(getSetting(store.get(), 'attendance.absentWorship').value, 3);
  });
});

describe('setup issues and search', () => {
  it('finds real problems in the seed data', () => {
    const issues = computeSetupIssues(SEED_STATE, DEMO_USERS);
    const titles = issues.map((i) => i.title);
    assert.ok(titles.includes('Branch 8 has no Church Secretary'));
    // Outreach lead can export visitor lists, so Efua Mensah needs two factor too.
    assert.ok(titles.includes('4 users without two factor'));
    assert.ok(titles.includes('SMS credit low'));
    assert.equal(branchStatus('branch-8', issues, positionsOf(SEED_STATE)), 'Needs attention');
    assert.equal(branchStatus('branch-1', issues, positionsOf(SEED_STATE)), 'Ready');
  });

  it('clears the SMS issue when the alert level drops', () => {
    const store = fresh();
    store.stage('comm.lowCredit', 'church', 1000, actor);
    assert.ok(!computeSetupIssues(store.get(), DEMO_USERS).some((i) => i.id === 'sms-credit'));
  });

  it('finds tithe, homecell and absent', () => {
    for (const q of ['tithe', 'homecell', 'absent']) assert.ok(searchSettings(q).length > 0, q);
    assert.equal(searchSettings('absent')[0].key, 'attendance.absentWorship');
    assert.equal(searchSettings('homecell')[0].key, 'feature.groups.homecells');
    assert.ok(searchSettings('tithe').some((r) => r.key === 'finance.incomeCategories'));
  });
});


describe('member giving settings', () => {
  it('payment details are a draft, and a second person must publish them', () => {
    const store = fresh();
    const ways = ['MoMo: 055 111 2222 · Gracefields Chapel'];
    assert.equal(store.stage('portal.waysToGive', 'church', ways, actor), 'drafted');
    const ids = store.get().drafts.map((d) => d.id);
    assert.throws(() => store.publish({ draftIds: ids, reason: 'New wallet', actor }), (e: unknown) => e instanceof ValidationError && /another person/.test((e as Error).message));
    store.publish({ draftIds: ids, reason: 'Checked the new wallet', actor: { name: 'Second Approver', device: 'node' } });
    assert.deepEqual(getSetting(store.get(), 'portal.waysToGive').value, ways);
  });

  it('pledge reminders cannot be set more often than once a month', () => {
    const store = fresh();
    assert.throws(() => store.stage('finance.pledgeReminderDays', 'church', 7, actor), ValidationError);
  });
});
