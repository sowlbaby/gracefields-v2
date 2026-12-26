import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { safeNext } from '../../member/services';
import { addConsent } from '../../member/records';

const CONSENT_WORDS = { photos: 'photos in church media', directory: 'the member directory', sms: 'SMS', whatsapp: 'WhatsApp', email: 'email' };
import { t } from '../../member/i18n';
import { accountOf } from '../../member/accounts';
import { showPhone } from '../../member/signin';
import { getMember, setMember, useMember } from '../../member/session';
import { scopeName } from '../../settings/branches';
import { AuthScreen, Note, Primary, Secondary, TextButton, card } from '../../components/member/memberUi';

type Step = 0 | 1 | 2 | 3;
const STEPS = ['setup.privacy', 'setup.messages', 'setup.details', 'setup.notifications'] as const;

/**
 * L7. Privacy and consent > message choices > check my details > notifications. Under a minute, skip allowed.
 * Optional consent is never ticked for the person. SERVER: choices go to Communication consent with the date.
 */
export function SetupPage() {
  const navigate = useNavigate();
  const { session } = useMember();
  const [step, setStep] = useState<Step>(0);
  const returnTo = safeNext(useSearchParams()[0].get('next'));
  const [consent, setConsent] = useState({ photos: false, directory: false, sms: false, whatsapp: false, email: false });
  const [detailsNote, setDetailsNote] = useState('');
  const a = accountOf(session?.userId);
  if (!session || !a) return <Navigate to="/welcome" replace />;

  const done = () => {
    setMember({ setupDone: { ...getMember().setupDone, [a.userId]: true } });
    if (step > 0) {
      addConsent(a.userId, 'Agreed to the privacy notice');
      const yes = (Object.keys(consent) as (keyof typeof consent)[]).filter((k) => consent[k]);
      if (yes.length) addConsent(a.userId, `Said yes to: ${yes.map((k) => CONSENT_WORDS[k]).join(', ')}`);
    }
    navigate(returnTo ?? '/mobile/member', { replace: true });
  };
  const next = () => (step === 3 ? done() : setStep((step + 1) as Step));
  const box = (k: keyof typeof consent, text: string) => (
    <label className="flex min-h-[48px] items-center gap-3 text-[16px] text-[#1B2A4E]">
      <input type="checkbox" checked={consent[k]} onChange={(e) => setConsent({ ...consent, [k]: e.target.checked })} className="h-5 w-5 accent-[#2B4373]" data-consent={k} />
      {text}
    </label>
  );

  return (
    <AuthScreen title={t(STEPS[step])} testId={`setup-${step}`}>
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-bold text-[#5C636B]">{t('setup.title')} · {step + 1} of 4</p>
        <TextButton onClick={done} data-setup="skip">{t('setup.skip')}</TextButton>
      </div>
      <div className={`${card} space-y-1 p-4`}>
        {step === 0 && (
          <>
            <p className="pb-2 text-[16px] text-[#363F48]">{t('setup.privacyText')}</p>
            {box('photos', t('setup.photos'))}
            {box('directory', t('setup.directory'))}
          </>
        )}
        {step === 1 && (
          <>
            {box('sms', t('setup.sms'))}
            {box('whatsapp', t('setup.whatsapp'))}
            {box('email', t('setup.email'))}
          </>
        )}
        {step === 2 && (
          <>
            <dl className="space-y-2 pb-2 text-[16px]">
              {[['Name', a.fullName], ['Phone', showPhone(a.phone)], ['Branch', scopeName(a.branchId)], ...(a.membershipNo ? [['Membership number', a.membershipNo]] : [])].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-[#5C636B]">{k}</dt>
                  <dd className="text-right font-bold text-[#1B2A4E]">{v}</dd>
                </div>
              ))}
            </dl>
            {detailsNote ? <Note>{detailsNote}</Note> : <Secondary onClick={() => setDetailsNote(t('setup.detailsSent'))} data-setup="wrong">{t('setup.detailsWrong')}</Secondary>}
          </>
        )}
        {step === 3 && (
          <>
            <p className="pb-2 text-[16px] text-[#363F48]">{t('setup.notificationsText')}</p>
            <Secondary
              onClick={() => {
                if ('Notification' in window) Notification.requestPermission().catch(() => undefined);
                next();
              }}
            >
              {t('setup.turnOn')}
            </Secondary>
          </>
        )}
      </div>
      <Primary onClick={next} data-setup="next">{step === 3 ? t('setup.done') : step === 2 && !detailsNote ? t('setup.detailsRight') : t('setup.next')}</Primary>
    </AuthScreen>
  );
}
