import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { explain, hide, insightsFor, MIN_PEOPLE, pct, sampleTotals } from '../insights';
import { answerQuestion, askQuestion, getQuestions, mayNeedSafeguarding, moveQuestion, publicAnswers } from '../questions';
import { canShareName, joinGroup, leaveGroup, myMark, questionCard, readToday, TOGETHER_OFF } from '../together';

const ASK = { askerId: 'u-1', askerName: 'Ama Boateng', askerPersonId: 'p-1', branchId: 'ahodwo', text: 'Why did Jesus speak in parables?' };

describe('Daily Word Phase 7: reading together', () => {
  it('joining is optional, only groups the member is in, and sharing is off by default', () => {
    assert.equal(TOGETHER_OFF.shareRead, false);
    assert.deepEqual(TOGETHER_OFF.groups, []);
    assert.deepEqual(joinGroup(TOGETHER_OFF, 'grp-x', ['grp-a']).groups, []);
    const p = joinGroup(TOGETHER_OFF, 'grp-a', ['grp-a']);
    assert.deepEqual(p.groups, ['grp-a']);
    assert.deepEqual(leaveGroup(p, 'grp-a').groups, []);
  });

  it('others see only "Read today" from people who share; nothing for anyone who has not read', () => {
    const marks = [{ groupId: 'g', date: '2027-01-02', name: 'Yaw' }, { groupId: 'g', date: '2027-01-01', name: 'Efua' }, { groupId: 'h', date: '2027-01-02', name: 'Kofi' }];
    assert.deepEqual(readToday(marks, 'g', '2027-01-02', TOGETHER_OFF), []);
    const joined = { groups: ['g'], shareRead: false };
    assert.deepEqual(readToday(marks, 'g', '2027-01-02', joined), ['Yaw']);
    // My own mark is only sent when I share and have read today.
    assert.equal(myMark(joined, 'g', '2027-01-02', 'Ama', true, 30), null);
    assert.ok(myMark({ ...joined, shareRead: true }, 'g', '2027-01-02', 'Ama', true, 30));
    assert.equal(myMark({ ...joined, shareRead: true }, 'g', '2027-01-02', 'Ama', false, 30), null);
  });

  it('ages 13 to 17 never share their name', () => {
    assert.equal(canShareName(16), false);
    assert.equal(myMark({ groups: ['g'], shareRead: true }, 'g', '2027-01-02', 'Esi', true, 16), null);
  });

  it('leaders see the same as everyone else: the rule takes no role', () => {
    const sig = readFileSync('src/word/together.ts', 'utf8').match(/export function readToday\(([^)]*)\)/)![1];
    assert.doesNotMatch(sig, /role|leader|staff/i);
  });

  it('discussion goes to the group chat as one question card opening that day', () => {
    const c = questionCard({ id: 'dev-1', title: 'Peace' }, 'Where do you need rest?', '2027-01-02');
    assert.equal(c.kind, 'devotional');
    assert.match(c.path, /tab=devotional&date=2027-01-02/);
  });
});

describe('Daily Word Phase 7: questions', () => {
  it('goes to the team, private or answered for everyone without a name', () => {
    assert.equal(askQuestion([], { ...ASK, text: ' ', visibility: 'private' }, '2027-01-02T07:00:00Z').ok, false);
    const r = askQuestion([], { ...ASK, visibility: 'private' }, '2027-01-02T07:00:00Z');
    assert.ok(r.ok);
    const q = r.question;
    assert.equal(answerQuestion(q, 'Rev. Mensah', 'They opened truth to listening hearts.', true, 'x').ok, false);
    const priv = answerQuestion(q, 'Rev. Mensah', 'They opened truth to listening hearts.', false, '2027-01-03T07:00:00Z');
    assert.ok(priv.ok && publicAnswers([priv.question]).length === 0);
    const open = askQuestion([], { ...ASK, visibility: 'everyone' }, '2027-01-02T07:00:00Z');
    assert.ok(open.ok);
    const pub = answerQuestion(open.question, 'Rev. Mensah', 'They opened truth to listening hearts.', true, '2027-01-03T07:00:00Z');
    assert.ok(pub.ok);
    const shown = publicAnswers([pub.question]);
    assert.equal(shown.length, 1);
    assert.doesNotMatch(JSON.stringify(shown), /Ama|u-1|p-1|ahodwo/);
  });

  it('personal needs move to Prayer and care, safety concerns to Safeguarding, and cannot then be published', () => {
    const r = askQuestion([], { ...ASK, visibility: 'everyone' }, '2027-01-02T07:00:00Z');
    assert.ok(r.ok);
    const moved = moveQuestion(r.question, 'Safeguarding', 'SG-1');
    assert.equal(answerQuestion(moved, 'x', 'y', true, 'z').ok, false);
    assert.equal(publicAnswers([moved]).length, 0);
    assert.equal(mayNeedSafeguarding('Someone at home hit me'), true);
    assert.equal(mayNeedSafeguarding('What does grace mean?'), false);
    assert.ok(getQuestions().length >= 3);
  });
});

describe('Daily Word Phase 7: insights, totals only', () => {
  const { days, plans } = sampleTotals('2027-01-14');

  it('hides every figure under 5 people, by branch and group too', () => {
    assert.equal(MIN_PEOPLE, 5);
    assert.equal(hide(4), null);
    assert.equal(hide(5), 5);
    assert.equal(pct(2, 4), null);
    // Three people opening for two weeks add up past 5, but it is still three people: everything stays hidden.
    const small = insightsFor(days, plans, { branchId: 'ahodwo', groupId: 'grp-ayeduase' });
    assert.equal(small.activeReaders, null);
    assert.equal(small.opened, null);
    assert.equal(small.finishRate, null);
    assert.equal(small.bestHour, null);
    assert.ok(explain(small)[0].startsWith('Not enough readers'));
    assert.ok(small.byHour.every((n) => n === null || n >= 5));
    const wisdom = insightsFor(days, plans, {}).planStarts.find((p) => p.name === 'Psalms and Proverbs')!;
    assert.equal(wisdom.starts, null);
  });

  it('carries no names, ids of people or per person rows, and explains content not people', () => {
    const all = insightsFor(days, plans, {});
    assert.doesNotMatch(JSON.stringify(all), /userId|personId|asker|authorId/);
    assert.ok(all.finishRate !== null);
    const lines = explain(all);
    assert.match(lines[0], /Under 300 words: \d+%\. Over 400 words: \d+%\./);
    assert.ok(lines.every((l) => !/not reading|behind|failed/i.test(l)));
  });

  it('never reads private reading data', () => {
    const src = readFileSync('src/word/insights.ts', 'utf8');
    assert.doesNotMatch(src, /from '\.\/me'|gfc_member_word/);
  });
});
