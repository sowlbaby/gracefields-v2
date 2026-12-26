import { RefreshCw } from 'lucide-react';
import { applyUpdate, useUpdateReady } from '../../member/pwa';
import { t } from '../../member/i18n';

/** "New version ready": the app updates only when the person taps Refresh. */
export function UpdateBanner() {
  const ready = useUpdateReady();
  if (!ready) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[90] flex justify-center px-4 pt-[max(8px,env(safe-area-inset-top))]" data-update-banner>
      <div className="flex w-full max-w-[440px] items-center justify-between gap-3 rounded-[16px] bg-[#1B2A4E] px-4 py-2 text-[16px] text-white shadow-lg">
        <span className="font-bold">{t('session.newVersion')}</span>
        <button type="button" onClick={applyUpdate} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 font-bold text-[#1B2A4E]">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t('session.refresh')}
        </button>
      </div>
    </div>
  );
}
