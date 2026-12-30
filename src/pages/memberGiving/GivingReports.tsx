import { ReactNode, useMemo, useState } from 'react';
import { Clock, FileSpreadsheet, FileText, Inbox, Smartphone, UserCog } from 'lucide-react';
import { downloadCsv, printTables } from '../../components/finance/exportUtils';
import { secondaryButton, inputClass } from '../../components/finance/financeForm';
import { FinCard, KpiTile } from '../../components/finance/financeUi';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, LEDGERS, LedgerId, fmtGhs, fmtGhsShort, ledgerName } from '../../data/financeData';
import { paysDues } from '../../ledger/rules';
import { METHOD_ORDER, Scope, byMethod, duesByBranch, givingIncome, pledgesByProject, portalVsTreasurer, tithesByMonth, waitingAndSpeed } from '../../ledger/reports';
import { Actor, PURPOSE_CATEGORY } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { useSettingValue } from '../../settings/useProcessRules';
import { monthName, monthShort } from '../../ledger/view';
import { useDirectory } from './MemberLedgers';

const METHOD_LABEL: Record<string, string> = { MoMo: 'Mobile money', 'Bank transfer': 'Bank', POS: 'Card', 'Payment link': 'Payment link', Cash: 'Cash' };
const pct = (a: number, b: number) => (!b ? '—' : a > 0 && a / b < 0.01 ? '<1%' : `${Math.round((a / b) * 100)}%`);
const ghs = (p: number) => (p / 100).toFixed(2);

/**
 * B7: totals only, never names. Money comes from Finance's posted income, so the figures agree with the
 * weekly and monthly reports. A branch treasurer sees their branch; HQ finance sees all branches or one.
 */
