import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx } from '../access';
import { acceptHandover, addNote, addReferral, addSession, casesFor, celebrationPauses, closeCase, editNote, inviteCarer, newCase, NewCase, notesFor, pauseCelebrations, peopleWithAccess, removeAccess, startHandover, stopJointSessions } from '../cases';
import { addressFor, arrive, logVisit, planVisit, safetyCheck } from '../visits';
import { approve, budgetLeft, canApprove, confirmReceived, conflict, financeQueue, ledgerPayee, markPaid, releasePayee, requestWelfare, NewWelfare } from '../welfare';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';
import { CareStore } from '../types';

const u = (id: string) => USER_BY_ID[id];
const ctxOf = (s: CareStore, now = CARE_TODAY): CareCtx => ({ config: SAMPLE_CARE_CONFIG, grants: s.grants, now });
const ok = <T,>(r: { ok: true; store: CareStore; value: T } | { ok: false; why: string }) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as { ok: true; store: CareStore; value: T };
};
const base: NewCase = { personName: 'Esi Mensah', type: 'Counselling', privacy: 'pastors', urgent: false, nextStep: '', details: {} };

describe('cases', () => {
  it('each form asks only for what it needs; counselling needs consent and the limits explained', () => {
    const s = sampleCare();
    assert.equal(newCase(u('u-mensah-d'), base, s, ctxOf(s)).ok, false);
    ok(newCase(u('u-mensah-d'), { ...base, details: { consentToNotes: true, limitsExplained: true } }, s, ctxOf(s)));
    assert.equal(newCase(u('u-mensah-d'), { ...base, type: 'Marriage and family', people: ['Kwesi', 'Adwoa'], consentFrom: ['Kwesi'] }, s, ctxOf(s)).ok, false, 'consent from each person');
    const b = ok(newCase(u('u-mensah-d'), { ...base, type: 'Bereavement', details: { deceasedName: 'Mr. Owusu', dateOfDeath: '2026-12-20' } }, s, ctxOf(s)));
    assert.deepEqual(b.value.reminders?.map((r) => r.date), ['2026-12-27', '2027-01-20', '2027-03-20', '2027-12-20']);
    assert.equal(newCase(u('u-osei'), { ...base, details: { consentToNotes: true, limitsExplained: true } }, s, ctxOf(s)).ok, false, 'secretary cannot open cases');
  });

  it('notes only for people on the case; the Resident Pastor overview has no notes and no private cases; Super Admin reads nothing (check 7)', () => {
    const s = sampleCare();
    const c = s.cases.find((x) => x.id === 'cc-201')!;
    assert.equal(notesFor(u('u-mensah-d'), c, s, ctxOf(s)).length, 0);
    assert.equal(notesFor(u('u-nkansah'), c, s, ctxOf(s)).length, 1);
    assert.equal(notesFor(u('u-sarfo'), c, s, ctxOf(s)).length, 0);
    const { overview } = casesFor(u('u-mensah-d'), s, ctxOf(s));
    assert.deepEqual(overview.map((x) => x.id), ['cc-201']);
    assert.equal(casesFor(u('u-nkansah'), s, ctxOf(s)).overview.length, 0);
  });

  it('notes lock after 24 hours; marriage notes are kept apart for each person', () => {
    const s = sampleCare();
    const c = s.cases.find((x) => x.id === 'cc-201')!;
    assert.equal(editNote(u('u-nkansah'), c, 'cn-1', 'changed', s, ctxOf(s)).ok, false, 'locked');
    const m = ok(newCase(u('u-mensah-d'), { ...base, type: 'Marriage and family', people: ['Kwesi', 'Adwoa'], consentFrom: ['Kwesi', 'Adwoa'] }, s, ctxOf(s)));
    assert.equal(addNote(u('u-mensah-d'), m.value, { type: 'Fact', text: 'x' }, m.store, ctxOf(m.store)).ok, false, 'whose notes');
    const n = ok(addNote(u('u-mensah-d'), m.value, { type: 'What the person said', text: 'Feels unheard.', aboutPerson: 'Adwoa' }, m.store, ctxOf(m.store)));
    const mc = n.store.cases.find((x) => x.id === m.value.id)!;
    assert.equal(notesFor(u('u-mensah-d'), mc, n.store, ctxOf(n.store), 'Kwesi').length, 0);
    assert.equal(notesFor(u('u-mensah-d'), mc, n.store, ctxOf(n.store), 'Adwoa').length, 1);
    assert.equal(notesFor(u('u-mensah-d'), mc, n.store, ctxOf(n.store)).length, 0, 'never all together');
    const st = ok(stopJointSessions(u('u-mensah-d'), mc, n.store, ctxOf(n.store)));
    assert.equal(addSession(u('u-mensah-d'), st.value, { date: '2026-12-28', place: 'Office', present: 'Kwesi, Adwoa' }, st.store, ctxOf(st.store)).ok, false);
    ok(addSession(u('u-mensah-d'), st.value, { date: '2026-12-28', place: 'Office', present: 'Adwoa' }, st.store, ctxOf(st.store)));
  });

  it('removing a carer ends access at once (check 9); invite needs a reason and end date', () => {
    const s = sampleCare();
    const c = s.cases.find((x) => x.id === 'cc-201')!;
    assert.equal(canViewCare(u('u-boadu'), c, ctxOf(s)), true);
    const row = peopleWithAccess(u('u-nkansah'), c, s, ctxOf(s)).find((r) => r.userId === 'u-boadu')!;
    const r = ok(removeAccess(u('u-nkansah'), c, row, s, ctxOf(s)));
    assert.equal(canViewCare(u('u-boadu'), r.store.cases.find((x) => x.id === c.id), ctxOf(r.store)), false);
    assert.equal(inviteCarer(u('u-nkansah'), c, { userId: 'u-boadu', why: '', until: '2027-01-10' }, s, ctxOf(s)).ok, false);
    const i = ok(inviteCarer(u('u-nkansah'), c, { userId: 'u-danso', why: 'Prays with the family', until: '2027-01-10' }, s, ctxOf(s)));
    assert.equal(canViewCare(u('u-danso'), c, ctxOf(i.store)), true);
    assert.equal(removeAccess(u('u-boadu'), c, row, s, ctxOf(s)).ok, false, 'only the lead');
  });

  it('handover: the new carer accepts and the old carer’s access ends', () => {
    const s = sampleCare();
    const c = s.cases.find((x) => x.id === 'cc-202')!;
    const h = ok(startHandover(u('u-mensah-d'), c, { toId: 'u-nkansah', summary: 'Family doing better. Funeral on 16 Jan.' }, s, ctxOf(s)));
    assert.equal(canViewCare(u('u-nkansah'), h.value, ctxOf(h.store)), true);
    const a = ok(acceptHandover(u('u-nkansah'), h.value, h.store, ctxOf(h.store)));
    assert.equal(a.value.leadId, 'u-nkansah');
    assert.equal(canViewCare(u('u-mensah-d'), a.value, ctxOf(a.store)), false);
    assert.equal(closeCase(u('u-nkansah'), a.value, '', a.store, ctxOf(a.store)).ok, false, 'reason');
  });

  it('referrals need consent; bereavement pauses celebration messages until a date', () => {
    const s = sampleCare();
    const c = s.cases.find((x) => x.id === 'cc-202')!;
    assert.equal(addReferral(u('u-mensah-d'), c, { to: 'Grief counsellor', reason: '', date: '', consent: false }, s, ctxOf(s)).ok, false);
    const p = ok(pauseCelebrations(u('u-mensah-d'), c, ['Ama Asamoah'], '2027-03-01', s, ctxOf(s)));
    assert.ok(celebrationPauses(p.store, '2027-01-01').has('ama asamoah'));
    assert.ok(!celebrationPauses(p.store, '2027-03-02').has('ama asamoah'));
  });
});

