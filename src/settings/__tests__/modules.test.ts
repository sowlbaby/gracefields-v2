import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectDuplicatePairs } from '../../components/people/duplicateUtils';
import { isQrTokenValid, isWithinCorrectionWindow, qrSlot, qrToken } from '../../data/attendanceData';
import { FINANCE_RULES, INITIAL_TRANSFERS, remittanceDue, reportDue, setFinanceRules, transferFlag } from '../../data/financeData';
import { INITIAL_PEOPLE } from '../../data/peopleData';
import { countsForAbsentee, Session } from '../../data/servicesData';
import { bandFor, bandProblems, formatMemberNo, inQuietHours, memberNoProblems, nextMonthDay, reminderLabel } from '../modules';
import { activityRule, earlyWarnings } from '../processes';
import { SEED_STATE } from '../seed';
import { createSettingsStore, ValidationError } from '../store';

const actor = { name: 'Test Admin', device: 'node' };
const fresh = () => createSettingsStore(SEED_STATE);

describe('people', () => {
  it('reads age bands and finds gaps and overlaps', () => {
    const bands = ['0-12', '13-17', '18-25', '26-35', '36-50', '51-65', '65+'];
    assert.deepEqual(bandProblems(bands), ['51-65 and 65+ overlap.']);
    const fixed = ['0-12', '13-17', '18-25', '26-35', '36-50', '51-64', '65+'];
    assert.deepEqual(bandProblems(fixed), []);
    assert.equal(bandFor(52, fixed), '51-64');
    assert.equal(bandFor(80, fixed), '65+');
    assert.match(bandProblems(['0-12', '15-20'])[0], /No band covers ages 13 to 14/);
  });

  it('the store refuses an age band list with a gap', () => {
    const store = fresh();
    assert.throws(() => store.stage('people.ageBands', 'church', ['0-12', '20+'], actor), (e: unknown) => e instanceof ValidationError);
  });

  it('formats membership numbers and rejects formats without a running number', () => {
    assert.equal(formatMemberNo('GFC/{BR}/{YYYY}/{####}', 'AH', 2027, 22), 'GFC/AH/2027/0022');
    assert.equal(formatMemberNo('{BR}-{YY}-{###}', 'B2', 2027, 5), 'B2-27-005');
    assert.deepEqual(memberNoProblems('GFC/{BR}'), ['The format needs a running number, like {####}.']);
    assert.match(memberNoProblems('GFC/{BRANCH}/{####}')[0], /Unknown part \{BRANCH\}/);
  });

  it('match strength decides which pairs are offered as duplicates', () => {
    const loose = detectDuplicatePairs(INITIAL_PEOPLE, 20).length;
    const strict = detectDuplicatePairs(INITIAL_PEOPLE, 90).length;
    assert.ok(loose >= strict);
    detectDuplicatePairs(INITIAL_PEOPLE, 90).forEach((p) => assert.ok(p.score >= 90));
  });
});

describe('attendance', () => {
  it('correction window follows the number of days', () => {
    assert.equal(isWithinCorrectionWindow('20 Dec 2026', 7), true);
    assert.equal(isWithinCorrectionWindow('10 Dec 2026', 7), false);
    assert.equal(isWithinCorrectionWindow('10 Dec 2026', 14), true);
  });

  it('a rotating QR code expires after the set seconds', () => {
    const now = 1_000_000_000_000;
    const token = qrToken('svc', qrSlot(now, 30));
    assert.equal(isQrTokenValid('svc', token, now + 31_000, 30), true);
    assert.equal(isQrTokenValid('svc', token, now + 61_000, 30), false);
    const slow = qrToken('svc', qrSlot(now, 120));
    assert.equal(isQrTokenValid('svc', slow, now + 61_000, 120), true);
  });
});

describe('services, events and prayer', () => {
  it('Bible study follows the church setting unless a session says otherwise', () => {
    const bs = { type: 'Bible study' } as Session;
    assert.equal(countsForAbsentee(bs, false), false);
    assert.equal(countsForAbsentee(bs, true), true);
    assert.equal(countsForAbsentee({ ...bs, countsAbsentee: false }, true), false);
  });

  it('names reminder days and finds the special prayer day', () => {
    assert.equal(reminderLabel(2), '2 days before');
    assert.equal(reminderLabel(0), 'Morning of');
    const from = new Date(2026, 11, 24);
    assert.equal(nextMonthDay('Last Tuesday', from)!.getDate(), 29);
    assert.equal(nextMonthDay('First Tuesday', from)!.toDateString(), new Date(2027, 0, 5).toDateString());
    assert.equal(nextMonthDay('Every Friday', from)!.getDate(), 25);
  });
});

describe('finance', () => {
  it('report due day, remittance day and transfer flag follow the rules', () => {
    const before = structuredClone(FINANCE_RULES);
    const tue = reportDue(50).getUTCDay();
    setFinanceRules({ ...before, reportDueDay: { church: 'Wednesday', hq: 'Monday' } });
    assert.equal(reportDue(50).getUTCDay(), (tue + 1) % 7);
    assert.equal(reportDue(50, 'hq').getUTCDay(), (tue + 6) % 7);
    setFinanceRules({ ...before, remittanceDay: 10 });
    assert.equal(remittanceDue('2026-11'), '2026-12-10');
    const pending = INITIAL_TRANSFERS.find((t) => t.status === 'Pending' && transferFlag(t) === 'overdue');
    if (pending) {
      setFinanceRules({ ...before, transferFlagDays: 30 });
      assert.equal(transferFlag(pending), 'pending');
    }
    setFinanceRules(before);
  });
});

describe('communication', () => {
  it('quiet hours cross midnight', () => {
    assert.equal(inQuietHours('22:30', '21:00', '07:00'), true);
    assert.equal(inQuietHours('06:59', '21:00', '07:00'), true);
    assert.equal(inQuietHours('12:00', '21:00', '07:00'), false);
    assert.equal(inQuietHours('13:00', '12:00', '14:00'), true);
  });
});

describe('pastor early warnings', () => {
  it('a longer alert period or a stricter rule changes who is flagged', () => {
    const r = activityRule(SEED_STATE);
    const base = earlyWarnings(INITIAL_PEOPLE, r, 3);
    base.forEach((w) => assert.ok(w.attendance < r.attendancePct));
    const strict = earlyWarnings(INITIAL_PEOPLE, { ...r, attendancePct: 95 }, 3);
    assert.ok(strict.length >= base.length);
  });
});
