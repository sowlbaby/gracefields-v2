import { useState } from 'react';
import { EyeOff, ShieldAlert, Users, UserRound } from 'lucide-react';
import { ActionBar, Button, ChoiceCard, SuccessScreen, focusLight, gutter } from '../components/pwa';
import { t } from './i18n';
import { Handover, PRAYER_CHOICES, PrayerChoice } from './prayer';
import { FieldError, Question } from './Register';

const ICON = { pastors: UserRound, team: Users, anonymous: EyeOff };
const LABEL: Record<PrayerChoice, { title: 'prayer.pastors' | 'prayer.team' | 'prayer.anonymous'; line: 'prayer.pastorsLine' | 'prayer.teamLine' | 'prayer.anonymousLine' }> = {
  pastors: { title: 'prayer.pastors', line: 'prayer.pastorsLine' },
  team: { title: 'prayer.team', line: 'prayer.teamLine' },
  anonymous: { title: 'prayer.anonymous', line: 'prayer.anonymousLine' },
};

/**
 * AK6: the usher passes the phone. A plain screen with no app around it: the visitor writes, chooses who
 * may read it and sends. The words live only in this screen and are gone when the phone comes back.
 */
export function PrayerHandover({ onSend, onCancel }: { onSend: (h: Handover) => void; onCancel: () => void }) {
  const [h, setH] = useState<Handover>({ text: '', privacy: 'pastors', seePastor: false });
  const [back, setBack] = useState<null | { pastor: boolean }>(null);
  const [error, setError] = useState(false);

  if (back)
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto" data-ak-prayer="back">
        <SuccessScreen still title={t('prayer.backTitle')} detail={[t('prayer.backLine'), back.pastor ? t('prayer.backPastor') : ''].filter(Boolean).join(' ')}
          action={<Button onClick={onCancel} data-ak-prayer-back>{t('prayer.gotIt')}</Button>} />
      </div>
    );

  const send = () => {
    if (!h.text.trim() && !h.seePastor) return setError(true);
    onSend(h);
    setH({ text: '', privacy: 'pastors', seePastor: false });
    setBack({ pastor: h.seePastor });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-p-page" data-ak-prayer="write">
      <div className={`${gutter} pb-44 pt-8`}>
        <div className="mx-auto max-w-xl space-y-6">
          <div className="space-y-2">
            <h2 className="text-p-hero font-bold text-p-navy">{t('prayer.title')}</h2>
            <p className="text-p-body text-p-quiet">{t('prayer.lead')}</p>
          </div>
          <div>
            <label htmlFor="ak-prayer-text" className="mb-2 block text-p-body font-bold text-p-navy">{t('prayer.label')}</label>
            <textarea id="ak-prayer-text" rows={5} maxLength={500} value={h.text} autoFocus autoComplete="off" spellCheck
              onChange={(e) => { setH({ ...h, text: e.target.value }); setError(false); }}
              className={`w-full rounded-p-ctl border border-p-field bg-p-card p-4 text-p-body text-p-text ${focusLight}`} data-ak-prayer-text />
            <FieldError text={error ? t('prayer.empty') : undefined} />
          </div>
          <div>
            <Question>{t('prayer.who')}</Question>
            <div className="space-y-3">
              {PRAYER_CHOICES.map((c) => (
                <ChoiceCard key={c} icon={ICON[c]} name="ak-prayer-who" value={c} title={t(LABEL[c].title)} detail={t(LABEL[c].line)} checked={h.privacy === c} onChange={() => setH({ ...h, privacy: c })} data-ak-prayer-who={c} />
              ))}
            </div>
          </div>
          <label className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-p-card border border-p-line bg-p-card px-4 py-3 ${focusLight}`}>
            <input type="checkbox" checked={h.seePastor} onChange={(e) => { setH({ ...h, seePastor: e.target.checked }); setError(false); }} className="h-6 w-6 shrink-0 accent-p-navy" data-ak-see-pastor />
            <span className="flex-1 text-p-body font-semibold text-p-navy">{t('prayer.seePastor')}</span>
          </label>
          <a href="#/care/worried" className={`flex min-h-12 items-center gap-2 text-p-body font-bold text-p-navy underline underline-offset-4 ${focusLight}`} data-ak-worried>
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />{t('prayer.worried')}
          </a>
        </div>
      </div>
      <ActionBar>
        <div className="space-y-2">
          <Button onClick={send} data-ak-prayer-send>{t('prayer.send')}</Button>
          <Button tone="ghost" onClick={onCancel} data-ak-prayer-cancel>{t('prayer.cancel')}</Button>
        </div>
      </ActionBar>
    </div>
  );
}
