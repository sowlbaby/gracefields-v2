import { FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { KeyRound, LogOut, Phone, ShieldAlert, Smartphone } from 'lucide-react';
import { useMemberAccount } from '../../member/useMemberApp';
import { deviceId, getMember, setMember } from '../../member/session';
import { checkPin, normalisePhone, requestCode, setPin, showPhone, verifyCode } from '../../member/signin';
import { HOLD_HOURS, changePhone, devicesOf, oldNumberText, signOutEverywhereElse, signOutOther, thisDeviceName, useRecords } from '../../member/records';
import { ErrorText, Note, Primary, Secondary, TextButton, card, field, label } from '../../components/member/memberUi';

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
    <div className="space-y-4" data-member-security>
      {note && <Note>{note}</Note>}

      <section className={`${card} p-4`} aria-label="PIN">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#1B2A4E]"><KeyRound className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />PIN</h2>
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

      <section className={`${card} p-4`} aria-label="Phone number">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#1B2A4E]"><Phone className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />Phone number</h2>
        <p className="text-[16px] font-semibold text-[#1B2A4E]" data-security-phone-now>{showPhone(a.phone)}</p>
        {open !== 'phone' ? (
          <TextButton className="-ml-3" onClick={() => { setOpen('phone'); setError(''); }} data-security-phone>Change phone number</TextButton>
        ) : !codeSent ? (
          <form onSubmit={sendCode} className="mt-2 space-y-3" noValidate data-phone-form>
            <div>
              <label htmlFor="sec-phone" className={label}>New phone number</label>
              <input id="sec-phone" type="tel" inputMode="tel" autoComplete="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className={field} />
            </div>
            <p className="text-[15px] text-[#5C636B]">We will send a code to the new number and tell your old number. Giving and statements wait {HOLD_HOURS} hours after a change.</p>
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
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#1B2A4E]"><Smartphone className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />My devices</h2>
        <ul className="mt-1 divide-y divide-[#E3E7EE]">
          <li className="py-2.5">
            <p className="text-[16px] font-semibold text-[#1B2A4E]">{thisDeviceName()}</p>
            <p className="text-[14px] text-[#5C636B]">This device</p>
          </li>
          {others.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5" data-device={d.id}>
              <div>
                <p className="text-[16px] font-semibold text-[#1B2A4E]">{d.name}</p>
                <p className="text-[14px] text-[#5C636B]">Last used {WHEN(d.lastSeen)}</p>
              </div>
              <TextButton onClick={() => { signOutOther(a.userId, d.id); setNote(`${d.name} is signed out.`); }} data-device-signout><LogOut className="mr-1 h-4 w-4" aria-hidden="true" />Sign out</TextButton>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} p-4`} aria-label="Recent sign ins" data-signins>
        <h2 className="text-[18px] font-bold text-[#1B2A4E]">Recent sign ins</h2>
        {signIns.length ? (
          <ul className="mt-1 divide-y divide-[#E3E7EE]">
            {signIns.slice(0, 5).map((s, i) => (
              <li key={i} className="py-2.5">
                <p className="text-[16px] text-[#1B2A4E]">{s.device}</p>
                <p className="text-[14px] text-[#5C636B]">{WHEN(s.at)} · near {s.place}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[16px] text-[#5C636B]">Only this device so far.</p>
        )}
        <p className="mt-2 text-[15px] text-[#5C636B]">Do not know one of these? Use “I lost my phone” below.</p>
      </section>

      <section className={`${card} space-y-3 p-4`} aria-label="I lost my phone">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#1B2A4E]"><ShieldAlert className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />I lost my phone</h2>
        {open !== 'lost' ? (
          <Secondary onClick={() => setOpen('lost')} data-security-lost>Sign out everywhere else</Secondary>
        ) : (
          <>
            <p className="text-[16px] text-[#1B2A4E]">Every other phone will be signed out now. You stay signed in here.</p>
            <Primary onClick={() => { const n = signOutEverywhereElse(a.userId); close(n ? `Signed out on ${n} other ${n === 1 ? 'phone' : 'phones'}.` : 'No other phones were signed in.'); }} data-lost-confirm>Sign out everywhere else</Primary>
            <Secondary onClick={() => setOpen(null)}>Cancel</Secondary>
          </>
        )}
      </section>
    </div>
  );
}
