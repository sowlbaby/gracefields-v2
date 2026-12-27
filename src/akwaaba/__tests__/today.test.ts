import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DemoUser } from '../../settings/types';
import { AkRecord } from '../core';
import { AK_SESSIONS, sampleRecords } from '../sample';
import { averageCounts, canEdit, canOpenAkwaaba, clampCount, editRecord, filterList, hideRecord, needsHelp, total, visibleToday } from '../today';

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const NOW = new Date(2026, 11, 27, 10, 30);
const TODAY = day(NOW);
const rows = sampleRecords(TODAY);
const BRANCH = 'Ahodwo (Main)';
const usher = (branchId: string, end?: string): Pick<DemoUser, 'assignments'> => ({ assignments: [{ roleId: 'akwaaba', scope: 'own-branch', branchId: branchId as DemoUser['assignments'][0]['branchId'], start: '2025-01-01', end }] });
const fresh = (over: Partial<AkRecord> = {}): AkRecord => ({ ...rows[0], key: 'x', sample: false, at: new Date(2026, 11, 27, 9, 0).toISOString(), ...over });

describe('Akwaaba access (check 7)', () => {
  it('an usher loses today’s list after midnight', () => {
    assert.equal(visibleToday(rows, AK_SESSIONS, { branch: BRANCH, now: NOW }).length, rows.length);
    const tomorrow = new Date(2026, 11, 28, 0, 1);
    assert.equal(visibleToday(rows, AK_SESSIONS, { branch: BRANCH, now: tomorrow }).length, 0);
    assert.equal(visibleToday(rows, AK_SESSIONS, { branch: BRANCH, now: new Date(2026, 11, 27, 23, 59) }).length, rows.length);
  });

  it('an usher cannot see another branch’s visitors', () => {
    assert.equal(visibleToday(rows, AK_SESSIONS, { branch: 'Branch 3', now: NOW }).length, 0);
    const elsewhere = [{ ...AK_SESSIONS[1], id: 'b3-main', branch: 'Branch 3' }];
    assert.equal(visibleToday([{ ...rows[0], sessionId: 'b3-main' }], [...AK_SESSIONS, ...elsewhere], { branch: BRANCH, now: NOW }).length, 0);
  });

  it('an usher cannot open another branch, or Akwaaba after their role ends', () => {
    assert.ok(canOpenAkwaaba(usher('ahodwo'), 'ahodwo', '2026-12-27'));
    assert.ok(!canOpenAkwaaba(usher('ahodwo'), 'branch-3', '2026-12-27'));
    assert.ok(!canOpenAkwaaba(usher('ahodwo', '2026-12-20'), 'ahodwo', '2026-12-27'));
    assert.ok(!canOpenAkwaaba({ assignments: [{ roleId: 'usher', scope: 'own-branch', branchId: 'ahodwo', start: '2025-01-01' }] }, 'ahodwo', '2026-12-27'), 'a general usher role is not Akwaaba');
  });

  it('hidden records leave the usher’s list but the lead can still check them', () => {
    const hidden = [{ ...rows[0], hidden: { reason: 'Test entry', by: 'Efua Mensah', at: NOW.toISOString() } }, ...rows.slice(1)];
    assert.equal(visibleToday(hidden, AK_SESSIONS, { branch: BRANCH, now: NOW }).length, rows.length - 1);
    assert.equal(visibleToday(hidden, AK_SESSIONS, { branch: BRANCH, now: NOW, lead: true }).length, rows.length);
  });
});

describe('Akwaaba today’s visitors (AK10)', () => {
  it('the chips split the day as the brief says', () => {
    assert.equal(filterList(rows, 'first', '').length, 9);
    assert.equal(filterList(rows, 'returning', '').length, 3, 'the member registered by mistake stays a visitor record until checked');
    assert.deepEqual(filterList(rows, 'waiting', '').map((r) => r.first).sort(), ['Afia', 'Nana Yaa']);
    assert.ok(filterList(rows, 'help', '').some((r) => r.first === 'Ebo'), 'no owner');
    assert.ok(filterList(rows, 'help', '').some((r) => r.first === 'Kwame'), 'message failed');
    assert.ok(needsHelp(rows.find((r) => r.member)!), 'To check');
  });

  it('search finds by name, newest first', () => {
    const asare = filterList(rows, 'all', 'asare').map((r) => r.first);
    assert.deepEqual([...asare].sort(), ['Akosua', 'Esi', 'Kwame', 'Yaw']);
    assert.equal(asare[3], 'Kwame', 'the father came first, so he is last');
    assert.equal(filterList(rows, 'all', 'nobody').length, 0);
  });

  it('corrections are allowed on the day only, and only to first details', () => {
    const r = fresh();
    const e = editRecord(r, { area: ' Santasi ', first: 'Kwame', phone: '000' } as never, 'Efua Mensah', NOW)!;
    assert.equal(e.area, 'Santasi');
    assert.equal(e.phone, r.phone, 'the number is not changed here');
    assert.deepEqual(e.edits?.[0].fields, ['area']);
    assert.equal(editRecord(r, { area: 'Tafo' }, 'Efua Mensah', new Date(2026, 11, 28, 8, 0)), null, 'after midnight it goes to the Church Secretary');
    assert.ok(!canEdit(rows[0], NOW), 'sample records stay as they are');
  });

  it('"Added by mistake" needs a reason and never deletes', () => {
    const r = fresh();
    assert.equal(hideRecord(r, '  ', 'Efua Mensah', NOW), null);
    const h = hideRecord(r, 'Registered twice', 'Efua Mensah', NOW)!;
    assert.equal(h.hidden?.reason, 'Registered twice');
    assert.equal(h.first, r.first, 'everything else is kept');
    assert.equal(filterList([h], 'all', '').length, 0);
    assert.equal(filterList([h], 'hidden', '').length, 1);
  });
});

describe('Akwaaba headcount (AK12)', () => {
  it('keeps a running total and whole numbers only', () => {
    assert.equal(total({ men: 48, women: 71, youth: 26, children: 18 }), 163);
    assert.equal(clampCount(-3), 0);
    assert.equal(clampCount(12.6), 13);
    assert.equal(clampCount(Number.NaN), 0);
  });

  it('two counts can be averaged, and the groups add up to the average', () => {
    const a = { men: 50, women: 70, youth: 25, children: 19 };
    const b = { men: 48, women: 71, youth: 26, children: 18 };
    const avg = averageCounts(a, b);
    assert.equal(total(avg), 164, '164 and 163 average to 164, never more than both');
    assert.deepEqual(avg, { men: 49, women: 71, youth: 26, children: 18 });
  });
});
