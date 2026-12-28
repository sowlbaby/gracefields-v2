import { FormEvent, useState } from 'react';
import { Fingerprint } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { t } from '../../member/i18n';
import { accountOf } from '../../member/accounts';
import { PIN_ATTEMPTS, checkPin } from '../../member/signin';
import { endSession, getMember, setMember, touch } from '../../member/session';
import { hasPasskey, unlockWithPasskey, usePasskeys, usePasskeySupport } from '../../member/passkey';
import { AuthScreen, ErrorText, Primary, Secondary, TextButton, field, label } from './memberUi';

/** L6. After 5 minutes away the app asks for the PIN before showing anything. */
export function PinLock({ userId, onUnlock }: { userId: string; onUnlock: () => void }) {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const a = accountOf(userId);
  usePasskeys();
  const supported = usePasskeySupport();
  const canBio = supported && hasPasskey(userId);
  const [checking, setChecking] = useState(false);

  const bio = async () => {
    setError('');
    setChecking(true);
    const r = await unlockWithPasskey(userId);
    setChecking(false);
    if (r.ok) {
      touch();
      return onUnlock();
    }
    setError(r.why);
  };

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    const r = checkPin(getMember().records, userId, pin);
    setMember({ records: r.state });
    setPin('');
    if (r.ok) {
      touch();
      return onUnlock();
    }
    if ((r.state.pinFails[userId] ?? 0) >= PIN_ATTEMPTS) {
      await endSession();
      return navigate('/welcome/sign-in', { replace: true });
    }
    setError(r.why);
  };

  const forgot = async () => {
    await endSession();
    navigate('/welcome/sign-in?forgot=1', { replace: true });
  };

  return (
    <AuthScreen title={t('pin.welcomeBack', { name: a?.firstName ?? '' })} testId="lock" calm>
      {canBio && (
        <>
          <Secondary type="button" onClick={bio} disabled={checking} data-lock="passkey">
            <Fingerprint className="h-5 w-5" aria-hidden="true" />
            {checking ? 'Waiting for your phone…' : 'Use fingerprint or face'}
          </Secondary>
          <p className="text-center text-p-label font-medium text-p-quiet">or</p>
        </>
      )}
      <form onSubmit={unlock} className="space-y-4" noValidate>
        <div>
          <label htmlFor="m-unlock" className={label}>{t('pin.enter')}</label>
          <input id="m-unlock" type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} autoFocus={!canBio} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} className={`${field} text-center text-p-title tracking-[0.4em]`} />
        </div>
        <ErrorText>{error}</ErrorText>
        <Primary type="submit" data-lock="unlock">{t('pin.unlock')}</Primary>
      </form>
      <TextButton onClick={forgot} data-lock="forgot">{t('pin.forgot')}</TextButton>
    </AuthScreen>
  );
}
