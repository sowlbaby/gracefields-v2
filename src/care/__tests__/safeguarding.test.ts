import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEMO_USERS, USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx, emergencyAccess, visibleCare } from '../access';
import { careTabsFor } from '../menu';
import { alertsFor, closeConcern, Concern, parseContacts, recipientOptions, recordDecision, recordReport, reportConcern } from '../safeguarding';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';
import { CareStore } from '../types';

const u = (id: string) => USER_BY_ID[id];
const ctxOf = (s: CareStore): CareCtx => ({ config: SAMPLE_CARE_CONFIG, grants: s.grants, now: CARE_TODAY });
const base: Concern = { account: 'She said "he shouts and pushes me".', happenedAt: '2026-12-24', whoAtRisk: 'A girl aged 12', immediateDanger: false, doneSoFar: 'Stayed with her mother.', namedUserIds: [] };
const ok = <T,>(r: { ok: true; store: CareStore; value: T } | { ok: false; why: string }) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as { ok: true; store: CareStore; value: T };
};

describe('safeguarding', () => {
  it('goes to the lead at once; the lead and deputy are alerted with a neutral item; the reporter cannot open it later', () => {
    const s = sampleCare();
    const r = ok(reportConcern(u('u-osei'), base, s, ctxOf(s)));
    assert.equal(r.value.recipientId, 'u-badu');
    assert.deepEqual(r.store.alerts.map((a) => a.userId).sort(), ['u-badu', 'u-darko']);
    assert.ok(r.store.alerts.every((a) => !JSON.stringify(a).includes('shouts') && !JSON.stringify(a).includes('girl')), 'alert has content');
    assert.equal(canViewCare(u('u-badu'), r.value, ctxOf(r.store)), true);
    assert.equal(canViewCare(u('u-osei'), r.value, ctxOf(r.store)), false);
  });

  it('someone named cannot see it, is never alerted, and emergency access does not open it (check 6)', () => {
    const s = sampleCare();
    const r = ok(reportConcern(u('u-mensah-e'), { ...base, namedUserIds: ['u-mensah-d'] }, s, ctxOf(s)));
    assert.equal(canViewCare(u('u-mensah-d'), r.value, ctxOf(r.store)), false);
    assert.equal(alertsFor(u('u-mensah-d'), r.store).length, 0);
    assert.equal(emergencyAccess(u('u-mensah-d'), r.value, 'Urgent pastoral situation', ctxOf(r.store)).ok, false);
    assert.equal(visibleCare(u('u-mensah-d'), r.store.safeguarding, ctxOf(r.store)).length, 0);
  });

  it('a concern about the lead must go to someone else the reporter picks; the lead is blocked and not alerted', () => {
    const s = sampleCare();
    const named = { ...base, namedUserIds: ['u-badu'] };
    assert.equal(reportConcern(u('u-osei'), named, s, ctxOf(s)).ok, false, 'must choose');
    const opts = recipientOptions(u('u-osei'), ctxOf(s), ['u-badu'], DEMO_USERS).map((x) => x.id);
    assert.ok(!opts.includes('u-badu') && opts.includes('u-darko'));
    const r = ok(reportConcern(u('u-osei'), { ...named, recipientId: 'u-mensah-d' }, s, ctxOf(s)));
    assert.equal(canViewCare(u('u-badu'), r.value, ctxOf(r.store)), false);
    assert.equal(alertsFor(u('u-badu'), r.store).length, 0);
    assert.equal(canViewCare(u('u-mensah-d'), r.value, ctxOf(r.store)), true);
    assert.ok(careTabsFor(u('u-mensah-d'), ctxOf(r.store), r.store).some((t) => t.id === 'safeguarding'), 'chosen recipient gets the tab');
    assert.ok(!careTabsFor(u('u-badu'), ctxOf(r.store), r.store).some((t) => t.id === 'safeguarding' ) || visibleCare(u('u-badu'), r.store.safeguarding, ctxOf(r.store)).every((x) => x.id !== r.value.id));
  });

  it('nobody else can open it: Resident Pastor, General Overseer, Super Admin, Church Secretary', () => {
    const s = sampleCare();
    const rec = s.safeguarding[0];
    for (const id of ['u-mensah-d', 'u-asante', 'u-sarfo', 'u-osei', 'u-boadu']) assert.equal(canViewCare(u(id), rec, ctxOf(s)), false, id);
  });

  it('the lead records decisions and reports to the authorities, then closes with a reason', () => {
    const s = sampleCare();
    const rec = s.safeguarding[0];
    const d = ok(recordDecision(u('u-badu'), rec, 'Spoke with the family. Worker stood down from children’s ministry.', s, ctxOf(s)));
    const rp = ok(recordReport(u('u-badu'), d.value, { agency: 'Police (DOVVSU)', reference: 'AK/2026/118', date: '2026-12-24' }, d.store, ctxOf(d.store)));
    assert.equal(rp.value.reports.length, 1);
    assert.equal(closeConcern(u('u-badu'), rp.value, '', rp.store, ctxOf(rp.store)).ok, false);
    const c = ok(closeConcern(u('u-badu'), rp.value, 'Handled by the authorities', rp.store, ctxOf(rp.store)));
    assert.equal(c.value.status, 'Closed');
    assert.equal(recordDecision(u('u-badu'), c.value, 'x', c.store, ctxOf(c.store)).ok, false, 'closed is read only');
    assert.equal(recordDecision(u('u-mensah-d'), rec, 'x', s, ctxOf(s)).ok, false);
  });

  it('emergency contacts come from Settings lines', () => {
    assert.deepEqual(parseContacts(['Police | 191', 'bad line', 'Ambulance|193']), [
      { name: 'Police', phone: '191' },
      { name: 'Ambulance', phone: '193' },
    ]);
  });
});
