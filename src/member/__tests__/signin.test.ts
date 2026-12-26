import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CODE_SENT, checkPin, emptySignIn, firstTimeCheck, needsPin, normalisePhone, requestCode, sessionExpired, setPin, smsText, verifyCode } from '../signin';

const T0 = '2026-12-27T08:00:00Z';
const at = (sec: number) => new Date(new Date(T0).getTime() + sec * 1000).toISOString();

describe('member sign in', () => {
  it('reads Ghana numbers in every common form', () => {
    for (const p of ['024 000 0000', '0240000000', '+233 24 000 0000', '233240000000']) assert.equal(normalisePhone(p), '0240000000');
    assert.equal(normalisePhone('12345'), null);
  });

  it('gives the same answer for known and unknown numbers (check 4)', () => {
    const known = requestCode(emptySignIn(), '055 219 4012', 'd1', T0);
    const unknown = requestCode(emptySignIn(), '024 999 9999', 'd1', T0);
    assert.ok(known.ok && unknown.ok);
    if (known.ok && unknown.ok) assert.equal(known.value.message, unknown.value.message);
    if (known.ok) assert.equal(known.value.message, CODE_SENT);
  });

  it('limits resends to once a minute and five a day', () => {
    let s = emptySignIn();
    const r = requestCode(s, '0200000101', 'd1', T0); assert.ok(r.ok); s = r.state;
    assert.equal(requestCode(s, '0200000101', 'd1', at(30)).ok, false);
    for (let i = 1; i < 5; i++) { const n = requestCode(s, '0200000101', 'd1', at(i * 61)); assert.ok(n.ok); s = n.state; }
    assert.equal(requestCode(s, '0200000101', 'd1', at(400)).ok, false);
  });

  it('a code expires after 5 minutes, works once, and allows 5 wrong tries', () => {
    let s = requestCode(emptySignIn(), '0200000101', 'd1', T0).state;
    assert.equal(verifyCode(s, '0200000101', 'd1', '123456', at(301)).ok, false);
    for (let i = 0; i < 5; i++) s = verifyCode(s, '0200000101', 'd1', '000000', at(10)).state;
    assert.equal(verifyCode(s, '0200000101', 'd1', '123456', at(20)).ok, false);
    s = requestCode(s, '0200000101', 'd1', at(70)).state;
    const ok = verifyCode(s, '0200000101', 'd1', '123 456', at(80));
    assert.ok(ok.ok);
    assert.equal(verifyCode(ok.state, '0200000101', 'd1', '123456', at(90)).ok, false);
  });

  it('names people only after the code; shared phones list first names only (check 2)', () => {
    const s = requestCode(emptySignIn(), '0200000103', 'd1', T0).state;
    const v = verifyCode(s, '0200000103', 'd1', '123456', at(5));
    assert.ok(v.ok);
    if (v.ok) {
      assert.equal(v.value.kind, 'many');
      if (v.value.kind === 'many') assert.deepEqual(v.value.firstNames.map((f) => f.firstName), ['Yaw', 'Efua']);
      assert.doesNotMatch(JSON.stringify(v.value), /Mensah|1980|GFC/);
    }
    const none = verifyCode(requestCode(emptySignIn(), '0249999999', 'd1', T0).state, '0249999999', 'd1', '123456', at(5));
    assert.ok(none.ok && none.value.kind === 'none');
  });

  it('first time check never says which detail was wrong, and asks the office after 3 failures', () => {
    let s = emptySignIn();
    const a = firstTimeCheck(s, 'u-m-abena', { kind: 'dob', value: '2000-01-01' }, T0);
    const b = firstTimeCheck(s, 'u-m-abena', { kind: 'membership', value: 'WRONG' }, T0);
    assert.ok(!a.ok && !b.ok);
    if (!a.ok && !b.ok) assert.equal(a.why, b.why);
    for (let i = 0; i < 2; i++) s = firstTimeCheck(s, 'u-m-abena', { kind: 'dob', value: 'x' }, T0).state;
    const third = firstTimeCheck(s, 'u-m-abena', { kind: 'dob', value: 'x' }, T0);
    assert.ok(third.ok && third.value === 'office');
    assert.equal(third.state.officeRequests.length, 1);
    const good = firstTimeCheck(emptySignIn(), 'u-m-abena', { kind: 'membership', value: 'gfc-ah-2026-1103' }, T0);
    assert.ok(good.ok && good.value === 'passed');
  });

  it('each adult on a shared phone has their own PIN', () => {
    let s = setPin(emptySignIn(), 'u-m-yaw', '482913').state;
    s = setPin(s, 'u-m-efua', '730154').state;
    assert.equal(checkPin(s, 'u-m-efua', '482913').ok, false);
    assert.ok(checkPin(s, 'u-m-yaw', '482913').ok);
    assert.equal(setPin(s, 'u-m-yaw', '111111').ok, false);
  });

  it('PIN after 5 minutes away; trusted phones stay signed in 30 days', () => {
    const m = { userId: 'u-agyemang', device: 'd1', trusted: true, signedInAt: T0, lastActive: T0 };
    assert.equal(needsPin(m, at(4 * 60)), false);
    assert.equal(needsPin(m, at(6 * 60)), true);
    assert.equal(sessionExpired(m, at(29 * 86400)), false);
    assert.equal(sessionExpired(m, at(31 * 86400)), true);
  });

  it('the SMS ends with the autofill line', () => {
    assert.match(smsText('123456'), /Do not share it\.\n\n@gracefields\.app #123456$/);
  });
});
