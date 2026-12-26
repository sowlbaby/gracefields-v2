import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { askSupport, askVisit, memberStatus, myRequests } from '../portal';
import { CARE_TODAY, sampleCare } from '../sample';

const kofi = USER_BY_ID['u-agyemang'];

describe('member asks (P3, P4)', () => {
  it('a visit for someone else keeps their name and the best time, reaches pastors only and alerts the Resident Pastor', () => {
    const s = sampleCare();
    const r = askVisit(kofi, { how: 'Visit', other: 'Ama Mensah', when: 'Evening' }, s, CARE_TODAY, 'ahodwo', 'Kofi Agyemang');
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.text, 'Please visit Ama Mensah. Best time: Evening.');
    assert.equal(r.value.privacy, 'pastors');
    assert.equal(r.value.contactBy, 'Visit');
    assert.ok(r.store.alerts.length > s.alerts.length, 'no alert');
    assert.ok(myRequests(kofi, r.store).some((x) => x.id === r.value.id), 'not in My requests');
  });

  it('someone else needs a name', () => {
    const r = askVisit(kofi, { how: 'Call', other: '  ' }, sampleCare(), CARE_TODAY, 'ahodwo', 'Kofi Agyemang');
    assert.equal(r.ok, false);
  });

  it('support needs a need and a reason, keeps only the file name, and shows a plain status', () => {
    const s = sampleCare();
    assert.equal(askSupport(kofi, { need: '', reason: 'Rent is due' }, s, CARE_TODAY, 'ahodwo', 'Kofi').ok, false);
    assert.equal(askSupport(kofi, { need: 'Rent', reason: '' }, s, CARE_TODAY, 'ahodwo', 'Kofi').ok, false);
    const r = askSupport(kofi, { need: 'Rent', reason: 'Rent is due on Friday', document: 'letter.pdf' }, s, CARE_TODAY, 'ahodwo', 'Kofi Agyemang');
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.deepEqual(r.value.support, { need: 'Rent', document: 'letter.pdf' });
    assert.equal(r.value.privacy, 'pastors');
    assert.equal(r.store.requests.find((x) => x.id === r.value.id)?.support?.need, 'Rent');
    assert.equal(memberStatus(r.value), 'Received');
  });
});
