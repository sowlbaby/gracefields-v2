import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, Lock, LucideIcon, ShieldAlert, UserCheck, Users } from 'lucide-react';
import { PRIVACY_LABEL, PRIVACY_LINE, PrivacyLevel } from '../../care/types';

/** One white card per component: 1px #DDE0E6, 16px radius, 24px padding. */
export function CCard({ title, action, children, className = '', ...rest }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string } & Record<`data-${string}`, string | boolean | undefined>) {
  return (
    <section className={`min-w-0 rounded-2xl border border-[#DDE0E6] bg-white p-6 ${className}`} {...rest}>
      {title && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-bold text-[#1B2A4E]">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const BADGE_ICON: Record<PrivacyLevel | 'restricted', LucideIcon> = {
  team: Users,
  pastors: UserCheck,
  private: Lock,
  anonymous: EyeOff,
  restricted: ShieldAlert,
};

/** The privacy badge: text and icon, never colour alone. It always matches what the access rule enforces. */
export function PrivacyBadge({ level }: { level: PrivacyLevel | 'restricted' }) {
  const Icon = BADGE_ICON[level];
  return (
    <span title={PRIVACY_LINE[level]} data-privacy={level} className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-[#F4F6FA] px-2.5 text-[12px] font-bold text-[#1B2A4E]">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {PRIVACY_LABEL[level]}
    </span>
  );
}

/** The normal "Page not found": someone without access never learns that a record exists. */
export function NotFound() {
  return (
    <div className="mx-auto max-w-[560px] py-16 text-center" data-not-found>
      <h1 className="text-[22px] font-bold text-[#1B2A4E]">Page not found</h1>
      <p className="mt-2 text-[14px] text-[#5C636B]">The page you are looking for does not exist.</p>
      <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-[12px] bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373]">
        Go to the dashboard
      </Link>
    </div>
  );
}

export const LOCK_AFTER_MS = 5 * 60 * 1000;
/** SERVER: the PIN is checked by the server against the signed in account. In this prototype it is a sample PIN. */
export const SAMPLE_PIN = '1234';

/** Locks the screen after 5 minutes without activity. Content is not drawn while locked. */
export function useIdleLock(): [boolean, (pin: string) => boolean] {
  const [locked, setLocked] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const arm = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setLocked(true), LOCK_AFTER_MS);
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, arm, { passive: true, capture: true }));
    arm();
    return () => {
      window.clearTimeout(timer.current);
      events.forEach((e) => window.removeEventListener(e, arm, { capture: true }));
    };
  }, []);
  const unlock = (pin: string) => {
    if (pin !== SAMPLE_PIN) return false;
    setLocked(false);
    return true;
  };
  return [locked, unlock];
}

export function LockScreen({ onUnlock }: { onUnlock: (pin: string) => boolean }) {
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!onUnlock(pin)) {
      setWrong(true);
      setPin('');
    }
  };
  return (
    <div className="flex min-h-[60dvh] items-center justify-center py-10" data-care-locked>
      <form onSubmit={submit} className="w-full max-w-[380px] rounded-2xl border border-[#DDE0E6] bg-white p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E8ECF5] text-[#2B4373]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-[18px] font-bold text-[#1B2A4E]">Locked for privacy</h1>
        <p className="mt-1 text-[13.5px] text-[#5C636B]">Enter your PIN to continue.</p>
        <label htmlFor="care-pin" className="sr-only">PIN</label>
        <input
          id="care-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            setWrong(false);
          }}
          className="mt-4 h-11 w-full rounded-[12px] border border-[#DDE0E6] px-3 text-center text-[16px] tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
          aria-invalid={wrong}
          aria-describedby="care-pin-help"
        />
        <p id="care-pin-help" className={`mt-2 text-[12.5px] ${wrong ? 'font-bold text-[#1B2A4E]' : 'text-[#8A919A]'}`} role={wrong ? 'alert' : undefined}>
          {wrong ? 'That PIN is not right. Try again.' : 'Sample data: the PIN is 1234.'}
        </p>
        <button type="submit" className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">
          Unlock
        </button>
      </form>
    </div>
  );
}
