import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { CareCtx } from '../access';
import { askExport, decideExport, exportCase, exportsFor } from '../caseExport';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';
import { CareStore } from '../types';

const u = (id: string) => USER_BY_ID[id];
const ctxOf = (s: CareStore, now = CARE_TODAY): CareCtx => ({ config: SAMPLE_CARE_CONFIG, grants: s.grants, now });
const ok = <T,>(r: { ok: true; store: CareStore; value: T } | { ok: false; why: string }) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as { ok: true; store: CareStore; value: T };
};
const caseOf = (s: CareStore, id: string) => s.cases.find((c) => c.id === id)!;
const later = (hours: number) => new Date(new Date(CARE_TODAY).getTime() + hours * 3600000).toISOString();

// CC-0201: lead Rev. Nkansah, support Deacon Boadu. Rev. Mensah is the Resident Pastor but not on the case.
describe('rule 12: exporting one case', () => {
  it('only someone named on the case may ask, and only with a reason', () => {
    const s = sampleCare();
    assert.equal(askExport(u('u-mensah-d'), caseOf(s, 'cc-201'), 'Referral to hospital chaplain', s, ctxOf(s)).ok, false, 'Resident Pastor is not on the case');
    assert.equal(askExport(u('u-osei'), caseOf(s, 'cc-201'), 'Referral to hospital chaplain', s, ctxOf(s)).ok, false);
    assert.equal(askExport(u('u-boadu'), caseOf(s, 'cc-201'), 'need it', s, ctxOf(s)).ok, false, 'a real reason');
    const r = ok(askExport(u('u-boadu'), caseOf(s, 'cc-201'), 'Referral to hospital chaplain', s, ctxOf(s)));
    assert.equal(r.value.status, 'Waiting');
    assert.equal(askExport(u('u-boadu'), caseOf(r.store, 'cc-201'), 'Referral to hospital chaplain', r.store, ctxOf(r.store)).ok, false, 'one at a time');
  });

  it('someone else on the case approves; never the person who asked', () => {
    const s0 = sampleCare();
    const asked = ok(askExport(u('u-boadu'), caseOf(s0, 'cc-201'), 'Referral to hospital chaplain', s0, ctxOf(s0)));
    const s = asked.store;
    assert.equal(decideExport(u('u-boadu'), caseOf(s, 'cc-201'), asked.value.id, true, s, ctxOf(s)).ok, false);
    assert.equal(decideExport(u('u-mensah-d'), caseOf(s, 'cc-201'), asked.value.id, true, s, ctxOf(s)).ok, false);
    assert.equal(exportsFor(u('u-nkansah'), caseOf(s, 'cc-201'), ctxOf(s)).toDecide.length, 1);
    assert.equal(exportCase(u('u-boadu'), caseOf(s, 'cc-201'), asked.value.id, s, ctxOf(s)).ok, false, 'not before approval');
    const d = ok(decideExport(u('u-nkansah'), caseOf(s, 'cc-201'), asked.value.id, true, s, ctxOf(s)));
    assert.equal(d.value.status, 'Approved');
  });

  it('gives one watermarked copy, logs it on the case, and cannot be used twice', () => {
    const s0 = sampleCare();
    const asked = ok(askExport(u('u-boadu'), caseOf(s0, 'cc-201'), 'Referral to hospital chaplain', s0, ctxOf(s0)));
    const d = ok(decideExport(u('u-nkansah'), caseOf(asked.store, 'cc-201'), asked.value.id, true, asked.store, ctxOf(asked.store)));
    assert.equal(exportCase(u('u-nkansah'), caseOf(d.store, 'cc-201'), asked.value.id, d.store, ctxOf(d.store)).ok, false, 'only the person who asked');
    const x = ok(exportCase(u('u-boadu'), caseOf(d.store, 'cc-201'), asked.value.id, d.store, ctxOf(d.store)));
    assert.match(x.value.watermark, /Confidential · CC-0201 · copy for .*Boadu.* · 2026-12-25 · approved by .*Nkansah/);
    const c = caseOf(x.store, 'cc-201');
    assert.equal(c.exports?.[0].status, 'Used');
    assert.match(c.history!.at(-1)!.action, /^Exported one copy/);
    assert.ok(!c.history!.some((h) => /Komfo|Ward/.test(h.action)), 'the log never holds content');
    assert.equal(exportCase(u('u-boadu'), c, asked.value.id, x.store, ctxOf(x.store)).ok, false);
  });

  it('an approval runs out after 24 hours', () => {
    const s0 = sampleCare();
    const asked = ok(askExport(u('u-boadu'), caseOf(s0, 'cc-201'), 'Referral to hospital chaplain', s0, ctxOf(s0)));
    const d = ok(decideExport(u('u-nkansah'), caseOf(asked.store, 'cc-201'), asked.value.id, true, asked.store, ctxOf(asked.store)));
    assert.equal(exportCase(u('u-boadu'), caseOf(d.store, 'cc-201'), asked.value.id, d.store, ctxOf(d.store, later(25))).ok, false);
  });

  it('a case with nobody else on it cannot be exported until a senior pastor is named', () => {
    const s = sampleCare();
    const r = askExport(u('u-mensah-d'), caseOf(s, 'cc-204'), 'Court asked for the counselling record', s, ctxOf(s));
    assert.equal(r.ok, false);
    assert.match(r.ok ? '' : r.why, /senior pastor/);
  });

  it('marriage and family notes are never exported together', () => {
    const s0 = sampleCare();
    const mf = { ...caseOf(s0, 'cc-201'), id: 'cc-mf', type: 'Marriage and family' as const };
    const s1 = { ...s0, cases: [...s0.cases, mf], notes: [...s0.notes, { id: 'n-mf', caseId: 'cc-mf', at: CARE_TODAY, authorId: 'u-nkansah', type: 'Fact' as const, text: 'x', aboutPerson: 'Kwesi' }] };
    const asked = ok(askExport(u('u-boadu'), mf, 'Referral to family counsellor', s1, ctxOf(s1)));
    const d = ok(decideExport(u('u-nkansah'), caseOf(asked.store, 'cc-mf'), asked.value.id, true, asked.store, ctxOf(asked.store)));
    const x = ok(exportCase(u('u-boadu'), caseOf(d.store, 'cc-mf'), asked.value.id, d.store, ctxOf(d.store)));
    assert.equal(x.value.notes.length, 0);
    assert.equal(x.value.notesLeftOut, true);
  });
});
