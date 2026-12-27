import { useEffect, useState } from 'react';
import { BottomSheet, Button, ChoiceCard, EmptyState, PersonRow, StatusPill, TextField, focusLight } from '../components/pwa';
import { CircleHelp, Copy, EyeOff, FlaskConical, Pencil, Search, UserCheck, UserX } from 'lucide-react';
import { AGE_GROUPS, AkRecord, CHANNELS, clock } from './core';
import { AkKey, t } from './i18n';
import { Chip, Question } from './Register';
import { StepsCard } from './Steps';
import { useAkwaaba } from './store';
import { EDITABLE, Editable, LIST_CHIPS, ListChip, MISTAKE_REASONS, canEdit, filterList } from './today';

const CHIP_LABEL: Record<ListChip, AkKey> = { all: 'list.all', first: 'list.first', returning: 'list.returning', waiting: 'list.waiting', help: 'list.help', hidden: 'list.hidden' };
const REASON_ICON = [Copy, UserX, FlaskConical, UserCheck];

export const fullName = (r: AkRecord) => `${r.title ? `${r.title} ` : ''}${r.first} ${r.last}`.trim();

/** "First time · 9:12 AM · Kofi Boateng": what the row needs and nothing more. */
export function rowLine(r: AkRecord) {
  const kind = r.member ? t('list.member') : r.visit > 1 ? t('list.visit', { n: r.visit }) : t('list.firstVisit');
  return [kind, clock(r.at), r.status === 'waiting' ? t('list.waiting') : r.member ? '' : r.owner || t('list.noOwner')].filter(Boolean).join(' · ');
}

/**
 * AK10 Today's visitors: search by name, five chips, one Open button per row. Only today's visitors of
 * this branch, and the list closes at midnight.
 */
