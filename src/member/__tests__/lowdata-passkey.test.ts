import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isLowData, lowDataChoice, phoneSavesData, setLowDataChoice } from '../lowData';
import { clearPasskeys, enrolPasskey, hasPasskey, removePasskey, unlockWithPasskey } from '../passkey';

describe('low data mode', () => {
  it('follows the phone by default: Data Saver or 2G turns it on', () => {
    assert.equal(lowDataChoice(), 'auto');
    assert.equal(phoneSavesData({ saveData: true }), true);
    assert.equal(phoneSavesData({ effectiveType: '2g' }), true);
    assert.equal(phoneSavesData({ effectiveType: '4g' }), false);
    assert.equal(phoneSavesData(undefined), false);
    assert.equal(isLowData({ effectiveType: 'slow-2g' }), true);
  });

  it('a choice of on or off overrides the phone', () => {
    setLowDataChoice('on');
    assert.equal(isLowData({ effectiveType: '4g' }), true);
    setLowDataChoice('off');
    assert.equal(isLowData({ saveData: true }), false);
    setLowDataChoice('auto');
    assert.equal(isLowData({ saveData: true }), true);
  });
});

/** A phone that confirms (or refuses) the fingerprint or face. */
function fakePhone(refuse?: string) {
  const calls: { create?: CredentialCreationOptions; get?: CredentialRequestOptions } = {};
  const fail = () => Promise.reject(Object.assign(new Error('no'), { name: refuse }));
  return {
    calls,
    creds: {
      create: (o?: CredentialCreationOptions) => (calls.create = o, refuse ? fail() : Promise.resolve({ rawId: new Uint8Array([1, 2, 3, 250]).buffer } as unknown as Credential)),
      get: (o?: CredentialRequestOptions) => (calls.get = o, refuse ? fail() : Promise.resolve({} as Credential)),
    },
  };
}

describe('fingerprint or face (passkey)', () => {
  const user = { userId: 'u-test', name: '0240000000', displayName: 'Test Person' };

  it('turning on asks the phone to check the person, then unlocks with the same key', async () => {
    const phone = fakePhone();
    assert.equal(hasPasskey('u-test'), false);
    assert.deepEqual(await enrolPasskey(user, phone.creds), { ok: true });
    const pk = phone.calls.create!.publicKey!;
    assert.equal(pk.authenticatorSelection?.userVerification, 'required');
    assert.equal(pk.authenticatorSelection?.authenticatorAttachment, 'platform');
    assert.equal(hasPasskey('u-test'), true);
    assert.deepEqual(await unlockWithPasskey('u-test', phone.creds), { ok: true });
    const allowed = phone.calls.get!.publicKey!.allowCredentials![0].id as Uint8Array;
    assert.deepEqual([...allowed], [1, 2, 3, 250]);
  });

  it('cancelling says so plainly and keeps the PIN as the way in', async () => {
    const r = await unlockWithPasskey('u-test', fakePhone('NotAllowedError').creds);
    assert.deepEqual(r, { ok: false, why: 'Not confirmed. Try again or use your PIN.' });
    assert.equal((await unlockWithPasskey('u-nobody', fakePhone().creds)).ok, false);
  });

  it('turning off, or signing out, forgets it on this phone', async () => {
    removePasskey('u-test');
    assert.equal(hasPasskey('u-test'), false);
    await enrolPasskey(user, fakePhone().creds);
    clearPasskeys();
    assert.equal(hasPasskey('u-test'), false);
  });
});
