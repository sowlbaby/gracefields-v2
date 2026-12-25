import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { accessOf, assignProblems, dutyConflicts, plainSummary, reviewRows, roleOf, userOf } from '../access';
import { chainFor, chainProblems, parseExample, testPath } from '../approvals';
import { can } from '../resolver';
import { SEED_STATE } from '../seed';
import { createSettingsStore, StoreState, ValidationError } from '../store';

const sarfo = { name: 'Mr. Nana Sarfo', device: 'Test', userId: 'u-sarfo' }; // Super Admin
const asante = { name: 'Rev. Kwabena Asante', device: 'Test', userId: 'u-asante' }; // General Overseer
const osei = { name: 'Abena Osei', device: 'Test', userId: 'u-osei' }; // Church Secretary, Ahodwo
const fresh = () => createSettingsStore(SEED_STATE);
const user = (s: StoreState, id: string) => userOf(s, id)!;

describe('roles', () => {
  it('describes a role in plain words', () => {
    const t = plainSummary(roleOf(SEED_STATE, 'branch-treasurer')!);
    assert.match(t, /^Can record and edit finance and see people and reports for own branch\./);
    assert.match(t, /Cannot approve finance\./);
  });

  it('a saved role change reaches can() straight away', () => {
    const store = fresh();
    const r = roleOf(store.get(), 'usher')!;
    assert.equal(can(store.get(), user(store.get(), 'u-osei'), 'view', 'attendance', 'ahodwo').allowed, true);
    assert.throws(() => store.saveRole({ ...r, permissions: { ...r.permissions, events: ['view', 'create'] } }, '', sarfo), ValidationError);
    store.saveRole({ ...r, permissions: { ...r.permissions, events: ['view', 'create'] } }, 'Ushers set up event seating', sarfo);
    assert.deepEqual(roleOf(store.get(), 'usher')!.permissions.events, ['view', 'create']);
    assert.match(store.get().audit[0].to!, /Added Events: create/);
  });

  it('nobody can change a role they hold, or give approvals they lack', () => {
    const store = fresh();
    const go = roleOf(store.get(), 'general-overseer')!;
    assert.throws(() => store.saveRole({ ...go, summary: 'x' }, 'test', asante), /You hold this role/);
    const deacon = roleOf(store.get(), 'deacon')!;
    // The GO holds Settings view, so giving it is fine.
    store.saveRole({ ...deacon, permissions: { ...deacon.permissions, settings: ['view'] } }, 'test', asante);
    // A branch secretary does not manage every branch.
    assert.throws(() => store.saveRole({ ...deacon, summary: 'y' }, 'test', osei), /manages every branch/);
  });

  it('duplicating copies permissions but never sensitive access', () => {
    const store = fresh();
    const before = accessOf(store.get()).grants.length;
    const copy = store.duplicateRole('branch-treasurer', 'Assistant Treasurer', sarfo);
    assert.equal(copy.custom, true);
    assert.deepEqual(copy.permissions.finance, roleOf(store.get(), 'branch-treasurer')!.permissions.finance);
    assert.equal(accessOf(store.get()).grants.length, before);
  });

  it('a branch can narrow a role but only HQ can widen it', () => {
    const store = fresh();
    const treasurer = user(store.get(), 'u-frimpong-a'); // Branch Treasurer, Branch 3
    assert.equal(can(store.get(), treasurer, 'export', 'finance', 'branch-3').allowed, true);
    store.setBranchRole('branch-3', 'branch-treasurer', { finance: ['view', 'create', 'edit', 'submit'], reports: ['view'], people: ['view'] }, 'Exports go through HQ', asante);
    assert.equal(can(store.get(), treasurer, 'export', 'finance', 'branch-3').allowed, false);
    // Other branches keep the church role.
    assert.equal(can(store.get(), user(store.get(), 'u-owusu-k'), 'export', 'finance', 'ahodwo').allowed, true);
    assert.throws(() => store.setBranchRole('branch-3', 'branch-treasurer', { finance: ['view', 'approve'] }, 'x', asante), /Only HQ can widen/);
  });
});

