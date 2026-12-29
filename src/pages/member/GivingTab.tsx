import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Download, Eye, EyeOff, Globe, HandCoins, Heart, HeartHandshake, Landmark, MessageSquareText, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, FinanceEntry, fmtDate, fmtGhs } from '../../data/financeData';
import { printStatement } from '../../components/finance/exportUtils';
import { useMyGiving } from '../../components/finance/MyGivingCard';
import { askOffice } from '../../member/records';
import { useMemberAccount } from '../../member/useMemberApp';
import { useSettingValue } from '../../settings/useProcessRules';
import { BottomSheet, Button, EmptyState, FieldPattern, StatusPill, focusDark, focusLight } from '../../components/pwa';
import { ErrorText, Note, card, field, label } from '../../components/member/memberUi';

const YEAR = DEMO_TODAY.slice(0, 4);
const HIDDEN = 'GH₵ ••••';

/** One quiet icon per kind of gift, on the blue used for money pages. */
const ICON: Record<string, typeof HandCoins> = { Tithes: HandCoins, 'General offerings': Landmark, Thanksgiving: Heart, Pledges: Target, 'Missions/outreaches/crusades': Globe, 'Welfare income': HeartHandshake };
const SHORT: Record<string, string> = { 'General offerings': 'Offering', 'Missions/outreaches/crusades': 'Missions', 'Welfare income': 'Welfare' };
const monthOf = (iso: string) => new Date(`${iso.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

/** Gifts newest first, grouped by month with each month's total. */
function byMonth(gifts: FinanceEntry[]) {
  const out: { month: string; total: number; gifts: FinanceEntry[] }[] = [];
  for (const e of gifts) {
    const m = monthOf(e.date);
    const g = out.at(-1)?.month === m ? out.at(-1)! : (out.push({ month: m, total: 0, gifts: [] }), out.at(-1)!);
    g.gifts.push(e);
    g.total += e.amount;
  }
  return out;
}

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

  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-giving>
      {/* T9: calm. The one navy card holds the year's total, hidden until Show, and the one lemon button. */}
      <section className="relative isolate overflow-hidden rounded-p-hero bg-p-navy p-5 text-p-on-navy" data-giving-total>
        <FieldPattern tone="navy" crop="hero" className="-z-10" />
        <div className="flex items-center justify-between gap-3">
          <p className="text-p-body font-semibold text-p-on-navy-quiet">Given in {YEAR}</p>
          <button type="button" onClick={() => setShow(!show)} aria-pressed={show} className={`p-press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-p-blue px-4 text-p-body font-bold text-p-on-navy ${focusDark}`} data-giving-show>
            {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        <p className="mt-2 break-words text-p-amount font-bold tabular-nums text-p-on-navy" data-giving-amount>{money(g.total)}</p>
        <p className="mt-1 text-p-label font-medium text-p-on-navy-quiet">Includes January to September from the paper books.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button icon={HandCoins} onClick={() => navigate(online ? '/mobile/member?tab=pay' : '/mobile/member?tab=give')} data-giving-give>Give</Button>
          <Button tone="white" icon={Download} onClick={statement} data-giving-statement>Statement</Button>
        </div>
      </section>
      {note && <Note>{note}</Note>}

      {g.pledges.length > 0 && (
        <section className="space-y-3" aria-label="Pledges">
          <h2 className="text-p-title font-bold text-p-navy">Pledges</h2>
          {g.pledges.map(({ p, campaign, paid, balance, status }) => {
            const pct = Math.min(100, Math.round((paid / p.amount) * 100));
            return (
              <div key={p.id} className={`${card} p-5`} data-giving-pledge>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-p-lead font-semibold text-p-navy">{campaign}</p>
                  <StatusPill tone={status === 'Behind' ? 'wait' : 'ok'}>{status}</StatusPill>
                </div>
                <p className="mt-3 text-p-body text-p-text">
                  <span className="text-p-lead font-bold tabular-nums text-p-navy">{money(paid)}</span> of <span className="font-semibold tabular-nums">{money(p.amount)}</span>
                  <span className="float-right font-bold tabular-nums text-p-navy">{pct}%</span>
                </p>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-p-soft-blue" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${campaign} pledge`}>
                  <div className="h-full rounded-full bg-p-navy" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-p-label font-medium text-p-quiet">Balance <span className="font-bold tabular-nums">{money(balance)}</span> · by {fmtDate(p.end)}</p>
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-3" aria-label="Gifts">
        <h2 className="text-p-title font-bold text-p-navy">Gifts since October</h2>
        {g.gifts.length ? (
          <div className="space-y-4">
            {byMonth(g.gifts).map((m) => (
              <div key={m.month} data-giving-month={m.month}>
                <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                  <h3 className="text-p-body font-bold text-p-navy">{m.month}</h3>
                  <span className="text-p-label font-bold tabular-nums text-p-quiet">{money(m.total)}</span>
                </div>
                <ul className={`${card} divide-y divide-p-line overflow-hidden`}>
                  {m.gifts.map((e) => {
                    const Icon = ICON[e.category] ?? HandCoins;
                    return (
                      <li key={e.id} className="flex min-h-16 items-center gap-3 px-4 py-3" data-giving-gift>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-navy" aria-hidden="true">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-p-body font-semibold text-p-navy">{SHORT[e.category] ?? e.category}</p>
                          <p className="text-p-label font-medium text-p-quiet">{fmtDate(e.date)} · {e.source === 'Online' ? 'Online' : e.method}</p>
                        </div>
                        <span className="shrink-0 text-p-body font-bold tabular-nums text-p-navy">{money(e.amount)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No named gifts yet" detail="Gifts given with your name show here." />
        )}
        <p className="text-p-label font-medium text-p-quiet">Anonymous gifts are not linked to you, so they do not show here.</p>
      </section>

      <button type="button" onClick={() => setAsking(true)} className={`${card} p-press flex min-h-16 w-full items-center gap-3 px-4 text-left ${focusLight}`} data-giving-ask>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-navy" aria-hidden="true"><MessageSquareText className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-p-body font-semibold text-p-navy">Ask about a record</span>
          <span className="block text-p-label font-medium text-p-quiet">Something missing or wrong? Only the Treasurer sees it.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
      </button>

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
