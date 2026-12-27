import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { todayLine } from '../core';
import { CHECKLIST, DutyDay, GUIDES, POSITIONS, canSubmit, dayTotals, emptyRow, moveSlot, paperDateOk, repeatedPhones, rowProblems, teamMessage, teamStatus } from '../duty';
import { sampleRecords } from '../sample';
import { filterList } from '../today';

const DAY = '2026-12-27';
const rows = sampleRecords(DAY);

describe('Akwaaba service report matches everything else (check 13)', () => {
  it('the report, Home’s live line and the list chips give the same numbers', () => {
    const r = dayTotals(rows);
    assert.deepEqual([r.visitors, r.firstTime, r.returning], [12, 9, 3], 'the sample brief');
    assert.equal(todayLine(rows.map((x) => ({ visitCount: x.visit }))), `${r.visitors} visitors today. ${r.firstTime} first time, ${r.returning} returning.`);
    assert.equal(filterList(rows, 'all', '').length, r.visitors);
    assert.equal(filterList(rows, 'first', '').length, r.firstTime);
    assert.equal(filterList(rows, 'returning', '').length, r.returning);
    assert.equal(filterList(rows, 'waiting', '').length, r.waiting);
  });

  it('a record hidden as a mistake leaves every count at once', () => {
    const hidden = rows.map((x, i) => (i === 0 ? { ...x, hidden: { reason: 'Registered twice', by: 'Efua Mensah', at: DAY } } : x));
    const r = dayTotals(hidden);
    assert.equal(r.visitors, 11);
    assert.equal(filterList(hidden, 'all', '').length, 11);
  });

  it('counts contact allowed, prayer, waiting and visitors without an owner', () => {
    const r = dayTotals(rows);
    assert.equal(r.waiting, 2);
    assert.equal(r.noOwner, 1, 'Ebo Quansah');
    assert.equal(r.prayer, 1);
    assert.equal(r.contactAllowed, rows.filter((x) => x.contact === 'yes').length);
  });

  it('submit waits while records wait, unless the lead sends it with the number shown', () => {
    const totals = dayTotals(rows);
    assert.ok(!canSubmit({ totals }, false));
    assert.ok(canSubmit({ totals }, true));
    assert.ok(canSubmit({ totals: { ...totals, waiting: 0 } }, false));
  });
});

describe('Akwaaba duty (AK13, AK14)', () => {
  const d: DutyDay = { day: DAY, lead: 'Efua Mensah', dress: '', checklist: {}, messages: [], slots: [
    { name: 'Akua Danso', position: 'Main door', arrive: '08:30', status: 'arrived' },
    { name: 'Yaw Mintah', position: 'Car park', arrive: '08:00', status: 'pending' },
    { name: 'Adwoa Pokua', position: 'Registration desk', arrive: '08:00', status: 'confirmed' },
    { name: 'Kojo Antwi', position: 'Seating', arrive: '08:30', status: 'swap' },
  ] };
  it('the five positions each have a guide of 5 lines or fewer', () => {
    assert.deepEqual([...POSITIONS], ['Main door', 'Registration desk', 'Seating', 'Car park', "Children's area"]);
    for (const p of POSITIONS) assert.ok(GUIDES[p].length >= 1 && GUIDES[p].length <= 5, p);
    assert.deepEqual(CHECKLIST, ['QR printed', 'Tablets charged', 'Forms and pens', 'Welcome packs', 'Seats kept']);
  });

  it('shows Confirmed, Arrived or Missing to the lead', () => {
    const early = new Date(`${DAY}T07:30:00`);
    const late = new Date(`${DAY}T08:45:00`);
    const st = (n: string, at: Date) => teamStatus(d.slots.find((s) => s.name === n)!, at, DAY);
    assert.equal(st('Akua Danso', late), 'Arrived');
    assert.equal(st('Adwoa Pokua', early), 'Confirmed');
    assert.equal(st('Adwoa Pokua', late), 'Missing', 'confirmed but not here after their time');
    assert.equal(st('Kojo Antwi', early), 'Missing', 'asked for a swap');
    assert.equal(st('Yaw Mintah', early), 'Not confirmed');
  });

  it('the lead can move someone or put someone else in', () => {
    assert.equal(moveSlot(d, 'Yaw Mintah', { position: 'Seating' }).slots[1].position, 'Seating');
    const r = moveSlot(d, 'Kojo Antwi', { replaceWith: 'Bro. Kwesi Ampofo' }).slots[3];
    assert.deepEqual([r.name, r.status, r.position, r.note], ['Bro. Kwesi Ampofo', 'pending', 'Seating', 'In place of Kojo Antwi']);
  });

  it('one short message to the team', () => {
    assert.equal(teamMessage('  Doors open at 8:15  '), 'Doors open at 8:15');
    assert.equal(teamMessage(''), null);
    assert.equal(teamMessage('x'.repeat(161)), null);
  });
});

describe('Akwaaba paper forms (AK16)', () => {
  it('a blank row is ignored and a paper with no number is fine', () => {
    assert.deepEqual(rowProblems(emptyRow('a')), []);
    assert.deepEqual(rowProblems({ ...emptyRow('a'), first: 'Ama' }), []);
  });

  it('a number needs to be whole and needs a contact answer', () => {
    assert.deepEqual(rowProblems({ ...emptyRow('a'), first: 'Ama', phone: '024 11' }), ['phone', 'contact']);
    assert.deepEqual(rowProblems({ ...emptyRow('a'), phone: '024 111 2222', contact: 'no' }), ['first']);
  });

  it('flags the same number on two cards', () => {
    assert.deepEqual(repeatedPhones([{ ...emptyRow('a'), phone: '024 111 2222' }, { ...emptyRow('b'), phone: '+233 24 111 2222' }, { ...emptyRow('c'), phone: '024 999 0000' }]), ['0241112222']);
  });

  it('the paper date is today or up to 2 weeks back, never in the future', () => {
    assert.ok(paperDateOk('2026-12-27', DAY));
    assert.ok(paperDateOk('2026-12-13', DAY));
    assert.ok(!paperDateOk('2026-12-12', DAY));
    assert.ok(!paperDateOk('2026-12-28', DAY));
    assert.ok(!paperDateOk('27/12/2026', DAY));
  });
});
