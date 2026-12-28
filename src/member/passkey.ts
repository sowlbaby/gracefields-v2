import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * L6. Fingerprint or face through the phone's passkey, in place of typing the PIN to unlock.
 * The PIN always stays as the way back in. Nothing about the fingerprint or face ever leaves the phone:
 * the phone signs a one-off challenge with a key that only it holds.
 * SERVER: issues the challenge, keeps each phone's public key and checks the signature. In the
 * prototype the credential id is held in memory, like the PIN, so it lasts until the page closes.
 */

type Creds = Pick<CredentialsContainer, 'create' | 'get'>;
const creds = (): Creds | undefined => (typeof navigator === 'undefined' ? undefined : navigator.credentials);

/** userId → credential id (base64url) for this phone. */
let enrolled: Record<string, string> = {};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const challenge = () => crypto.getRandomValues(new Uint8Array(32));

/** True when this phone can check a fingerprint or face for a passkey. */
export async function passkeySupported(): Promise<boolean> {
  try {
    const PKC = (globalThis as { PublicKeyCredential?: { isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean> } }).PublicKeyCredential;
    return !!PKC?.isUserVerifyingPlatformAuthenticatorAvailable && !!creds() && (await PKC.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

export const hasPasskey = (userId: string) => !!enrolled[userId];

export type PasskeyResult = { ok: true } | { ok: false; why: string };

/** What went wrong, in plain words. Cancelling is not an error worth alarming anyone about. */
function why(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'AbortError') return 'Not confirmed. Try again or use your PIN.';
  if (name === 'InvalidStateError') return 'This phone already has a passkey for you.';
  return 'Fingerprint or face is not available right now. Use your PIN.';
}

/** Turn on: the phone asks for the fingerprint or face once, then makes a key for this app. */
export async function enrolPasskey(user: { userId: string; name: string; displayName: string }, c: Creds | undefined = creds()): Promise<PasskeyResult> {
  if (!c) return { ok: false, why: why(null) };
  try {
    const cred = (await c.create({
      publicKey: {
        challenge: challenge(),
        rp: { name: 'Gracefields Chapel' },
        user: { id: new TextEncoder().encode(user.userId), name: user.name, displayName: user.displayName },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
        timeout: 60_000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;
    if (!cred) return { ok: false, why: why(null) };
    enrolled = { ...enrolled, [user.userId]: b64(cred.rawId) };
    emit();
    return { ok: true };
  } catch (e) {
    return { ok: false, why: why(e) };
  }
}

/** Unlock: the phone checks the fingerprint or face and signs the challenge with this person's key. */
export async function unlockWithPasskey(userId: string, c: Creds | undefined = creds()): Promise<PasskeyResult> {
  const id = enrolled[userId];
  if (!id || !c) return { ok: false, why: why(null) };
  try {
    const got = await c.get({ publicKey: { challenge: challenge(), allowCredentials: [{ type: 'public-key', id: unb64(id) }], userVerification: 'required', timeout: 60_000 } });
    // SERVER: verifies the signature against the stored public key before unlocking.
    return got ? { ok: true } : { ok: false, why: why(null) };
  } catch (e) {
    return { ok: false, why: why(e) };
  }
}

/** Turn off on this phone. SERVER: also forgets the public key. */
export function removePasskey(userId: string) {
  const { [userId]: _gone, ...rest } = enrolled;
  void _gone;
  enrolled = rest;
  emit();
}

/** Sign out forgets every passkey on this phone. */
export function clearPasskeys() {
  enrolled = {};
  emit();
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
const snapshot = () => enrolled;
export const usePasskeys = () => useSyncExternalStore(subscribe, snapshot, snapshot);

/** null while checking, then whether this phone can use fingerprint or face. */
export function usePasskeySupport(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void passkeySupported().then((v) => live && setOk(v));
    return () => {
      live = false;
    };
  }, []);
  return ok;
}
