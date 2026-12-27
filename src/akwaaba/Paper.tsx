import { useMemo, useState } from 'react';
import { BookOpen, Church, Plus, Trash2 } from 'lucide-react';
import { ActionBar, Button, ChoiceCard, InnerHeader, StatusPill, SuccessScreen, TextField, focusLight, gutter } from '../components/pwa';
import { AGE_GROUPS, SOURCES, localPhone, matchPhone, phoneComplete, time12 } from './core';
import { PAPER_RETENTION, PaperRow, emptyRow, paperDateOk, repeatedPhones, rowBlank, rowProblems } from './duty';
import { t } from './i18n';
import { Question } from './Register';
import { useAkwaaba } from './store';

const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const cell = `min-h-12 w-full min-w-0 rounded-p-ctl border border-p-field bg-p-card px-3 text-p-body text-p-text ${focusLight}`;

/**
 * AK16 Paper forms: choose the service and the paper's date, type each card as a row, see matches as you
 * go, and save them all. On a tablet or computer the rows are a table; on a phone each card stacks.
 * Staff use this, so a known number may be shown here, unlike the visitor's own form.
 */
export function Paper({ onBack }: { onBack: () => void }) {
  const ak = useAkwaaba();
  const today = dayOf(new Date());
  const [sessionId, setSessionId] = useState(ak.session?.id ?? ak.sessions[0]?.id ?? '');
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState<PaperRow[]>([emptyRow('r1'), emptyRow('r2'), emptyRow('r3')]);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);

  const filled = rows.filter((r) => !rowBlank(r));
  const twice = repeatedPhones(filled);
  const bad = filled.some((r) => rowProblems(r).length) || !paperDateOk(date, today);
  const set = (id: string, p: Partial<PaperRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const matches = useMemo(() => Object.fromEntries(rows.map((r) => [r.id, phoneComplete(r.phone) ? matchPhone(r.phone, ak.known, ak.code) : []])), [rows, ak.known, ak.code]);

  if (saved !== null)
    return (
      <SuccessScreen tone="lemon" title={saved === 1 ? t('paper.saved1') : t('paper.saved', { n: saved })} detail={`${t('paper.mark')} ${PAPER_RETENTION}`}
        action={<div className="space-y-3"><Button tone="navy" onClick={() => { setRows([emptyRow('r1'), emptyRow('r2'), emptyRow('r3')]); setSaved(null); setTried(false); }} data-ak-paper-more>{t('paper.another')}</Button><Button tone="white" onClick={onBack}>{t('reg.back')}</Button></div>} />
    );

  const save = () => {
    setTried(true);
    if (bad || !filled.length) return;
    setSaved(ak.savePaper(filled, { sessionId, date }));
  };

  return (
    <div className="min-h-dvh bg-p-page" data-ak-paper>
      <InnerHeader title={t('paper.title')} onBack={onBack} />
      <div className={`${gutter} pb-40 pt-4`}>
        <div className="mx-auto max-w-5xl space-y-6">
          <p className="text-p-body text-p-quiet">{t('paper.lead')}</p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <Question>{t('paper.service')}</Question>
              {ak.sessions.map((s) => <ChoiceCard key={s.id} icon={/bible/i.test(s.name) ? BookOpen : Church} name="ak-paper-session" value={s.id} title={s.name} detail={time12(s.start)} checked={sessionId === s.id} onChange={() => setSessionId(s.id)} data-ak-paper-session={s.id} />)}
            </div>
            <TextField label={t('paper.date')} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} error={!paperDateOk(date, today) ? t('paper.dateBad') : undefined} data-ak-paper-date="" />
          </div>

          {/* Table on wide screens; stacked cards on a phone. Same fields either way. */}
          <div className="space-y-4" data-ak-paper-rows={filled.length}>
            {rows.map((r, i) => {
              const probs = tried ? rowProblems(r) : [];
              const m = matches[r.id] ?? [];
              const member = m.filter((k) => k.kind === 'member');
              return (
                <fieldset key={r.id} className="min-w-0 rounded-p-card border border-p-line bg-p-card p-4" data-ak-paper-row={i + 1}>
                  <div className="mb-3 flex items-center justify-between">
                    <legend className="text-p-body font-bold text-p-navy">{t('paper.row', { n: i + 1 })}</legend>
                    {rows.length > 1 && <button type="button" aria-label={t('paper.remove', { n: i + 1 })} onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className={`flex h-12 w-12 items-center justify-center rounded-full text-p-quiet ${focusLight}`}><Trash2 className="h-5 w-5" aria-hidden="true" /></button>}
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_1fr_1.2fr_1fr_0.8fr_1fr_0.8fr]">
                    <input aria-label={t('reg.p2.first')} placeholder={t('reg.p2.first')} value={r.first} onChange={(e) => set(r.id, { first: e.target.value })} className={`${cell} ${probs.includes('first') ? 'border-p-stop' : ''}`} data-ak-paper-first={i + 1} />
                    <input aria-label={t('reg.p2.last')} placeholder={t('reg.p2.last')} value={r.last} onChange={(e) => set(r.id, { last: e.target.value })} className={cell} />
                    <input aria-label={t('reg.p1.label')} placeholder={t('reg.p1.label')} inputMode="tel" value={r.phone} onChange={(e) => set(r.id, { phone: e.target.value })} className={`col-span-2 md:col-span-1 ${cell} ${probs.includes('phone') ? 'border-p-stop' : ''}`} data-ak-paper-phone={i + 1} />
                    <input aria-label={t('rec.area')} placeholder={t('rec.area')} value={r.area} onChange={(e) => set(r.id, { area: e.target.value })} className={cell} />
                    <select aria-label={t('paper.age')} value={r.ageGroup} onChange={(e) => set(r.id, { ageGroup: e.target.value as PaperRow['ageGroup'] })} className={cell}>
                      {AGE_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                    </select>
                    <select aria-label={t('paper.heard')} value={r.source} onChange={(e) => set(r.id, { source: e.target.value })} className={cell}>
                      <option value="">{t('paper.heard')}</option>
                      {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select aria-label={t('paper.contact')} value={r.contact} onChange={(e) => set(r.id, { contact: e.target.value as PaperRow['contact'] })} className={`${cell} ${probs.includes('contact') ? 'border-p-stop' : ''}`} data-ak-paper-contact={i + 1}>
                      <option value="">{t('paper.contact')}</option>
                      <option value="yes">{t('reg.p3.yes')}</option>
                      <option value="no">{t('reg.p3.no')}</option>
                    </select>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {member.length > 0 && <p className="w-full rounded-p-ctl bg-p-soft-blue px-3 py-2 text-p-label font-semibold text-p-navy" data-ak-paper-match>{t('paper.member', { names: member.map((k) => k.first).join(', ') })}</p>}
                    {!member.length && m.length > 0 && <p className="w-full rounded-p-ctl bg-p-soft-blue px-3 py-2 text-p-label font-semibold text-p-navy" data-ak-paper-match>{t('paper.known', { names: m.map((k) => k.first).join(', ') })}</p>}
                    {phoneComplete(r.phone) && twice.includes(localPhone(r.phone)) && <StatusPill tone="wait">{t('paper.twice')}</StatusPill>}
                    {probs.includes('first') && <StatusPill tone="stop">{t('err.first')}</StatusPill>}
                    {probs.includes('phone') && <StatusPill tone="stop">{t('err.phone')}</StatusPill>}
                    {probs.includes('contact') && <StatusPill tone="stop">{t('err.contact')}</StatusPill>}
                  </div>
                </fieldset>
              );
            })}
            <Button tone="white" icon={Plus} onClick={() => setRows((rs) => [...rs, emptyRow(`r${Date.now()}`)])} data-ak-paper-add>{t('paper.add')}</Button>
          </div>
        </div>
      </div>
      <ActionBar>
        <Button disabled={!filled.length} onClick={save} data-ak-paper-save>{filled.length === 1 ? t('paper.save1') : filled.length ? t('paper.save', { n: filled.length }) : t('paper.saveNone')}</Button>
      </ActionBar>
    </div>
  );
}
