import { FormEvent, ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { PIN_ATTEMPTS, checkPin } from '../../member/signin';
import { endSession, getMember, setMember } from '../../member/session';
import { useMemberAccount } from '../../member/useMemberApp';
import { Button } from '../pwa';
import { ErrorText, field, label } from './memberUi';

/** The preview role picker has no real sign in, so it has no PIN. Sample data only. */
export const PREVIEW_PIN = '000000';

/**
 * T9: giving and documents ask for the PIN each time they open. Calm and light, no names or amounts.
 * The gate forgets the PIN when the page closes, so the next visit asks again.
 * Screens with the same `share` (the giving screens) open together for a few minutes, in memory only.
 */
const SHARE_MINUTES = 5;
const unlocked = new Map<string, number>();

export function PinGate({ title, children, testId, share }: { title: string; children: ReactNode; testId: string; share?: string }) {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const shareKey = share ? `${a.userId}:${share}` : '';
  const [open, setOpenState] = useState(() => !!shareKey && (unlocked.get(shareKey) ?? 0) > Date.now());
  const setOpen = (v: boolean) => {
    if (v && shareKey) unlocked.set(shareKey, Date.now() + SHARE_MINUTES * 60000);
    setOpenState(v);
  };
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  // Real sign in always makes a PIN, so no PIN means the preview role picker.
  const preview = !getMember().session || !getMember().records.pins[a.userId];

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) {
      if (pin === PREVIEW_PIN) return setOpen(true);
      return setError('That PIN is not right.');
    }
    const r = checkPin(getMember().records, a.userId, pin);
    setMember({ records: r.state });
    setPin('');
    if (r.ok) return setOpen(true);
    if ((r.state.pinFails[a.userId] ?? 0) >= PIN_ATTEMPTS) {
      await endSession();
      return navigate('/welcome/sign-in', { replace: true });
    }
    setError(r.why);
  };

  if (open) return <>{children}</>;
  return (
    <form onSubmit={unlock} className="mx-auto max-w-md space-y-5 pt-4" noValidate data-pin-gate={testId}>
      <span className="flex h-12 w-12 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-navy" aria-hidden="true">
        <Lock className="h-6 w-6" />
      </span>
      <div>
        <h2 className="text-p-title font-bold text-p-navy">{title}</h2>
        <p className="mt-1 text-p-body text-p-quiet">Enter your PIN to open it.</p>
      </div>
      <div>
        <label htmlFor={`gate-${testId}`} className={label}>PIN</label>
        <input id={`gate-${testId}`} type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} className={`${field} text-center text-p-title tracking-[0.4em]`} data-gate-pin />
        {preview && <p className="mt-2 text-p-label font-medium text-p-quiet">Sample data: use {PREVIEW_PIN}.</p>}
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" data-gate-open>Open</Button>
    </form>
  );
}
