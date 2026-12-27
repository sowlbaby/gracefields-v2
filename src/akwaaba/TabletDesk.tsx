import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { BottomSheet, Button, TextField, focusDark, gutter } from '../components/pwa';
import { HelloForm } from './HelloForm';
import { t } from './i18n';
import { DESK_PIN } from './sample';

import { deskClock } from './desk';

export { DESK_IDLE, DESK_THANKS } from './desk';
export const DESK_KEY = 'gf_akwaaba_desk_v1';

/**
 * AK9: a shared tablet at the welcome desk. The visitor's own form in a large layout. It starts again after
 * saving or after 45 seconds without a touch, keeping nothing typed, and only a staff PIN leaves it.
 */
export function TabletDesk({ sessionId, onLeave }: { sessionId: string; onLeave: () => void }) {
  const [round, setRound] = useState(0);
  const [asking, setAsking] = useState(false);
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);
  const clock = useRef<ReturnType<typeof deskClock> | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    const c = deskClock(() => setRound((r) => r + 1));
    clock.current = c;
    c.start();
    const events = ['pointerdown', 'keydown', 'input', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, c.touch, { passive: true, capture: true }));
    return () => {
      c.stop();
      events.forEach((e) => window.removeEventListener(e, c.touch, { capture: true }));
    };
  }, [round]);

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
      <HelloForm key={round} sessionId={sessionId} via="desk" onSent={() => clock.current?.sent()} />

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
