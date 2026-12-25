import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_ASSIM_PEOPLE } from '../../data/assimilationData';
import { canCloseTask, FollowUpTask, INITIAL_FOLLOW_UP_TASKS } from '../../data/followUpData';
import { INITIAL_PEOPLE } from '../../data/peopleData';
import {
  activityRule,
  activityStatusOf,
  applyPathwayRules,
  attemptDueHours,
  followUpRules,
  followUpTiming,
  pathwayStages,
  simulateActivity,
  stallLimit,
  statusFromFacts,
} from '../processes';
import { SEED_STATE } from '../seed';
import { createSettingsStore, ValidationError } from '../store';

const actor = { name: 'Test Admin', device: 'node' };
const fresh = () => createSettingsStore(SEED_STATE);
const publishAll = (store: ReturnType<typeof fresh>, reason: string, simulated = false) =>
  store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason, actor, simulated });
const task = (id: string) => INITIAL_FOLLOW_UP_TASKS.find((t) => t.id === id)!;
const card = (id: string) => INITIAL_ASSIM_PEOPLE.find((p) => p.id === id)!;

describe('follow up rules', () => {
  it('spreads attempts over the window with the first one due by the first contact limit', () => {
    const r = followUpRules(SEED_STATE);
    assert.deepEqual([1, 2, 3].map((k) => attemptDueHours(r, k)), [72, 288, 504]);
  });

  it('works out due, overdue and escalation from the task age', () => {
    const r = followUpRules(SEED_STATE);
    assert.equal(followUpTiming(task('fu1'), r).dueLabel, 'Due in 5h');
    const late = followUpTiming(task('fu3'), r);
    assert.equal(late.isOverdue, true);
    assert.equal(late.escalationLabel, 'Outreach lead');
    const later = followUpTiming(task('fu4'), r);
    assert.equal(later.escalation, 'resident-pastor');
    assert.equal(later.escalationLabel, 'Resident Pastor');
  });

  it('a church limit of 48 hours reaches inheriting branches but not a customised one (Part 8 check 2)', () => {
    const store = fresh();
    store.stage('followUp.firstContactHours', 'church', 48, actor);
    publishAll(store, 'Faster first contact');
    const s = store.get();
    assert.equal(followUpRules(s, 'ahodwo').firstContactHours, 48);
    // fu1 (Ahodwo) was due in 5 hours under 72; under 48 it is 19 hours late.
    assert.equal(followUpTiming(task('fu1'), followUpRules(s, 'ahodwo')).dueLabel, 'Overdue 19h');
  });

  it('a customised branch keeps its own limit when the church changes', () => {
    const store = fresh();
    store.stage('followUp.firstContactHours', 'branch-3', 96, actor);
    publishAll(store, 'Branch 3 covers a wide area');
    store.stage('followUp.firstContactHours', 'church', 48, actor);
    publishAll(store, 'Faster first contact');
    assert.equal(followUpRules(store.get(), 'branch-3').firstContactHours, 96);
    assert.equal(followUpRules(store.get(), 'branch-1').firstContactHours, 48);
  });

  it('close rule follows the outcome list and the attempts limit', () => {
    const r = followUpRules(SEED_STATE);
    assert.equal(canCloseTask(task('fu4'), r).allowed, true);
    const twoUnreachable: FollowUpTask = { ...task('fu4'), attempts: task('fu4').attempts.slice(0, 2) };
    assert.equal(canCloseTask(twoUnreachable, r).allowed, false);
    assert.equal(canCloseTask(twoUnreachable, { ...r, attempts: 2 }).allowed, true);
    const store = fresh();
    const outcomes = store.get().processes!.outcomes.map((o) => (o.name === 'Prayer needed' ? { ...o, closes: true } : o));
    store.saveOutcomes(outcomes, 'Prayer cases go to the care team', actor);
    const prayer: FollowUpTask = { ...task('fu1'), attempts: [{ slot: 1, date: '1 Dec', method: 'Call', outcome: 'Prayer needed', note: '' }] };
    assert.equal(canCloseTask(prayer, followUpRules(store.get())).allowed, true);
  });

  it('rejects an outcome list with nothing that closes a task', () => {
    const store = fresh();
    const none = store.get().processes!.outcomes.map((o) => ({ ...o, closes: false }));
    assert.throws(() => store.saveOutcomes(none, 'x', actor), (e: unknown) => e instanceof ValidationError);
  });
});

