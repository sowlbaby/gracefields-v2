import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TOTAL_CHAPTERS } from '../canon';
import {
  activePlans,
  allChapters,
  checkPlan,
  chooseWelcome,
  dateOfReading,
  daysOfBuiltin,
  firstUnfinished,
  isPlanLive,
  isReadingDate,
  mergeUserPlan,
  needsWelcomeBack,
  pausePlan,
  progressOf,
  readingDaysUpTo,
  readingsBehind,
  resumePlan,
  samplePlans,
  sequentialDays,
  splitInOrder,
  startPlan,
  tickChapter,
  tickDay,
  todayIndex,
  UserPlan,
  wholeBibleYear,
} from '../plans';

const NOW = '2027-01-01T08:00:00Z';
const yearPlan = samplePlans().find((p) => p.id === 'plan-year')!;
const own = (start: string, form: 'everyday' | 'rest' = 'everyday') => ({ ...startPlan(yearPlan, form, 'own', start, NOW) });
const finishUpTo = (p: UserPlan, last: number) => Array.from({ length: last + 1 }, (_, i) => i).reduce((acc, i) => tickDay(acc, i, NOW), p);

describe('Daily Word Phase 4: reading plans, progress, missed days, offline', () => {
  it('Part 8 check 1: the whole Bible plan has all 1,189 chapters exactly once, every day and with rest days', () => {
    for (const form of ['everyday', 'rest'] as const) {
      const days = wholeBibleYear(form);
      assert.equal(days.length, form === 'everyday' ? 365 : 312);
      const flat = days.flat();
      assert.equal(flat.length, TOTAL_CHAPTERS);
      assert.equal(new Set(flat).size, TOTAL_CHAPTERS);
      assert.equal(checkPlan(days, true).ok, true);
      // Old Testament, New Testament, and Psalms or Proverbs mixed through the year; never an empty day.
      assert.ok(days.every((d) => d.length >= 1 && d.length <= 6));
      assert.ok(days.filter((d) => d.some((c) => /^(PSA|PRO)\./.test(c))).length >= 181);
    }
  });

  it('29 February is a rest day, so a leap year start still reads every chapter once', () => {
    const start = '2028-01-01';
    assert.equal(isReadingDate('2028-02-29', start, 'everyday'), false);
    assert.equal(isReadingDate('2028-02-28', start, 'everyday'), true);
    // 365 reading days take 366 calendar days in a leap year.
    assert.equal(dateOfReading(start, 364, 'everyday'), '2028-12-31');
    assert.equal(readingDaysUpTo(start, '2028-12-31', 'everyday'), 365);
    // With rest days: one catch up day each week, and 29 February off as well.
    assert.equal(isReadingDate('2028-01-07', start, 'rest'), false);
    assert.equal(readingDaysUpTo(start, '2028-12-31', 'rest'), 366 - 52 - 1);
  });

  it('builds the other plans to the lengths in the spec', () => {
    assert.equal(daysOfBuiltin('nt', 'weekdays').length, 260);
    assert.equal(daysOfBuiltin('gospels', 'everyday').length, 89);
    assert.equal(daysOfBuiltin('psalms-proverbs', 'everyday').length, 181);
    const two = daysOfBuiltin('two-years', 'everyday');
    assert.equal(two.length, 730);
    assert.ok(two.every((d) => d.length >= 1 && d.length <= 2));
    assert.equal(checkPlan(two, true).ok, true);
  });

  it('balances by words when the text is there, keeping books in order', () => {
    const ch = allChapters((c) => c === 'PSA');
    const weigh = (c: string) => (c === 'PSA.119' ? 20 : 1);
    const days = splitInOrder(ch, 50, weigh);
    assert.deepEqual(days.flat(), ch);
    assert.deepEqual(days.find((d) => d.includes('PSA.119')), ['PSA.119']);
  });

  it('M6 checks find missing, repeated, wrong and overlong days', () => {
    const days = [['GEN.1', 'GEN.1'], ['GEN.51'], [], ['JHN.3.16'], Array.from({ length: 8 }, (_, i) => `MAT.${i + 1}`)];
    const c = checkPlan(days, true);
    assert.deepEqual(c.repeated, ['GEN.1']);
    assert.deepEqual(c.wrongRefs, ['GEN.51', 'JHN.3.16']);
    assert.deepEqual(c.emptyDays, [3]);
    assert.deepEqual(c.longDays, [5]);
    assert.ok(c.missing.includes('REV.22'));
    assert.equal(c.ok, false);
    assert.equal(sequentialDays('JHN', 'ACT', 1).length, 49);
  });

  it('members only see a plan after a second person approves the order', () => {
    const plans = samplePlans();
    assert.equal(isPlanLive(plans.find((p) => p.id === 'plan-year')!), true);
    assert.equal(isPlanLive(plans.find((p) => p.id === 'plan-nmc')!), false);
    const self = { ...yearPlan, approvals: [{ byId: yearPlan.createdBy, byName: 'Writer', at: NOW, decision: 'Approved' as const }] };
    assert.equal(isPlanLive(self), false);
  });

  it('shows progress as readings finished, not days missed', () => {
    let p = own('2027-01-01');
    p = finishUpTo(p, 141);
    assert.deepEqual(progressOf(p), { done: 142, total: 365 });
  });

  it('1 or 2 missed days say nothing and open today', () => {
    let p = finishUpTo(own('2027-01-01'), 4);
    // Day 6 (index 5) unread, today is index 6: one behind.
    assert.equal(readingsBehind(p, '2027-01-07'), 1);
    assert.equal(needsWelcomeBack(p, '2027-01-07'), false);
    assert.equal(needsWelcomeBack(p, '2027-01-08'), false);
    p = tickDay(p, 5, NOW);
    assert.equal(readingsBehind(p, '2027-01-07'), 0);
  });

  it('Part 8 check 7: after 10 missed days, three kind choices and no backlog', () => {
    const p = finishUpTo(own('2027-01-01'), 4);
    const today = '2027-01-16';
    assert.equal(readingsBehind(p, today), 10);
    assert.equal(needsWelcomeBack(p, today), true);
    const toToday = chooseWelcome(p, 'today', today, NOW);
    assert.equal(toToday.open, todayIndex(p, today));
    assert.equal(needsWelcomeBack(toToday.plan, today), false);
    assert.equal(chooseWelcome(p, 'stopped', today, NOW).open, 5);
    // Move forward: today becomes the day they stopped at, and nothing is lost.
    const fwd = chooseWelcome(p, 'forward', today, NOW);
    assert.equal(todayIndex(fwd.plan, today), 5);
    assert.equal(readingsBehind(fwd.plan, today), 0);
    assert.equal(progressOf(fwd.plan).done, 5);
  });

  it('pausing keeps the place; days away do not count', () => {
    let p = finishUpTo(own('2027-01-01'), 2);
    p = pausePlan(p, '2027-01-03', NOW);
    assert.equal(todayIndex(p, '2027-01-20'), 2);
    assert.equal(needsWelcomeBack(p, '2027-01-20'), false);
    p = resumePlan(p, '2027-01-20', NOW);
    assert.equal(todayIndex(p, '2027-01-20'), 2);
    assert.equal(todayIndex(p, '2027-01-21'), 3);
  });

  it('up to 2 active plans', () => {
    const plans = [own('2027-01-01'), { ...own('2027-01-01'), id: 'b' }, { ...own('2027-01-01'), id: 'c', stopped: true }];
    assert.equal(activePlans(plans).length, 2);
  });

  it('Part 8 check 8: three days offline on two phones sync once and never move backwards', () => {
    const start = own('2027-01-01');
    // Phone A reads days 1 to 3 offline. Phone B reads days 2 and 4, and pauses later.
    const a = { ...[0, 1, 2].reduce((acc, i) => tickDay(acc, i, '2027-01-03T07:00:00Z'), start), updatedAt: '2027-01-03T07:00:00Z' };
    let b = [1, 3].reduce((acc, i) => tickDay(acc, i, '2027-01-04T07:00:00Z'), start);
    b = pausePlan(b, '2027-01-04', '2027-01-04T07:00:00Z');
    const ab = mergeUserPlan(a, b);
    const ba = mergeUserPlan(b, a);
    assert.deepEqual(progressOf(ab), { done: 4, total: 365 });
    assert.deepEqual(progressOf(ba), progressOf(ab));
    assert.equal(ab.pausedAt, '2027-01-04');
    // Merging again counts nothing twice.
    assert.deepEqual(mergeUserPlan(ab, a).done, ab.done);
    assert.equal(firstUnfinished(ab), 4);
    // Ticking again changes nothing.
    assert.equal(tickChapter(ab, 0, ab.days[0][0], NOW), ab);
  });
});

describe('Daily Word Phase 4: plan approval', () => {
  it('the creator cannot approve; a second person publishes', async () => {
    const { approvePlan, samplePlans, isPlanLive } = await import('../plans');
    const nmc = samplePlans().find((p) => p.id === 'plan-nmc')!;
    assert.equal(approvePlan(nmc, nmc.createdBy, 'Writer', '2027-01-01T00:00:00Z').ok, false);
    const r = approvePlan(nmc, 'u-mensah', 'Rev. Daniel Mensah', '2027-01-01T00:00:00Z');
    assert.ok(r.ok && isPlanLive(r.plan));
  });
});
