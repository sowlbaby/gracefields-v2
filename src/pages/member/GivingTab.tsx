import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, EyeOff, HandCoins, MessageSquareText } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, fmtDate, fmtGhs } from '../../data/financeData';
import { printStatement } from '../../components/finance/exportUtils';
import { useMyGiving } from '../../components/finance/MyGivingCard';
import { GiveOnline } from '../../components/finance/GiveOnline';
import { askOffice } from '../../member/records';
import { useMemberAccount } from '../../member/useMemberApp';
import { useSettingValue } from '../../settings/useProcessRules';
import { BottomSheet, Button, EmptyState, StatusPill } from '../../components/pwa';
import { ErrorText, Note, Secondary, TextButton, card, field, label } from '../../components/member/memberUi';

const YEAR = DEMO_TODAY.slice(0, 4);
const HIDDEN = 'GH₵ ••••';

type Person = { id: string; fullName: string; membershipNo?: string; phone?: string; branchId?: string };

/** The statement reference: year and membership number, so the Treasurer can find it. */
export const statementRef = (p: Person) => `ST-${YEAR}-${(p.membershipNo ?? p.id).replace(/[^A-Z0-9]/gi, '').slice(-8)}`;

/** M7, T9: own giving only, after the PIN. Amounts stay hidden until Show. Plain list and a Statement button. */
export function GivingTab({ person }: { person: Person }) {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const { receipts } = useFinance();
  const g = useMyGiving(person);
  const online = useSettingValue<boolean>('portal.onlineGiving');
  const [show, setShow] = useState(false);
  const [giving, setGiving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [what, setWhat] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const money = (v: number) => (show ? fmtGhs(v) : HIDDEN);

  const statement = () =>
    printStatement({
      church: receipts.header,
      member: person.fullName,
      membershipNo: person.membershipNo,
      year: YEAR,
      reference: statementRef(person),
      imported: g.imported ? fmtGhs(g.imported) : undefined,
      rows: [...g.gifts].reverse().map((e) => ({ date: fmtDate(e.date), category: e.category, method: e.method, amount: fmtGhs(e.amount) })),
      total: fmtGhs(g.total),
    });
  const ask = (e: FormEvent) => {
    e.preventDefault();
    const why = askOffice(a.userId, 'giving', what);
    if (why) return setError(why);
    setAsking(false);
    setWhat('');
    setError('');
    setNote('Sent to the Treasurer. They will reply.');
  };

  if (giving) return <GiveOnline person={person} onBack={() => setGiving(false)} />;
  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-giving>
      <section className={`${card} p-5`} data-giving-total>
        <div className="flex items-center justify-between gap-3">
          <p className="text-p-body font-semibold text-p-quiet">Given in {YEAR}</p>
          <button type="button" onClick={() => setShow(!show)} aria-pressed={show} className="p-press inline-flex min-h-11 items-center gap-2 rounded-full border border-p-line px-4 text-p-body font-bold text-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-giving-show>
            {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        <p className="mt-2 text-p-hero font-bold tabular-nums text-p-navy" data-giving-amount>{money(g.total)}</p>
        <p className="text-p-label font-medium text-p-quiet">Includes January to September from the paper books.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Secondary onClick={statement} data-giving-statement><Download className="h-5 w-5" aria-hidden="true" />Statement</Secondary>
          {online ? (
            <Secondary onClick={() => setGiving(true)} data-giving-give><HandCoins className="h-5 w-5" aria-hidden="true" />Give</Secondary>
          ) : (
            <Secondary onClick={() => navigate('/mobile/member?tab=give')} data-giving-give><HandCoins className="h-5 w-5" aria-hidden="true" />Give</Secondary>
          )}
        </div>
      </section>
      {note && <Note>{note}</Note>}

      {g.pledges.length > 0 && (
        <section className="space-y-3" aria-label="Pledges">
          <h2 className="text-p-title font-bold text-p-navy">Pledges</h2>
          {g.pledges.map(({ p, campaign, paid, balance, status }) => {
            const pct = Math.min(100, Math.round((paid / p.amount) * 100));
            return (
              <div key={p.id} className={`${card} p-4`} data-giving-pledge>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-p-lead font-semibold text-p-navy">{campaign}</p>
                  <StatusPill tone={status === 'Behind' ? 'wait' : 'ok'}>{status}</StatusPill>
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-p-page" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${campaign} pledge`}>
                  <div className="h-full rounded-full bg-p-navy" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-p-body text-p-text">
                  Paid <span className="font-bold tabular-nums">{money(paid)}</span> · Balance <span className="font-bold tabular-nums">{money(balance)}</span>
                </p>
                <p className="text-p-label font-medium text-p-quiet">By {fmtDate(p.end)}</p>
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-3" aria-label="Gifts">
        <h2 className="text-p-title font-bold text-p-navy">Gifts since October</h2>
        {g.gifts.length ? (
          <ul className={`${card} divide-y divide-p-line overflow-hidden`}>
            {g.gifts.map((e) => (
              <li key={e.id} className="flex min-h-16 items-center justify-between gap-3 px-4 py-3" data-giving-gift>
                <div className="min-w-0">
                  <p className="text-p-body font-semibold text-p-navy">{e.category}</p>
                  <p className="text-p-label font-medium text-p-quiet">{fmtDate(e.date)} · {e.method}</p>
                </div>
                <span className="shrink-0 text-p-body font-bold tabular-nums text-p-navy">{money(e.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No named gifts yet" detail="Gifts given with your name show here." />
        )}
        <p className="text-p-label font-medium text-p-quiet">Anonymous gifts are not linked to you, so they do not show here.</p>
      </section>

      <TextButton className="-ml-3" onClick={() => setAsking(true)} data-giving-ask><MessageSquareText className="mr-1.5 h-5 w-5" aria-hidden="true" />Ask about a record</TextButton>

      {asking && (
        <BottomSheet open title="Ask about a record" onClose={() => setAsking(false)}>
          <form onSubmit={ask} className="space-y-4" noValidate data-giving-ask-form>
            <div>
              <label htmlFor="g-what" className={label}>What looks wrong?</label>
              <textarea id="g-what" rows={3} maxLength={300} value={what} onChange={(e) => setWhat(e.target.value)} className={`${field} py-3`} placeholder="For example: my tithe on 6 December is missing" />
            </div>
            <p className="text-p-label font-medium text-p-quiet">Only the Treasurer sees this.</p>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" data-giving-ask-send>Send</Button>
          </form>
        </BottomSheet>
      )}
    </div>
  );
}
