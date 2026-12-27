import { ReactNode, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search, UserPlus, Users } from 'lucide-react';
import { useSettingValue } from '../settings/useProcessRules';
import { ActionBar, BottomSheet, Button, InnerHeader, PersonRow, StatusPill, SuccessScreen, TextField, focusLight, gutter } from '../components/pwa';
import {
  AGE_GROUPS, CHANNELS, Channel, Draft, DraftField, Known, Page, QUICK_AREA_COUNT, SOURCES, clearDraft, draftHasContent, emptyDraft, familyDraft,
  firstInvalidPage, loadDraft, localPhone, matchPhone, pageErrors, phoneComplete, resultLines, saveDraft, time12,
} from './core';
import { AkKey, t } from './i18n';
import { INVITERS } from './sample';
import { Outcome, useAkwaaba } from './store';

/* ---------------- Small controls, in the PWA look ---------------- */

/** A round chip; selected chips are navy. 48px tall so a thumb finds it. */
function Chip({ on, onClick, children, ...data }: { on: boolean; onClick: () => void; children: ReactNode; [k: `data-${string}`]: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} {...data} className={`p-press min-h-12 rounded-full px-4 text-p-body font-semibold ${on ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'} ${focusLight}`}>
      {children}
    </button>
  );
}

/** Two large answers side by side. `value` empty means nothing chosen yet. */
function YesNo({ name, value, onChange, error }: { name: string; value: 'yes' | 'no' | ''; onChange: (v: 'yes' | 'no') => void; error?: string }) {
  return (
    <div>
      <div role="radiogroup" aria-label={name} aria-invalid={!!error || undefined} className="grid grid-cols-2 gap-3">
        {(['yes', 'no'] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} data-answer={`${name}:${v}`}
            className={`p-press min-h-13 rounded-p-ctl border-2 text-p-body font-bold ${value === v ? 'border-p-navy bg-p-navy text-p-on-navy' : error ? 'border-p-stop bg-p-card text-p-navy' : 'border-p-line bg-p-card text-p-navy'} ${focusLight}`}>
            {t(v === 'yes' ? 'reg.p3.yes' : 'reg.p3.no')}
          </button>
        ))}
      </div>
      <FieldError text={error} />
    </div>
  );
}

function FieldError({ text }: { text?: string }) {
  return text ? <p role="alert" className="mt-1.5 text-p-label font-medium text-p-stop">{text}</p> : null;
}

