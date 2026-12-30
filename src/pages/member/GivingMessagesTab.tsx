import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, HeartHandshake, MessageCircleQuestion, Target, XCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, fmtDate } from '../../data/financeData';
import { GivingMessageKind, givingMessages } from '../../ledger/messages';
import { useLedgerState } from '../../ledger/store';
import { EmptyState, focusLight } from '../../components/pwa';
import { card } from '../../components/member/memberUi';
import { useSettingValue } from '../../settings/useProcessRules';
import { Person } from './givingUi';

const ICON: Record<GivingMessageKind, typeof Clock> = {
  received: Clock,
  confirmed: CheckCircle2,
  details: MessageCircleQuestion,
  'not-confirmed': XCircle,
  'pledge-made': Target,
  'pledge-reminder': HeartHandshake,
  'pledge-completed': CheckCircle2,
  'pledge-change': Target,
};

/** Messages about the member's own giving, behind the giving PIN. Phone notices only say there is something here. */
export function GivingMessagesTab({ person }: { person: Person }) {
  const navigate = useNavigate();
  const { pledges, campaigns } = useFinance();
  const state = useLedgerState();
  const sms = useSettingValue<boolean>('finance.givingSms');
  const list = useMemo(() => givingMessages(state, person.id, { pledges, campaigns }, DEMO_TODAY), [state, person.id, pledges, campaigns]);
  if (!list.length) return <EmptyState art="offering" title="No messages yet" detail="When finance confirms a payment or answers you, it shows here." />;
  return (
    <div className="mx-auto max-w-xl space-y-3" data-giving-messages>
      <ul className={`${card} divide-y divide-p-line overflow-hidden`}>
        {list.map((m) => {
          const Icon = m.action ? AlertTriangle : ICON[m.kind];
          return (
            <li key={m.id}>
              <button type="button" onClick={() => navigate(m.path)} className={`p-press flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left ${m.action ? 'bg-p-wait-soft' : ''} ${focusLight}`} data-giving-message={m.kind}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl ${m.action ? 'bg-p-card text-p-wait' : 'bg-p-soft-blue text-p-navy'}`} aria-hidden="true">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-p-body font-bold text-p-navy">{m.title}</span>
                  <span className="block break-words text-p-body text-p-text">{m.body}</span>
                  <span className="mt-0.5 block text-p-label font-medium text-p-quiet">{fmtDate(m.at.slice(0, 10))}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-p-label font-medium text-p-quiet" data-giving-messages-sms={sms ? 'on' : 'off'}>{sms ? 'We also send a short text telling you to open the app. Texts and phone notices never show amounts.' : 'Phone notices never show amounts. They only say there is something to see here.'}</p>
    </div>
  );
}
