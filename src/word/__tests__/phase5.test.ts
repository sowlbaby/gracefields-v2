import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  answerTimeQuestion,
  chooseReminder,
  dueReviews,
  ignoredInRow,
  journalText,
  knowIt,
  needsTimeQuestion,
  recordOpened,
  recordSent,
  REMINDER_CHANNELS,
  REMINDERS_OFF,
  ReminderPrefs,
  reviewVerse,
  searchJournal,
  shouldRemind,
} from '../practice';

const days = (from: number, n: number) => Array.from({ length: n }, (_, i) => `2027-01-${String(from + i).padStart(2, '0')}`);
const on: ReminderPrefs = chooseReminder(REMINDERS_OFF, '05:30', 'push', '2027-01-01');

describe('Daily Word Phase 5: reminders, journal, verse practice', () => {
  it('Part 8 check 11: reminders are off until chosen, never SMS, at most one a day and never after opening', () => {
    assert.equal(shouldRemind(REMINDERS_OFF, '2027-01-02', '09:00'), false);
    assert.deepEqual([...REMINDER_CHANNELS], ['push', 'inapp']);
    assert.equal(shouldRemind(on, '2027-01-02', '05:00'), false);
    assert.equal(shouldRemind(on, '2027-01-02', '05:30'), true);
    assert.equal(shouldRemind(recordSent(on, '2027-01-02'), '2027-01-02', '09:00'), false);
    assert.equal(shouldRemind(recordOpened(on, '2027-01-02'), '2027-01-02', '09:00'), false);
  });

  it('after 7 ignored reminders asks once, then a new time starts fresh and "stop" stops', () => {
    let p = days(2, 7).reduce(recordSent, on);
    assert.equal(ignoredInRow(p, '2027-01-09'), 7);
    assert.equal(needsTimeQuestion(p, '2027-01-09'), true);
    assert.equal(shouldRemind(p, '2027-01-09', '09:00'), false);
    const moved = answerTimeQuestion(p, '20:30', '2027-01-09');
    assert.equal(needsTimeQuestion(moved, '2027-01-09'), false);
    assert.equal(shouldRemind(moved, '2027-01-09', '21:00'), true);
    // Ignored for another week: never asked a second time.
    assert.equal(needsTimeQuestion(days(10, 7).reduce(recordSent, moved), '2027-01-17'), false);
    const stopped = answerTimeQuestion(p, null, '2027-01-09');
    assert.equal(shouldRemind(stopped, '2027-01-10', '09:00'), false);
    // Opening on any one of those days breaks the run.
    p = recordOpened(p, '2027-01-05');
    assert.equal(ignoredInRow(p, '2027-01-09'), 3);
  });

  it('"I know it" brings a verse back after 1, 3, 7, 14, 30 and 90 days; "show me again" is gentle', () => {
    let list = knowIt([], { ref: 'PSA.23.1', version: 'KJV', text: 'The LORD is my shepherd; I shall not want.' }, '2027-01-01');
    assert.equal(knowIt(list, list[0], '2027-01-01').length, 1);
    assert.deepEqual(dueReviews(list, '2027-01-01'), []);
    assert.equal(dueReviews(list, '2027-01-02').length, 1);
    let r = list[0];
    const gaps: string[] = [];
    let today = '2027-01-02';
    for (let i = 0; i < 6; i++) { r = reviewVerse(r, true, today); gaps.push(r.due); today = r.due; }
    assert.deepEqual(gaps, ['2027-01-05', '2027-01-12', '2027-01-26', '2027-02-25', '2027-05-26', '2027-08-24']);
    const again = reviewVerse({ ...r, step: 3 }, false, '2027-03-01');
    assert.equal(again.step, 1);
    list = [again];
    assert.equal(dueReviews(list, '2027-03-04').length, 1);
  });

  it('the journal searches and downloads only the person\'s own entries', () => {
    const e = [
      { id: 'a', at: '2027-01-02T07:00:00Z', updatedAt: '', text: 'Thankful for rest', link: { kind: 'devotional' as const, ref: 'dev-1', label: 'Peace in the storm' } },
      { id: 'b', at: '2027-01-03T07:00:00Z', updatedAt: '', text: 'Praying for my mother' },
    ];
    assert.deepEqual(searchJournal(e, '').map((x) => x.id), ['b', 'a']);
    assert.deepEqual(searchJournal(e, 'storm').map((x) => x.id), ['a']);
    assert.match(journalText(e), /2027-01-02 · Peace in the storm\nThankful for rest/);
  });

  it('Part 8 checks 5 and 6: no staff, analytics, care or follow up code reads private reading data', () => {
    const files: string[] = [];
    const walk = (d: string) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== '__tests__') walk(p); } else if (/\.tsx?$/.test(f)) files.push(p); });
    walk('src');
    const readers = files.filter((f) => /word\/me'|word\/practice'|gfc_member_word/.test(readFileSync(f, 'utf8')));
    const allowed = /^src\/(word\/(me|practice|plans)\.ts|pages\/member\/(WordPages|WordPlans|WordPrivate|WordGroup|TodayWordCard|BibleTab)\.tsx)$/;
    assert.deepEqual(readers.filter((f) => !allowed.test(f)), []);
  });
});