function Question({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 text-p-body font-bold text-p-navy">{children}</h3>;
}

/* ---------------- AK3 Register ---------------- */

const PAGE_TITLE: Record<Page, AkKey> = { 1: 'reg.p1.title', 2: 'reg.p2.title', 3: 'reg.p3.title' };

/**
 * Register a visitor in 3 short pages: number, name, last thing. The bottom bar is hidden and the one
 * button sits at the bottom. What is typed is kept on the phone until it is saved.
 */
export function Register({ onExit, onDesk, onChangeService }: { onExit: () => void; onDesk: () => void; onChangeService: () => void }) {
  const ak = useAkwaaba();
  const [draft, setDraft] = useState<Draft>(() => loadDraft() ?? emptyDraft());
  const [restored] = useState(() => draftHasContent(draft));
  const [shown, setShown] = useState<Partial<Record<DraftField, AkKey>>>({});
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [asked, setAsked] = useState('');
  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setShown({});
  };
  useEffect(() => {
    if (!outcome) saveDraft(draft);
  }, [draft, outcome]);

  const matches = useMemo(() => (draft.noPhone || draft.parentKey ? [] : matchPhone(draft.phone, ak.known)), [draft.phone, draft.noPhone, draft.parentKey, ak.known]);
  const complete = !draft.noPhone && phoneComplete(draft.phone);
  const matchOpen = draft.page === 1 && complete && matches.length > 0 && asked !== localPhone(draft.phone);

  if (outcome)
    return (
      <Result
        outcome={outcome}
        onAnother={() => { clearDraft(); setDraft(emptyDraft()); setOutcome(null); setAsked(''); }}
        onFamily={() => {
          const r = outcome.record;
          setDraft({ ...familyDraft({ phone: r.phone, noPhone: r.noPhone, area: r.area, source: r.source, invitedBy: r.invitedBy }, r.parentKey ?? r.key), last: r.last });
          setOutcome(null);
        }}
        onDone={() => { clearDraft(); onExit(); }}
      />
    );

  const go = (page: Page) => setDraft((d) => ({ ...d, page }));
  const next = () => {
    const e = pageErrors(draft, draft.page);
    if (Object.keys(e).length) return setShown(e);
    if (draft.page < 3) return go((draft.page + 1) as Page);
    const bad = firstInvalidPage(draft);
    if (bad) {
      go(bad);
      return setShown(pageErrors(draft, bad));
    }
    setOutcome(ak.save(draft));
    clearDraft();
  };
  const back = () => {
    if (draft.page === 1 || (draft.page === 2 && draft.parentKey)) return onExit();
    go((draft.page - 1) as Page);
  };
  const err = (f: DraftField) => (shown[f] ? t(shown[f]!) : undefined);
  const s = ak.session;

  return (
    <div className="min-h-dvh bg-p-page" data-ak-register data-ak-page={draft.page}>
      <InnerHeader title={t('reg.title')} onBack={back} />
      <div className={`${gutter} pb-36 pt-4`}>
        <div className="mx-auto max-w-xl space-y-6">
          <div className="space-y-3">
            <div className="flex gap-1.5" role="img" aria-label={t('reg.progress', { page: draft.page })}>
              {[1, 2, 3].map((i) => <span key={i} className={`h-2 flex-1 rounded-full ${i <= draft.page ? 'bg-p-navy' : 'bg-p-line'}`} data-progress={i <= draft.page ? 'on' : 'off'} />)}
            </div>
            {s && (
              <p className="flex items-center gap-2 text-p-label font-medium text-p-quiet" data-ak-service={s.id}>
                <span className="min-w-0 flex-1 truncate">{t('service.at', { name: s.name, time: time12(s.start) })}</span>
                {ak.open.length > 1 && <button type="button" onClick={onChangeService} className={`min-h-12 px-2 font-bold text-p-navy underline underline-offset-4 ${focusLight}`}>{t('service.change')}</button>}
              </p>
            )}
            <h2 className="text-p-hero font-bold text-p-navy">{t(PAGE_TITLE[draft.page])}</h2>
            {restored && draft.page === 1 && (
              <div className="flex items-center gap-3"><StatusPill tone="info">{t('reg.restored')}</StatusPill><button type="button" onClick={() => { clearDraft(); setDraft(emptyDraft()); }} className={`min-h-12 text-p-label font-bold text-p-navy underline underline-offset-4 ${focusLight}`}>{t('reg.startOver')}</button></div>
            )}
          </div>

          {draft.page === 1 && <NumberPage draft={draft} set={set} error={err('phone')} complete={complete} matches={matches} online={ak.online} />}
          {draft.page === 2 && <NamePage draft={draft} set={set} err={err} />}
          {draft.page === 3 && <LastPage draft={draft} set={set} err={err} />}
        </div>
      </div>

      <ActionBar>
        <Button onClick={next} data-ak-next>{draft.page < 3 ? t('reg.next') : t('reg.save')}</Button>
      </ActionBar>

      <BottomSheet open={matchOpen} title={t('reg.match.title')} onClose={() => setAsked(localPhone(draft.phone))}>
        <div className="space-y-3 pb-2" data-ak-match>
          {matches.map((k) => <MatchRow key={k.id} k={k} onPick={() => { setAsked(localPhone(draft.phone)); setOutcome(ak.welcomeBack(k)); }} onDesk={onDesk} />)}
          <Button tone="white" icon={UserPlus} onClick={() => { setAsked(localPhone(draft.phone)); go(2); }} data-ak-someone-new>{t('reg.match.someoneNew')}</Button>
        </div>
      </BottomSheet>
    </div>
  );
}

