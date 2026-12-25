import { ForecastCard } from './ForecastCard';
import { useMemo } from 'react';
import { scopeName } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { Ctx } from '../../analytics/service';
import { comparePeriod } from '../../analytics/filters';
import * as Z from '../../analytics/explore5';
import { fmtCount, fmtGhs, fmtPct } from '../../analytics/rules';
import { addDays, fmtMonth, monthEnd } from '../../analytics/time';
import { AttentionItem, AttentionList, BarList, ChartCard, DetailTable, KeyMessage, KpiRow, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { BRAND, colorAt } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { usePageCtx, usePeople } from './pageKit';

const ledgerLabel = (l: string) => (l === 'hq' ? 'HQ Central' : scopeName(l as BranchId));
const short = (d: string) => d.replace(/ \(.*\)/, '');

function useFinanceData(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    // Category change always compares with the period just before, even when comparison is off.
    const prev = pc.prev ?? comparePeriod(period, 'previous')!;
    // Monthly line over at least 12 months so a short period still shows the pattern around it.
    const from = addDays(period.to, -364) < period.from ? addDays(period.to, -364) : period.from;
    const months = Z.monthlyMoney(ctx, branches, from < ctx.idx.ds.start ? ctx.idx.ds.start : from, period.to);
    const reports = Z.reportRows(ctx, period, branches);
    const remittances = Z.remittanceRows(ctx, period, branches);
    const recon = Z.reconciliationRows(ctx, period, branches);
    const controls = Z.controlCounts(ctx, period, branches);
    const incomeChange = Z.categoryChange(ctx, period, prev, branches, 'Income');
    const expenseChange = Z.categoryChange(ctx, period, prev, branches, 'Expense');
    // Totals are hidden from roles without the finance totals permission.
    const open = pc.metric('finance.income').state !== 'no-access';
    return { ...pc, prev, months, reports, remittances, recon, controls, incomeChange, expenseChange, open };
  }, [ctx, pc, period, branches]);
}

type FData = ReturnType<typeof useFinanceData>;

function financeAttention(d: FData): AttentionItem[] {
  const missing = d.reports.filter((r) => r.missing);
  const returned = d.reports.filter((r) => r.returned);
  const waiting = d.remittances.filter((r) => r.status !== 'Confirmed');
  const open = d.recon.flatMap((r) => r.open.map((a) => `${a} (${fmtMonth(r.month)})`));
  return [
    { key: 'missing', title: 'branches have a weekly report not submitted', detail: missing.map((r) => ledgerLabel(r.ledgerId)).join(', ') || 'None.', count: missing.length, actions: [{ label: 'Open weekly reports', to: '/finance/reports' }] },
    { key: 'returned', title: 'weekly reports were returned for correction', detail: returned.map((r) => ledgerLabel(r.ledgerId)).join(', ') || 'None.', count: returned.reduce((n, r) => n + r.returned, 0), actions: [{ label: 'Open weekly reports', to: '/finance/reports' }] },
    { key: 'remit', title: 'remittances are waiting or differ from the amount sent', detail: waiting.map((r) => `${ledgerLabel(r.ledgerId)} ${fmtMonth(r.month)}: ${r.status.toLowerCase()}`).join(', ') || 'None.', count: waiting.length, actions: [{ label: 'Open remittances', to: '/finance/remittances' }] },
    { key: 'recon', title: 'accounts are not reconciled', detail: open.join(', ') || 'None.', count: open.length, actions: [{ label: 'Open reconciliation', to: '/finance/reconcile' }] },
  ];
}

function NotOpen() {
  return <KeyMessage>Finance totals are not open to your role. Ask the Church Treasurer for the figures you need.</KeyMessage>;
}

