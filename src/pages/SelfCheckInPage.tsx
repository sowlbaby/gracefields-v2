import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useMember } from '../member/session';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  KeyRound,
  Loader2,
  MapPinOff,
  QrCode,
  ShieldCheck,
  Smartphone,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { CheckInPerson, useServiceSession } from '../context/AttendanceContext';
import { usePeople } from '../context/PeopleContext';
import {
  checkInPath,
  isQrTokenValid,
  qrSlot,
  qrToken,
  serviceById,
} from '../data/attendanceData';
import { useChurch, useSettingValue } from '../settings/useProcessRules';
import { LogoBadge } from '../components/settings/SystemPanels';

type Step = 'tips' | 'phone' | 'code' | 'service' | 'locating' | 'done';
type Blocker = 'expired' | 'outside' | 'closed' | 'already' | 'far' | 'unknown';

const TIPS_KEY = 'gf-checkin-tips-seen';
const DEMO_OTP = '123456';
const DEMO_PIN = '1234';

const TIPS = [
  { icon: QrCode, title: 'Scan at the entrance', body: 'Point your camera at the code on the screen.' },
  { icon: Smartphone, title: 'Sign in once', body: 'Use your phone number. We remember you next time.' },
  { icon: UserCheck, title: 'Tap Check in', body: 'Done in seconds. No queue at the door.' },
];

function readTipsSeen() {
  try {
    return window.localStorage.getItem(TIPS_KEY) === 'true';
  } catch {
    return false;
  }
}

const digitsOf = (s: string) => s.replace(/\D/g, '');

/** Animated tick drawn with a stroke, for the success screen. */
function SuccessTick() {
  return (
    <svg viewBox="0 0 96 96" className="h-28 w-28" aria-hidden="true">
      <circle cx="48" cy="48" r="44" fill="#A6CE39" className="gf-tick-circle" />
      <path
        d="M30 49 l12 12 l24 -26"
        fill="none"
        stroke="#1B2A4E"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="gf-tick-path"
      />
    </svg>
  );
}

