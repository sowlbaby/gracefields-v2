import { FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { t } from '../../member/i18n';
import { MEMBER_ACCOUNTS, accountOf } from '../../member/accounts';
import { CheckAnswer, RESEND_SECONDS, addDevice, checkPin, firstTimeCheck, normalisePhone, requestCode, setPin, showPhone, verifyCode } from '../../member/signin';
import { deviceId, getMember, setMember, startSession } from '../../member/session';
import { safeNext } from '../../member/services';
import { recordSignIn } from '../../member/records';
import { useAuthRole } from '../../context/AuthRoleContext';
import { usePeople } from '../../context/PeopleContext';
import { AuthScreen, ErrorText, Note, Primary, Secondary, TextButton, card, field, label } from '../../components/member/memberUi';

type Step = 'phone' | 'code' | 'who' | 'check' | 'pin' | 'office' | 'not-found' | 'not-allowed' | 'member-sent' | 'visitor' | 'visitor-sent';

const now = () => new Date().toISOString();
const deviceName = () => (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android phone' : 'This browser');

/**
 * L2 to L5. Phone > code > who is signing in > one more check > PIN.
 * "I am new here" opens at the visitor or member choice instead.
 */
export function SignInPage({ start = 'phone' }: { start?: 'phone' | 'new' }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const forgot = params.get('forgot') === '1';
  const next = safeNext(params.get('next'));
  const { setRoleId } = useAuthRole();
  const { people } = usePeople();
  const [step, setStep] = useState<Step>(start === 'new' ? 'not-found' : 'phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [sentAt, setSentAt] = useState(0);
  const [tick, setTick] = useState(0);
  const [who, setWho] = useState<{ userId: string; firstName: string }[]>([]);
  const [userId, setUserId] = useState('');
  const [checkKind, setCheckKind] = useState<CheckAnswer['kind']>('dob');
  const [checkValue, setCheckValue] = useState('');
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [trusted, setTrusted] = useState(true);
  const [notAllowed, setNotAllowed] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorHeard, setVisitorHeard] = useState('');
  const [visitorNote, setVisitorNote] = useState('');
  const codeRef = useRef<HTMLInputElement>(null);
  const device = deviceId();

  const go = (s: Step) => { setError(''); setStep(s); };
  const records = () => getMember().records;
  const save = (r: ReturnType<typeof records>) => setMember({ records: r });

  // Resend countdown.
  useEffect(() => {
    if (step !== 'code') return;
    codeRef.current?.focus();
    const id = window.setInterval(() => setTick((x) => x + 1), 1000);
    return () => window.clearInterval(id);
  }, [step]);
  const wait = Math.max(0, RESEND_SECONDS - Math.floor((Date.now() - sentAt) / 1000));
  void tick;

  // Let the phone fill the code in from the SMS where the browser supports it.
  useEffect(() => {
    if (step !== 'code' || !('OTPCredential' in window)) return;
    const ac = new AbortController();
    (navigator.credentials as unknown as { get: (o: object) => Promise<{ code?: string } | null> })
      .get({ otp: { transport: ['sms'] }, signal: ac.signal })
      .then((c) => c?.code && setCode(c.code))
      .catch(() => undefined);
    return () => ac.abort();
  }, [step]);

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const r = requestCode(records(), phone, device, now());
    save(r.state);
    if (!r.ok) return setError(r.why);
    setPhone(showPhone(r.value.phone));
    setSentAt(Date.now());
    setCode('');
    go('code');
  };

  const choose = (id: string) => {
    setUserId(id);
    const r = records();
    if (forgot || !r.checked[id]) return go('check');
    if (!r.pins[id]) return go('pin');
    finish(id);
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    const r = verifyCode(records(), phone, device, code, now());
    save(r.state);
    if (!r.ok) return setError(r.why);
    const v = r.value;
    if (v.kind === 'none') return go('not-found');
    if (v.kind === 'not-allowed') { setNotAllowed(v.why); return go('not-allowed'); }
    if (v.kind === 'many') { setWho(v.firstNames); return go('who'); }
    choose(v.account.userId);
  };

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (!checkValue.trim()) return setError('Fill this in to continue.');
    const r = firstTimeCheck(records(), userId, { kind: checkKind, value: checkValue }, now());
    save(r.state);
    if (!r.ok) return setError(r.why);
    if (r.value === 'office') return go('office');
    setCheckValue('');
    if (forgot || !records().pins[userId]) return go('pin');
    finish(userId);
  };

  const makePin = (e: FormEvent) => {
    e.preventDefault();
    if (pin1 !== pin2) return setError(t('pin.mismatch'));
    const r = setPin(records(), userId, pin1);
    save(r.state);
    if (!r.ok) return setError(r.why);
    // Make sure it took: the same check the lock screen uses.
    if (!checkPin(records(), userId, pin1).ok) return setError('Try again.');
    finish(userId);
  };

  const finish = (id: string) => {
    // Picking the member role resets the preview to Kofi, so the session starts after it.
    setRoleId('member');
    save(addDevice(records(), id, { id: device, name: deviceName() }, now()));
    recordSignIn(id, deviceName());
    startSession(id, trusted);
    navigate(getMember().setupDone[id] ? next ?? '/mobile/member' : `/welcome/setup${next ? `?next=${encodeURIComponent(next)}` : ''}`, { replace: true });
  };

  const askOffice = () => {
    const p = normalisePhone(phone) ?? phone;
    setMember({ officeQueue: [...getMember().officeQueue, { kind: 'link', name: '', phone: p, at: now() }] });
    go('member-sent');
  };

  const sendVisitor = (e: FormEvent) => {
    e.preventDefault();
    const p = normalisePhone(phone);
    if (!visitorName.trim()) return setError('Enter your name.');
    if (!p) return setError('Enter a Ghana mobile number, for example 024 000 0000.');
    // Never a second record: a number we already know goes to the office to link.
    const digits = (x: string) => x.replace(/\D/g, '').replace(/^233/, '0');
    const known = people.find((x) => digits(x.phone ?? '') === p) ?? MEMBER_ACCOUNTS.find((a) => a.phone === p);
    const duplicateOf = known ? ('fullName' in known ? known.fullName : '') : undefined;
    setMember({ officeQueue: [...getMember().officeQueue, { kind: 'visitor', name: visitorName.trim(), phone: p, at: now(), duplicateOf }] });
    setVisitorNote(known ? t('visitor.known') : t('visitor.thanks'));
    go('visitor-sent');
  };

  const back = () => navigate('/welcome');

  if (step === 'phone')
    return (
      <AuthScreen title={forgot ? t('pin.forgot') : t('phone.title')} onBack={back} testId="phone" progress={forgot ? undefined : [1, 4]}>
        <form onSubmit={send} className="space-y-4" noValidate>
          <div>
            <label htmlFor="m-phone" className={label}>{t('phone.label')}</label>
            <div className="flex gap-2">
              <span className="inline-flex min-h-12 items-center rounded-p-ctl border border-p-line bg-p-page px-3 text-p-body font-bold text-p-navy" aria-hidden="true">+233</span>
              <input id="m-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('phone.hint')} className={field} aria-describedby="m-phone-hint" />
            </div>
            <p id="m-phone-hint" className="mt-1.5 text-p-body text-p-quiet">{t('phone.hint')}</p>
          </div>
          <ErrorText>{error}</ErrorText>
          <Primary type="submit" data-signin="send">{t('phone.send')}</Primary>
        </form>
        <details className={`${card} p-4`} data-sample-numbers>
          <summary className="min-h-[32px] cursor-pointer text-p-body font-bold text-p-navy">{t('phone.samples')}</summary>
          <ul className="mt-2 divide-y divide-p-line">
            {[...new Map(MEMBER_ACCOUNTS.map((a) => [a.phone, a])).values()].map((a) => (
              <li key={a.phone}>
                <button type="button" onClick={() => setPhone(showPhone(a.phone))} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left" data-sample-phone={a.phone}>
                  <span className="text-p-body text-p-text">{MEMBER_ACCOUNTS.filter((x) => x.phone === a.phone).map((x) => x.sample).join(' · ')}</span>
                  <span className="shrink-0 text-p-body font-bold tabular-nums text-p-navy">{showPhone(a.phone)}</span>
                </button>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => setPhone('024 999 9999')} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left" data-sample-phone="unknown">
                <span className="text-p-body text-p-text">Number we do not know</span>
                <span className="shrink-0 text-p-body font-bold tabular-nums text-p-navy">024 999 9999</span>
              </button>
            </li>
          </ul>
        </details>
      </AuthScreen>
    );

  if (step === 'code')
    return (
      <AuthScreen title={t('code.title')} onBack={() => go('phone')} testId="code" progress={[2, 4]}>
        {/* The same words for every number: nothing here says whether the number belongs to anyone. */}
        <Note>{t('code.sentTo', { phone })}</Note>
        <form onSubmit={verify} className="space-y-4" noValidate>
          <div>
            <label htmlFor="m-code" className={label}>{t('code.label')}</label>
            <input id="m-code" ref={codeRef} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))} className={`${field} text-center text-p-title font-bold tracking-[0.3em]`} />
            <p className="mt-1.5 text-p-body text-p-quiet">{t('code.sample')}</p>
          </div>
          <ErrorText>{error}</ErrorText>
          <Primary type="submit" data-signin="verify">{t('code.check')}</Primary>
        </form>
        <div className="flex flex-wrap justify-between">
          <TextButton onClick={() => send()} disabled={wait > 0} className="disabled:text-p-quiet disabled:no-underline" data-signin="resend">
            {wait > 0 ? t('code.resendIn', { s: wait }) : t('code.resend')}
          </TextButton>
          <TextButton onClick={() => go('phone')}>{t('code.otherNumber')}</TextButton>
        </div>
      </AuthScreen>
    );

  if (step === 'who')
    return (
      <AuthScreen title={t('who.title')} onBack={() => go('phone')} testId="who" progress={[3, 4]}>
        <div className="space-y-3">
          {who.map((w) => (
            <Secondary key={w.userId} onClick={() => choose(w.userId)} className="justify-start text-p-lead" data-who={w.firstName}>
              {w.firstName}
            </Secondary>
          ))}
        </div>
      </AuthScreen>
    );

  if (step === 'check')
    return (
      <AuthScreen title={t('check.title')} onBack={() => go('phone')} testId="check" progress={[3, 4]}>
        <p className="text-p-body text-p-quiet">{t('check.intro')}</p>
        <div role="radiogroup" aria-label={t('check.title')} className="grid gap-2">
          {(['dob', 'membership', 'invite'] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={checkKind === k} onClick={() => { setCheckKind(k); setCheckValue(''); setError(''); }}
              className={`min-h-12 rounded-p-ctl border px-4 text-left text-p-body font-bold ${checkKind === k ? 'border-p-blue bg-p-soft-blue text-p-navy' : 'border-p-line bg-white text-p-text'}`} data-check-kind={k}>
              {t(k === 'dob' ? 'check.dob' : k === 'membership' ? 'check.membership' : 'check.invite')}
            </button>
          ))}
        </div>
        <form onSubmit={check} className="space-y-4" noValidate>
          <div>
            <label htmlFor="m-check" className={label}>{t(checkKind === 'dob' ? 'check.dob' : checkKind === 'membership' ? 'check.membership' : 'check.invite')}</label>
            <input id="m-check" type={checkKind === 'dob' ? 'date' : 'text'} autoComplete="off" value={checkValue} onChange={(e) => setCheckValue(e.target.value)} className={field} />
          </div>
          <ErrorText>{error}</ErrorText>
          <Primary type="submit" data-signin="check">{t('check.confirm')}</Primary>
        </form>
      </AuthScreen>
    );

  if (step === 'pin')
    return (
      <AuthScreen title={t('pin.create')} testId="pin" progress={[4, 4]}>
        <form onSubmit={makePin} className="space-y-4" noValidate>
          <div>
            <label htmlFor="m-pin1" className={label}>{t('pin.createHint')}</label>
            <input id="m-pin1" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin1} onChange={(e) => setPin1(e.target.value.replace(/\D/g, ''))} className={`${field} text-center text-p-title tracking-[0.4em]`} />
          </div>
          <div>
            <label htmlFor="m-pin2" className={label}>{t('pin.confirm')}</label>
            <input id="m-pin2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} className={`${field} text-center text-p-title tracking-[0.4em]`} />
          </div>
          <label className="flex min-h-12 items-center gap-3 text-p-body text-p-navy">
            <input type="checkbox" checked={trusted} onChange={(e) => setTrusted(e.target.checked)} className="h-5 w-5 accent-[#2B4373]" />
            {t('pin.trust')}
          </label>
          <ErrorText>{error}</ErrorText>
          <Primary type="submit" data-signin="pin">{t('pin.save')}</Primary>
        </form>
      </AuthScreen>
    );

  if (step === 'office')
    return (
      <AuthScreen title={t('check.title')} onBack={back} testId="office">
        <Note>{t('check.office')}</Note>
        <Secondary onClick={back}>{t('nav.back')}</Secondary>
      </AuthScreen>
    );

  if (step === 'not-allowed')
    return (
      <AuthScreen title={t('notAllowed.title')} onBack={back} testId="not-allowed">
        <p className={`${card} p-4 text-p-body text-p-navy`}>{notAllowed}</p>
      </AuthScreen>
    );

  if (step === 'member-sent')
    return (
      <AuthScreen title={t('notFound.member')} onBack={back} testId="member-sent">
        <Note>{t('notFound.memberSent')}</Note>
      </AuthScreen>
    );

  if (step === 'visitor')
    return (
      <AuthScreen title={t('visitor.title')} onBack={() => go('not-found')} testId="visitor">
        <form onSubmit={sendVisitor} className="space-y-4" noValidate>
          <div>
            <label htmlFor="m-vname" className={label}>{t('visitor.name')}</label>
            <input id="m-vname" autoComplete="name" value={visitorName} onChange={(e) => setVisitorName(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="m-vphone" className={label}>{t('phone.label')}</label>
            <input id="m-vphone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('phone.hint')} className={field} />
          </div>
          <div>
            <label htmlFor="m-vheard" className={label}>{t('visitor.heard')}</label>
            <select id="m-vheard" value={visitorHeard} onChange={(e) => setVisitorHeard(e.target.value)} className={field}>
              <option value="">Choose one</option>
              {['A friend or family', 'Social media', 'Radio or TV', 'Walked past', 'Other'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <ErrorText>{error}</ErrorText>
          <Primary type="submit" data-signin="visitor">{t('visitor.send')}</Primary>
        </form>
      </AuthScreen>
    );

  if (step === 'visitor-sent')
    return (
      <AuthScreen title={t('visitor.title')} onBack={back} testId="visitor-sent">
        <Note>{visitorNote}</Note>
      </AuthScreen>
    );

  // not-found: also the "I am new here" start.
  return (
    <AuthScreen title={start === 'new' && !phone ? t('welcome.new') : t('notFound.title')} onBack={back} testId="not-found">
      <div className="space-y-3">
        <Primary onClick={() => go('visitor')} data-notfound="visiting">{t('notFound.visiting')}</Primary>
        <Secondary onClick={() => (phone ? askOffice() : go('phone'))} data-notfound="member">{t('notFound.member')}</Secondary>
        <Secondary onClick={() => { setPhone(''); go('phone'); }} data-notfound="another">{t('notFound.another')}</Secondary>
      </div>
    </AuthScreen>
  );
}

export const signedInName = (id?: string) => accountOf(id)?.firstName ?? '';