describe('users', () => {
  it('invites a person with one role, checked against what the inviter may give', () => {
    const store = fresh();
    const a = { roleId: 'branch-treasurer', scope: 'own-branch' as const, branchId: 'branch-4' as const, start: '2026-12-24' };
    // The Ahodwo secretary cannot manage Branch 4.
    assert.throws(() => store.inviteUser({ name: 'Ama Owusu', title: 'Treasurer', contact: 'ama@example.com', assignment: a }, osei), /cannot manage roles in Branch 4/);
    const u = store.inviteUser({ name: 'Ama Owusu', title: 'Treasurer', contact: 'ama@example.com', assignment: a }, sarfo);
    assert.equal(u.status, 'Invited');
    assert.equal(can(store.get(), user(store.get(), u.id), 'create', 'finance', 'branch-4').allowed, true);
  });

  it('nobody can give access they do not have', () => {
    // The General Overseer cannot hand out Super Admin (Settings create, archive, export).
    const p = assignProblems(SEED_STATE, user(SEED_STATE, 'u-asante'), user(SEED_STATE, 'u-addo'), 'super-admin', { scope: 'all' });
    assert.ok(p.some((x) => x.startsWith('You cannot give Settings')));
    // A Church Secretary cannot give a role that approves finance.
    const q = assignProblems(SEED_STATE, user(SEED_STATE, 'u-osei'), null, 'church-treasurer', { scope: 'own-branch', branchId: 'ahodwo' });
    assert.ok(q.some((x) => x.includes('approval of Finance')));
  });

  it('nobody can change their own roles and the last Super Admin stays', () => {
    const store = fresh();
    assert.throws(() => store.addAssignment('u-sarfo', { roleId: 'usher', scope: 'own-branch', branchId: 'ahodwo', start: '2026-12-24' }, sarfo), /their own roles/);
    assert.throws(() => store.endAssignment('u-sarfo', 0, '2026-12-24', 'Leaving', asante), /last Super Admin/);
    assert.throws(() => store.setUserStatus('u-sarfo', 'Suspended', 'test', asante), /last Super Admin/);
  });

  it('suspending stops every permission and ending a role today removes it', () => {
    const store = fresh();
    store.setUserStatus('u-owusu-k', 'Suspended', 'On leave', sarfo);
    assert.equal(can(store.get(), user(store.get(), 'u-owusu-k'), 'view', 'finance', 'ahodwo').reason, 'suspended');
    store.endAssignment('u-ampofo', 0, '2026-12-24', 'Stepped down', sarfo);
    assert.equal(can(store.get(), user(store.get(), 'u-ampofo'), 'create', 'finance', 'ahodwo').allowed, false);
  });

  it('warns about conflicting duties', () => {
    const store = fresh();
    store.addAssignment('u-owusu-k', { roleId: 'church-treasurer', scope: 'all', start: '2026-12-24' }, sarfo);
    const w = dutyConflicts(store.get(), user(store.get(), 'u-owusu-k'));
    assert.ok(w.some((x) => x.startsWith('Can record and approve finance entries')));
    // Approving their own entry is still blocked.
    assert.equal(can(store.get(), user(store.get(), 'u-owusu-k'), 'approve', 'finance', 'ahodwo', { record: { createdBy: 'u-owusu-k' } }).reason, 'own-work');
  });

  it('sensitive access needs a holder who has it, a reason and another approver', () => {
    const store = fresh();
    const g = { userId: 'u-darko', resource: 'finance.individual' as const, scope: 'branch-3' as const, reason: 'Pastoral giving review', approvedBy: 'Rev. Kwabena Asante', start: '2026-12-24' };
    // The General Overseer does not hold individual giving, so cannot grant it.
    assert.throws(() => store.grantSensitive(g, asante), /do not have it/);
    const adjei = { name: 'Mr. Kwame Adjei', device: 'Test', userId: 'u-adjei-k' };
    assert.throws(() => store.grantSensitive({ ...g, reason: '' }, adjei), /reason/);
    assert.equal(can(store.get(), user(store.get(), 'u-darko'), 'view', 'finance.individual', 'branch-3').reason, 'needs-grant');
    store.grantSensitive(g, adjei);
    const d = can(store.get(), user(store.get(), 'u-darko'), 'view', 'finance.individual', 'branch-3');
    assert.equal(d.allowed, true);
    assert.ok(d.via?.grantId);
    // Grants do not add together across branches.
    assert.equal(can(store.get(), user(store.get(), 'u-darko'), 'view', 'finance.individual', 'branch-4').allowed, false);
  });

  it('the quarterly review removes access in that branch only', () => {
    const store = fresh();
    const rows = reviewRows(store.get(), 'ahodwo');
    assert.ok(rows.some((r) => r.user.id === 'u-ampofo'));
    store.reviewAccess('u-ampofo', 'ahodwo', 'removed', asante);
    assert.equal(reviewRows(store.get(), 'ahodwo').find((r) => r.user.id === 'u-ampofo'), undefined);
    store.reviewAccess('u-osei', 'ahodwo', 'kept', asante);
    assert.equal(reviewRows(store.get(), 'ahodwo').find((r) => r.user.id === 'u-osei')?.review?.decision, 'kept');
  });
});

