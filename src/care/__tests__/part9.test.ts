import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { NEUTRAL_TEXT } from '../../comms/types';
import { noticesFor } from '../../comms/notifications';
import { CareCtx } from '../access';
import { createRequest } from '../requests';
import { careAbout } from '../profile';
import { reportConcern } from '../safeguarding';
import { askPastor } from '../portal';
import { CARE_TODAY, sampleCare, SAMPLE_CARE_CONFIG } from '../sample';
import { readCare, resetCare, writeCare } from '../store';
import { CareStore } from '../types';

/** Part 9 checks that need more than one module. The rest are in the other care tests. */
const u = (id: string) => USER_BY_ID[id];
const ctxOf = (s: CareStore): CareCtx => ({ config: SAMPLE_CARE_CONFIG, grants: s.grants, now: CARE_TODAY });

describe('Part 9', () => {
  it('check 3: an anonymous request leaves no name, person, account or phone anywhere in the store', () => {
    const s = sampleCare();
    const m = u('u-agyemang');
    const res = createRequest(m, { personId: m.personId, personName: 'Kofi Agyemang', anonymous: true, category: 'Family', text: 'Unique anonymous words 7781.', privacy: 'anonymous', wantsContact: true, contactBy: 'Call', source: 'Member portal', branchId: 'ahodwo' }, s, CARE_TODAY);
    assert.ok(res.ok);
    if (!res.ok) return;
    const r = res.value;
    assert.deepEqual([r.personId, r.personName, r.submittedBy, r.contactBy, r.wantsContact], [undefined, undefined, undefined, undefined, false]);
    // Nothing else in the store links back to the sender either.
    // Nothing else in the store changed, and the new request holds nothing that links back to the sender.
    assert.deepEqual({ ...res.store, requests: res.store.requests.filter((x) => x.id !== r.id) }, s);
    const added = JSON.stringify(r);
    for (const leak of ['u-agyemang', 'm-0412', 'Kofi', 'Agyemang', '055']) assert.ok(!added.includes(leak), 'found ' + leak);
    assert.ok(!Object.keys(r).some((k) => /device|ip|agent|phone|account/i.test(k)), 'a device or account field exists');
  });

  it('check 6 and 8: every care notice is the neutral line, and the person named in a concern gets none', () => {
    resetCare();
    const s = readCare();
    const sent = reportConcern(u('u-mensah-d'), { account: 'Raised his voice at a child.', whoAtRisk: 'A child', immediateDanger: false, happenedAt: '2026-12-24', doneSoFar: '', namedUserIds: ['u-ampong'] }, s, ctxOf(s));
    assert.ok(sent.ok, sent.ok ? '' : sent.why);
    if (!sent.ok) return;
    const asked = askPastor(u('u-agyemang'), 'Visit', undefined, sent.store, CARE_TODAY, 'ahodwo', 'Kofi Agyemang');
    assert.ok(asked.ok);
    if (!asked.ok) return;
    writeCare(asked.store);
    for (const id of ['u-badu', 'u-darko', 'u-mensah-d']) {
      const care = noticesFor(u(id)).filter((n) => n.private);
      assert.ok(care.length > 0, id + ' got nothing');
      for (const n of care) {
        assert.equal(n.title, NEUTRAL_TEXT);
        assert.ok(!JSON.stringify(n).match(/child|voice|visit|Kofi|Family|Health/i), 'content in a notice for ' + id);
      }
    }
    assert.equal(asked.store.alerts.filter((a) => a.userId === 'u-ampong').length, 0, 'the named person was alerted');
    resetCare();
  });

  it('rule 6: the profile Care card lists only records the viewer may open, and is empty otherwise', () => {
    const s = sampleCare();
    const yaw = { id: 'p-6', fullName: 'Yaw Darko' };
    assert.deepEqual(careAbout(u('u-mensah-d'), s, ctxOf(s), yaw).map((r) => r.ref), ['PR-0109']);
    for (const id of ['u-ampong', 'u-osei', 'u-sarfo', 'u-owusu-k', 'u-badu']) assert.deepEqual(careAbout(u(id), s, ctxOf(s), yaw), [], id);
    // A request private to another pastor never shows on the Resident Pastor's view of the profile.
    assert.deepEqual(careAbout(u('u-mensah-d'), s, ctxOf(s), { id: 'x', fullName: 'Efua Larbi' }), []);
    assert.deepEqual(careAbout(u('u-nkansah'), s, ctxOf(s), { id: 'x', fullName: 'Efua Larbi' }).map((r) => r.ref), ['PR-0103']);
  });
});
