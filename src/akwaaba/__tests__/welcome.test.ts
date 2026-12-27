import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { canViewCare, CareCtx } from '../../care/access';
import { createRequest } from '../../care/requests';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../../care/sample';
import { USER_BY_ID } from '../../settings/people';
import type { DemoUser } from '../../settings/types';
import { emptyDraft } from '../core';
import { HELLO_REPLY, emptyHello, helloErrors, looksHuman, qrSession, qrToken, qrWindow, toSubmission, underLimit } from '../hello';
import { afterHandover, pastorAlert, prayerInput } from '../prayer';
import { DESK_IDLE, DESK_THANKS, deskClock } from '../desk';
import { AK_SESSIONS } from '../sample';

const store = sampleCare();
const ctx: CareCtx = { config: SAMPLE_CARE_CONFIG, grants: store.grants, now: CARE_TODAY };
// The usher holding the phone: Akwaaba only, not on the prayer team.
const usher: DemoUser = { id: 'u-test-usher', name: 'Kojo Antwi', initials: 'KA', title: 'Usher', assignments: [{ roleId: 'akwaaba', scope: 'own-branch', branchId: 'ahodwo', start: '2025-01-01' }], twoFactor: false, status: 'Active', lastActive: CARE_TODAY };
const pastor = Object.values(USER_BY_ID).find((u) => u.assignments.some((a) => a.roleId === 'resident-pastor' && a.branchId === 'ahodwo'))!;
const SECRET = 'Please pray for my sister in hospital';

describe('Akwaaba prayer handover (check 6, AK6)', () => {
  for (const privacy of ['pastors', 'team', 'anonymous'] as const) {
    it(`an usher cannot read a ${privacy} request after it is sent`, () => {
      const input = prayerInput({ text: SECRET, privacy, seePastor: false }, { first: 'Ama', last: 'Owusu' }, { branchId: 'ahodwo', serviceId: 'ak-sun-main' })!;
      const res = createRequest(usher, input, store, CARE_TODAY);
      assert.ok(res.ok);
      if (!res.ok) return;
      assert.equal(canViewCare(usher, res.value, ctx), false, 'the usher who held the phone');
      assert.equal(canViewCare(pastor, res.value, ctx), true, 'the Resident Pastor can');
      assert.equal(res.value.source, 'Visitor form');
      if (privacy === 'anonymous') assert.equal(res.value.personName, undefined);
    });
  }

  it('the register keeps only that a request was sent, never the words', () => {
    const patch = afterHandover({ text: SECRET, privacy: 'pastors', seePastor: true }, true);
    const draft = { ...emptyDraft(), ...patch };
    assert.ok(!JSON.stringify(draft).includes('sister'));
    assert.deepEqual(patch, { prayer: true, prayerSent: true, seePastor: true });
  });

  it('an empty request sends nothing to Prayer and care', () => {
    assert.equal(prayerInput({ text: '  ', privacy: 'pastors', seePastor: true }, { first: 'A', last: 'B' }, { branchId: 'ahodwo' }), null);
  });

  it('the pastor on duty gets the name and the place, nothing more', () => {
    const a = pastorAlert({ first: 'Ama', last: 'Owusu' }, 'Main door', 'Rev. Daniel Mensah');
    assert.equal(a.text, 'Ama Owusu would like to see a pastor today. Main door.');
  });
});

describe('Akwaaba QR code (AK7)', () => {
  const day = '2026-12-27';
  it('each service has its own short code for the day', () => {
    const a = qrToken('ak-sun-bible', day);
    const b = qrToken('ak-sun-main', day);
    assert.match(a, /^[A-Z2-9]{6}$/);
    assert.notEqual(a, b);
    assert.notEqual(qrToken('ak-sun-main', '2026-12-28'), b);
  });

  it('works from 1 hour before to 2 hours after', () => {
    const s = { ...AK_SESSIONS[1], status: 'Scheduled' as const };
    const w = qrWindow(s, day);
    assert.equal(w.from.getHours(), 8);
    assert.equal(w.until.getHours(), 14);
    const at = (hhmm: string) => new Date(`${day}T${hhmm}:00`);
    const token = qrToken(s.id, day);
    assert.equal(qrSession(token, [s], at('07:59')), null);
    assert.equal(qrSession(token, [s], at('08:00'))?.id, s.id);
    assert.equal(qrSession(token, [s], at('14:00'))?.id, s.id);
    assert.equal(qrSession(token, [s], at('14:01')), null);
    assert.equal(qrSession('ZZZZZZ', [s], at('10:00')), null);
  });
});