export function TodayList() {
  const ak = useAkwaaba();
  const [q, setQ] = useState('');
  const [chip, setChip] = useState<ListChip>('all');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const pool = chip === 'hidden' ? ak.hiddenToday : ak.today;
  const rows = filterList(pool, chip, q);
  const chips: ListChip[] = ak.hiddenToday.length ? [...LIST_CHIPS, 'hidden'] : LIST_CHIPS;

  return (
    <div className="space-y-4" data-ak-today>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
        <label htmlFor="ak-list-q" className="sr-only">{t('list.search')}</label>
        <input id="ak-list-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('list.search')} autoComplete="off"
          className={`min-h-13 w-full rounded-p-ctl border border-p-field bg-p-card pl-12 pr-4 text-p-body text-p-text placeholder:text-p-quiet ${focusLight}`} data-ak-list-q />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label={t('list.search')}>
        {chips.map((c) => <div key={c} className="shrink-0"><Chip on={chip === c} onClick={() => setChip(c)} data-ak-chip={c}>{t(CHIP_LABEL[c])}</Chip></div>)}
      </div>
      {rows.length ? (
        <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-ak-list-rows={rows.length}>
          {rows.map((r) => (
            <li key={r.key} data-ak-row={r.key}>
              <PersonRow name={fullName(r)} detail={rowLine(r)}
                action={
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => setOpenKey(r.key)} className={`p-press min-h-12 rounded-full border border-p-line bg-p-card px-4 text-p-body font-bold text-p-navy ${focusLight}`} data-ak-open={r.key}>{t('list.open')}</button>
                  </div>
                } />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState art="family" title={pool.length ? t('list.noneMatch') : t('list.none')} />
      )}
      <p className="text-center text-p-label font-medium text-p-quiet">{t('list.endsMidnight')}</p>
      <RecordSheet recordKey={openKey} onClose={() => setOpenKey(null)} />
    </div>
  );
}

/** One record: what was entered today, the owner and message status, and the two same day actions. */
export function RecordSheet({ recordKey, onClose }: { recordKey: string | null; onClose: () => void }) {
  const ak = useAkwaaba();
  const r = recordKey ? [...ak.today, ...ak.hiddenToday].find((x) => x.key === recordKey) ?? null : null;
  const [mode, setMode] = useState<'view' | 'edit' | 'mistake'>('view');
  useEffect(() => {
    setMode('view');
    if (recordKey) ak.logView(recordKey);
  }, [recordKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <BottomSheet open={!!r} title={r ? fullName(r) : ''} onClose={onClose}>
      {r && mode === 'view' && <Details r={r} onEdit={() => setMode('edit')} onMistake={() => setMode('mistake')} />}
      {r && mode === 'edit' && <EditForm r={r} onDone={() => setMode('view')} />}
      {r && mode === 'mistake' && <Mistake r={r} onDone={onClose} onBack={() => setMode('view')} />}
    </BottomSheet>
  );
}

function Line({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-p-label font-medium text-p-quiet">{label}</dt>
      <dd className="min-w-0 text-right text-p-body font-semibold text-p-navy [overflow-wrap:anywhere]">{value || t('rec.notSet')}</dd>
    </div>
  );
}

function Details({ r, onEdit, onMistake }: { r: AkRecord; onEdit: () => void; onMistake: () => void }) {
  const how = r.channels.map((c) => CHANNELS.find((x) => x.id === c)?.label ?? c).join(', ');
  const contact = r.contact === 'yes' ? (how ? t('rec.contactYes', { how }) : t('reg.p3.yes')) : r.contact === 'kept' ? t('rec.contactKept') : t('rec.contactNo');
  const last = r.edits?.[r.edits.length - 1];
  const editable = canEdit(r);
  return (
    <div className="space-y-4 pb-2" data-ak-record={r.key}>
      {r.hidden && <StatusPill tone="stop">{t('rec.hiddenBy', { name: r.hidden.by, reason: r.hidden.reason })}</StatusPill>}
      <section>
        <Question>{t('rec.entered')}</Question>
        <dl className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
          {!r.member && <Line label={t('rec.phone')} value={r.noPhone ? t('reg.p1.noPhone') : r.phone} />}
          {r.whatsapp && <Line label={t('rec.whatsapp')} value={r.whatsapp} />}
          <Line label={t('rec.area')} value={r.area} />
          {!r.member && <Line label={t('rec.age')} value={AGE_GROUPS.find((g) => g.id === r.ageGroup)?.label} />}
          {!r.member && r.visit === 1 && <Line label={t('rec.heard')} value={r.event ? `Event: ${r.event}` : r.source} />}
          {r.invitedBy && <Line label={t('rec.invited')} value={r.invitedBy} />}
          {!r.member && <Line label={t('rec.contact')} value={contact} />}
          {r.prayer && <Line label={t('rec.prayer')} value={t('rec.prayerSent')} />}
          {r.introduce && <Line label={t('rec.introduce')} value={t('reg.p3.yes')} />}
        </dl>
        <p className="mt-2 text-p-label font-medium text-p-quiet">
          {r.via === 'qr' || r.via === 'desk' ? t('rec.via') : t('rec.addedBy', { name: r.addedBy ?? '', time: clock(r.at) })}
          {last ? ` ${t('rec.edited', { name: last.by, time: clock(last.at) })}` : ''}
        </p>
      </section>
      {!r.member && <StepsCard r={r} />}
      {editable ? (
        <div className="space-y-3">
          <Button tone="white" icon={Pencil} onClick={onEdit} data-ak-edit>{t('rec.edit')}</Button>
          <Button tone="ghost" icon={EyeOff} onClick={onMistake} data-ak-mistake>{t('rec.mistake')}</Button>
        </div>
      ) : (
        !r.hidden && !r.member && <p className="text-p-label font-medium text-p-quiet">{t('rec.later')}</p>
      )}
    </div>
  );
}

const FIELD_LABEL: Record<Editable, AkKey> = { first: 'reg.p2.first', last: 'reg.p2.last', area: 'rec.area', whatsapp: 'rec.whatsapp', source: 'rec.heard', invitedBy: 'rec.invited' };

function EditForm({ r, onDone }: { r: AkRecord; onDone: () => void }) {
  const ak = useAkwaaba();
  const [v, setV] = useState<Record<Editable, string>>(() => Object.fromEntries(EDITABLE.map((k) => [k, String(r[k] ?? '')])) as Record<Editable, string>);
  const shown = EDITABLE.filter((k) => !(k === 'whatsapp' && r.noPhone) && !(k === 'source' && r.visit > 1));
  return (
    <div className="space-y-4 pb-2" data-ak-edit-form>
      {shown.map((k) => (
        <TextField key={k} label={t(FIELD_LABEL[k])} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} autoComplete="off"
          inputMode={k === 'whatsapp' ? 'tel' : undefined} error={k === 'first' && !v.first.trim() ? t('err.first') : undefined} data-ak-edit-field={k} />
      ))}
      <p className="text-p-label font-medium text-p-quiet">{t('rec.later')}</p>
      <Button disabled={!v.first.trim()} onClick={() => { ak.edit(r.key, v); onDone(); }} data-ak-edit-save>{t('rec.save')}</Button>
      <Button tone="ghost" onClick={onDone}>{t('reg.back')}</Button>
    </div>
  );
}

function Mistake({ r, onDone, onBack }: { r: AkRecord; onDone: () => void; onBack: () => void }) {
  const ak = useAkwaaba();
  const [pick, setPick] = useState('');
  const [other, setOther] = useState('');
  const reason = pick === 'other' ? other : pick;
  return (
    <div className="space-y-3 pb-2" data-ak-mistake-form>
      <Question>{t('rec.mistakeTitle')}</Question>
      <p className="-mt-1 text-p-label font-medium text-p-quiet">{t('rec.mistakeLine')}</p>
      {MISTAKE_REASONS.map((m, i) => <ChoiceCard key={m} icon={REASON_ICON[i]} name="ak-mistake" value={m} title={m} checked={pick === m} onChange={() => setPick(m)} data-ak-reason={m} />)}
      <ChoiceCard icon={CircleHelp} name="ak-mistake" value="other" title={t('rec.mistakeOther')} checked={pick === 'other'} onChange={() => setPick('other')} data-ak-reason="other" />
      {pick === 'other' && <TextField label={t('rec.mistakeOther')} value={other} onChange={(e) => setOther(e.target.value)} autoComplete="off" />}
      <Button disabled={!reason.trim()} onClick={() => { if (ak.hide(r.key, reason)) onDone(); }} data-ak-mistake-confirm>{t('rec.mistakeConfirm')}</Button>
      <Button tone="ghost" onClick={onBack}>{t('reg.back')}</Button>
    </div>
  );
}
