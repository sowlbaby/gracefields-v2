import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx, emergencyAccess } from '../access';
import { addEntry, deleteEntry, dueReminders, entryToRequest, journalOf, searchJournal, updateEntry } from '../journal';
import { addToList, createList, listItems, listLine, listsFor } from '../lists';
import { flagForCare, tellPastor } from '../flag';
import { assignSpecial, balanceSpecial, finishSession, markPrayed, nextSpecialDate, sessionDate, setSpecial, specialFor } from '../special';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';
import { CareStore } from '../types';

const u = (id: string) => USER_BY_ID[id];
const ctxOf = (s: CareStore, now = CARE_TODAY): CareCtx => ({ config: SAMPLE_CARE_CONFIG, grants: s.grants, now });
const ok = <T,>(r: { ok: true; store: CareStore; value: T } | { ok: false; why: string }) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as { ok: true; store: CareStore; value: T };
};
const req = (s: CareStore, id: string) => s.requests.find((r) => r.id === id)!;

describe('journal', () => {
  it('belongs only to its owner: the Resident Pastor, General Overseer and Super Admin cannot open it, nor edit or delete it', () => {
    const s = sampleCare();
    const a = ok(addEntry(u('u-nkansah'), { note: 'Pray for the Larbi family', prayToday: true }, s, CARE_TODAY));
    for (const id of ['u-mensah-d', 'u-asante', 'u-sarfo', 'u-badu']) {
      assert.equal(canViewCare(u(id), a.value, ctxOf(a.store)), false, id);
      assert.equal(journalOf(u(id), a.store).some((j) => j.id === a.value.id), false, id);
      assert.equal(updateEntry(u(id), a.value.id, { note: 'x' }, a.store).ok, false);
      assert.equal(deleteEntry(u(id), a.value.id, a.store).ok, false);
    }
    assert.equal(emergencyAccess(u('u-mensah-d'), a.value, 'Urgent pastoral situation now', ctxOf(a.store)).ok, false);
    assert.equal(canViewCare(u('u-nkansah'), a.value, ctxOf(a.store)), true);
  });

  it('search, reminders and Pray today cover only my entries', () => {
    const s = sampleCare();
    const mine = journalOf(u('u-mensah-d'), s);
    assert.deepEqual(searchJournal(mine, 'kojo').map((j) => j.id), ['jn-1']);
    assert.deepEqual(searchJournal(mine, 'larbi'), [], 'another pastor’s entry is never found');
    assert.deepEqual(dueReminders(mine, '2027-01-03').map((j) => j.id), ['jn-2']);
  });

  it('turning an entry into a request copies only the text the pastor chose', () => {
    const s = sampleCare();
    const r = entryToRequest(u('u-mensah-d'), 'jn-1', { personName: 'Kojo Antwi', anonymous: false, category: 'Career', text: 'Encouragement in a new job.', privacy: 'pastors', wantsContact: true, source: 'Pastor', branchId: 'ahodwo' }, s, CARE_TODAY);
    assert.ok(r.ok);
    if (r.ok) assert.equal(r.value.text, 'Encouragement in a new job.');
    assert.equal(entryToRequest(u('u-mensah-d'), 'jn-3', { personName: 'X', anonymous: false, category: 'Other', text: 'x', privacy: 'pastors', wantsContact: false, source: 'Pastor', branchId: 'ahodwo' }, s, CARE_TODAY).ok, false, 'not my entry');
  });
});

describe('Special Tuesday', () => {
  it('finds the session date from the Settings rule', () => {
    assert.equal(nextSpecialDate(CARE_TODAY, 'Last Tuesday'), '2026-12-29');
    assert.equal(nextSpecialDate(CARE_TODAY, 'First Tuesday'), '2027-01-05');
    assert.equal(nextSpecialDate(CARE_TODAY, 'Every Friday'), '2026-12-25');
    assert.equal(nextSpecialDate('2026-12-30T09:00:00.000Z', 'Last Tuesday'), '2027-01-26');
  });

  it('collects special requests, days left, only what each person may see', () => {
    const s = sampleCare();
    const sp = specialFor(u('u-mensah-d'), s, ctxOf(s), 'ahodwo', 'Last Tuesday');
    assert.equal(sp.daysLeft, 4);
    assert.deepEqual(sp.requests.map((r) => r.id).sort(), ['pr-101', 'pr-105']);
    assert.equal(setSpecial(u('u-nkansah'), req(s, 'pr-103'), true, s, ctxOf(s)).ok, false, 'private cannot be special');
  });

  it('balance the load, record prayed, and move unfinished on: nothing is dropped', () => {
    const s0 = sampleCare();
    const extra = ok(setSpecial(u('u-mensah-d'), req(s0, 'pr-110'), true, s0, ctxOf(s0)));
    const pastors = [u('u-mensah-d'), u('u-nkansah')];
    const bal = ok(balanceSpecial(u('u-mensah-d'), 'ahodwo', pastors, extra.store, ctxOf(extra.store), 'Last Tuesday'));
    assert.equal(bal.value, 3);
    const per = pastors.map((p) => bal.store.requests.filter((r) => r.specialPastorId === p.id).length);
    assert.ok(Math.abs(per[0] - per[1]) <= 1, 'balanced ' + per);
    assert.equal(assignSpecial(u('u-nkansah'), req(bal.store, 'pr-110'), 'u-nkansah', bal.store, ctxOf(bal.store)).ok, false, 'only the Resident Pastor shares out');
    const prayed = ok(markPrayed(u('u-mensah-d'), req(bal.store, 'pr-105'), bal.store, ctxOf(bal.store), 'Last Tuesday'));
    const fin = ok(finishSession(u('u-mensah-d'), 'ahodwo', 'next', prayed.store, ctxOf(prayed.store), 'Last Tuesday'));
    assert.deepEqual(fin.value, { prayed: 1, moved: 2 });
    assert.equal(req(fin.store, 'pr-105').special, false);
    assert.equal(req(fin.store, 'pr-101').special, true, 'moved to the next session');
    assert.equal(sessionDate(fin.store, 'ahodwo', CARE_TODAY, 'Last Tuesday'), '2027-01-26', 'next session is next month');
    const back = ok(finishSession(u('u-mensah-d'), 'ahodwo', 'owner', prayed.store, ctxOf(prayed.store), 'Last Tuesday'));
    const r110 = req(back.store, 'pr-110');
    assert.equal(r110.special, false);
    assert.ok(r110.nextStep?.includes('carried over'), 'back with its owner, with a next step');
  });
});