describe('pathway rules', () => {
  it('builds the completion text and stall limits from settings', () => {
    const stages = pathwayStages(SEED_STATE);
    assert.equal(stages.find((s) => s.id === 'first')!.completionRule, '3 visits in 8 weeks');
    assert.equal(stages.find((s) => s.id === 'first')!.stallLimitDays, 7);
    assert.equal(stages.find((s) => s.id === 'threshing')!.stallLimitDays, 60);
  });

  it('a branch may change days before stalled only', () => {
    const store = fresh();
    store.stage('pathway.stallFirst', 'branch-2', 14, actor);
    assert.equal(stallLimit(store.get(), 'first', 'Branch 2'), 14);
    assert.equal(stallLimit(store.get(), 'first', 'Branch 1'), 7);
    assert.throws(() => store.stage('pathway.nmcPass', 'branch-2', 4, actor));
  });

  it('recalculates what is missing when the pass mark changes', () => {
    assert.equal(applyPathwayRules(SEED_STATE, card('p10')).missingRequirement, undefined);
    const store = fresh();
    store.stage('pathway.nmcPass', 'church', 6, actor);
    publishAll(store, 'Stricter class');
    assert.match(applyPathwayRules(store.get(), card('p10')).missingRequirement ?? '', /1 more NMC lesson required/);
  });

  it('without make up lessons, someone who missed too many must repeat', () => {
    const store = fresh();
    store.stage('pathway.makeUp', 'church', false, actor);
    publishAll(store, 'No make up');
    // p9: 2 of 7 after 7 weeks, so 5 missed and the pass mark cannot be reached.
    assert.match(applyPathwayRules(store.get(), card('p9')).missingRequirement ?? '', /repeat in the next cohort/);
  });

  it('passing out keeps its rule; other details save with a log entry', () => {
    const store = fresh();
    assert.throws(() => store.saveStage('passout', 'Passing out', { rule: 'Anything' }, 'x', actor), (e: unknown) => e instanceof ValidationError);
    store.saveStage('regular', 'Regular visitor', { nextAction: 'Invite to NMC' }, 'Clearer wording', actor);
    assert.equal(store.get().processes!.stages.regular.nextAction, 'Invite to NMC');
    assert.match(store.get().audit[0].what, /Regular visitor next action/);
  });
});

describe('activity status', () => {
  it('Active, At risk and Inactive follow the number of conditions met', () => {
    const r = activityRule(SEED_STATE);
    assert.equal(statusFromFacts({ attendance: 80, tithe: true, department: false }, r), 'Active');
    assert.equal(statusFromFacts({ attendance: 80, tithe: false, department: false }, r), 'At risk');
    assert.equal(statusFromFacts({ attendance: 10, tithe: false, department: false }, r), 'Inactive');
  });

  it('exempt people stay exempt', () => {
    const exempt = INITIAL_PEOPLE.find((p) => p.status === 'Exempt')!;
    assert.equal(activityStatusOf(exempt, { ...activityRule(SEED_STATE), attendancePct: 0 }), 'Exempt');
  });

  it('the simulation counts who would change', () => {
    const now = activityRule(SEED_STATE);
    const same = simulateActivity(now, now);
    assert.equal(same.reduce((n, r) => n + r.changed, 0), 0);
    const stricter = simulateActivity(now, { ...now, attendancePct: 80 });
    assert.ok(stricter.reduce((n, r) => n + r.changed, 0) > 0);
    stricter.forEach((r) => assert.equal(r.now.Active + r.now['At risk'] + r.now.Inactive, r.next.Active + r.next['At risk'] + r.next.Inactive));
  });

  it('a rule change cannot publish without the simulation', () => {
    const store = fresh();
    store.stage('activity.attendancePct', 'church', 60, actor);
    assert.throws(() => publishAll(store, 'Stricter'), (e: unknown) => e instanceof ValidationError);
    publishAll(store, 'Stricter', true);
    assert.equal(activityRule(store.get()).attendancePct, 60);
  });
});
