import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { MEMBER_ACCOUNTS, accountOf } from '../accounts';
import { askChange, askFamily, askOffice, answerFamily, changePhone, decideChange, devicesOf, finishList, getRecords, moneyOpensAt, profileOf, resetRecords, saveDirect, signOutEverywhereElse, thisDeviceName } from '../records';
import { householdOf, visibleAbout } from '../family';
import { historyFor, monthGrid, sundaySummary } from '../attendance';

describe('member profile', () => {
  beforeEach(resetRecords);

  it('direct changes are checked and saved at once', () => {
    assert.match(saveDirect('u-m-abena', { email: 'not-an-email' }) ?? '', /email/);
    assert.match(saveDirect('u-m-abena', { emergencyPhone: '0244000000' }) ?? '', /name/);
    assert.equal(saveDirect('u-m-abena', { email: 'abena@mail.gh', emergencyName: 'Kwesi Owusu', emergencyPhone: '024 400 0000' }), null);
    assert.equal(profileOf('u-m-abena').emergencyPhone, '0244000000');
    assert.deepEqual(finishList(profileOf('u-m-abena')).map((x) => x.id), ['occupation', 'photo']);
  });

  it('name changes wait for approval; the old value stays; not approved needs a reason', () => {
    assert.equal(askChange('u-m-abena', 'fullName', 'Abena Owusu-Mensah'), null);
    assert.match(askChange('u-m-abena', 'fullName', 'Abena O.') ?? '', /already asked/);
    assert.equal(profileOf('u-m-abena').fullName, 'Abena Owusu');
    const r = getRecords().changes[0];
    assert.equal(r.status, 'Sent');
    assert.match(decideChange(r.id, false) ?? '', /reason/);
    assert.equal(decideChange(r.id, true), null);
    assert.equal(profileOf('u-m-abena').fullName, 'Abena Owusu-Mensah');
    assert.match(decideChange(r.id, true) ?? '', /already/);
  });

  it('family: the other adult must agree; children are seen only by the parent', () => {
    const h = householdOf('u-m-yaw')!;
    assert.deepEqual(h.otherAdults.map((p) => p.name), ['Efua Mensah']);
    assert.equal(askFamily('u-m-yaw', 'add', 'Kwaku Mensah', 'Son', 'u-m-efua'), null);
    const f = getRecords().family[0];
    assert.equal(f.status, 'Waiting for agreement');
    answerFamily(f.id, 'u-m-ama', true);
    assert.equal(getRecords().family[0].status, 'Waiting for agreement', 'only the named adult can agree');
    answerFamily(f.id, 'u-m-efua', true);
    assert.equal(getRecords().family[0].status, 'Sent');
    const ama = householdOf('u-m-ama')!;
    assert.ok(ama.isParent);
    assert.deepEqual(visibleAbout(ama.me, ama.others[0], true), ['contact', 'child']);
    const nana = householdOf('u-m-nana')!;
    assert.equal(nana.isParent, false);
    assert.deepEqual(visibleAbout(householdOf('u-m-yaw')!.me, householdOf('u-m-yaw')!.others[0], false), ['contact']);
  });

  it('phone change holds giving for 24 hours; lost phone signs out the other phones', () => {
    const before = accountOf('u-agyemang')!.phone;
    assert.equal(moneyOpensAt('u-agyemang'), null);
    const { oldPhone } = changePhone('u-agyemang', '0249990000');
    assert.equal(oldPhone, before);
    assert.ok(moneyOpensAt('u-agyemang'));
    accountOf('u-agyemang')!.phone = before;
    assert.equal(devicesOf('u-agyemang').length, 1);
    assert.equal(signOutEverywhereElse('u-agyemang'), 1);
    assert.equal(devicesOf('u-agyemang').length, 0);
    assert.equal(thisDeviceName('Mozilla/5.0 (Linux; Android 13) Chrome/120 Safari/537'), 'Chrome on Android');
  });

  it('privacy requests are not sent twice', () => {
    assert.equal(askOffice('u-m-abena', 'data-copy', ''), null);
    assert.match(askOffice('u-m-abena', 'data-copy', '') ?? '', /already/);
    assert.match(askOffice('u-m-abena', 'correction', '') ?? '', /what looks wrong/);
  });
});

describe('member attendance', () => {
  it('Bible study and main service are separate; summary counts Sundays; no risk words', () => {
    const kofi = MEMBER_ACCOUNTS[0];
    const rows = historyFor(kofi, '2026-12-23', [{ service: 'Midweek Service', part: 'Bible study' }]);
    assert.ok(rows.some((r) => r.part === 'Bible study') && rows.some((r) => r.part === 'Main service'));
    const s = sundaySummary(rows);
    assert.equal(s.of, 12);
    assert.match(s.text, /^\d+ of the last 12 Sundays$/);
    assert.ok(rows.every((r) => new Date(r.date + 'T12:00:00Z').getUTCDay() === 0 ? r.service === 'Sunday Service' : true));
    assert.ok(!JSON.stringify(rows).match(/At risk|Inactive|Active/));
    const grid = monthGrid(rows, 2026, 11);
    assert.equal(grid.filter((c) => c.date).length, 31);
    assert.ok(grid.some((c) => c.marks.length));
    assert.equal(historyFor(MEMBER_ACCOUNTS.find((a) => a.kind === 'visitor')!, '2026-12-23').length, 0);
  });
});