describe('prayer lists', () => {
  it('only Prayer team requests can be added; lines show category and first name, or no name', () => {
    const s = sampleCare();
    const rp = u('u-mensah-d');
    const l = ok(createList(rp, { name: 'All Night Prayer', kind: 'All Night Prayer', expiresOn: '2027-01-10' }, s, ctxOf(s)));
    assert.equal(addToList(rp, l.value.id, req(l.store, 'pr-102'), l.store, ctxOf(l.store)).ok, false, 'pastors only');
    assert.equal(addToList(rp, l.value.id, req(l.store, 'pr-104'), l.store, ctxOf(l.store)).ok, false, 'anonymous');
    const a = ok(addToList(rp, l.value.id, req(l.store, 'pr-105'), l.store, ctxOf(l.store)));
    assert.equal(listLine(req(a.store, 'pr-105')).title, 'Finance · a request');
    assert.equal(listLine(req(a.store, 'pr-101')).title, 'Health · Ama');
    assert.equal(createList(rp, { name: 'x', kind: 'GEM', expiresOn: '2026-12-01' }, s, ctxOf(s)).ok, false, 'expiry after today');
  });

  it('lists are for pastors and the prayer team; a request made more private drops off', () => {
    const s = sampleCare();
    assert.equal(listsFor(u('u-owusu-k'), s, ctxOf(s)).length, 0);
    assert.equal(listsFor(u('u-danso'), s, ctxOf(s)).length, 1);
    const list = s.prayerLists[0];
    assert.equal(listItems(u('u-danso'), list, s, ctxOf(s)).length, 1);
    const moved = { ...s, requests: s.requests.map((r) => (r.id === 'pr-101' ? { ...r, privacy: 'pastors' as const } : r)) };
    assert.equal(listItems(u('u-danso'), list, moved, ctxOf(moved)).length, 0);
  });
});

describe('flag for care and tell a pastor', () => {
  it('a pastor flags someone: a request or a case they lead', () => {
    const s = sampleCare();
    const base = { personId: 'p-5', personName: 'Kofi Agyemang', reason: 'Lost his job this week', urgent: false };
    const r = ok(flagForCare(u('u-nkansah'), { ...base, kind: 'Prayer', privacy: 'private' }, s, CARE_TODAY));
    assert.ok(r.value.kind === 'prayer' && r.value.privacy === 'private' && r.value.ownerId === 'u-nkansah');
    assert.equal(canViewCare(u('u-mensah-d'), r.value, ctxOf(r.store)), false, 'private to the pastor who flagged it');
    const c = ok(flagForCare(u('u-mensah-d'), { ...base, kind: 'Visit', privacy: 'pastors' }, s, CARE_TODAY));
    assert.ok(c.value.kind === 'case' && c.value.leadId === 'u-mensah-d' && c.value.ref === 'CC-0205');
    assert.equal(flagForCare(u('u-osei'), { ...base, kind: 'Prayer', privacy: 'pastors' }, s, CARE_TODAY).ok, false, 'Church Secretary cannot flag');
  });

  it('a Homecell leader tells a pastor and gets no access to what follows', () => {
    const s = sampleCare();
    const r = ok(tellPastor(u('u-adjei-y'), { personId: 'p-9', personName: 'Ama Boakye', concern: 'Missed three cell meetings, seemed low' }, s, CARE_TODAY));
    assert.equal(r.value.source, 'Homecell leader');
    assert.equal(canViewCare(u('u-adjei-y'), r.value, ctxOf(r.store)), false);
    assert.equal(canViewCare(u('u-mensah-d'), r.value, ctxOf(r.store)), true);
    assert.equal(tellPastor(u('u-mensah-d'), { personId: 'p-9', personName: 'x', concern: 'x' }, s, CARE_TODAY).ok, false, 'pastors flag instead');
  });
});
