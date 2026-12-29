import { useNavigate } from 'react-router-dom';
import { t } from '../../member/i18n';
import { endSession, getMember } from '../../member/session';
import { forgetQueue, waitingFor } from '../../member/checkinStore';
import { forgetDrafts, getDrafts } from '../../ledger/drafts';
import { Primary, Secondary } from './memberUi';
import { BottomSheet } from '../pwa';

/** Sign out clears what the app saved on this phone, after a warning. */
export function SignOutSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const waiting = waitingFor(getMember().session?.userId ?? '').length;
  const unsent = getDrafts().length;
  return (
    <BottomSheet open title={t('me.signOutTitle')} onClose={onClose}>
      <div className="space-y-3" data-signout-sheet>
        <p className="text-p-body text-p-text">{t('me.signOutText')}</p>
        {waiting > 0 && (
          <p role="alert" className="rounded-p-ctl bg-p-wait-soft px-4 py-3 text-p-body font-semibold text-p-wait" data-signout-waiting>
            {waiting === 1 ? '1 check in is' : `${waiting} check ins are`} still waiting to send and will be lost.
          </p>
        )}
        {unsent > 0 && (
          <p role="alert" className="rounded-p-ctl bg-p-wait-soft px-4 py-3 text-p-body font-semibold text-p-wait" data-signout-drafts>
            {unsent === 1 ? '1 payment you logged has' : `${unsent} payments you logged have`} not been sent yet and will be removed from this phone.
          </p>
        )}
        <Primary
          autoFocus
          onClick={async () => {
            forgetQueue();
            forgetDrafts();
            await endSession();
            navigate('/welcome', { replace: true });
          }}
          data-signout="confirm"
        >
          {t('me.signOutConfirm')}
        </Primary>
        <Secondary onClick={onClose}>{t('me.cancel')}</Secondary>
      </div>
    </BottomSheet>
  );
}
