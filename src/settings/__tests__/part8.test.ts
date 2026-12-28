import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { approvalLimit, FINANCE_RULES, setFinanceRules } from '../../data/financeData';
import { INITIAL_GROUPS } from '../../data/groupsData';
import { accessOf } from '../access';
import { expenseSteps, testPath } from '../approvals';
import { groupShown } from '../impact';
import { goLiveChecks } from '../issues';
import { branchesOf, branchView } from '../org';
import { can, getSetting, hiddenNavIds } from '../resolver';
import { SEED_STATE } from '../seed';
import { createSettingsStore } from '../store';

const actor = { name: 'Test Admin', device: 'node' };
const fresh = () => createSettingsStore(SEED_STATE);
const user = (s: ReturnType<ReturnType<typeof fresh>['get']>, id: string) => accessOf(s).users.find((u) => u.id === id)!;

describe('Part 8 check 1: Homecells off for Branch 4', () => {
  it('hides Branch 4 homecells and the roll call menu only, and brings them back', () => {
    const store = fresh();
    const daban = INITIAL_GROUPS.find((g) => g.id === 'grp-daban')!;
    const ayeduase = INITIAL_GROUPS.find((g) => g.id === 'grp-ayeduase')!;
    store.stage('feature.groups.homecells', 'branch-4', false, actor);
    store.stage('feature.visitors.handoff', 'branch-4', false, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'No cells yet', actor });
    assert.equal(groupShown(store.get(), daban), false);
    assert.equal(groupShown(store.get(), ayeduase), true);
    assert.ok(hiddenNavIds(store.get(), 'branch-4').has('mobile-rollcall'));
    assert.ok(!hiddenNavIds(store.get(), 'branch-3').has('mobile-rollcall'));
    store.stage('feature.groups.homecells', 'branch-4', undefined, actor);
    store.stage('feature.visitors.handoff', 'branch-4', undefined, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Cells started', actor });
    assert.equal(groupShown(store.get(), daban), true);
    assert.equal(daban.memberCount, 10);
  });
});

describe('Part 8 check 2: church follow up limit', () => {
  it('inheriting branches follow 48 hours, a customised branch keeps its value', () => {
    const store = fresh();
    store.stage('followUp.firstContactHours', 'branch-3', 24, actor);
    store.stage('followUp.firstContactHours', 'church', 48, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Faster', actor });
    assert.equal(getSetting(store.get(), 'followUp.firstContactHours', 'branch-2').value, 48);
    assert.equal(getSetting(store.get(), 'followUp.firstContactHours', 'branch-3').value, 24);
  });
});

describe('Part 8 check 3: Branch 3 Treasurer', () => {
  it('sees Branch 3 finance but not Branch 5 or HQ Central', () => {
    const s = SEED_STATE;
    const t = user(s, 'u-frimpong-a');
    assert.equal(can(s, t, 'view', 'finance', 'branch-3').allowed, true);
    assert.equal(can(s, t, 'view', 'finance', 'branch-5').allowed, false);
    assert.equal(can(s, t, 'view', 'finance', 'hq').allowed, false);
  });
});

describe('Part 8 check 4: Head of Administration', () => {
  it('cannot open private prayer or individual giving without a grant', () => {
    const s = SEED_STATE;
    const h = user(s, 'u-badu');
    assert.equal(can(s, h, 'view', 'prayer.private', 'church').reason, 'needs-grant');
    assert.equal(can(s, h, 'view', 'finance.individual', 'church').reason, 'needs-grant');
    const g = { id: 'tg', userId: 'u-badu', resource: 'finance.individual' as const, scope: 'all' as const, reason: 'Audit', approvedBy: 'Rev. Kwabena Asante', start: '2026-01-01' };
    assert.equal(can(s, h, 'view', 'finance.individual', 'church', { grants: [g] }).allowed, true);
  });
});

describe('Part 8 check 5: no approving your own work', () => {
  it('a treasurer who submits is skipped or blocked at their own step', () => {
    const path = testPath(SEED_STATE, { chainId: 'expense', branchId: 'ahodwo', amount: 12000, submittedBy: 'Rev. Daniel Mensah' });
    assert.ok(!path.steps.some((x) => x.people.includes('Rev. Daniel Mensah')));
    const own = expenseSteps(SEED_STATE, { ledgerId: 'ahodwo', amount: 1_200_000, recordedBy: 'Mr. Kwame Adjei' });
    assert.ok(!own.some((x) => x.people.includes('Mr. Kwame Adjei')));
  });
});

describe('Part 8 check 6: expense above the limit', () => {
  it('follows the same steps the test panel shows, and the limit comes from Settings', () => {
    const steps = expenseSteps(SEED_STATE, { ledgerId: 'ahodwo', amount: 1_200_000, recordedBy: 'Mr. Kofi Owusu' });
    const panel = testPath(SEED_STATE, { chainId: 'expense', branchId: 'ahodwo', amount: 12000, submittedBy: 'Mr. Kofi Owusu' }).steps.filter((x) => !x.skipped);
    assert.deepEqual(steps.map((x) => x.position), panel.map((x) => x.position));
    assert.deepEqual(steps.map((x) => x.people[0]), ['Rev. Daniel Mensah', 'Mr. Kwame Adjei', 'Rev. Kwabena Asante']);
    const before = structuredClone(FINANCE_RULES);
    setFinanceRules({ ...before, limits: { ...before.limits, church: 200_000 } });
    assert.equal(approvalLimit('branch-3'), 200_000);
    assert.equal(approvalLimit('hq'), before.limits.hq);
    setFinanceRules(before);
  });
});

describe('Part 8 check 7: published changes are in history and can be restored', () => {
  it('a restore brings back the earlier value as a new version', () => {
    const store = fresh();
    const v0 = store.get().versions[0];
    store.stage('church.name', 'church', 'Other', actor);
    const v = store.restore(v0.id, 'Back', actor);
    assert.equal(v.kind, 'restore');
    assert.equal(getSetting(store.get(), 'church.name', 'church').value, 'Gracefields Chapel');
  });
});

describe('Flow F1: add a branch', () => {
  it('starts as Setting up and goes live only with a pastor, an admin and working approvals', () => {
    const store = fresh();
    const d = { name: 'Branch Test', code: 'BT', type: 'Branch' as const, location: 'Ejisu', phone: '', dateOpened: '2026-12-28', template: 'standard' };
    assert.throws(() => store.addBranch({ ...d, code: 'B3' }, actor), /already uses that code/);
    const id = store.addBranch(d, actor);
    assert.equal(branchView(store.get(), id).status, 'Setting up');
    assert.ok(branchesOf(store.get()).some((b) => b.id === id));
    assert.throws(() => store.goLive(id, actor), /Resident Pastor/);
    assert.throws(() => store.setBranchStatus(id, 'Active', 'Skip', actor), /goes live/);
    store.assignPosition(id, 'Resident Pastor', { holder: 'Rev. Test', start: '2026-12-28' }, actor, null);
    store.assignPosition(id, 'Church Secretary', { holder: 'Sis. Test', start: '2026-12-28' }, actor, null);
    store.assignPosition(id, 'Treasurer', { holder: 'Bro. Test', start: '2026-12-28' }, actor, null);
    const failing = goLiveChecks(store.get(), id).filter((c) => !c.ok);
    assert.deepEqual(failing, [], failing.map((c) => c.detail).join('; '));
    store.goLive(id, actor);
    assert.equal(branchView(store.get(), id).status, 'Active');
    assert.equal(store.get().audit[0].to, 'Active');
  });
});
