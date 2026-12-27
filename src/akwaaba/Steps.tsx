import { StatusPill } from '../components/pwa';
import { AkRecord, clock } from './core';
import { t } from './i18n';
import { useAkwaaba } from './store';

/**
 * What happens after a save (Part 4): the owner, the follow up task and its escalation, the welcome
 * message (delivery shown to leads only), and what a new regular visitor is offered. No follow up notes.
 */
export function StepsCard({ r }: { r: AkRecord }) {
  const ak = useAkwaaba();
  const s = ak.stepsFor(r);
  // Within the week, so a weekday reads best: "Tuesday 9:12 AM".
  const date = (iso: string) => `${new Date(iso).toLocaleDateString('en-GB', { weekday: 'long' })} ${clock(iso)}`;
  const msg = s.message.state;
  const msgText = msg === 'none' ? (r.visit > 1 ? t('msg.noneFirst') : r.contact === 'no' ? t('msg.noneNo') : t('msg.none')) : msg === 'held' ? t('msg.held', { time: s.message.at ? clock(s.message.at) : '7:00 AM' }) : t(`msg.${msg}`);
  const tone = msg === 'failed' ? 'stop' : msg === 'sent' ? 'ok' : msg === 'none' ? 'info' : 'wait';
  const row = 'py-3';
  return (
    <div className="mb-2 divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-ak-steps={r.key}>
      <div className={row}>
        <p className="text-p-label font-bold text-p-quiet">{t('next.owner')}</p>
        <p className="text-p-body font-semibold text-p-navy" data-ak-step="owner">{s.owner || t('next.ownerPending')}</p>
      </div>
      <div className={row}>
        <p className="text-p-label font-bold text-p-quiet">{t('next.followUp')}</p>
        {s.task ? (
          <div data-ak-step="task">
            <p className="text-p-body text-p-navy">{t('next.followUpLine', { n: s.task.attempts, call: date(s.task.callBy), due: date(s.task.dueAt) })}</p>
            {s.task.to === 'parent' && <p className="text-p-label font-medium text-p-quiet">{t('next.toParent')}</p>}
            {s.task.to === 'inviter' && <p className="text-p-label font-medium text-p-quiet">{t('next.toInviter', { name: r.invitedBy })}</p>}
            <p className="text-p-label font-medium text-p-quiet">{t('next.chain', { a: s.task.chain[1], b: s.task.chain[2] })}</p>
          </div>
        ) : (
          <p className="text-p-body text-p-navy" data-ak-step="no-task">{r.ageGroup === 'child' ? t('next.childTask') : t('next.noTask')}</p>
        )}
      </div>
      {ak.isLead && (
        <div className={row} data-ak-step="message">
          <p className="mb-1 text-p-label font-bold text-p-quiet">{t('next.message')}</p>
          <StatusPill tone={tone}>{msgText}</StatusPill>
        </div>
      )}
      {s.pathway && (
        <div className={row} data-ak-step="pathway">
          <p className="mb-1 text-p-label font-bold text-p-quiet">{t('next.pathway')}</p>
          <ul className="space-y-1">{s.pathway.map((p) => <li key={p} className="text-p-body text-p-navy">{p}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
