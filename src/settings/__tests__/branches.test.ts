import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { featureImpact } from '../impact';
import { computeSetupIssues } from '../issues';
import { branchView, positionsOf, templateById, templateUpdate } from '../org';
import { DEMO_USERS } from '../people';
import { hiddenNavIds, isFeatureOn } from '../resolver';
import { SEED_STATE } from '../seed';
import { createSettingsStore, StoreState, ValidationError } from '../store';
import { templateDiff } from '../templates';

const actor = { name: 'Mr. Nana Sarfo', device: 'Test' };
const fresh = () => createSettingsStore(SEED_STATE);

describe('branch records', () => {
  it('saves profile edits and logs each field', () => {
    const store = fresh();
    const n = store.saveProfile('branch-4', { phone: '024 000 0004', capacity: 300 }, actor);
    assert.equal(n, 2);
    const s = store.get();
    assert.equal(branchView(s, 'branch-4').phone, '024 000 0004');
    assert.equal(branchView(s, 'branch-4').capacity, 300);
    assert.deepEqual(s.audit.slice(0, 2).map((a) => a.what).sort(), ['Profile: Capacity', 'Profile: Phone']);
  });

  it('rejects an empty address and leaves the profile alone', () => {
    const store = fresh();
    assert.throws(() => store.saveProfile('branch-4', { address: '  ' }, actor), ValidationError);
    assert.equal(branchView(store.get(), 'branch-4').address, 'Daban New Site Road');
  });

  it('deactivates with a reason and drops the branch from setup checks', () => {
    const store = fresh();
    assert.throws(() => store.setBranchStatus('branch-8', 'Inactive', '', actor), ValidationError);
    assert.throws(() => store.setBranchStatus('ahodwo', 'Inactive', 'test', actor), ValidationError);
    store.setBranchStatus('branch-8', 'Inactive', 'Merged into Branch 4', actor);
    const issues = computeSetupIssues(store.get(), DEMO_USERS);
    assert.ok(!issues.some((i) => i.branchId === 'branch-8'));
  });

  it('assigning the vacant Church Secretary clears the setup issue', () => {
    const store = fresh();
    const before = computeSetupIssues(store.get(), DEMO_USERS).map((i) => i.title);
    assert.ok(before.includes('Branch 8 has no Church Secretary'));
    assert.throws(() => store.assignPosition('branch-8', 'Church Secretary', { holder: 'Ama Boateng' }, actor, null), ValidationError);
    store.assignPosition('branch-8', 'Church Secretary', { holder: 'Ama Boateng', start: '2026-12-24' }, actor, null);
    const after = computeSetupIssues(store.get(), DEMO_USERS).map((i) => i.title);
    assert.ok(!after.includes('Branch 8 has no Church Secretary'));
    assert.equal(positionsOf(store.get()).find((p) => p.branchId === 'branch-8' && p.title === 'Church Secretary')?.holder, 'Ama Boateng');
  });

  it('adding an account clears the missing account issue and keeps only 4 digits', () => {
    const store = fresh();
    assert.throws(() => store.addAccount('branch-6', { kind: 'MoMo', provider: 'MTN MoMo', name: 'GFC Tafo', last4: '123456' }, actor), ValidationError);
    store.addAccount('branch-6', { kind: 'MoMo', provider: 'MTN MoMo', name: 'GFC Tafo', last4: '3456' }, actor);
    assert.ok(!computeSetupIssues(store.get(), DEMO_USERS).some((i) => i.id === 'accounts-branch-6'));
  });

  it('works on state saved before branch records existed', () => {
    const old: StoreState = { ...SEED_STATE, org: undefined };
    const store = createSettingsStore(old);
    store.saveProfile('branch-1', { phone: '024 111 1111' }, actor);
    assert.equal(branchView(store.get(), 'branch-1').phone, '024 111 1111');
    assert.equal(store.get().org?.templates.length, 5);
  });
});