export function GivingReports({ actor }: { actor: Actor }) {
  const { entries, receipts } = useFinance();
  const { state, ctx } = useLedger();
  const flagDays = useSettingValue<number>('finance.givingFlagDays') ?? 3;
  const directory = useDirectory();
  const [year, setYear] = useState(DEMO_TODAY.slice(0, 4));
  const [pick, setPick] = useState<LedgerId | ''>('');
  const scope: Scope = actor.role === 'branch-treasurer' ? [actor.branchId!] : pick ? [pick] : 'all';
  const branches = scope === 'all' ? LEDGERS.map((l) => l.id) : scope;
  const plan = state.duesPlans[0];

  const r = useMemo(() => {
    const c = ctx();
    return {
      tithes: tithesByMonth(entries, scope, year),
      split: portalVsTreasurer(entries, scope, year),
      methods: byMethod(entries, scope, year),
      total: givingIncome(entries, scope, year).reduce((a, e) => a + e.amount, 0),
      pledges: pledgesByProject(state, c.campaigns, c.pledges, scope, c.memberBranch).filter((p) => p.rows.length),
      dues: plan ? duesByBranch(state, plan, directory.filter((m) => paysDues(plan, m.branch, m.age)), scope, year, DEMO_TODAY) : [],
      waiting: waitingAndSpeed(state, scope, DEMO_TODAY, flagDays),
    };
  }, [entries, state, ctx, directory, plan, year, flagDays, scope.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const titheBranches = branches.filter((b) => r.tithes.some((t) => t.byBranch.has(b)));
  const portal = Object.values(r.split).reduce((a, x) => a + x.portal, 0);
  const tables = () => [
    { title: 'Tithes by month and branch', head: ['Month', ...titheBranches.map(ledgerName), 'Total'], rows: r.tithes.map((t) => [monthName(t.month), ...titheBranches.map((b) => ghs(t.byBranch.get(b) ?? 0)), ghs(t.total)]), numeric: titheBranches.map((_, i) => i + 1).concat(titheBranches.length + 1) },
    { title: 'Welfare dues collected against expected', head: ['Branch', 'Members who pay', 'Expected', 'Collected', 'Share'], rows: r.dues.map((d) => [ledgerName(d.branch), String(d.members), ghs(d.expected), ghs(d.collected), pct(d.collected, d.expected)]), numeric: [1, 2, 3, 4] },
    { title: 'Pledges by project and branch', head: ['Project', 'Branch', 'Pledged', 'Received', 'Left to give'], rows: r.pledges.flatMap((p) => p.rows.map((x) => [p.campaign.name, ledgerName(x.branch), ghs(x.pledged), ghs(x.received), ghs(x.left)])), numeric: [2, 3, 4] },
    { title: 'Logged by members against entered by treasurers', head: ['Income', 'Logged by members', 'Entered by treasurers'], rows: Object.entries(r.split).map(([c, v]) => [c, ghs(v.portal), ghs(v.treasurer)]), numeric: [1, 2] },
    { title: 'By method', head: ['Method', 'Amount'], rows: METHOD_ORDER.map((m) => [METHOD_LABEL[m], ghs(r.methods[m] ?? 0)]), numeric: [1] },
    { title: 'Waiting payments', head: ['Waiting now', 'Amount waiting', `Waiting over ${flagDays} days`, 'Average days to confirm'], rows: [[String(r.waiting.waiting), ghs(r.waiting.waitingAmount), String(r.waiting.over), r.waiting.averageDays === null ? '—' : r.waiting.averageDays.toFixed(1)]], numeric: [0, 1, 2, 3] },
  ];
  const where = scope === 'all' ? 'All branches' : scope.map(ledgerName).join(', ');
  const excel = () => downloadCsv(`member-giving-${year}-${scope === 'all' ? 'all' : scope.join('-')}.csv`, tables().flatMap((t) => [[t.title], t.head, ...t.rows, []]));
  const pdf = () => printTables({ church: receipts.header, title: `Member giving ${year}`, subtitle: `${where} · amounts in GHS`, tables: tables() });

  return (
    <div className="space-y-6" data-gr>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} className={`${inputClass} h-10 w-auto!`} data-gr-year>
            {['2026', '2025'].map((y) => <option key={y}>{y}</option>)}
          </select>
          {actor.role === 'hq-finance' && (
            <select aria-label="Branch" value={pick} onChange={(e) => setPick(e.target.value as LedgerId | '')} className={`${inputClass} h-10 w-auto!`} data-gr-branch>
              <option value="">All branches</option>
              {LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={excel} className={`${secondaryButton} inline-flex items-center gap-1.5`} data-gr-excel><FileSpreadsheet className="h-4 w-4" />Excel</button>
          <button type="button" onClick={pdf} className={`${secondaryButton} inline-flex items-center gap-1.5`} data-gr-pdf><FileText className="h-4 w-4" />PDF</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile icon={<Inbox />} value={fmtGhsShort(r.total)} label={`Tithes, welfare and pledges in ${year}`} />
        <KpiTile icon={<Smartphone />} value={pct(portal, r.total)} label="Logged by members in the app" />
        <KpiTile icon={<UserCog />} value={String(r.waiting.waiting)} label="Payments waiting now" />
        <KpiTile icon={<Clock />} value={r.waiting.averageDays === null ? '—' : `${r.waiting.averageDays.toFixed(1)} days`} label="Average time to confirm" />
      </div>

      <FinCard title="Tithes by month and branch">
        <Grid head={['Month', ...titheBranches.map(ledgerName), 'Total']} rows={r.tithes.map((t) => [monthShort(t.month), ...titheBranches.map((b) => fmtGhs(t.byBranch.get(b) ?? 0)), <b key="t">{fmtGhs(t.total)}</b>])} empty="No tithes this year." data="tithes" />
      </FinCard>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <FinCard title="Welfare dues collected against expected">
          <Grid head={['Branch', 'Members', 'Expected', 'Collected', 'Share']} rows={r.dues.map((d) => [ledgerName(d.branch), String(d.members), fmtGhs(d.expected), fmtGhs(d.collected), pct(d.collected, d.expected)])} empty="No members pay dues here." data="dues" />
          <p className="mt-3 text-[12px] text-[#5C636B]">Months due so far. Excused months are not expected.</p>
        </FinCard>
        <FinCard title="By method">
          <Grid head={['Method', 'Amount', 'Share']} rows={METHOD_ORDER.map((m) => [METHOD_LABEL[m], fmtGhs(r.methods[m] ?? 0), pct(r.methods[m] ?? 0, r.total)])} empty="" data="methods" />
        </FinCard>
      </div>

      <FinCard title="Pledges by project and branch">
        <Grid head={['Project', 'Branch', 'Pledged', 'Received', 'Left to give']} rows={r.pledges.flatMap((p) => p.rows.map((x) => [p.campaign.name, ledgerName(x.branch), fmtGhs(x.pledged), fmtGhs(x.received), fmtGhs(x.left)]))} empty="No pledges here." data="pledges" />
        <p className="mt-3 text-[12px] text-[#5C636B]">Pledged and left to give follow the member’s branch; received follows where the money came in.</p>
      </FinCard>

      <FinCard title="Logged by members against entered by treasurers">
        <Grid head={['Income', 'Logged by members', 'Entered by treasurers', 'Total']} rows={Object.entries(r.split).map(([c, v]) => [c === PURPOSE_CATEGORY.welfare ? 'Welfare dues' : c, fmtGhs(v.portal), fmtGhs(v.treasurer), fmtGhs(v.portal + v.treasurer)])} empty="" data="split" />
        <p className="mt-3 text-[12px] text-[#5C636B]">Confirmed payments only. These totals are the same posted income the weekly and monthly reports use.</p>
      </FinCard>
    </div>
  );
}

function Grid({ head, rows, empty, data }: { head: string[]; rows: ReactNode[][]; empty: string; data: string }) {
  if (!rows.length) return <p className="py-4 text-[13px] text-[#5C636B]">{empty}</p>;
  return (
    <div className="-mx-6 overflow-x-auto">
      <table className="w-full min-w-[520px] text-[13px]" data-gr-table={data}>
        <thead>
          <tr className="border-b border-[#EEF1F6] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
            {head.map((h, i) => <th key={h + i} className={`py-2 ${i === 0 ? 'pl-6 text-left' : 'text-right'} ${i === head.length - 1 ? 'pr-6' : 'pr-3'}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={n} className="border-b border-[#EEF1F6] last:border-0">
              {r.map((c, i) => <td key={i} className={`py-2.5 ${i === 0 ? 'pl-6 font-semibold text-[#1B2A4E]' : 'text-right tabular-nums text-[#363F48]'} ${i === r.length - 1 ? 'pr-6' : 'pr-3'}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
