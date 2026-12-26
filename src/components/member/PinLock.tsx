import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { t } from '../../member/i18n';
import { accountOf } from '../../member/accounts';
import { PIN_ATTEMPTS, checkPin } from '../../member/signin';
import { endSession, getMember, setMember, touch } from '../../member/session';
import { AuthScreen, ErrorText, Primary, TextButton, field, label } from './memberUi';

/** L6. After 5 minutes away the app asks for the PIN before showing anything. */
export function PinLock({ userId, onUnlock }: { userId: string; onUnlock: () => void }) {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const a = accountOf(userId);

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
      <form onSubmit={unlock} className="space-y-4" noValidate>
        <div>
          <label htmlFor="m-unlock" className={label}>{t('pin.enter')}</label>
          <input id="m-unlock" type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} className={`${field} text-center text-p-title tracking-[0.4em]`} />
        </div>
        <ErrorText>{error}</ErrorText>
        <Primary type="submit" data-lock="unlock">{t('pin.unlock')}</Primary>
      </form>
      <TextButton onClick={forgot} data-lock="forgot">{t('pin.forgot')}</TextButton>
    </AuthScreen>
  );
}