describe('templates', () => {
  it('shows Update available until the branch reviews the new version', () => {
    const store = fresh();
    assert.equal(templateUpdate(store.get(), 'branch-5')?.version, 2);
    assert.equal(templateUpdate(store.get(), 'branch-1'), null);
    store.markTemplate('branch-5', 'standard', 2, 'Accepted 1', actor);
    assert.equal(templateUpdate(store.get(), 'branch-5'), null);
  });

  it('a template update never changes branches silently', () => {
    const store = fresh();
    const t = templateById(store.get(), 'standard')!;
    const before = JSON.stringify(store.get().branch);
    store.saveTemplate({ ...t, rules: { ...t.rules, 'attendance.absentWorship': 4 } }, 'Stricter absentee rule', actor);
    assert.equal(JSON.stringify(store.get().branch), before);
    assert.equal(templateById(store.get(), 'standard')!.version, 3);
    assert.equal(templateUpdate(store.get(), 'branch-1')?.version, 3);
  });

  it('lists only real differences when applying a template', () => {
    const rows = templateDiff(SEED_STATE, templateById(SEED_STATE, 'plant')!, 'branch-1');
    assert.ok(rows.some((r) => r.key === 'feature.finance' && r.current === true && r.proposed === false));
    assert.ok(!rows.some((r) => r.key === 'feature.attendance'));
    // A matching branch shows nothing to change.
    assert.equal(templateDiff(SEED_STATE, { ...templateById(SEED_STATE, 'plant')!, features: {}, rules: {} }, 'branch-1').length, 0);
  });

  it('refuses a second template with the same name', () => {
    const store = fresh();
    const t = templateById(store.get(), 'small')!;
    assert.throws(() => store.saveTemplate({ ...t, id: 'tpl-x', name: 'Church plant' }, 'copy', actor), ValidationError);
  });
});

describe('features in the app', () => {
  it('Homecells off for Branch 4 hides its menu items there only, and they return when on', () => {
    const store = fresh();
    // Homecell hand off needs Homecells, so both go off together.
    store.stage('feature.groups.homecells', 'branch-4', false, actor);
    store.stage('feature.visitors.handoff', 'branch-4', false, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'No cells yet', actor });
    assert.equal(isFeatureOn(store.get(), 'groups.homecells', 'branch-4'), false);
    assert.ok(hiddenNavIds(store.get(), 'branch-4').has('mobile-rollcall'));
    assert.ok(!hiddenNavIds(store.get(), 'branch-3').has('mobile-rollcall'));
    store.stage('feature.groups.homecells', 'branch-4', undefined, actor);
    store.stage('feature.visitors.handoff', 'branch-4', undefined, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Cells started', actor });
    assert.ok(!hiddenNavIds(store.get(), 'branch-4').has('mobile-rollcall'));
  });

  it('works out the impact of turning a feature off before saving', () => {
    const groups = [
      { branch: 'Branch 4', type: 'Homecell', leaders: [{ name: 'A' }, { name: 'B' }] },
      { branch: 'Branch 4', type: 'Homecell', leaders: [{ name: 'A' }] },
      { branch: 'Branch 4', type: 'Department', leaders: [{ name: 'C' }] },
      { branch: 'Branch 3', type: 'Homecell', leaders: [{ name: 'D' }] },
    ];
    const tasks = [
      { id: 't1', name: 'Kofi', branch: 'Branch 4', assignedTo: 'X', homecellHandedOff: true },
      { id: 't2', name: 'Ama', branch: 'Branch 4', assignedTo: 'X' },
      { id: 't3', name: 'Yaw', branch: 'Branch 4', assignedTo: 'X', homecellHandedOff: true, closedOutcome: 'Reached' },
    ];
    const impact = featureImpact('groups.homecells', 'branch-4', groups, tasks);
    assert.equal(impact.groups, 2);
    assert.equal(impact.leaders, 2);
    assert.deepEqual(impact.tasks.map((t) => t.id), ['t1']);
    assert.ok(impact.lines[0].startsWith('2 leaders lose Homecells'));
  });
});