function MonthlyCard({ d, search, accent }: { d: FData; search: string; accent: string }) {
  const done = d.months.filter((m) => !m.partial);
  const last = done[done.length - 1];
  const point = (m: (typeof d.months)[number]) => (monthEnd(m.month) > d.period.to ? d.period.to : monthEnd(m.month));
  return (
    <ChartCard
      accent={accent}
      title={last ? `${fmtMonth(last.month)}: ${fmtGhs(last.income)} in, ${fmtGhs(last.expense)} out` : 'Income and expenses by month'}
      unit="GHS per month"
      period="Last 12 months"
      metricKey="finance.net"
      tab="finance"
      search={search}
      summary={d.months.map((m) => `${fmtMonth(m.month)}: income ${fmtGhs(m.income)}, expenses ${fmtGhs(m.expense)}`).join('; ')}
      table={{ headers: ['Month', 'Income', 'Expenses', 'Net'], rows: d.months.map((m) => [`${fmtMonth(m.month)}${m.partial ? ' (so far)' : ''}`, fmtGhs(m.income), fmtGhs(m.expense), fmtGhs(m.income - m.expense)]) }}
      note="Transfers between branches and HQ Central are not income or expenses. The last month may be part of a month."
    >
      <TimeChart
        unit="GHS"
        showSpecial={false}
        series={[
          { key: 'income', label: 'Income', color: '#3BA776', points: d.months.map((m) => ({ date: point(m), value: m.income / 100 })) },
          { key: 'expense', label: 'Expenses', color: BRAND.coral, points: d.months.map((m) => ({ date: point(m), value: m.expense / 100 })) },
        ]}
      />
    </ChartCard>
  );
}

function PartsCard({ title, unit, parts, metricKey, d, search, accent, colors, note }: { title: string; unit: string; parts: Z.Part[]; metricKey: string; d: FData; search: string; accent: string; colors?: string[]; note?: string }) {
  const total = parts.reduce((n, x) => n + x.value, 0);
  const top = [...parts].sort((a, b) => b.value - a.value)[0];
  return (
    <ChartCard
      accent={accent}
      title={top && total ? `${title}: ${top.label} is ${fmtPct(top.value / total)}` : title}
      unit={unit}
      period={d.period.label}
      metricKey={metricKey}
      tab="finance"
      search={search}
      summary={parts.map((x) => `${x.label}: ${fmtGhs(x.value)}`).join('; ')}
      table={{ headers: [title, 'GHS', 'Share'], rows: parts.map((x) => [x.label, fmtGhs(x.value), total ? fmtPct(x.value / total) : '']) }}
      note={note}
    >
      <BarList colors={colors} items={parts.map((x) => ({ key: x.key, label: x.label, value: x.value, display: `${fmtGhs(x.value)} (${total ? fmtPct(x.value / total) : '0%'})` }))} />
    </ChartCard>
  );
}

