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
    <AuthScreen testId="welcome">
      <h1 className="text-[28px] font-bold leading-tight text-[#1B2A4E]">Welcome</h1>
      <p className="text-[16px] text-[#5C636B]">{t('welcome.tagline')}</p>
      <div className="space-y-3 pt-2">
        <Primary onClick={() => navigate(`/welcome/sign-in${carry}`)} data-welcome="phone">
          <Phone className="h-5 w-5" aria-hidden="true" />
          {t('welcome.continue')}
        </Primary>
        <Secondary onClick={() => navigate(`/welcome/new${carry}`)} data-welcome="new">{t('welcome.new')}</Secondary>
        <Secondary onClick={() => setSheet(sheet === 'help' ? null : 'help')} aria-expanded={sheet === 'help'}>{t('welcome.help')}</Secondary>
      </div>
      {sheet === 'help' && <p className={`${card} p-4 text-[16px] text-[#1B2A4E]`}>{t('welcome.helpText')}</p>}

      <button type="button" onClick={() => navigate('/help-now')} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#B42318] bg-white px-5 text-[16px] font-bold text-[#B42318]" data-welcome="help-now">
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
        <section className={`${card} space-y-2 p-4 text-[16px] text-[#363F48]`} aria-label={t('welcome.privacy')}>
          <p>Gracefields Chapel keeps your record so we can care for you, plan services and keep children safe.</p>
          <p>Prayer requests, giving and care are private. Only the people you choose, or who must, can see them.</p>
          <p>You can ask for a copy of your data, a correction, or to close your account at any time.</p>
        </section>
      )}
      {sheet === 'times' && (
        <ul className={`${card} divide-y divide-[#E3E7EE]`} aria-label={t('welcome.times')} data-service-times>
          {TIMES.map((s) => (
            <li key={s.id} className="px-4 py-3">
              <p className="text-[16px] font-bold text-[#1B2A4E]">{s.name}</p>
              <p className="text-[15px] text-[#5C636B]">{recurrenceLabel(s)} · {s.venue}</p>
            </li>
          ))}
        </ul>
      )}
    </AuthScreen>
  );
}
