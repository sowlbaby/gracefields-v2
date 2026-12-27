import { useState } from 'react';
import { Divide, Minus, Plus, UserRound, Users } from 'lucide-react';
import { ActionBar, Button, ChoiceCard, InnerHeader, StatusPill, TextField, focusLight, gutter } from '../components/pwa';
import { clock } from './core';
import { AkKey, t } from './i18n';
import { Question } from './Register';
import { useAkwaaba } from './store';
import { COUNT_KEYS, Count, averageCounts, clampCount, emptyCount, total } from './today';

const LABEL: Record<keyof Count, AkKey> = { men: 'count.men', women: 'count.women', youth: 'count.youth', children: 'count.children' };

/**
 * AK12 Headcount: four groups with large plus and minus and a number field, and a running total. Two
 * people may count; the lead sees both and chooses one or averages them with a note. Never mixed with
 * named attendance: it is saved to Attendance as a headcount only.
 */
export function Headcount({ onBack }: { onBack: () => void }) {
  const ak = useAkwaaba();
  const { mine, other, done } = ak.counts;
  const [c, setC] = useState<Count>(() => mine?.count ?? emptyCount());
  const [counting, setCounting] = useState(!mine);
  const [pick, setPick] = useState<'mine' | 'other' | 'average' | ''>('');
  const [note, setNote] = useState('');
  const [noteErr, setNoteErr] = useState(false);
  const deciding = !counting && !done && ak.isLead && !!mine && !!other;
  const set = (k: keyof Count, v: number) => setC((x) => ({ ...x, [k]: clampCount(v) }));

  const action = counting ? (
    <Button onClick={() => { ak.saveCount(c); setCounting(false); }} data-ak-count-save>{t('count.save')}</Button>
  ) : deciding ? (
    <Button disabled={!pick} onClick={() => { if (pick && !ak.finishCount(pick, note)) setNoteErr(true); }} data-ak-count-confirm>{t('count.confirm')}</Button>
  ) : (
    <Button tone="white" onClick={() => setCounting(true)} data-ak-count-again>{t('count.edit')}</Button>
  );

  return (
    <div className="min-h-dvh bg-p-page" data-ak-count={counting ? 'counting' : deciding ? 'deciding' : done ? 'done' : 'saved'}>
      <InnerHeader title={t('count.title')} onBack={onBack} />
      <div className={`${gutter} pb-40 pt-4`}>
        <div className="mx-auto max-w-xl space-y-5">
          {counting ? (
            <>
              <p className="text-p-body text-p-quiet">{t('count.lead')}</p>
              <div className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
                {COUNT_KEYS.map((k) => (
                  <div key={k} className="flex items-center gap-3 py-3" data-ak-count-row={k}>
                    <label htmlFor={`ak-count-${k}`} className="min-w-0 flex-1 text-p-lead font-semibold text-p-navy">{t(LABEL[k])}</label>
                    <button type="button" onClick={() => set(k, c[k] - 1)} disabled={!c[k]} aria-label={t('count.less', { what: t(LABEL[k]).toLowerCase() })}
                      className={`p-press flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-p-line bg-p-card text-p-navy disabled:opacity-40 ${focusLight}`} data-ak-minus={k}>
                      <Minus className="h-6 w-6" aria-hidden="true" />
                    </button>
                    <input id={`ak-count-${k}`} inputMode="numeric" pattern="[0-9]*" value={String(c[k])} onFocus={(e) => e.target.select()}
                      onChange={(e) => set(k, Number(e.target.value.replace(/\D/g, '') || 0))}
                      className={`h-14 w-16 shrink-0 rounded-p-ctl border border-p-field bg-p-card text-center text-p-title font-bold text-p-navy ${focusLight}`} data-ak-count-input={k} />
                    <button type="button" onClick={() => set(k, c[k] + 1)} aria-label={t('count.more', { what: t(LABEL[k]).toLowerCase() })}
                      className={`p-press flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-p-navy text-p-on-navy ${focusLight}`} data-ak-plus={k}>
                      <Plus className="h-6 w-6" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-p-card bg-p-navy px-5 py-4 text-p-on-navy" aria-live="polite" data-ak-count-total={total(c)}>
                <span className="text-p-lead font-semibold">{t('count.total')}</span>
                <span className="text-p-hero font-bold">{total(c)}</span>
              </div>
            </>
          ) : done ? (
            <section className="space-y-2 rounded-p-card border border-p-line bg-p-card p-5" data-ak-count-done>
              <StatusPill tone="ok">{t('count.done', { n: total(done.count) })}</StatusPill>
              <p className="text-p-body text-p-text">{t('count.doneLine', { how: done.how })}</p>
              {done.note && <p className="text-p-label font-medium text-p-quiet">{done.note}</p>}
              <Breakdown c={done.count} />
            </section>
          ) : (
            <>
              <section className="space-y-2 rounded-p-card border border-p-line bg-p-card p-5" data-ak-count-saved>
                <StatusPill tone="ok">{t('count.saved', { n: total(mine!.count) })}</StatusPill>
                {!ak.isLead && <p className="text-p-body text-p-text">{t('count.sentLead')}</p>}
                <Breakdown c={mine!.count} />
              </section>
              {deciding && (
                <section className="space-y-3" data-ak-count-two>
                  <Question>{t('count.two')}</Question>
                  <p className="-mt-1 text-p-label font-medium text-p-quiet">{t('count.gap', { n: Math.abs(total(mine!.count) - total(other!.count)) })}</p>
                  <ChoiceCard icon={UserRound} name="ak-count-pick" value="mine" title={`${t('count.useMine')} · ${total(mine!.count)}`} detail={t('count.by', { name: mine!.by, time: clock(mine!.at) })} checked={pick === 'mine'} onChange={() => setPick('mine')} data-ak-count-pick="mine" />
                  <ChoiceCard icon={Users} name="ak-count-pick" value="other" title={`${t('count.useOther', { name: other!.by.split(' ')[0] })} · ${total(other!.count)}`} detail={t('count.by', { name: other!.by, time: clock(other!.at) })} checked={pick === 'other'} onChange={() => setPick('other')} data-ak-count-pick="other" />
                  <ChoiceCard icon={Divide} name="ak-count-pick" value="average" title={`${t('count.average')} · ${total(averageCounts(mine!.count, other!.count))}`} checked={pick === 'average'} onChange={() => setPick('average')} data-ak-count-pick="average" />
                  {pick === 'average' && (
                    <TextField label={t('count.note')} hint={t('count.noteHint')} value={note} error={noteErr && !note.trim() ? t('count.noteNeeded') : undefined}
                      onChange={(e) => { setNote(e.target.value); setNoteErr(false); }} autoComplete="off" data-ak-count-note="" />
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
      <ActionBar>{action}</ActionBar>
    </div>
  );
}

function Breakdown({ c }: { c: Count }) {
  return (
    <dl className="grid grid-cols-4 gap-2 pt-2 text-center">
      {COUNT_KEYS.map((k) => (
        <div key={k}>
          <dd className="text-p-title font-bold text-p-navy">{c[k]}</dd>
          <dt className="text-p-label font-medium text-p-quiet">{t(LABEL[k])}</dt>
        </div>
      ))}
    </dl>
  );
}