function ChangeCard({ rows, type, d, search, accent }: { rows: ReturnType<typeof Z.categoryChange>; type: 'Income' | 'Expense'; d: FData; search: string; accent: string }) {
  const sorted = [...rows].map((r) => ({ ...r, diff: r.now - r.before })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  const top = sorted[0];
  const goodUp = type === 'Income';
  return (
    <ChartCard
      accent={accent}
      title={top ? `${top.label} changed most: ${top.diff >= 0 ? 'up' : 'down'} ${fmtGhs(Math.abs(top.diff))}` : `${type} by category compared with before`}
      unit={`Change in GHS against ${d.prev.label}`}
      period={d.period.label}
      metricKey="finance.byCategory"
      tab="finance"
      search={search}
      summary={sorted.map((r) => `${r.label}: ${fmtGhs(r.now)} against ${fmtGhs(r.before)}`).join('; ')}
      table={{ headers: ['Category', 'This period', 'Before', 'Change'], rows: sorted.map((r) => [r.label, fmtGhs(r.now), fmtGhs(r.before), `${r.diff >= 0 ? '+' : '−'}${fmtGhs(Math.abs(r.diff))}`]) }}
    >
      <BarList
        items={sorted.slice(0, 8).map((r) => ({ key: r.key, label: r.label, value: Math.abs(r.diff), display: `${r.diff >= 0 ? '+' : '−'}${fmtGhs(Math.abs(r.diff))}`, sub: `${fmtGhs(r.now)} against ${fmtGhs(r.before)}` }))}
        colors={sorted.slice(0, 8).map((r) => ((r.diff >= 0) === goodUp ? '#3BA776' : BRAND.coral))}
      />
    </ChartCard>
  );
}

function TimelinessCard({ d, search, accent }: { d: FData; search: string; accent: string }) {
  const rows = d.reports.filter((r) => r.due);
  return (
    <ChartCard
      accent={accent}
      title={rows.every((r) => r.onTime === r.due) ? 'Every branch submitted its weekly reports on time' : `${rows.filter((r) => r.onTime < r.due).length} branches missed or were late with a weekly report`}
      unit="Share of weekly reports submitted by the due day"
      period={d.period.label}
      metricKey="finance.reportsOnTime"
      tab="finance"
      search={search}
      summary={rows.map((r) => `${ledgerLabel(r.ledgerId)}: ${r.onTime} of ${r.due} on time`).join('; ')}
      table={{ headers: ['Branch', 'Reports due', 'On time', 'Late', 'Not submitted', 'Returned'], rows: rows.map((r) => [ledgerLabel(r.ledgerId), r.due, r.onTime, r.late, r.missing, r.returned]) }}
      note="Weekly reports are kept from week 41 (October 2026)."
    >
      <BarList max={1} items={rows.map((r) => ({ key: r.ledgerId, label: ledgerLabel(r.ledgerId), value: r.onTime / r.due, display: `${r.onTime} of ${r.due}`, sub: [r.missing ? `${r.missing} not submitted` : '', r.returned ? `${r.returned} returned` : ''].filter(Boolean).join(', ') || undefined }))} colors={rows.map((r) => (r.onTime === r.due ? '#3BA776' : r.onTime / r.due >= 0.9 ? BRAND.amber : BRAND.coral))} />
    </ChartCard>
  );
}

/* ---------------- pages ---------------- */

export function FinanceOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useFinanceData(ctx);
  const { open: openPeople, modal } = usePeople(ctx);
  const inc = d.metric('finance.income');
  const exp = d.metric('finance.expenses');
  const net = d.metric('finance.net');
  return (
    <>
      <KpiRow search={search} results={['finance.income', 'finance.expenses', 'finance.net', 'finance.cashCover'].map((k) => d.metric(k))} />
      {d.open ? (
        <>
          <KeyMessage>{inc.state === 'ok' && exp.state === 'ok' ? `${inc.display} came in and ${exp.display} went out in the ${d.period.label.charAt(0).toLowerCase()}${d.period.label.slice(1)}, leaving ${net.display}.` : `Income: ${inc.display}.`}</KeyMessage>
          <MonthlyCard d={d} search={search} accent={colorAt(0)} />
          <div className="grid gap-6 xl:grid-cols-2">
            <PartsCard title="Income by category" unit="GHS" parts={Z.incomeParts(ctx, d.period, d.branches, 'category')} metricKey="finance.byCategory" d={d} search={search} accent={colorAt(1)} />
            <PartsCard title="Income by method" unit="GHS" parts={Z.incomeParts(ctx, d.period, d.branches, 'method')} metricKey="finance.byCategory" d={d} search={search} accent={colorAt(2)} />
            <TimelinessCard d={d} search={search} accent={colorAt(3)} />
            <ChangeCard rows={d.expenseChange} type="Expense" d={d} search={search} accent={colorAt(4)} />
          </div>
          <InsightPanel ctx={ctx} page="finance" onPeople={openPeople} />
          <AttentionList items={financeAttention(d)} empty="Nothing in finance needs attention right now." />
          <MonthTable d={d} />
        </>
      ) : (
        <NotOpen />
      )}
      {modal}
    </>
  );
}

function MonthTable({ d }: { d: FData }) {
  return (
    <DetailTable
      title="Months"
      download={`finance by month ${d.period.label}`}
      caption="Income, expenses and net by month"
      rows={[...d.months].reverse()}
      columns={[
        { key: 'month', label: 'Month', value: (m) => `${fmtMonth(m.month)}${m.partial ? ' (so far)' : ''}` },
        { key: 'income', label: 'Income', numeric: true, value: (m) => fmtGhs(m.income) },
        { key: 'expense', label: 'Expenses', numeric: true, value: (m) => fmtGhs(m.expense) },
        { key: 'net', label: 'Net', numeric: true, value: (m) => `${m.income - m.expense < 0 ? '−' : ''}${fmtGhs(Math.abs(m.income - m.expense))}` },
      ]}
    />
  );
}