describe('visits', () => {
  it('the address shows only to carers on the visit until it is logged', () => {
    const s = sampleCare();
    const v = s.visits.find((x) => x.id === 'vs-2')!;
    assert.equal(addressFor(u('u-mensah-d'), v), 'House 14, Daban Road');
    assert.equal(addressFor(u('u-nkansah'), v), undefined);
    const l = ok(logVisit(u('u-mensah-d'), v, 'Visited', '2027-01-03', s, ctxOf(s)));
    assert.equal(l.value.address, undefined);
    assert.equal(l.store.cases.find((x) => x.id === 'cc-202')!.nextDate, '2027-01-03');
  });

  it('a visit arrived at but not finished alerts the lead once', () => {
    const s = sampleCare();
    const v = s.visits.find((x) => x.id === 'vs-1')!;
    const a = ok(arrive(u('u-boadu'), v, s, ctxOf(s)));
    assert.equal(safetyCheck(a.store, '2026-12-25T10:00:00.000Z').alerts.length, 0);
    const late = safetyCheck(a.store, '2026-12-25T12:00:00.000Z');
    assert.deepEqual(late.alerts.map((x) => x.userId), ['u-nkansah']);
    assert.equal(safetyCheck(late, '2026-12-25T13:00:00.000Z').alerts.length, 1, 'only once');
    assert.equal(planVisit(u('u-mensah-d'), { personName: 'x', kind: 'Home', place: '', when: '2026-12-30T10:00', carerIds: [], purpose: '', vulnerable: false }, s, ctxOf(s)).ok, false);
  });
});

