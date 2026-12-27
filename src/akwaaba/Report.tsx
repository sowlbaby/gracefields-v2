import { useState } from 'react';
import { ActionBar, Button, InnerHeader, StatusPill, TextField, gutter, focusLight } from '../components/pwa';
import { clock } from './core';
import { canSubmit, dayTotals } from './duty';
import { AkKey, t } from './i18n';
import { Question } from './Register';
import { useAkwaaba } from './store';
import { total } from './today';

/**
 * AK15 Service report (lead, after service). The numbers fill themselves from the same count as the list
 * and Home. The lead adds what went well, problems and items needed. Submit waits while records are still
 * waiting to send, unless the lead chooses to send it with the number shown.
 */
export function Report({ onBack }: { onBack: () => void }) {
  const ak = useAkwaaba();
  const rows = ak.today.filter((r) => !ak.session || r.sessionId === ak.session.id);
  const totals = dayTotals(rows);
  const head = ak.counts.done ? total(ak.counts.done.count) : undefined;
  const [f, setF] = useState({ wentWell: '', problems: '', needed: '' });
  const [accept, setAccept] = useState(false);
  const sent = ak.report;

  const nums: [AkKey, number | string][] = [
    ['report.firstTime', totals.firstTime], ['report.returning', totals.returning], ['report.contact', totals.contactAllowed], ['report.prayer', totals.prayer],
    [head === undefined ? 'report.headcountNone' : 'report.headcount', head ?? '–'], ['report.waiting', totals.waiting], ['report.noOwner', totals.noOwner],
  ];

  return (
    <div className="min-h-dvh bg-p-page" data-ak-report={sent ? 'sent' : 'draft'}>
      <InnerHeader title={t('report.title')} onBack={onBack} />
      <div className={`${gutter} pb-40 pt-4`}>
        <div className="mx-auto max-w-xl space-y-6">
          {ak.session && <p className="text-p-label font-medium text-p-quiet">{ak.session.name}</p>}
          <section>
            <Question>{t('report.auto')}</Question>
            <dl className="grid grid-cols-2 gap-3" data-ak-report-totals={JSON.stringify(totals)}>
              {nums.map(([k, v]) => (
                <div key={k} className={`rounded-p-card border bg-p-card p-4 ${(k === 'report.waiting' || k === 'report.noOwner') && Number(v) > 0 ? 'border-p-wait' : 'border-p-line'}`}>
                  <dd className="text-p-hero font-bold leading-none text-p-navy">{v}</dd>
                  <dt className="mt-1 text-p-label font-medium text-p-quiet">{t(k)}</dt>
                </div>
              ))}
            </dl>
          </section>

          {sent ? (
            <section className="space-y-2 rounded-p-card border border-p-line bg-p-card p-5" data-ak-report-sent>
              <StatusPill tone="ok">{t('report.sent')}</StatusPill>
              <p className="text-p-body text-p-text">{t('report.sentLine', { time: clock(sent.submittedAt!), to: sent.to.join(' and ') })}</p>
              {sent.waitingAtSubmit && <p className="text-p-label font-medium text-p-wait">{t('report.sentWaiting', { n: sent.waitingAtSubmit })}</p>}
              {[sent.wentWell, sent.problems, sent.needed].some(Boolean) && (
                <div className="space-y-2 pt-2 text-p-body text-p-text">
                  {sent.wentWell && <p><b className="text-p-navy">{t('report.well')}:</b> {sent.wentWell}</p>}
                  {sent.problems && <p><b className="text-p-navy">{t('report.problems')}:</b> {sent.problems}</p>}
                  {sent.needed && <p><b className="text-p-navy">{t('report.needed')}:</b> {sent.needed}</p>}
                </div>
              )}
            </section>
          ) : (
            <>
              <div className="space-y-4">
                <Area label={t('report.well')} value={f.wentWell} onChange={(v) => setF({ ...f, wentWell: v })} name="well" />
                <Area label={t('report.problems')} value={f.problems} onChange={(v) => setF({ ...f, problems: v })} name="problems" />
                <TextField label={t('report.needed')} value={f.needed} onChange={(e) => setF({ ...f, needed: e.target.value })} autoComplete="off" data-ak-report-needed="" />
              </div>
              {totals.waiting > 0 && (
                <div className="space-y-3 rounded-p-card bg-p-wait-soft p-4" data-ak-report-waiting={totals.waiting}>
                  <p role="alert" className="text-p-body font-semibold text-p-wait">{t('report.waitingBlock', { n: totals.waiting })}</p>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3">
                    <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="h-6 w-6 shrink-0 accent-p-navy" data-ak-report-accept />
                    <span className="flex-1 text-p-body font-semibold text-p-navy">{t('report.waitingAccept', { n: totals.waiting })}</span>
                  </label>
                </div>
              )}
              <p className="text-p-label font-medium text-p-quiet">{t('report.to')}</p>
            </>
          )}
        </div>
      </div>
      {!sent && (
        <ActionBar>
          <Button disabled={!canSubmit({ totals }, accept)} onClick={() => ak.submitReport(f, accept)} data-ak-report-submit>{t('report.submit')}</Button>
        </ActionBar>
      )}
    </div>
  );
}

function Area({ label, value, onChange, name }: { label: string; value: string; onChange: (v: string) => void; name: string }) {
  return (
    <div>
      <label htmlFor={`ak-report-${name}`} className="mb-2 block text-p-body font-bold text-p-navy">{label}</label>
      <textarea id={`ak-report-${name}`} rows={3} maxLength={600} value={value} onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-p-ctl border border-p-field bg-p-card p-4 text-p-body text-p-text ${focusLight}`} data-ak-report-field={name} />
    </div>
  );
}