function SelfCheckInFlow() {
  const { serviceId } = useParams();
  const [searchParams] = useSearchParams();
  const svc = serviceById(serviceId);
  const session = useServiceSession(svc);
  const { people } = usePeople();
  const qrSeconds = useSettingValue<number>('attendance.qrSeconds');
  const church = useChurch();

  const [step, setStep] = useState<Step>(() => (readTipsSeen() ? 'phone' : 'tips'));
  const [tipIndex, setTipIndex] = useState(0);
  const [phone, setPhone] = useState('');
  const [usePin, setUsePin] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [member, setMember] = useState<CheckInPerson | null>(null);
  const [blocker, setBlocker] = useState<Blocker | null>(null);
  const [checkedAt, setCheckedAt] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const codeRef = useRef<HTMLInputElement>(null);

  // The token is checked once, when the link is opened.
  const [tokenOk] = useState(() => {
    const t = searchParams.get('t');
    return !svc?.rotatingQr || !t || isQrTokenValid(svc.id, t, Date.now(), qrSeconds);
  });
  const forceFar = searchParams.get('far') === '1';

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step, usePin]);

  // People the phone number can match: expected members, those already in, then the directory.
  const directory = useMemo<CheckInPerson[]>(
    () => [
      ...session.notCheckedIn.map((m) => ({ name: m.name, initials: m.initials, group: m.group, phone: m.phone })),
      ...session.checkIns.filter((c) => c.phone).map((c) => ({ name: c.name, initials: c.initials, group: c.group, phone: c.phone })),
      ...people.map((p) => ({ name: p.fullName, initials: p.initials, group: p.homecell || p.department, phone: p.phone })),
    ],
    [session.notCheckedIn, session.checkIns, people],
  );

  const demoNumbers = [
    session.notCheckedIn[0] && { label: `${session.notCheckedIn[0].name} · not in yet`, phone: session.notCheckedIn[0].phone },
    { label: 'Ama Owusu · already in', phone: '024 412 8830' },
  ].filter(Boolean) as { label: string; phone: string }[];

  const dismissTips = () => {
    try {
      window.localStorage.setItem(TIPS_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setStep('phone');
  };

  // Blockers that apply before anyone signs in.
  const earlyBlocker: Blocker | null = !svc
    ? null
    : !tokenOk
      ? 'expired'
      : svc.status === 'Upcoming'
        ? 'outside'
        : svc.status === 'Closed' || session.closed
          ? 'closed'
          : null;

  const handlePhone = (e: FormEvent) => {
    e.preventDefault();
    const match = directory.find((p) => p.phone && digitsOf(p.phone) === digitsOf(phone));
    if (!match) {
      setBlocker('unknown');
      return;
    }
    setMember(match);
    setCode('');
    setCodeError('');
    setStep('code');
  };

  const handleCode = (e: FormEvent) => {
    e.preventDefault();
    if (code !== (usePin ? DEMO_PIN : DEMO_OTP)) {
      setCodeError(usePin ? 'Wrong PIN. Try again.' : 'That code does not match.');
      return;
    }
    const existing = member && session.findCheckIn(member.name);
    if (existing) {
      setCheckedAt(existing.time);
      setBlocker('already');
      return;
    }
    setStep('service');
  };

  const handleCheckIn = () => {
    if (!member) return;
    const finish = () => {
      const result = session.checkIn(member, 'Self check in', 'Self');
      if (result.ok) {
        setCheckedAt(result.entry.time);
        setStep('done');
      } else if (result.reason === 'duplicate') {
        setCheckedAt(result.existing.time);
        setBlocker('already');
      } else {
        setBlocker('closed');
      }
    };
    if (!svc?.locationCheck) {
      finish();
      return;
    }
    setStep('locating');
    window.setTimeout(() => {
      if (forceFar) {
        setStep('service');
        setBlocker('far');
      } else {
        finish();
      }
    }, 1100);
  };

  const activeBlocker = blocker ?? earlyBlocker;
  const sampleExpired = svc ? checkInPath(svc.id, qrToken(svc.id, qrSlot() - 5)) : '/';

  const blockerContent: Record<Blocker, { icon: typeof Clock; title: string; body: string; tone: string }> = {
    expired: { icon: QrCode, title: 'Scan the latest code', body: 'This code has changed. Scan the one on the screen now.', tone: 'bg-[#FDF1E1] text-[#945B12]' },
    outside: { icon: Clock, title: `Check in opens at ${svc?.windowOpens ?? ''}`, body: 'Come back when the window opens.', tone: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    closed: { icon: Clock, title: 'Check in has closed', body: 'Speak to an usher at the door.', tone: 'bg-[#F2F4F8] text-[#5C636B]' },
    already: { icon: ShieldCheck, title: 'You are already checked in', body: `Recorded at ${checkedAt}. One check in per service.`, tone: 'bg-[#3BA776]/14 text-[#246E4C]' },
    far: { icon: MapPinOff, title: 'You seem too far away', body: 'Move closer to the venue and try again.', tone: 'bg-[#E5534B]/12 text-[#A42E27]' },
    unknown: { icon: Smartphone, title: 'Number not found', body: 'Ask an usher, or register as a visitor.', tone: 'bg-[#FDF1E1] text-[#945B12]' },
  };

  const tip = TIPS[tipIndex];

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#363F48]">
      <div className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col">
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-[#F0A23B] px-4 py-2 text-[12.5px] font-bold text-[#1B2A4E]">
            <WifiOff className="h-4 w-4" />
            You are offline. Reconnect to check in.
          </div>
        )}

        <header className="gf-hero-gradient px-6 pt-8 pb-12 text-center text-white">
          <LogoBadge size={48} className="mx-auto" />
          <h1 className={church.nameInLogo ? 'sr-only' : 'mt-3 text-[19px] font-bold text-white'}>{church.name}</h1>
          <p className="mt-1 text-[12.5px] text-white/70">Self check in</p>
        </header>

        <main className="relative -mt-7 flex-1 px-4 pb-6">
          {!svc ? (
            <div className="gf-card p-7 text-center">
              <p className="text-[18px] font-bold text-[#1B2A4E]">Service not found</p>
              <p className="mt-1 text-[13px] text-[#5C636B]">Scan the code on the screen again.</p>
            </div>
          ) : step === 'tips' && !activeBlocker ? (
            <div className="gf-card p-7 text-center">
              <div key={tipIndex} className="gf-feed-in">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-[#F1F8E0] text-[#4A6114]">
                  <tip.icon className="h-8 w-8" />
                </span>
                <h2 className="mt-4 text-[20px] font-bold text-[#1B2A4E]">{tip.title}</h2>
                <p className="mt-1.5 text-[14px] text-[#5C636B]">{tip.body}</p>
              </div>
              <div className="mt-6 flex justify-center gap-1.5" aria-label={`Tip ${tipIndex + 1} of ${TIPS.length}`}>
                {TIPS.map((t, i) => (
                  <span
                    key={t.title}
                    className={`h-2 rounded-full transition-all ${i === tipIndex ? 'w-6 bg-[#1B2A4E]' : 'w-2 bg-[#DDE0E6]'}`}
                  />
                ))}
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={dismissTips}
                  className="min-h-[48px] flex-1 rounded-full bg-[#F2F4F8] text-[14px] font-semibold text-[#1B2A4E]"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => (tipIndex < TIPS.length - 1 ? setTipIndex(tipIndex + 1) : dismissTips())}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"
                >
                  {tipIndex < TIPS.length - 1 ? 'Next' : 'Get started'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : activeBlocker ? (
            (() => {
              const b = blockerContent[activeBlocker];
              return (
                <div className="gf-card p-7 text-center">
                  <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${b.tone}`}>
                    <b.icon className="h-8 w-8" />
                  </span>
                  <h2 className="mt-4 text-[20px] font-bold text-[#1B2A4E]">{b.title}</h2>
                  <p className="mt-1.5 text-[14px] text-[#5C636B]">{b.body}</p>
                  <p className="mt-4 text-[12.5px] font-semibold text-[#8A919A]">
                    {svc.name} · {svc.startTime}
                  </p>
                  {(activeBlocker === 'far' || activeBlocker === 'unknown') && (
                    <button
                      type="button"
                      onClick={() => {
                        setBlocker(null);
                        if (activeBlocker === 'unknown') setPhone('');
                      }}
                      className="mt-6 min-h-[48px] w-full rounded-full bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E]"
                    >
                      Try again
                    </button>
                  )}
                  {activeBlocker === 'unknown' && (
                    <Link
                      to="/visitors/qr"
                      className="mt-3 inline-flex min-h-[44px] items-center justify-center text-[13.5px] font-semibold text-[#2B4373]"
                    >
                      Register as a visitor
                    </Link>
                  )}
                </div>
              );
            })()
          ) : step === 'phone' ? (
            <form onSubmit={handlePhone} className="gf-card p-6">
              <h2 className="text-[20px] font-bold text-[#1B2A4E]">Sign in</h2>
              <p className="mt-1 text-[13.5px] text-[#5C636B]">Enter the number on your church record.</p>
              <label className="mt-5 block">
                <span className="text-[12px] font-bold text-[#5C636B]">Phone number</span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="024 000 0000"
                  className="mt-1.5 h-14 w-full rounded-[14px] border-2 border-[#DDE0E6] bg-[#F7F8FB] px-4 text-[18px] font-semibold tabular-nums text-[#1B2A4E] outline-none focus:border-[#A6CE39] focus:bg-white"
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                {demoNumbers.map((d) => (
                  <button
                    key={d.phone}
                    type="button"
                    onClick={() => setPhone(d.phone)}
                    className="min-h-[32px] rounded-full border border-dashed border-[#C3CCD9] px-3 text-[11.5px] font-semibold text-[#5C636B]"
                  >
                    Demo: {d.label}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={digitsOf(phone).length < 9 || !online}
                className="mt-6 min-h-[52px] w-full rounded-full bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E] disabled:opacity-40"
              >
                Continue
              </button>
            </form>
          ) : step === 'code' ? (
            <form onSubmit={handleCode} className="gf-card p-6">
              <h2 className="text-[20px] font-bold text-[#1B2A4E]">{usePin ? 'Enter your PIN' : 'Enter the code'}</h2>
              <p className="mt-1 text-[13.5px] text-[#5C636B]">
                {usePin ? 'Your 4 digit check in PIN.' : `Sent by SMS to ${phone}.`}{' '}
                <span className="font-semibold text-[#8A919A]">Demo: {usePin ? DEMO_PIN : DEMO_OTP}</span>
              </p>
              <input
                ref={codeRef}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={usePin ? 4 : 6}
                value={code}
                onChange={(e) => {
                  setCode(digitsOf(e.target.value));
                  setCodeError('');
                }}
                aria-label={usePin ? 'PIN' : 'One time code'}
                className="mt-5 h-16 w-full rounded-[14px] border-2 border-[#DDE0E6] bg-[#F7F8FB] text-center text-[28px] font-extrabold tracking-[0.5em] tabular-nums text-[#1B2A4E] outline-none focus:border-[#A6CE39] focus:bg-white"
              />
              {codeError && <p className="mt-2 text-[13px] font-semibold text-[#A42E27]">{codeError}</p>}
              <button
                type="submit"
                disabled={code.length < (usePin ? 4 : 6)}
                className="mt-6 min-h-[52px] w-full rounded-full bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E] disabled:opacity-40"
              >
                Verify
              </button>
              <button
                type="button"
                onClick={() => {
                  setUsePin((v) => !v);
                  setCode('');
                  setCodeError('');
                }}
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 text-[13.5px] font-semibold text-[#2B4373]"
              >
                <KeyRound className="h-4 w-4" />
                {usePin ? 'Use SMS code instead' : 'Use PIN instead'}
              </button>
            </form>
          ) : step === 'done' ? (
            <div className="gf-card p-8 text-center">
              <div className="flex justify-center">
                <SuccessTick />
              </div>
              <h2 className="mt-5 text-[24px] font-extrabold text-[#1B2A4E]">You're checked in</h2>
              <p className="mt-1 text-[14px] text-[#5C636B]">
                {member?.name} · {checkedAt}
              </p>
              <p className="mt-6 rounded-[14px] bg-[#F1F8E0] px-4 py-3 text-[15px] font-bold text-[#4A6114]">See you next week</p>
            </div>
          ) : (
            /* service + locating */
            <div className="gf-card overflow-hidden">
              <div className="p-6">
                <p className="text-[12px] font-bold tracking-wide text-[#8A919A] uppercase">Hello {member?.name.split(' ')[0]}</p>
                <div className="mt-4 flex items-center gap-4 rounded-[16px] border border-[#E8EBF1] bg-[#F7F8FB] p-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#A6CE39] text-[#1B2A4E]">
                    <CalendarCheck className="h-7 w-7" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[17px] font-bold text-[#1B2A4E]">{svc.name}</p>
                    <p className="text-[13px] text-[#5C636B]">
                      {svc.dayLabel} {svc.startTime} · {svc.branch}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Sticky bottom action for the service step */}
        {svc && !activeBlocker && (step === 'service' || step === 'locating') && (
          <div className="sticky bottom-0 border-t border-[#E6EAF2] bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur">
            <button
              type="button"
              disabled={step === 'locating' || !online}
              onClick={handleCheckIn}
              className="inline-flex min-h-[60px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] text-[18px] font-extrabold text-[#1B2A4E] transition-transform active:scale-[0.98] disabled:opacity-70"
            >
              {step === 'locating' ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Checking location
                </>
              ) : (
                <>
                  <UserCheck className="h-6 w-6" />
                  Check in
                </>
              )}
            </button>
          </div>
        )}

        {/* Demo helpers for reviewing each state */}
        {svc && (
          <nav aria-label="Demo states" className="flex flex-wrap justify-center gap-x-4 gap-y-1 px-4 pb-5 text-[11.5px] font-semibold text-[#8A919A]">
            <span>Demo states:</span>
            <a href={`#${sampleExpired}`} className="underline">
              Expired QR
            </a>
            <a href={`#${checkInPath(svc.id)}?far=1`} className="underline">
              Too far
            </a>
            <a href="#/check-in/svc-sun1-2712" className="underline">
              Outside window
            </a>
          </nav>
        )}
      </div>
    </div>
  );
}

/** Remounts the flow per link, so each scanned code (or demo state) starts fresh. */
export function SelfCheckInPage() {
  const location = useLocation();
  const { roleId } = useAuthRole();
  const { session } = useMember();
  const { serviceId } = useParams();
  const [sp] = useSearchParams();
  if (roleId === 'member' && session && serviceId) {
    const t = sp.get('t');
    return <Navigate to={`/mobile/member?tab=checkin&s=${encodeURIComponent(serviceId)}${t ? `&t=${encodeURIComponent(t)}` : ''}`} replace />;
  }
  return <SelfCheckInFlow key={location.pathname + location.search} />;
}
