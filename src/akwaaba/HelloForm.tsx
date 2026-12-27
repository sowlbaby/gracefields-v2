import { useEffect, useRef, useState } from 'react';
import { EyeOff, Users, UserRound } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSettingValue } from '../settings/useProcessRules';
import { currentConsent } from '../settings/system';
import { ActionBar, Button, ChoiceCard, SuccessScreen, TextField, focusLight, gutter } from '../components/pwa';
import { CHANNELS, Channel, DraftField, Page, QUICK_AREA_COUNT, SOURCES, newKey } from './core';
import { HELLO_REPLY, INBOX_EVENT, INBOX_KEY, HelloDraft, emptyHello, helloErrors, looksHuman, toSubmission, underLimit } from './hello';
import { AkKey, t } from './i18n';
import { PRAYER_CHOICES } from './prayer';
import { Chip, FieldError, Question, YesNo } from './Register';

const DRAFT_KEY = 'gf_hello_draft_v1';
const SENT_KEY = 'gf_hello_sent_v1';
const TITLE: Record<Page, AkKey> = { 1: 'reg.p1.title', 2: 'reg.p2.title', 3: 'reg.p3.title' };
const AGES: { id: HelloDraft['ageGroup']; label: AkKey }[] = [{ id: 'adult', label: 'hello.ageAdult' }, { id: 'youth', label: 'hello.ageYouth' }, { id: 'child', label: 'hello.ageChild' }];
const WHO_ICON = { pastors: UserRound, team: Users, anonymous: EyeOff };
const WHO: Record<string, [AkKey, AkKey]> = { pastors: ['prayer.pastors', 'prayer.pastorsLine'], team: ['prayer.team', 'prayer.teamLine'], anonymous: ['prayer.anonymous', 'prayer.anonymousLine'] };