describe('Akwaaba visitor’s own form (check 8, AK8)', () => {
  it('never reveals whether a number is known: the form cannot see who is known', () => {
    const src = readFileSync(new URL('../HelloForm.tsx', import.meta.url), 'utf8') + readFileSync(new URL('../HelloPage.tsx', import.meta.url), 'utf8');
    assert.ok(!/from '\.\/store'|KNOWN|matchPhone|useAkwaaba|useVisitors/.test(src));
    assert.equal(HELLO_REPLY, 'hello.thanks');
  });

  it('a known number and a new one get exactly the same checks', () => {
    const known = { ...emptyHello(), phone: '020 555 0101' };
    const fresh = { ...emptyHello(), phone: '024 777 8899' };
    assert.deepEqual(helloErrors(known, 1), helloErrors(fresh, 1));
  });

  it('a child cannot send it alone; 13 to 17 need a parent’s number', () => {
    assert.equal(helloErrors({ ...emptyHello(), first: 'Kofi', ageGroup: 'child' }, 2).age, 'err.childSelf');
    assert.equal(helloErrors({ ...emptyHello(), first: 'Esi', ageGroup: 'youth' }, 2).guardian, 'err.youthPhone');
  });

  it('speaks to the visitor, and never blocks a visitor with no phone', () => {
    const d = { ...emptyHello(), page: 3 as const, phone: '024 111 2222', first: 'Ama', contact: 'yes' as const };
    assert.equal(helloErrors(d, 3).contact, 'err.channelsSelf');
    assert.equal(helloErrors({ ...d, ageGroup: 'youth' }, 3).contact, undefined, '13 to 17 are reached through the parent');
    assert.deepEqual(helloErrors({ ...emptyHello(), noPhone: true, first: 'Ama', invitedBy: 'Sis. Akua' }, 3), {});
  });

  it('No means no contact, and no phone means no contact', () => {
    const d = { ...emptyHello(), page: 3 as const, phone: '024 111 2222', first: 'Ama', contact: 'no' as const, channels: ['sms' as const] };
    assert.deepEqual(toSubmission(d, { key: 'k', at: 'now', sessionId: 's', via: 'qr' }).channels, []);
    const n = toSubmission({ ...d, noPhone: true, contact: 'yes' }, { key: 'k', at: 'now', sessionId: 's', via: 'qr' });
    assert.equal(n.contact, 'no');
  });

  it('turns robots away quietly and does not trouble people', () => {
    assert.ok(looksHuman({ trap: '', startedAt: 0, now: 20_000 }));
    assert.ok(!looksHuman({ trap: 'http://spam', startedAt: 0, now: 20_000 }), 'filled the hidden field');
    assert.ok(!looksHuman({ trap: '', startedAt: 0, now: 1500 }), 'too fast for a person');
    const now = 1_000_000;
    assert.ok(underLimit([now - 1000, now - 2000, now - 3000, now - 4000], now), 'a family of five fits');
    assert.ok(!underLimit([1, 2, 3, 4, 5].map((i) => now - i * 1000), now));
    assert.ok(underLimit([1, 2, 3, 4, 5].map((i) => now - 700_000 - i), now), 'old sends no longer count');
  });
});

describe('Akwaaba tablet desk (check 12, AK9)', () => {
  it('clears after 45 seconds without a touch, and a touch starts the 45 again', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let cleared = 0;
    const c = deskClock(() => { cleared += 1; });
    c.start();
    t.mock.timers.tick(44_000);
    assert.equal(cleared, 0);
    c.touch();
    t.mock.timers.tick(44_000);
    assert.equal(cleared, 0, 'the touch held the screen');
    t.mock.timers.tick(1_000);
    assert.equal(cleared, 1);
    assert.equal(DESK_IDLE, 45);
  });

  it('clears after save, and a touch on the thank you does not hold it', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let cleared = 0;
    const c = deskClock(() => { cleared += 1; });
    c.start();
    c.sent();
    t.mock.timers.tick(5_000);
    c.touch();
    t.mock.timers.tick(DESK_THANKS * 1000 - 5_000);
    assert.equal(cleared, 1);
  });

  it('keeps nothing typed: the desk form starts empty and never saves a draft', () => {
    const src = readFileSync(new URL('../HelloForm.tsx', import.meta.url), 'utf8');
    assert.match(src, /desk \? emptyHello\(\)/);
    assert.match(src, /if \(!desk && !done\) write\(session\(\), DRAFT_KEY/);
  });
});
