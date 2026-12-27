import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AkRecord, matchPhone, sendOrder } from '../core';
import { buildPack, canCheckOffline, emptyLedger, minimise, open, packKnown, phoneCode, receive, seal } from '../offline';
import { AK_BRANCH, AK_SESSIONS, KNOWN, sampleRecords } from '../sample';

const DAY = '2026-12-27';
const base = sampleRecords(DAY)[0];
const rec = (key: string, first: string, last: string, phone: string, hhmm: string, over: Partial<AkRecord> = {}): AkRecord =>
  ({ ...base, key, first, last, phone, at: `${DAY}T${hhmm}:00`, status: 'waiting', sample: false, parentKey: undefined, ...over });
const pack = () => buildPack(KNOWN, { day: DAY, at: `${DAY}T07:30:00`, branch: AK_BRANCH, sessions: AK_SESSIONS, areas: ['Santasi'], sources: ['Radio'] });

describe('Akwaaba offline pack (Part 5.2)', () => {
  it('codes a number the same way in any format, and differently for another number', () => {
    assert.equal(phoneCode('020 555 0101'), phoneCode('+233 20 555 0101'));
    assert.notEqual(phoneCode('020 555 0101'), phoneCode('020 555 0102'));
  });

  it('holds no phone numbers and no full names, only the services, form choices and coded matches', () => {
    const json = JSON.stringify(pack());
    assert.ok(!/555\s?0101|5550101|330\s?7712/.test(json), 'no phone numbers');
    assert.ok(!json.includes('Frimpong') && !json.includes('Yeboah'), 'no last names');
    assert.deepEqual(Object.keys(pack()).sort(), ['areas', 'at', 'branch', 'day', 'matches', 'sessions', 'sources']);
  });

  it('still recognises a shared number and a member offline', () => {
    const known = packKnown(pack());
    assert.deepEqual(matchPhone('+233 20 555 0101', known, phoneCode).map((k) => k.first), ['Abena', 'Kojo']);
    assert.equal(matchPhone('024 330 7712', known, phoneCode)[0].kind, 'member');
    assert.equal(matchPhone('024 000 1111', known, phoneCode).length, 0);
  });

  it('without today’s pack a number cannot be checked offline', () => {
    assert.ok(canCheckOffline(pack(), DAY));
    assert.ok(!canCheckOffline(pack(), '2026-12-28'));
    assert.ok(!canCheckOffline(null, DAY));
  });
});

describe('Akwaaba waiting records (Part 5.3, 5.4, 5.7, 5.8)', () => {
  it('are stored encrypted, and come back as they were', async () => {
    const waiting = [rec('a', 'Ama', 'Owusu', '024 111 2222', '09:00')];
    const box = await seal(waiting);
    assert.ok(!box.includes('Owusu') && !box.includes('2222'));
    assert.deepEqual(await open(box), JSON.parse(JSON.stringify(waiting)));
  });

  it('go oldest first by the time of registration', () => {
    const rows = [rec('late', 'B', 'B', '', '10:05'), rec('early', 'A', 'A', '', '08:10')];
    assert.deepEqual(sendOrder(rows).map((r) => r.key), ['early', 'late']);
  });

  it('once sent, only what today’s list needs stays on the phone', () => {
    const r = minimise(rec('s', 'Adjoa', 'Adomako', '050 118 2290', '09:00', { status: 'sent', guardianName: 'Mrs. Comfort Adomako', guardianPhone: '050 118 2290' }));
    assert.equal(r.phone, '');
    assert.equal(r.last, 'A.');
    assert.equal(r.guardianName, undefined);
    assert.equal(r.guardianPhone, 'on file');
    assert.equal(r.code, phoneCode('050 118 2290'), 'the coded number stays so "already welcomed" still works');
    assert.equal(minimise(rec('w', 'X', 'Y', '024', '09:00')).last, 'Y', 'waiting records are left whole');
  });
});

describe('Akwaaba two phones (check 9, Part 5.5)', () => {
  it('ten records saved offline on two phones arrive once each, with no duplicate people', () => {
    const phoneA = [
      rec('a1', 'Ama', 'Owusu', '024 111 0001', '08:40'), rec('a2', 'Kofi', 'Mensah', '024 111 0002', '08:42'), rec('a3', 'Esi', 'Boateng', '024 111 0003', '08:45'),
      rec('a4', 'Yaw', 'Darko', '024 111 0004', '08:50'), rec('a5', 'Nana Yaa', 'Boakye', '', '08:55', { noPhone: true }), rec('a6', 'Akos', 'Frimpong', '024 111 0006', '09:00'),
    ];
    // Phone B registered two of the same people, and one new person twice by mistake of a resend.
    const phoneB = [
      rec('b1', 'Ama', 'Owusu', '+233 24 111 0001', '08:41'), rec('b2', 'Esi', 'Boateng', '0241110003', '08:47'),
      rec('b3', 'Kwesi', 'Appiah', '024 111 0010', '09:05'), rec('b4', 'Abena', 'Sarpong', '024 111 0011', '09:07'),
    ];
    // Phone B sends first, then A, then B resends after a dropped connection.
    let r = receive(emptyLedger(), phoneB);
    const afterB = r.saved.length;
    r = receive(r.ledger, phoneA);
    const repeats = r.repeats.map((x) => x.key);
    r = receive(r.ledger, phoneB);

    assert.equal(afterB, 4);
    assert.deepEqual(repeats.sort(), ['a1', 'a3'], 'Ama and Esi were already saved from phone B');
    assert.equal(r.ignored.length, 4, 'the resend changes nothing');
    assert.equal(r.ledger.keys.length, 10, 'each of the ten records arrives once');
    assert.equal(r.ledger.people.length, 8, 'eight different people, no duplicates');
    assert.deepEqual(r.ledger.notes.map((n) => n.name).sort(), ['Ama Owusu', 'Esi Boateng'], 'the lead is told');
    assert.ok(r.ledger.people.every((p) => p.days.length === 1), 'one visit each that day');
  });

  it('two different people on one family number are both kept', () => {
    const r = receive(emptyLedger(), [rec('f1', 'Kwame', 'Asare', '024 411 1222', '08:41'), rec('f2', 'Akosua', 'Asare', '024 411 1222', '08:42')]);
    assert.equal(r.saved.length, 2);
    assert.equal(r.repeats.length, 0);
  });
});