const read = <T,>(store: Storage | undefined, key: string, fallback: T): T => {
  try {
    const raw = store?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (store: Storage | undefined, key: string, v: unknown) => {
  try {
    store?.setItem(key, JSON.stringify(v));
  } catch {
    /* kept in memory only */
  }
};
const session = () => (typeof sessionStorage === 'undefined' ? undefined : sessionStorage);
const local = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

/**
 * AK8: the visitor's own 3 pages, on their phone or the tablet desk. No member search, nothing about who
 * is already known, and the same thank you whatever happens. `desk` keeps nothing between people.
 */
export function HelloForm({ sessionId, via, onSent }: { sessionId: string; via: 'qr' | 'desk'; onSent?: () => void }) {
  const desk = via === 'desk';
  const [d, setD] = useState<HelloDraft>(() => (desk ? emptyHello() : read(session(), DRAFT_KEY, emptyHello())));
  const [shown, setShown] = useState<Partial<Record<DraftField, AkKey>>>({});
  const [done, setDone] = useState(false);
  const [trap, setTrap] = useState('');
  const started = useRef(Date.now());
  const set = (p: Partial<HelloDraft>) => {
    setD((x) => ({ ...x, ...p }));
    setShown({});
  };
  useEffect(() => {
    if (!desk && !done) write(session(), DRAFT_KEY, d);
  }, [d, desk, done]);

  if (done)
    return (
      <SuccessScreen title={t(HELLO_REPLY)} detail={t('hello.thanksLine')} still={desk} />
    );

  const go = (page: Page) => setD((x) => ({ ...x, page }));
  const next = () => {
    const e = helloErrors(d, d.page);
    if (Object.keys(e).length) return setShown(e);
    if (d.page < 3) return go((d.page + 1) as Page);
    const now = Date.now();
    const sent = read<number[]>(local(), SENT_KEY, []);
    // Robots and floods get the same thank you and nothing is kept.
    if (looksHuman({ trap, startedAt: started.current, now }) && (desk || underLimit(sent, now))) {
      const f = toSubmission(d, { key: newKey(new Date(now)), at: new Date(now).toISOString(), sessionId, via });
      write(local(), INBOX_KEY, [...read<unknown[]>(local(), INBOX_KEY, []), f]);
      if (!desk) write(local(), SENT_KEY, [...sent.filter((x) => now - x < 600_000), now]);
      window.dispatchEvent(new Event(INBOX_EVENT));
    }
    try {
      session()?.removeItem(DRAFT_KEY);
    } catch {
      /* nothing to clear */
    }
    setD(emptyHello());
    setDone(true);
    onSent?.();
  };
  const err = (f: DraftField) => (shown[f] ? t(shown[f]!) : undefined);

  return (
    <div className="min-h-dvh bg-p-page" data-hello={via} data-hello-page={d.page}>
      <div className={`${gutter} pb-40 pt-6`}>
        <div className={`mx-auto space-y-6 ${desk ? 'max-w-2xl' : 'max-w-xl'}`}>
          <div className="space-y-3">
            <div className="flex gap-1.5" role="img" aria-label={t('reg.progress', { page: d.page })}>
              {[1, 2, 3].map((i) => <span key={i} className={`h-2 flex-1 rounded-full ${i <= d.page ? 'bg-p-navy' : 'bg-p-line'}`} />)}
            </div>
            {d.page === 1 && <p className="text-p-body text-p-quiet">{t('hello.lead')}</p>}
            <h2 className="text-p-hero font-bold text-p-navy">{t(TITLE[d.page])}</h2>
          </div>

          {/* Only robots fill this in. Hidden from people and screen readers. */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} className="absolute -left-[9999px] h-px w-px opacity-0" />

          {d.page === 1 && <NumberStep d={d} set={set} err={err} />}
          {d.page === 2 && <NameStep d={d} set={set} err={err} />}
          {d.page === 3 && <LastStep d={d} set={set} err={err} />}
        </div>
      </div>
      <ActionBar>
        <div className="flex gap-3">
          {d.page > 1 && <div className="w-1/3"><Button tone="white" onClick={() => go((d.page - 1) as Page)} data-hello-back>{t('reg.back')}</Button></div>}
          <div className="flex-1"><Button onClick={next} data-hello-next>{d.page < 3 ? t('reg.next') : t('hello.send')}</Button></div>
        </div>
      </ActionBar>
    </div>
  );
}

type StepProps = { d: HelloDraft; set: (p: Partial<HelloDraft>) => void; err: (f: DraftField) => string | undefined };

function NumberStep({ d, set, err }: StepProps) {
  const { state } = useSettings();
  const [why, setWhy] = useState(false);
  const consent = currentConsent(state);
  return (
    <div className="space-y-4">
      {d.noPhone ? (
        <>
          <p className="rounded-p-card border border-p-line bg-p-card p-4 text-p-body text-p-text">{t('hello.p1.noPhoneNote')}</p>
          <Button tone="ghost" onClick={() => set({ noPhone: false })}>{t('hello.p1.hasPhone')}</Button>
        </>
      ) : (
        <>
          <TextField label={t('reg.p1.label')} hint={t('reg.p1.hint')} error={err('phone')} value={d.phone} onChange={(e) => set({ phone: e.target.value })}
            inputMode="tel" type="tel" autoComplete="tel" className="[&_input]:text-p-title [&_input]:font-bold [&_input]:tracking-wide" data-hello-phone="" />
          <Button tone="ghost" onClick={() => set({ noPhone: true, phone: '' })} data-hello-no-phone>{t('hello.p1.noPhone')}</Button>
        </>
      )}
      <div data-hello-privacy>
        <p className="text-p-label font-medium text-p-quiet">{t('hello.privacy')}</p>
        <button type="button" aria-expanded={why} onClick={() => setWhy(!why)} className={`min-h-12 text-p-label font-bold text-p-navy underline underline-offset-4 ${focusLight}`}>{t('hello.privacyLink')}</button>
      </div>
      {why && consent?.text && <p className="rounded-p-card border border-p-line bg-p-card p-4 text-p-label text-p-text">{consent.text}</p>}
    </div>
  );
}

function NameStep({ d, set, err }: StepProps) {
  const localities = useSettingValue<string[]>('lists.localities') ?? [];
  const [other, setOther] = useState(!!d.area && !localities.includes(d.area));
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <TextField label={t('reg.p2.first')} value={d.first} error={err('first')} onChange={(e) => set({ first: e.target.value })} autoComplete="given-name" autoCapitalize="words" data-hello-first="" />
        <TextField label={t('reg.p2.last')} value={d.last} onChange={(e) => set({ last: e.target.value })} autoComplete="family-name" autoCapitalize="words" data-hello-last="" />
      </div>
      {!d.noPhone && (
        <label className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-p-card border border-p-line bg-p-card px-4 ${focusLight}`}>
          <span className="flex-1 text-p-body font-semibold text-p-navy">{t('reg.p2.whatsappSame')}</span>
          <input type="checkbox" checked={d.whatsappSame} onChange={(e) => set({ whatsappSame: e.target.checked })} className="h-6 w-6 shrink-0 accent-p-navy" />
        </label>
      )}
      {!d.noPhone && !d.whatsappSame && <TextField label={t('reg.p2.whatsapp')} hint={t('reg.p1.hint')} value={d.whatsapp} error={err('whatsapp')} onChange={(e) => set({ whatsapp: e.target.value })} inputMode="tel" type="tel" autoComplete="off" />}
      <div>
        <Question>{t('reg.p2.area')}</Question>
        <p className="-mt-1 mb-3 text-p-label font-medium text-p-quiet">{t('reg.p2.areaHint')}</p>
        <div className="flex flex-wrap gap-2">
          {localities.slice(0, QUICK_AREA_COUNT).map((a) => <Chip key={a} on={d.area === a && !other} onClick={() => { setOther(false); set({ area: d.area === a ? '' : a }); }} data-hello-area={a}>{a}</Chip>)}
          <Chip on={other} onClick={() => { setOther(!other); set({ area: '' }); }} data-hello-area="other">{t('reg.p2.areaOther')}</Chip>
        </div>
        {other && <TextField className="mt-3" label={t('reg.p2.areaOtherField')} value={d.area} onChange={(e) => set({ area: e.target.value })} autoComplete="off" />}
      </div>
      <div>
        <Question>{t('reg.p2.age')}</Question>
        <div className="flex flex-wrap gap-2">
          {AGES.map((g) => <Chip key={g.id} on={d.ageGroup === g.id} onClick={() => set({ ageGroup: g.id })} data-hello-age={g.id}>{t(g.label)}</Chip>)}
        </div>
        <FieldError text={err('age')} />
        {d.ageGroup === 'youth' && (
          <div className="mt-4 space-y-4 rounded-p-card border border-p-line bg-p-card p-4">
            <p className="text-p-label font-medium text-p-quiet">{t('hello.youthNote')}</p>
            <TextField label={t('reg.p2.guardianName')} value={d.guardianName} onChange={(e) => set({ guardianName: e.target.value })} autoComplete="off" autoCapitalize="words" />
            <TextField label={t('reg.p2.guardianPhone')} hint={t('reg.p1.hint')} value={d.guardianPhone} error={err('guardian')} onChange={(e) => set({ guardianPhone: e.target.value })} inputMode="tel" type="tel" autoComplete="off" />
          </div>
        )}
      </div>
    </div>
  );
}

function LastStep({ d, set, err }: StepProps) {
  const toggle = (c: Channel) => set({ channels: d.channels.includes(c) ? d.channels.filter((x) => x !== c) : [...d.channels, c] });
  return (
    <div className="space-y-7">
      <div>
        <Question>{t('reg.p3.heard')}</Question>
        <div className="flex flex-wrap gap-2">
          {SOURCES.map((src) => <Chip key={src} on={d.source === src} onClick={() => set({ source: d.source === src ? '' : src })} data-hello-source={src}>{src}</Chip>)}
        </div>
        {d.source === 'Friend or family' && <TextField className="mt-4" label={t('reg.p3.invited')} value={d.invitedBy} onChange={(e) => set({ invitedBy: e.target.value })} autoComplete="off" />}
        {d.source === 'Event' && <TextField className="mt-4" label={t('reg.p3.event')} value={d.event} onChange={(e) => set({ event: e.target.value })} autoComplete="off" />}
      </div>
      {!d.noPhone && (
        <div>
          <Question>{t('hello.contact')}</Question>
          <YesNo name="contact" value={d.contact} onChange={(v) => set({ contact: v, channels: v === 'no' ? [] : d.channels })} error={err('contact')} />
          {d.contact === 'yes' && d.ageGroup === 'adult' && (
            <div className="mt-4 flex flex-wrap gap-2">
              {CHANNELS.map((c) => <Chip key={c.id} on={d.channels.includes(c.id)} onClick={() => toggle(c.id)} data-hello-channel={c.id}>{c.label}</Chip>)}
            </div>
          )}
        </div>
      )}
      <div>
        <Question>{t('hello.prayerYes')}</Question>
        <YesNo name="prayer" value={d.prayer ? 'yes' : 'no'} onChange={(v) => set({ prayer: v === 'yes' })} />
        {d.prayer && (
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="hello-prayer" className="mb-2 block text-p-body font-bold text-p-navy">{t('hello.prayerLabel')}</label>
              <textarea id="hello-prayer" rows={4} maxLength={500} value={d.prayerText} onChange={(e) => set({ prayerText: e.target.value })}
                className={`w-full rounded-p-ctl border border-p-field bg-p-card p-4 text-p-body text-p-text ${focusLight}`} data-hello-prayer />
            </div>
            {d.prayerText.trim() && (
              <div className="space-y-3">
                <Question>{t('prayer.who')}</Question>
                {PRAYER_CHOICES.map((c) => <ChoiceCard key={c} icon={WHO_ICON[c]} name="hello-who" value={c} title={t(WHO[c][0])} detail={t(WHO[c][1])} checked={d.prayerPrivacy === c} onChange={() => set({ prayerPrivacy: c })} />)}
              </div>
            )}
            <label className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-p-card border border-p-line bg-p-card px-4 py-3 ${focusLight}`}>
              <input type="checkbox" checked={d.seePastor} onChange={(e) => set({ seePastor: e.target.checked })} className="h-6 w-6 shrink-0 accent-p-navy" data-hello-see-pastor />
              <span className="flex-1 text-p-body font-semibold text-p-navy">{t('prayer.seePastor')}</span>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
