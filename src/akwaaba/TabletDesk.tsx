import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { BottomSheet, Button, TextField, focusDark, gutter } from '../components/pwa';
import { HelloForm } from './HelloForm';
import { t } from './i18n';
import { DESK_PIN } from './sample';

export const DESK_KEY = 'gf_akwaaba_desk_v1';
/** Seconds without a touch before the desk clears. */
export const DESK_IDLE = 45;
/** Seconds the thank you stays before the next person. */
export const DESK_THANKS = 6;

/**
 * AK9: a shared tablet at the welcome desk. The visitor's own form in a large layout. It starts again after
 * saving or after 45 seconds without a touch, keeping nothing typed, and only a staff PIN leaves it.
 */
export function TabletDesk({ sessionId, onLeave }: { sessionId: string; onLeave: () => void }) {
  const [round, setRound] = useState(0);
  const [asking, setAsking] = useState(false);
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const thanking = useRef(false);

  const restart = () => setRound((r) => r + 1);
  const arm = (seconds: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(restart, seconds * 1000);
  };

  useEffect(() => {
    thanking.current = false;
    window.scrollTo(0, 0);
    arm(DESK_IDLE);
    // While the thank you shows, a touch does not hold the screen: it clears on time.
    const touch = () => !thanking.current && arm(DESK_IDLE);
    const events = ['pointerdown', 'keydown', 'input', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true, capture: true }));
    return () => {
      window.clearTimeout(timer.current);
      events.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
    };
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = () => {
    // SERVER: the PIN is checked against the lead's own PIN; three wrong tries lock the desk for a minute.
    if (pin !== DESK_PIN) return setWrong(true);
    try {
      sessionStorage.removeItem(DESK_KEY);
    } catch {
      /* nothing to clear */
    }
    onLeave();
  };

  return (
    <div className="min-h-dvh bg-p-page text-[1.08rem]" data-ak-desk={round}>
      <header className={`sticky top-0 z-30 flex min-h-16 items-center gap-3 bg-p-navy py-3 text-p-on-navy ${gutter}`}>
        <h1 className="min-w-0 flex-1 truncate text-p-title font-bold text-p-on-navy">{t('desk.welcome')}</h1>
        <button type="button" onClick={() => { setAsking(true); setPin(''); setWrong(false); }} className={`flex min-h-12 items-center gap-2 rounded-full bg-p-blue px-4 text-p-label font-bold ${focusDark}`} data-ak-desk-staff>
          <Lock className="h-4 w-4" aria-hidden="true" />{t('desk.leave')}
        </button>
      </header>
      {/* A new key throws the form away with everything typed in it. */}
      <HelloForm key={round} sessionId={sessionId} via="desk" onSent={() => { thanking.current = true; arm(DESK_THANKS); }} />

      <BottomSheet open={asking} title={t('desk.pinTitle')} onClose={() => setAsking(false)}>
        <div className="space-y-3 pb-2" data-ak-desk-pin>
          <TextField label={t('desk.pinLabel')} type="password" inputMode="numeric" autoComplete="off" value={pin} error={wrong ? t('desk.pinWrong') : undefined}
            onChange={(e) => { setPin(e.target.value.replace(/\D/g, '').slice(0, 6)); setWrong(false); }} autoFocus data-ak-desk-pin-input="" />
          <Button onClick={leave} data-ak-desk-pin-ok>{t('desk.pinOk')}</Button>
        </div>
      </BottomSheet>
    </div>
  );
}
