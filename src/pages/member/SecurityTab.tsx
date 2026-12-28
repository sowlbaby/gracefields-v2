import { FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Fingerprint, KeyRound, LogOut, Phone, ShieldAlert, Smartphone } from 'lucide-react';
import { useMemberAccount } from '../../member/useMemberApp';
import { deviceId, getMember, setMember } from '../../member/session';
import { checkPin, normalisePhone, requestCode, setPin, showPhone, verifyCode } from '../../member/signin';
import { HOLD_HOURS, changePhone, devicesOf, oldNumberText, signOutEverywhereElse, signOutOther, thisDeviceName, useRecords } from '../../member/records';
import { ErrorText, Note, Primary, Secondary, TextButton, card, field, label } from '../../components/member/memberUi';
import { enrolPasskey, hasPasskey, removePasskey, usePasskeys, usePasskeySupport } from '../../member/passkey';
import { MemberAccount } from '../../member/accounts';

const WHEN = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Part 9. Change PIN, phone number, devices, recent sign ins, "I lost my phone". */
export function SecurityTab() {
  const a = useMemberAccount();
  const rec = useRecords();
  const [params] = useSearchParams();
  const [open, setOpen] = useState<'pin' | 'phone' | 'lost' | null>(params.get('do') === 'phone' ? 'phone' : null);
  const [oldPin, setOldPin] = useState('');
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const hasPin = !!getMember().records.pins[a.userId];
  const others = devicesOf(a.userId);
  const signIns = rec.signIns[a.userId] ?? [];
  const close = (msg: string) => {
    setOpen(null);
    setError('');
    setNote(msg);
  };

  const savePin = (e: FormEvent) => {
    e.preventDefault();
    const s = getMember().records;
    if (hasPin) {
      const ok = checkPin(s, a.userId, oldPin);
      setMember({ records: ok.state });
      if (!ok.ok) return setError(ok.why);
    }
    if (pin1 !== pin2) return setError('The two PINs are not the same.');
    const r = setPin(getMember().records, a.userId, pin1);
    if (!r.ok) return setError(r.why);
    setMember({ records: r.state });
    setOldPin('');
    setPin1('');
    setPin2('');
    close('Your PIN has been changed.');
  };

  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    const n = normalisePhone(newPhone);
    if (!n) return setError('Enter a Ghana mobile number, for example 024 000 0000.');
    if (n === a.phone) return setError('That is your number now.');
    const r = requestCode(getMember().records, n, deviceId(), new Date().toISOString());
    setMember({ records: r.state });
    if (!r.ok) return setError(r.why);
    setError('');
    setCodeSent(true);
  };
  const confirmCode = (e: FormEvent) => {
    e.preventDefault();
    const r = verifyCode(getMember().records, newPhone, deviceId(), code, new Date().toISOString());
    setMember({ records: r.state });
    if (!r.ok) return setError(r.why);
    const n = normalisePhone(newPhone)!;
    const { oldPhone } = changePhone(a.userId, n);
    // SERVER: sends oldNumberText to the old number.
    void oldNumberText(n.slice(-3));
    setCodeSent(false);
    setNewPhone('');
    setCode('');
    close(`Your number is now ${showPhone(n)}. We sent a message to ${showPhone(oldPhone)} to say it changed. Giving and statements open again in ${HOLD_HOURS} hours.`);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-security>
      {note && <Note>{note}</Note>}

      <section className={`${card} p-4`} aria-label="PIN">
        <h2 className="flex items-center gap-3 text-p-lead font-semibold text-p-navy"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue"><KeyRound className="h-5 w-5 text-p-navy" aria-hidden="true" /></span>PIN</h2>
        {open !== 'pin' ? (
          <TextButton className="-ml-3" onClick={() => { setOpen('pin'); setError(''); }} data-security-pin>{hasPin ? 'Change PIN' : 'Set a PIN'}</TextButton>
        ) : (
          <form onSubmit={savePin} className="mt-2 space-y-3" noValidate data-pin-form>
            {hasPin && (
              <div>
                <label htmlFor="sec-old" className={label}>Your PIN now</label>
                <input id="sec-old" type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} value={oldPin} onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ''))} className={field} />
              </div>
            )}
            <div>
              <label htmlFor="sec-new1" className={label}>New PIN (6 numbers)</label>
              <input id="sec-new1" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin1} onChange={(e) => setPin1(e.target.value.replace(/\D/g, ''))} className={field} />
            </div>
            <div>
              <label htmlFor="sec-new2" className={label}>New PIN again</label>
              <input id="sec-new2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} className={field} />
            </div>
            <ErrorText>{error}</ErrorText>
            <Primary type="submit" data-pin-save>Save PIN</Primary>
            <Secondary onClick={() => setOpen(null)}>Cancel</Secondary>
          </form>
        )}
      </section>

      <PasskeyCard a={a} hasPin={hasPin} onDone={(msg) => close(msg)} />

      <section className={`${card} p-4`} aria-label="Phone number">
        <h2 className="flex items-center gap-3 text-p-lead font-semibold text-p-navy"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue"><Phone className="h-5 w-5 text-p-navy" aria-hidden="true" /></span>Phone number</h2>
        <p className="text-p-body font-semibold text-p-navy" data-security-phone-now>{showPhone(a.phone)}</p>
        {open !== 'phone' ? (
          <TextButton className="-ml-3" onClick={() => { setOpen('phone'); setError(''); }} data-security-phone>Change phone number</TextButton>
        ) : !codeSent ? (
          <form onSubmit={sendCode} className="mt-2 space-y-3" noValidate data-phone-form>
            <div>
              <label htmlFor="sec-phone" className={label}>New phone number</label>
              <input id="sec-phone" type="tel" inputMode="tel" autoComplete="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className={field} />
            </div>
            <p className="text-p-body text-p-quiet">We will send a code to the new number and tell your old number. Giving and statements wait {HOLD_HOURS} hours after a change.</p>
            <ErrorText>{error}</ErrorText>
            <Primary type="submit" data-phone-send>Send code</Primary>
            <Secondary onClick={() => setOpen(null)}>Cancel</Secondary>
          </form>
        ) : (
          <form onSubmit={confirmCode} className="mt-2 space-y-3" noValidate data-phone-code>
            <div>
              <label htmlFor="sec-code" className={label}>Code sent to {newPhone}</label>
              <input id="sec-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={field} />
            </div>
            <ErrorText>{error}</ErrorText>
            <Primary type="submit" data-phone-confirm>Confirm</Primary>
            <Secondary onClick={() => { setCodeSent(false); setOpen(null); }}>Cancel</Secondary>
          </form>
        )}
      </section>

      <section className={`${card} p-4`} aria-label="My devices" data-devices>
        <h2 className="flex items-center gap-3 text-p-lead font-semibold text-p-navy"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue"><Smartphone className="h-5 w-5 text-p-navy" aria-hidden="true" /></span>My devices</h2>
        <ul className="mt-1 divide-y divide-p-line">
          <li className="py-2.5">
            <p className="text-p-body font-semibold text-p-navy">{thisDeviceName()}</p>
            <p className="text-p-label text-p-quiet">This device</p>
          </li>
          {others.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5" data-device={d.id}>
              <div>
                <p className="text-p-body font-semibold text-p-navy">{d.name}</p>
                <p className="text-p-label text-p-quiet">Last used {WHEN(d.lastSeen)}</p>
              </div>
              <TextButton onClick={() => { signOutOther(a.userId, d.id); setNote(`${d.name} is signed out.`); }} data-device-signout><LogOut className="mr-1 h-4 w-4" aria-hidden="true" />Sign out</TextButton>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} p-4`} aria-label="Recent sign ins" data-signins>
        <h2 className="text-p-lead font-bold text-p-navy">Recent sign ins</h2>
        {signIns.length ? (
          <ul className="mt-1 divide-y divide-p-line">
            {signIns.slice(0, 5).map((s, i) => (
              <li key={i} className="py-2.5">
                <p className="text-p-body text-p-navy">{s.device}</p>
                <p className="text-p-label text-p-quiet">{WHEN(s.at)} · near {s.place}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-p-body text-p-quiet">Only this device so far.</p>
        )}
        <p className="mt-2 text-p-body text-p-quiet">Do not know one of these? Use “I lost my phone” below.</p>
      </section>

      <section className={`${card} space-y-3 p-4`} aria-label="I lost my phone">
        <h2 className="flex items-center gap-3 text-p-lead font-semibold text-p-navy"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue"><ShieldAlert className="h-5 w-5 text-p-navy" aria-hidden="true" /></span>I lost my phone</h2>
        {open !== 'lost' ? (
          <Secondary onClick={() => setOpen('lost')} data-security-lost>Sign out everywhere else</Secondary>
        ) : (
          <>
            <p className="text-p-body text-p-navy">Every other phone will be signed out now. You stay signed in here.</p>
            <Primary onClick={() => { const n = signOutEverywhereElse(a.userId); close(n ? `Signed out on ${n} other ${n === 1 ? 'phone' : 'phones'}.` : 'No other phones were signed in.'); }} data-lost-confirm>Sign out everywhere else</Primary>
            <Secondary onClick={() => setOpen(null)}>Cancel</Secondary>
          </>
        )}
      </section>
    </div>
  );
}

/** L6. Fingerprint or face in place of typing the PIN. The PIN stays as the way back in, so it needs one. */
function PasskeyCard({ a, hasPin, onDone }: { a: MemberAccount; hasPin: boolean; onDone: (msg: string) => void }) {
  usePasskeys();
  const supported = usePasskeySupport();
  const on = hasPasskey(a.userId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const turnOn = async () => {
    setError('');
    setBusy(true);
    const r = await enrolPasskey({ userId: a.userId, name: a.phone, displayName: a.fullName });
    setBusy(false);
    if (!r.ok) return setError(r.why);
    onDone('Fingerprint or face is on. Use it the next time the app asks for your PIN.');
  };
  return (
    <section className={`${card} p-4`} aria-label="Fingerprint or face" data-security-passkey={supported === null ? 'checking' : supported ? (on ? 'on' : 'off') : 'unsupported'}>
      <h2 className="flex items-center gap-3 text-p-lead font-semibold text-p-navy"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue"><Fingerprint className="h-5 w-5 text-p-navy" aria-hidden="true" /></span>Fingerprint or face</h2>
      {supported === false ? (
        <p className="mt-2 text-p-body text-p-quiet">This phone or browser cannot use fingerprint or face for the app. Keep using your PIN.</p>
      ) : supported === null ? null : on ? (
        <>
          <p className="mt-2 text-p-body text-p-navy">On for this phone. Your PIN still works.</p>
          <TextButton className="-ml-3" onClick={() => { removePasskey(a.userId); onDone('Fingerprint or face is off on this phone.'); }} data-passkey-off>Turn off</TextButton>
        </>
      ) : (
        <>
          <p className="mt-2 text-p-body text-p-quiet">Unlock with your fingerprint or face instead of typing your PIN. It never leaves your phone.</p>
          {!hasPin && <p className="mt-2 text-p-body font-semibold text-p-navy">Set a PIN first, so you always have a way back in.</p>}
          <ErrorText>{error}</ErrorText>
          <Primary className="mt-3" onClick={turnOn} disabled={!hasPin || busy} data-passkey-on>{busy ? 'Waiting for your phone…' : 'Turn on'}</Primary>
        </>
      )}
    </section>
  );
}
