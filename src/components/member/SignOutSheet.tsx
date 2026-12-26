import { useNavigate } from 'react-router-dom';
import { t } from '../../member/i18n';
import { endSession, getMember } from '../../member/session';
import { forgetQueue, waitingFor } from '../../member/checkinStore';
import { Primary, Secondary } from './memberUi';

/** Sign out clears what the app saved on this phone, after a warning. */
export function SignOutSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const waiting = waitingFor(getMember().session?.userId ?? '').length;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#1B2A4E]/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="m-signout-title" data-signout-sheet>
      <div className="w-full max-w-[420px] space-y-3 rounded-[16px] border border-[#DDE0E6] bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        <h2 id="m-signout-title" className="text-[20px] font-bold text-[#1B2A4E]">{t('me.signOutTitle')}</h2>
        <p className="text-[16px] text-[#5C636B]">{t('me.signOutText')}</p>
        {waiting > 0 && (
          <p role="alert" className="rounded-[12px] bg-[#FFF4E5] px-4 py-3 text-[16px] font-semibold text-[#8A4B00]" data-signout-waiting>
            {waiting === 1 ? '1 check in is' : `${waiting} check ins are`} still waiting to send and will be lost.
          </p>
        )}
        <Primary
          autoFocus
          onClick={async () => {
            forgetQueue();
            await endSession();
            navigate('/welcome', { replace: true });
          }}
          data-signout="confirm"
        >
          {t('me.signOutConfirm')}
        </Primary>
        <Secondary onClick={onClose}>{t('me.cancel')}</Secondary>
      </div>
    </div>
  );
}