function MatchRow({ k, onPick, onDesk }: { k: Known; onPick: () => void; onDesk: () => void }) {
  if (k.kind === 'member')
    return (
      <div className="rounded-p-card border border-p-line bg-p-card px-4" data-ak-match-row={k.id}>
        <PersonRow name={k.first} detail={t('reg.match.member')} action={<Button tone="white" block={false} onClick={onDesk}>{t('reg.match.toDesk')}</Button>} />
      </div>
    );
  return (
    <button type="button" onClick={onPick} className={`p-press block w-full rounded-p-card border border-p-line bg-p-card px-4 text-left ${focusLight}`} data-ak-match-row={k.id}>
      <PersonRow name={k.first} detail={k.hereToday ? t('reg.match.hereToday') : t('reg.match.visits', { n: k.visits + 1 })} />
    </button>
  );
}

type PageProps = { draft: Draft; set: (p: Partial<Draft>) => void; err: (f: DraftField) => string | undefined };

/** Page 1: one field on the number keypad. The number is looked up as soon as it is complete. */
function NumberPage({ draft, set, error, complete, matches, online }: { draft: Draft; set: (p: Partial<Draft>) => void; error?: string; complete: boolean; matches: Known[]; online: boolean }) {
  if (draft.noPhone)
    return (
      <div className="space-y-3">
        <p className="rounded-p-card border border-p-line bg-p-card p-4 text-p-body text-p-text">{t('reg.p1.noPhoneNote')}</p>
        <Button tone="ghost" onClick={() => set({ noPhone: false })}>{t('reg.p1.hasPhone')}</Button>
      </div>
    );
  return (
    <div className="space-y-4">
      <TextField label={t('reg.p1.label')} hint={t('reg.p1.hint')} error={error} value={draft.phone} onChange={(e) => set({ phone: e.target.value })}
        inputMode="tel" type="tel" autoComplete="off" autoFocus className="[&_input]:text-p-title [&_input]:font-bold [&_input]:tracking-wide" data-ak-phone="" />
      {complete && !matches.length && <StatusPill tone={online ? 'ok' : 'wait'}>{online ? t('reg.p1.new') : t('reg.p1.offlineCheck')}</StatusPill>}
      <Button tone="ghost" onClick={() => set({ noPhone: true, phone: '' })} data-ak-no-phone>{t('reg.p1.noPhone')}</Button>
    </div>
  );
}