export function FinanceIncome({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useFinanceData(ctx);
  const { open, modal } = usePeople(ctx);
  const pa = Z.perAttendanceParts(ctx, d.period, d.branches);
  const inc = d.metric('finance.income');
  const cat = d.metric('finance.byCategory');
  return (
    <>
      <KpiRow search={search} results={['finance.income', 'finance.byCategory', 'finance.perAttendance', 'finance.net'].map((k) => d.metric(k))} />
      {d.open ? (
        <>
          <KeyMessage>{inc.state === 'ok' ? `${inc.display} came in. ${cat.note ?? ''}` : `Income: ${inc.display}.`}</KeyMessage>
          <ChangeCard rows={d.incomeChange} type="Income" d={d} search={search} accent={colorAt(0)} />
          <ForecastCard ctx={ctx} search={search} measure="income" accent={colorAt(5)} />
          <div className="grid gap-6 xl:grid-cols-2">
            <PartsCard title="Income by branch" unit="GHS" parts={Z.incomeParts(ctx, d.period, d.branches, 'branch')} metricKey="finance.byCategory" d={d} search={search} accent={colorAt(1)} note="Shown to see where giving comes from, not to rank branches." />
            <PartsCard title="Income by service" unit="GHS" parts={Z.incomeParts(ctx, d.period, d.branches, 'service')} metricKey="finance.byCategory" d={d} search={search} accent={colorAt(2)} />
            <PartsCard title="Income by method" unit="GHS" parts={Z.incomeParts(ctx, d.period, d.branches, 'method')} metricKey="finance.byCategory" d={d} search={search} accent={colorAt(3)} />
            <ChartCard
              accent={colorAt(4)}
              title={pa.attendance ? `GHS ${(pa.income / pa.attendance / 100).toFixed(0)} of Sunday income for each person attending` : 'Income per attendance'}
              unit="Sunday income ÷ Sunday attendance, same services"
              period={d.period.label}
              metricKey="finance.perAttendance"
              tab="finance"
              search={search}
              summary={pa.byBranch.map((b) => `${b.label}: ${fmtGhs(b.value)}`).join('; ')}
              table={{ headers: ['Branch', 'Per attendance', 'Sundays with both recorded'], rows: pa.byBranch.map((b) => [b.label, b.services ? fmtGhs(b.value) : 'Not enough', b.services]) }}
              note="Only Sundays with both income and attendance recorded are counted. This describes giving at services; it never judges anyone."
            >
              <BarList items={pa.byBranch.filter((b) => b.services).map((b) => ({ key: b.key, label: b.label, value: b.value, display: fmtGhs(b.value), sub: `${b.services} Sundays` }))} />
            </ChartCard>
          </div>
          <InsightPanel ctx={ctx} page="finance" onPeople={open} />
        </>
      ) : (
        <NotOpen />
      )}
      {modal}
    </>
  );
}

export function FinanceExpenses({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useFinanceData(ctx);
  const { open, modal } = usePeople(ctx);
  const parts = Z.expenseParts(ctx, d.period, d.branches);
  const exp = d.metric('finance.expenses');
  const top = [...parts].sort((a, b) => b.value - a.value)[0];
  const total = parts.reduce((n, x) => n + x.value, 0);
  return (
    <>
      <KpiRow search={search} results={['finance.expenses', 'finance.net', 'finance.cashCover', 'finance.controls'].map((k) => d.metric(k))} />
      {d.open ? (
        <>
          <KeyMessage>{exp.state === 'ok' && top ? `${exp.display} spent. ${top.label} is the largest category (${fmtPct(top.value / total)}).` : `Expenses: ${exp.display}.`}</KeyMessage>
          <ChartCard
            accent={colorAt(0)}
            title={`Spending across the ${parts.length} expense categories`}
            unit="GHS"
            period={d.period.label}
            metricKey="finance.byCategory"
            tab="finance"
            search={search}
            summary={parts.map((x) => `${x.label}: ${fmtGhs(x.value)}`).join('; ')}
            table={{ headers: ['Category', 'GHS', 'Share'], rows: parts.map((x) => [x.label, fmtGhs(x.value), total ? fmtPct(x.value / total) : '']) }}
            note="Every category is listed, with GHS 0 where nothing was spent."
          >
            <BarList items={parts.map((x) => ({ key: x.key, label: x.label, value: x.value, display: x.value ? `${fmtGhs(x.value)} (${fmtPct(x.value / total)})` : 'GHS 0' }))} />
          </ChartCard>
          <div className="grid gap-6 xl:grid-cols-2">
            <ChangeCard rows={d.expenseChange} type="Expense" d={d} search={search} accent={colorAt(1)} />
            <MonthlyCard d={d} search={search} accent={colorAt(2)} />
          </div>
          <InsightPanel ctx={ctx} page="finance" onPeople={open} />
          <AttentionList items={financeAttention(d).slice(3)} empty="Every account is reconciled." />
        </>
      ) : (
        <NotOpen />
      )}
      {modal}
    </>
  );
}

export function FinanceGivers({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useFinanceData(ctx);
  const { open, modal } = usePeople(ctx);
  const g = d.metric('finance.givers');
  const counts = useMemo(() => (g.state === 'ok' ? Z.giverCounts(ctx, d.period, d.branches) : null), [ctx, d.period, d.branches, g.state]);
  return (
    <>
      <KpiRow search={search} results={['finance.givers', 'finance.topShare', 'finance.income', 'finance.byCategory'].map((k) => d.metric(k))} />
      {g.state === 'no-access' ? (
        <KeyMessage>Named giver counts are open only to the Church Treasurer, and to the General Overseer by grant in Settings &gt; Access.</KeyMessage>
      ) : (
        <KeyMessage>{counts ? `${fmtCount(counts.named)} people gave by name: ${fmtCount(counts.regular)} regularly, ${fmtCount(counts.new)} for the first time, and ${fmtCount(counts.lapsed)} who gave before have not given this period.` : `Named givers: ${g.display}.`}</KeyMessage>
      )}
      {counts && (
        <ChartCard
          accent={colorAt(0)}
          title="Named givers, as counts only"
          unit="People"
          period={d.period.label}
          metricKey="finance.givers"
          tab="finance"
          search={search}
          summary={`Named ${counts.named}, regular ${counts.regular}, new ${counts.new}, lapsed ${counts.lapsed}.`}
          table={{ headers: ['Group', 'People'], rows: [['Gave by name', counts.named], ['Regular (2 of the last 3 months)', counts.regular], ['First time', counts.new], ['Lapsed (gave in the 90 days before, not since)', counts.lapsed]] }}
          note="Givers are never listed or ranked by amount, and giving is never used to judge anyone's commitment."
        >
          <BarList colors={[BRAND.blue, '#3BA776', BRAND.sky, BRAND.amber]} items={[{ key: 'named', label: 'Gave by name', value: counts.named }, { key: 'regular', label: 'Regular givers', value: counts.regular }, { key: 'new', label: 'First time givers', value: counts.new }, { key: 'lapsed', label: 'Lapsed givers', value: counts.lapsed }]} />
        </ChartCard>
      )}
      <InsightPanel ctx={ctx} page="finance" onPeople={open} />
      {modal}
    </>
  );
}

export function FinanceControls({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useFinanceData(ctx);
  const { open, modal } = usePeople(ctx);
  const ot = d.metric('finance.reportsOnTime');
  const rem = d.metric('finance.remittance');
  return (
    <>
      <KpiRow search={search} results={['finance.reportsOnTime', 'finance.remittance', 'finance.reconciliation', 'finance.controls'].map((k) => d.metric(k))} />
      {d.open ? (
        <>
          <KeyMessage>
            {ot.state === 'ok' ? `${short(ot.display)} of weekly reports were submitted on time` : 'Weekly reports: not available'}
            {rem.state === 'ok' ? `, and ${rem.display} of remittances is confirmed. ${rem.note ?? ''}` : '.'}
          </KeyMessage>
          <TimelinessCard d={d} search={search} accent={colorAt(0)} />
          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard
              accent={colorAt(1)}
              title="Remittances: expected, sent and confirmed"
              unit="GHS"
              period={d.period.label}
              metricKey="finance.remittance"
              tab="finance"
              search={search}
              summary={d.remittances.map((r) => `${ledgerLabel(r.ledgerId)} ${fmtMonth(r.month)}: ${r.status}`).join('; ')}
              table={{ headers: ['Branch', 'Month', 'Expected', 'Sent', 'Confirmed', 'Status'], rows: d.remittances.map((r) => [ledgerLabel(r.ledgerId), fmtMonth(r.month), fmtGhs(r.expected), fmtGhs(r.sent), fmtGhs(r.confirmed), r.status]) }}
              note="Expected under the basis in Settings > Finance. Remittances are recorded from October 2026."
            >
              <BarList
                colors={['#3BA776', BRAND.amber, BRAND.coral, BRAND.sky]}
                items={(['Confirmed', 'Awaiting confirmation', 'Amount differs', 'Not sent'] as const).map((s) => ({ key: s, label: s, value: d.remittances.filter((r) => r.status === s).length, display: `${d.remittances.filter((r) => r.status === s).length} remittances` }))}
              />
            </ChartCard>
            <ChartCard
              accent={colorAt(2)}
              title="Returned reports, missing receipts and reversals"
              unit="Items"
              period={d.period.label}
              metricKey="finance.controls"
              tab="finance"
              search={search}
              summary={`Returned ${d.controls.returned}, missing receipts ${d.controls.missingReceipts}, reversals ${d.controls.reversals}.`}
              table={{ headers: ['Item', 'Count'], rows: [['Weekly reports returned', d.controls.returned], ['Expenses without a receipt', d.controls.missingReceipts], ['Reversals', d.controls.reversals]] }}
              note={`${fmtCount(d.controls.checked)} expenses recorded in the app were checked for receipts; entries brought forward from the books are not.`}
            >
              <BarList colors={[BRAND.amber, BRAND.coral, BRAND.plum]} items={[{ key: 'ret', label: 'Weekly reports returned', value: d.controls.returned }, { key: 'rec', label: 'Expenses without a receipt', value: d.controls.missingReceipts }, { key: 'rev', label: 'Reversals', value: d.controls.reversals }]} />
            </ChartCard>
            <ChartCard
              accent={colorAt(3)}
              title="Accounts reconciled by month"
              unit="Share of MoMo, POS and bank accounts reconciled"
              period={d.period.label}
              metricKey="finance.reconciliation"
              tab="finance"
              search={search}
              summary={d.recon.map((r) => `${fmtMonth(r.month)}: ${r.reconciled} of ${r.accounts}`).join('; ')}
              table={{ headers: ['Month', 'Accounts', 'Reconciled', 'Still open'], rows: d.recon.map((r) => [fmtMonth(r.month), r.accounts, r.reconciled, r.open.join(', ')]) }}
              note="Cash is counted, not reconciled. Months that have not ended are left out."
            >
              {d.recon.length ? <BarList max={1} items={d.recon.map((r) => ({ key: r.month, label: fmtMonth(r.month), value: r.reconciled / r.accounts, display: `${r.reconciled} of ${r.accounts}`, sub: r.open.length ? `Open: ${r.open.join(', ')}` : undefined }))} colors={d.recon.map((r) => (r.open.length ? BRAND.amber : '#3BA776'))} /> : <p className="text-[13px] text-[#5C636B]">No ended months with reconciliations in this period.</p>}
            </ChartCard>
          </div>
          <InsightPanel ctx={ctx} page="finance" onPeople={open} />
          <AttentionList items={financeAttention(d)} empty="Nothing in finance needs attention right now." />
          <DetailTable<Z.RemittanceRow>
            title="Remittances"
            download={`remittances ${d.period.label}`}
            caption="Remittances due in the period"
            rows={d.remittances}
            empty="No remittance fell due in this period."
            columns={[
              { key: 'branch', label: 'Branch', value: (r) => ledgerLabel(r.ledgerId) },
              { key: 'month', label: 'For', value: (r) => fmtMonth(r.month) },
              { key: 'expected', label: 'Expected', numeric: true, value: (r) => fmtGhs(r.expected) },
              { key: 'sent', label: 'Sent', numeric: true, value: (r) => fmtGhs(r.sent) },
              { key: 'confirmed', label: 'Confirmed', numeric: true, value: (r) => fmtGhs(r.confirmed) },
              { key: 'status', label: 'Status', value: (r) => r.status },
            ]}
          />
        </>
      ) : (
        <NotOpen />
      )}
      {modal}
    </>
  );
}