describe('approval chains', () => {
  it('preloaded chains pass their checks', () => {
    ['weekly-schedule', 'finance-report', 'expense', 'transfer', 'bulk-sms', 'publish-settings'].forEach((id) => {
      assert.deepEqual(chainProblems(SEED_STATE, chainFor(SEED_STATE, id).chain, 'church'), [], id);
    });
  });

  it('shows the exact path for an expense in Branch 3', () => {
    const small = testPath(SEED_STATE, { chainId: 'expense', branchId: 'branch-3', amount: 2500 });
    assert.deepEqual(small.submitter, ['Mrs. Akosua Frimpong']);
    assert.deepEqual(small.steps.filter((x) => !x.skipped).map((x) => x.people[0]), ['Rev. Eunice Darko', 'Mr. Kwame Adjei']);
    assert.match(small.steps[2].skipped!, /GHS 2,500 is not above GHS 5,000/);
    const big = testPath(SEED_STATE, { chainId: 'expense', branchId: 'branch-3', amount: 8000 });
    assert.equal(big.steps[2].people[0], 'Rev. Kwabena Asante');
  });

  it('blocks a step nobody holds with no backup', () => {
    const c = chainFor(SEED_STATE, 'late-attendance').chain;
    const p = chainProblems(SEED_STATE, { ...c, steps: [{ ...c.steps[0], position: 'associate-pastor', backup: undefined }] }, 'church');
    assert.ok(p.some((x) => x.includes('has nobody in Branch 1 and no backup')));
    assert.ok(!p.some((x) => x.includes('Ahodwo')));
  });

  it('blocks approving your own work and a chain with no end', () => {
    const c = chainFor(SEED_STATE, 'finance-report').chain;
    assert.ok(chainProblems(SEED_STATE, { ...c, steps: [...c.steps, { ...c.steps[0], id: 'x', position: 'branch-treasurer' }] }, 'church').some((x) => x.includes('approve their own work')));
    assert.ok(chainProblems(SEED_STATE, { ...c, steps: [{ ...c.steps[0], condition: { field: 'amount', above: 100 } }] }, 'church').some((x) => x.includes('no end')));
    // Same person holding both positions in one branch.
    const store = fresh();
    store.assignPosition('branch-4', 'Church Secretary', { holder: 'Rev. Joseph Appiah', start: '2026-12-24' }, sarfo, 'Stephen Boahen');
    const sched = chainFor(store.get(), 'weekly-schedule').chain;
    const noBackup = { ...sched, steps: sched.steps.map((x, i) => (i === 0 ? { ...x, backup: undefined } : x)) };
    assert.ok(chainProblems(store.get(), noBackup, 'church').some((x) => x.includes('Rev. Joseph Appiah is both Church Secretary and Resident Pastor in Branch 4')));
  });

  it('a branch copy only changes that branch, and publishing checks again', () => {
    const store = fresh();
    const c = chainFor(store.get(), 'expense').chain;
    const mine = { ...c, steps: c.steps.map((x) => (x.condition ? { ...x, condition: { field: 'amount' as const, above: 3000 } } : x)) };
    assert.throws(() => store.publishChain(mine, 'branch-3', '', sarfo), ValidationError);
    store.publishChain(mine, 'branch-3', 'Lower limit for Branch 3', sarfo);
    assert.equal(chainFor(store.get(), 'expense', 'branch-3').customised, true);
    assert.equal(testPath(store.get(), { chainId: 'expense', branchId: 'branch-3', amount: 3500 }).steps[2].people[0], 'Rev. Kwabena Asante');
    assert.ok(testPath(store.get(), { chainId: 'expense', branchId: 'branch-4', amount: 3500 }).steps[2].skipped);
    assert.throws(() => store.publishChain({ ...mine, steps: [] }, 'branch-3', 'x', sarfo), /no end/);
    assert.throws(() => store.publishChain(chainFor(store.get(), 'hq-event').chain, 'branch-3', 'x', sarfo), /set by HQ/);
    store.resetChain('branch-3', 'expense', 'Back to church', sarfo);
    assert.equal(chainFor(store.get(), 'expense', 'branch-3').customised, false);
  });

  it('reads a typed example', () => {
    const chains = SEED_STATE.approvals!.chains;
    assert.deepEqual(parseExample('Expense, Branch 3, GHS 2,500', chains), { branchId: 'branch-3', amount: 2500, chainId: 'expense' });
    assert.equal(parseExample('Bulk SMS, Ahodwo, 1,200 recipients', chains).recipients, 1200);
  });
});
