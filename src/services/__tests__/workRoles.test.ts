import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEMO_USERS } from '../../settings/people';
import { workPathFor, workRolesOf } from '../../work/roles';

const user = (id: string) => DEMO_USERS.find((u) => u.id === id)!;

describe('phone work view: which screens each role opens', () => {
  it('top roles open Leadership first, with approvals', () => {
    assert.deepEqual(workRolesOf(user('u-asante')), ['leadership', 'pastor']);
    assert.deepEqual(workRolesOf(user('u-badu')), ['leadership']);
    assert.deepEqual(workRolesOf(user('u-mensah-d')), ['leadership', 'pastor']);
  });

  it('the service manager and branch admin open Services first, timer still there', () => {
    assert.deepEqual(workRolesOf(user('u-kusi')), ['services', 'timekeeper']);
    assert.equal(workRolesOf(user('u-osei'))[0], 'services');
    assert.ok(workRolesOf(user('u-osei')).includes('timekeeper'));
  });

  it('roles with no phone screens keep the full system', () => {
    assert.deepEqual(workRolesOf(user('u-adjei-k')), []);
  });
});

describe('phone work view: where notices open', () => {
  it('approval notices open the phone approvals', () => {
    assert.equal(workPathFor('/services/approvals', ['leadership', 'pastor']), '/work?role=leadership&tab=approvals');
    assert.equal(workPathFor('/services/approvals', ['services', 'timekeeper']), '/work?role=services&tab=approvals');
  });

  it('services and roster links open the Services screens', () => {
    assert.equal(workPathFor('/services', ['services']), '/work?role=services&tab=home');
    assert.equal(workPathFor('/services/roster', ['services']), '/work?role=services&tab=gaps');
    assert.equal(workPathFor('/services', ['leadership']), '/work?role=leadership&tab=services');
  });

  it('anything else still opens its page', () => {
    assert.equal(workPathFor('/communication/messages/approval', ['leadership']), '/communication/messages/approval');
    assert.equal(workPathFor('/services/approvals', ['pastor']), '/services/approvals');
  });
});
