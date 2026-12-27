import { useEffect, useState } from 'react';
import { BookOpen, Church, Printer, X } from 'lucide-react';
import { Button, ChoiceCard, focusLight, gutter } from '../components/pwa';
import { QrCodeSvg } from '../components/attendance/QrCodeSvg';
import { AkSession, time12 } from './core';
import { helloPath, qrToken, qrWindow } from './hello';
import { t } from './i18n';
import { CHURCH_NAME } from './sample';
import { useAkwaaba } from './store';

const hm = (d: Date) => time12(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);

/**
 * AK7: a full white screen with a large code for this service, its short link and "Scan to say hello".
 * The screen is kept awake while it shows. Posters print from the same page in A4 or A5.
 */
export function ShowQr({ onClose }: { onClose: () => void }) {
  const ak = useAkwaaba();
  const [picked, setPicked] = useState<AkSession | null>(ak.session ?? ak.open[0] ?? null);
  const [paper, setPaper] = useState<'A4' | 'A5'>('A4');
  const s = picked;

  useEffect(() => {
    // Keep the screen on while people scan. Brightness itself cannot be set by a web page.
    let lock: { release: () => Promise<void> } | undefined;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, []);

  if (!s)
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 text-center">
        <p className="text-p-lead font-semibold text-p-navy">{t('qr.noService')}</p>
        <div className="mt-6 w-full max-w-xs"><Button tone="white" onClick={onClose}>{t('reg.back')}</Button></div>
      </div>
    );

  const token = qrToken(s.id, ak.day);
  const url = `${location.origin}${location.pathname}#${helloPath(token)}`;
  const short = `${location.host}/#${helloPath(token)}`;
  const w = qrWindow(s, ak.day);
  const print = (size: 'A4' | 'A5') => {
    setPaper(size);
    window.setTimeout(() => window.print(), 50);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white" data-ak-qr={token}>
      <style>{`@media print { @page { size: ${paper}; margin: 0 } body * { visibility: hidden } [data-ak-poster], [data-ak-poster] * { visibility: visible } [data-ak-poster] { position: fixed; inset: 0; display: flex !important } }`}</style>
      <div className={`${gutter} flex min-h-dvh flex-col pb-8`} style={{ paddingTop: 'calc(12px + var(--p-safe-top))' }}>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} aria-label={t('reg.back')} className={`flex h-12 w-12 items-center justify-center rounded-full border border-p-line text-p-navy ${focusLight}`} data-ak-qr-close>
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center text-center">
          <p className="text-p-body font-semibold text-p-quiet">{CHURCH_NAME}</p>
          <h1 className="mt-1 text-p-hero font-bold text-p-navy">{t('qr.title')}</h1>
          <QrCodeSvg value={url} size={300} label={t('qr.title')} className="mt-6 h-auto w-full max-w-[300px]" />
          <p className="mt-4 break-all text-p-lead font-bold text-p-navy" data-ak-qr-link>{short}</p>
          <p className="mt-2 text-p-body text-p-text">{t('qr.for', { name: s.name, time: time12(s.start) })}</p>
          <p className="text-p-label font-medium text-p-quiet">{t('qr.valid', { from: hm(w.from), until: hm(w.until) })}</p>
          <p className="mt-3 text-p-label font-medium text-p-quiet">{t('qr.bright')}</p>
        </div>
        {ak.open.length > 1 && (
          <div className="mx-auto mt-6 w-full max-w-md space-y-3">
            {ak.open.map((x) => (
              <ChoiceCard key={x.id} name="ak-qr-session" value={x.id} icon={/bible/i.test(x.name) ? BookOpen : Church} title={x.name} detail={time12(x.start)} checked={x.id === s.id} onChange={() => setPicked(x)} data-ak-qr-session={x.id} />
            ))}
          </div>
        )}
        <div className="mx-auto mt-6 grid w-full max-w-md grid-cols-2 gap-3">
          <Button tone="white" icon={Printer} onClick={() => print('A4')} data-ak-print="A4">{t('qr.a4')}</Button>
          <Button tone="white" icon={Printer} onClick={() => print('A5')} data-ak-print="A5">{t('qr.a5')}</Button>
        </div>
      </div>

      {/* The poster: only shown when printing. */}
      <div data-ak-poster className="hidden flex-col items-center justify-center bg-white p-12 text-center">
        <p className="text-[28px] font-semibold text-p-navy">{CHURCH_NAME}</p>
        <p className="mt-2 text-[56px] font-bold leading-tight text-p-navy">{t('qr.title')}</p>
        <QrCodeSvg value={url} size={paper === 'A4' ? 460 : 320} label={t('qr.title')} className="mt-8" />
        <p className="mt-6 text-[26px] font-bold text-p-navy">{short}</p>
        <p className="mt-2 text-[20px] text-p-text">{t('qr.for', { name: s.name, time: time12(s.start) })}</p>
      </div>
    </div>
  );
}