/** Page 2: name, WhatsApp, area (never a house address) and age group. */
function NamePage({ draft, set, err }: PageProps) {
  const localities = useSettingValue<string[]>('lists.localities') ?? [];
  const family = useAkwaaba().records.find((r) => r.key === draft.parentKey);
  const [more, setMore] = useState(!!draft.title);
  const [q, setQ] = useState('');
  const known = localities.includes(draft.area);
  const [other, setOther] = useState(!!draft.area && !known);
  const shownAreas = q.trim() ? localities.filter((l) => l.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : localities.slice(0, QUICK_AREA_COUNT);
  if (draft.area && known && !shownAreas.includes(draft.area)) shownAreas.unshift(draft.area);

  return (
    <div className="space-y-6">
      {family && <p className="rounded-p-card bg-p-soft-blue p-4 text-p-body text-p-navy" data-ak-family-note>{t('reg.p2.family', { name: family.last || family.first })}</p>}
      <div className="space-y-4">
        <TextField label={t('reg.p2.first')} value={draft.first} error={err('first')} onChange={(e) => set({ first: e.target.value })} autoComplete="off" autoCapitalize="words" autoFocus data-ak-first="" />
        <TextField label={t('reg.p2.last')} value={draft.last} onChange={(e) => set({ last: e.target.value })} autoComplete="off" autoCapitalize="words" data-ak-last="" />
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={`flex min-h-12 items-center gap-1.5 text-p-body font-bold text-p-navy ${focusLight}`}>
          {t('reg.p2.more')}<ChevronDown className={`h-5 w-5 transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {more && <TextField label={t('reg.p2.titleField')} hint={t('reg.p2.titleHint')} value={draft.title} onChange={(e) => set({ title: e.target.value })} autoComplete="off" />}
      </div>

      {!draft.noPhone && (
        <div className="space-y-3">
          <label className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-p-card border border-p-line bg-p-card px-4 ${focusLight}`}>
            <span className="flex-1 text-p-body font-semibold text-p-navy">{t('reg.p2.whatsappSame')}</span>
            <input type="checkbox" role="switch" checked={draft.whatsappSame} onChange={(e) => set({ whatsappSame: e.target.checked })} className="peer sr-only" data-ak-wa-same="" />
            <span aria-hidden="true" className={`relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-p-navy ${draft.whatsappSame ? 'bg-p-navy' : 'bg-p-field'}`}>
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-p-card transition-all ${draft.whatsappSame ? 'left-6' : 'left-1'}`} />
            </span>
          </label>
          {!draft.whatsappSame && <TextField label={t('reg.p2.whatsapp')} hint={t('reg.p1.hint')} value={draft.whatsapp} error={err('whatsapp')} onChange={(e) => set({ whatsapp: e.target.value })} inputMode="tel" type="tel" autoComplete="off" />}
        </div>
      )}

      <div>
        <Question>{t('reg.p2.area')}</Question>
        <p className="-mt-1 mb-3 text-p-label font-medium text-p-quiet">{t('reg.p2.areaHint')}</p>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
          <label htmlFor="ak-area-q" className="sr-only">{t('reg.p2.areaSearch')}</label>
          <input id="ak-area-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('reg.p2.areaSearch')} autoComplete="off"
            className={`min-h-13 w-full rounded-p-ctl border border-p-field bg-p-card pl-12 pr-4 text-p-body text-p-text placeholder:text-p-quiet ${focusLight}`} />
        </div>
        <div className="flex flex-wrap gap-2" data-ak-areas>
          {shownAreas.map((a) => <Chip key={a} on={draft.area === a && !other} onClick={() => { setOther(false); set({ area: draft.area === a ? '' : a }); }} data-ak-area={a}>{a}</Chip>)}
          <Chip on={other} onClick={() => { setOther(!other); set({ area: '' }); }} data-ak-area="other">{t('reg.p2.areaOther')}</Chip>
        </div>
        {other && <TextField className="mt-3" label={t('reg.p2.areaOtherField')} value={draft.area} onChange={(e) => set({ area: e.target.value })} autoComplete="off" />}
      </div>

      <div>
        <Question>{t('reg.p2.age')}</Question>
        <div className="flex flex-wrap gap-2">
          {AGE_GROUPS.map((g) => <Chip key={g.id} on={draft.ageGroup === g.id} onClick={() => set({ ageGroup: g.id })} data-ak-age={g.id}>{g.label}</Chip>)}
        </div>
        {draft.ageGroup === 'youth' && !err('age') && <p className="mt-2 text-p-label font-medium text-p-quiet">{t('reg.p2.youthNote')}</p>}
        <FieldError text={err('age')} />
      </div>
    </div>
  );
}

/** Page 3: how they heard, contact (no answer chosen for them), prayer and introduction. */
function LastPage({ draft, set, err }: PageProps) {
  const q = draft.invitedBy.trim().toLowerCase();
  const people = q ? INVITERS.filter((n) => n.toLowerCase().includes(q) && n.toLowerCase() !== q).slice(0, 4) : [];
  const toggle = (c: Channel) => set({ channels: draft.channels.includes(c) ? draft.channels.filter((x) => x !== c) : [...draft.channels, c] });

  return (
    <div className="space-y-7">
      <div>
        <Question>{t('reg.p3.heard')}</Question>
        <div className="flex flex-wrap gap-2">
          {SOURCES.map((src) => <Chip key={src} on={draft.source === src} onClick={() => set({ source: draft.source === src ? '' : src })} data-ak-source={src}>{src}</Chip>)}
        </div>
        {draft.source === 'Friend or family' && (
          <div className="mt-4 space-y-2">
            <TextField label={t('reg.p3.invited')} hint={t('reg.p3.invitedHint')} value={draft.invitedBy} onChange={(e) => set({ invitedBy: e.target.value })} autoComplete="off" data-ak-invited="" />
            {people.length > 0 && (
              <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
                {people.map((n) => (
                  <li key={n}><button type="button" onClick={() => set({ invitedBy: n })} className={`block w-full text-left ${focusLight}`}><PersonRow name={n} /></button></li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {draft.ageGroup === 'child' ? (
        <p className="rounded-p-card border border-p-line bg-p-card p-4 text-p-body text-p-text">{t('reg.p3.childNote')}</p>
      ) : (
        <div data-ak-contact>
          <Question>{t('reg.p3.contact')}</Question>
          <YesNo name="contact" value={draft.contact} onChange={(v) => set({ contact: v, channels: v === 'no' ? [] : draft.channels })} error={err('contact')} />
          {draft.contact === 'yes' && (
            <div className="mt-4">
              <Question>{t('reg.p3.how')}</Question>
              <div className="flex flex-wrap gap-2">
                {CHANNELS.map((c) => <Chip key={c.id} on={draft.channels.includes(c.id)} onClick={() => toggle(c.id)} data-ak-channel={c.id}>{c.label}</Chip>)}
              </div>
            </div>
          )}
        </div>
      )}

      <div>
        <Question>{t('reg.p3.prayer')}</Question>
        <YesNo name="prayer" value={draft.prayer ? 'yes' : 'no'} onChange={(v) => set({ prayer: v === 'yes' })} />
        {draft.prayer && <p className="mt-2 text-p-label font-medium text-p-quiet">{t('reg.p3.prayerNote')}</p>}
      </div>

      <div>
        <Question>{t('reg.p3.introduce')}</Question>
        <YesNo name="introduce" value={draft.introduce ? 'yes' : 'no'} onChange={(v) => set({ introduce: v === 'yes' })} />
      </div>
    </div>
  );
}

/* ---------------- AK5 Result ---------------- */

function Result({ outcome, onAnother, onFamily, onDone }: { outcome: Outcome; onAnother: () => void; onFamily: () => void; onDone: () => void }) {
  const { records } = useAkwaaba();
  const r = outcome.record;
  const parent = r.parentKey ? records.find((x) => x.key === r.parentKey) : undefined;
  const lines = resultLines(outcome, parent ? `${parent.first} ${parent.last}`.trim() : undefined);
  return (
    <SuccessScreen tone="navy" title={t(outcome.mode === 'new' ? 'done.welcome' : 'done.welcomeBack', { name: r.first })} detail={lines.join(' ')}
      action={
        <div className="space-y-3 pt-6" data-ak-result={outcome.mode} data-ak-status={r.status}>
          <Button icon={UserPlus} onClick={onAnother} data-ak-another>{t('done.another')}</Button>
          {outcome.mode === 'new' && <Button tone="white" icon={Users} onClick={onFamily} data-ak-family>{t('done.family')}</Button>}
          <button type="button" onClick={onDone} className="p-press min-h-13 w-full rounded-p-ctl bg-p-navy text-p-body font-bold text-p-on-navy ring-1 ring-inset ring-p-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-lemon" data-ak-done>{t('done.done')}</button>
        </div>
      } />
  );
}