describe('welfare', () => {
  const input: NewWelfare = { recipientName: 'Kofi Asare', relativePersonIds: [], need: 'Food', amount: 50000, reason: 'No income this month', urgency: 'This week', documents: [], consent: true, payee: 'Kofi Asare', method: 'MoMo', confidentialPayee: false };

  it('above the branch limit goes to HQ; consent and reason are required', () => {
    const s = sampleCare();
    assert.equal(requestWelfare(u('u-nkansah'), { ...input, consent: false }, s, ctxOf(s), 200000).ok, false);
    assert.equal(ok(requestWelfare(u('u-nkansah'), input, s, ctxOf(s), 200000)).value.level, 'branch');
    assert.equal(ok(requestWelfare(u('u-nkansah'), { ...input, amount: 300000 }, s, ctxOf(s), 200000)).value.level, 'hq');
    assert.equal(requestWelfare(u('u-owusu-k'), input, s, ctxOf(s), 200000).ok, false, 'treasurer cannot request');
  });

  it('nobody approves help they asked for, or help for themselves or a relative (check 5)', () => {
    const s = sampleCare();
    const mine = ok(requestWelfare(u('u-mensah-d'), input, s, ctxOf(s), 200000));
    assert.ok(conflict(u('u-mensah-d'), mine.value));
    assert.equal(canApprove(u('u-mensah-d'), mine.value), false);
    // The General Overseer's own People record is PER-1001.
    const go = { ...u('u-asante'), personId: 'PER-1001' };
    const forHq = { ...mine.value, requestedBy: 'u-nkansah', level: 'hq' as const };
    assert.equal(canApprove(go, { ...forHq, relativePersonIds: ['PER-1001'] }), false, 'relative');
    assert.equal(canApprove(go, { ...forHq, recipientPersonId: 'PER-1001' }), false, 'for themselves');
    assert.equal(canApprove(go, forHq), true);
  });

  it('Finance sees only reference, amount, payee, method and ledger; a confidential payee needs releasing (check 4)', () => {
    const s = sampleCare();
    const q = financeQueue(s);
    assert.deepEqual(Object.keys(q[0]).sort(), ['amount', 'ledgerId', 'method', 'payable', 'payee', 'ref']);
    assert.ok(!JSON.stringify(q).includes('fees') && !JSON.stringify(q).includes('Yaw Boateng'), 'reason or person leaked');
    const hq = s.welfare.find((w) => w.id === 'wf-401')!;
    const ap = ok(approve(u('u-asante'), hq, s, ctxOf(s)));
    const item = financeQueue(ap.store).find((x) => x.ref === hq.ref)!;
    assert.equal(item.payee, 'Confidential payee');
    assert.equal(item.payable, false);
    assert.equal(item.ledgerId, 'hq');
    assert.equal(releasePayee(u('u-mensah-d'), ap.value, ap.store, ctxOf(ap.store)).ok, false, 'only the approver');
    const rel = ok(releasePayee(u('u-asante'), ap.value, ap.store, ctxOf(ap.store)));
    assert.equal(financeQueue(rel.store).find((x) => x.ref === hq.ref)!.payee, 'Akosua Nimo');
    assert.equal(ledgerPayee(rel.store, hq.ref), 'Confidential payee');
    const paid = markPaid(hq.ref, 'fe-1', rel.store, CARE_TODAY);
    assert.equal(paid.welfare.find((w) => w.id === hq.id)!.status, 'Paid');
    ok(confirmReceived(u('u-mensah-d'), paid.welfare.find((w) => w.id === hq.id)!, paid, ctxOf(paid)));
  });

  it('budget left counts approved help for the ledger this year', () => {
    const s = sampleCare();
    assert.deepEqual(budgetLeft(s, 'ahodwo', 2000000, '2026'), { budget: 2000000, used: 80000, left: 1920000 });
  });
});
