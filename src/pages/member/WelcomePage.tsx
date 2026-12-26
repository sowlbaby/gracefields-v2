import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { safeNext } from '../../member/services';
import { CalendarClock, FileLock2, LifeBuoy, Phone } from 'lucide-react';
import { t } from '../../member/i18n';
import { useMember } from '../../member/session';
import { useAuthRole } from '../../context/AuthRoleContext';
import { SERVICE_TYPES, recurrenceLabel } from '../../data/servicesData';
import { AuthScreen, Primary, Secondary, TextButton, card } from '../../components/member/memberUi';

/** Weekly services members can come to at the main branch, for the Welcome screen. */
const TIMES = SERVICE_TYPES.filter((s) => s.category === 'Worship service' && s.recurrence.kind === 'weekly' && (s.branches.includes('Ahodwo (Main)') || s.branches.includes('Church wide')));

/** L1. The first screen: no sign in needed for help, privacy or service times. */
export function WelcomePage() {
  const navigate = useNavigate();
  const { roleId } = useAuthRole();
  const { session } = useMember();
  const [sheet, setSheet] = useState<'privacy' | 'times' | 'help' | null>(null);
  const next = safeNext(useSearchParams()[0].get('next'));
  const carry = next ? `?next=${encodeURIComponent(next)}` : '';
  if (roleId === 'member' && session) return <Navigate to={next ?? '/mobile/member'} replace />;

  return (
    <AuthScreen testId="welcome" title="Welcome" intro={t('welcome.tagline')} art="welcome">
      <div className="space-y-3">
        <Primary onClick={() => navigate(`/welcome/sign-in${carry}`)} data-welcome="phone">
          <Phone className="h-5 w-5" aria-hidden="true" />
          {t('welcome.continue')}
        </Primary>
        <Secondary onClick={() => navigate(`/welcome/new${carry}`)} data-welcome="new">{t('welcome.new')}</Secondary>
        <Secondary onClick={() => setSheet(sheet === 'help' ? null : 'help')} aria-expanded={sheet === 'help'}>{t('welcome.help')}</Secondary>
      </div>
      {sheet === 'help' && <p className={`${card} p-4 text-p-body text-p-navy`}>{t('welcome.helpText')}</p>}

      <button type="button" onClick={() => navigate('/help-now')} className="p-press flex min-h-13 w-full items-center justify-center gap-2 rounded-p-ctl border-2 border-p-stop bg-p-card px-5 text-p-body font-bold text-p-stop focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-welcome="help-now">
        <LifeBuoy className="h-5 w-5" aria-hidden="true" />
        {t('welcome.helpNow')}
      </button>

      <div className="flex flex-wrap justify-center gap-x-4 pt-2">
        <TextButton onClick={() => setSheet(sheet === 'privacy' ? null : 'privacy')} aria-expanded={sheet === 'privacy'}>
          <FileLock2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {t('welcome.privacy')}
        </TextButton>
        <TextButton onClick={() => setSheet(sheet === 'times' ? null : 'times')} aria-expanded={sheet === 'times'} data-welcome="times">
          <CalendarClock className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {t('welcome.times')}
        </TextButton>
      </div>

      {sheet === 'privacy' && (
        <section className={`${card} space-y-2 p-4 text-p-body text-p-text`} aria-label={t('welcome.privacy')}>
          <p>Gracefields Chapel keeps your record so we can care for you, plan services and keep children safe.</p>
          <p>Prayer requests, giving and care are private. Only the people you choose, or who must, can see them.</p>
          <p>You can ask for a copy of your data, a correction, or to close your account at any time.</p>
        </section>
      )}
      {sheet === 'times' && (
        <ul className={`${card} divide-y divide-p-line`} aria-label={t('welcome.times')} data-service-times>
          {TIMES.map((s) => (
            <li key={s.id} className="px-4 py-3">
              <p className="text-p-body font-bold text-p-navy">{s.name}</p>
              <p className="text-p-body text-p-quiet">{recurrenceLabel(s)} · {s.venue}</p>
            </li>
          ))}
        </ul>
      )}
    </AuthScreen>
  );
}
