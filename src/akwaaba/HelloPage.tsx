import { useParams } from 'react-router-dom';
import { EmptyState, InnerHeader, Sheet } from '../components/pwa';
import { HelloForm } from './HelloForm';
import { qrSession } from './hello';
import { t } from './i18n';
import { CHURCH_NAME, sampleSessions } from './sample';

/** AK8: opens from the service's QR code. No sign in and nothing to install. */
export function HelloPage() {
  const { token = '' } = useParams();
  const s = qrSession(token, sampleSessions());
  return (
    <div className="min-h-dvh bg-p-page" data-hello-page-root={s ? 'open' : 'closed'}>
      <InnerHeader title={CHURCH_NAME} />
      {s ? (
        <HelloForm sessionId={s.id} via="qr" />
      ) : (
        <Sheet overlap={false}>
          <EmptyState art="usher" title={t('hello.closed')} detail={t('hello.closedLine')} />
        </Sheet>
      )}
    </div>
  );
}
