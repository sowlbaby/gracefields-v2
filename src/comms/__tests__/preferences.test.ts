import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cellOn, DEFAULT_PREFS, lockReason, lockScreenText, pushStep, setCell, setQuiet } from '../preferences';
import { monthTotals, sampleHistory, usageFromLog, visibleRows, withCost } from '../usage';
import { sampleLog } from '../sample';
import { commsSettings } from '../store';
import { SEED_STATE } from '../../settings/seed';
import { getDirectory } from '../directory';
import { NEUTRAL_TEXT } from '../types';

const dir = getDirectory();
const key = dir.personOfUser['u-agyemang'];
const base = dir.consent.get(key);

describe('preferences, push and usage', () => {
  it('the grid shows the person’s consent and changes it; locked cells explain why and cannot change', () => {
    const before = cellOn(DEFAULT_PREFS, base, 'events', 'sms');
    const p = setCell(DEFAULT_PREFS, base, 'events', 'sms', !before);
    assert.equal(cellOn(p, base, 'events', 'sms'), !before);
    assert.equal(cellOn(p, base, 'service', 'email'), base!.email.service, 'other cells unchanged');
    for (const [t, c] of [['essential', 'sms'], ['chat', 'sms'], ['chat', 'email'], ['tasks', 'in-app']] as const) {
      assert.ok(lockReason(t, c));
      assert.equal(setCell(p, base, t, c, false), p);
    }
    assert.ok(cellOn(p, base, 'essential', 'sms'), 'login codes always on');
    assert.equal(lockReason('events', 'sms'), null);
  });

  it('quiet hours need valid, different times; receipts hide the amount by default', () => {
    assert.ok(!setQuiet(DEFAULT_PREFS, '25:00', '07:00').ok);
    assert.ok(!setQuiet(DEFAULT_PREFS, '21:00', '21:00').ok);
    const q = setQuiet(DEFAULT_PREFS, '22:00', '06:30');
    assert.ok(q.ok && q.prefs.quiet?.start === '22:00');
    assert.equal(DEFAULT_PREFS.receiptAmount, false);
  });

  it('push: iPhone is guided to the Home Screen first; lock screens never show private content', () => {
    assert.deepEqual(pushStep({ ios: true, standalone: false, hasNotification: true, hasServiceWorker: true }), { step: 'add-to-home' });
    assert.deepEqual(pushStep({ ios: true, standalone: true, hasNotification: true, hasServiceWorker: true }), { step: 'ask' });
    assert.equal(pushStep({ ios: false, standalone: false, hasNotification: false, hasServiceWorker: false }).step, 'unavailable');
    assert.equal(lockScreenText({ title: 'Prayer request from Ama: surgery on Monday', topic: 'prayer' }), NEUTRAL_TEXT);
    assert.equal(lockScreenText({ title: 'Your tithe of GHS 500 was received', topic: 'giving' }), NEUTRAL_TEXT);
    assert.equal(lockScreenText({ title: 'Approval waiting: Branch 3 week 51 report' }), 'Approval waiting: Branch 3 week 51 report');
  });

  it('usage counts what went out by branch and month; test sends cost nothing; branches see only their own', () => {
    const settings = commsSettings(SEED_STATE);
    const rows = withCost([...usageFromLog(sampleLog(settings)), ...sampleHistory(0.035)], 0.035);
    const dec = monthTotals(rows).find((m) => m.month === '2026-12')!;
    assert.equal(dec.costGhs, 0, 'all December sample sends are test mode');
    assert.ok(dec.testCredits > 0);
    const nov = monthTotals(rows).find((m) => m.month === '2026-11')!;
    assert.ok(nov.costGhs > 0 && nov.credits > nov.smsSent);
    const b3 = visibleRows(rows, ['branch-3']);
    assert.ok(b3.length && b3.every((r) => r.branchId === 'branch-3'));
    assert.ok(!rows.some((r) => r.smsSent < 0 || r.credits < r.smsSent));
  });
});
