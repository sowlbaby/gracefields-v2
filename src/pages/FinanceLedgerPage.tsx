import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bookmark,
  ClipboardList,
  FileWarning,
  Hourglass,
  LayoutGrid,
  List,
  Lock,
  Paperclip,
  Search,
  SlidersHorizontal,
  Tags,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { EntryDrawer } from '../components/finance/EntryDrawer';
import { FinanceRecordActions, FinanceToast } from '../components/finance/FinanceRecordActions';
import { canSeeEntries } from '../components/finance/financeAccess';
import { FinCard, FinanceHeroCard, KpiTile, LedgerChip, LevelSwitcher, MethodIcon, Restricted, heroGhostButtonClass, useToast } from '../components/finance/financeUi';
import { useFinanceLevel } from '../components/finance/useFinanceLevel';
import { EmptyState } from '../components/ui';
import { useFinance } from '../context/FinanceContext';
import {
  DEMO_TODAY,
  DEPARTMENTS,
  FinanceEntry,
  SERVICE_OPTIONS,
  fmtDate,
  fmtGhs,
  ledgerName,
} from '../data/financeData';
import { useFinanceLists, useIndividualGiving } from '../settings/useProcessRules';

type Kind = 'Income' | 'Expense';

interface Filters {
  from: string;
  to: string;
  category: string;
  method: string;
  service: string;
  department: string;
  payee: string;
  giver: string;
  recordedBy: string;
  attachment: '' | 'yes' | 'no';
}
const EMPTY: Filters = { from: '', to: '', category: '', method: '', service: '', department: '', payee: '', giver: '', recordedBy: '', attachment: '' };
type Sort = 'newest' | 'oldest' | 'high' | 'low';
interface SavedView {
  name: string;
  filters: Filters;
  tab: string;
}

const TABS: Record<Kind, { id: string; label: string; test: (e: FinanceEntry) => boolean }[]> = {
  Income: [
    { id: 'all', label: 'All', test: () => true },
    { id: 'collections', label: 'Service collections', test: (e) => e.source === 'Collection sheet' },
    { id: 'named', label: 'Named giving', test: (e) => !!e.giverName },
    { id: 'anonymous', label: 'Anonymous', test: (e) => !!e.anonymous },
    { id: 'reversed', label: 'Reversed', test: (e) => e.status === 'Reversed' },
  ],
  Expense: [
    { id: 'all', label: 'All', test: () => true },
    { id: 'missing', label: 'Missing receipt', test: (e) => !e.attachment },
    { id: 'pending', label: 'Awaiting approval', test: (e) => e.status === 'Pending approval' },
    { id: 'reversed', label: 'Reversed', test: (e) => e.status === 'Reversed' },
  ],
};

const PAGE = 50;
const viewsKey = (k: Kind) => `gracefields_finance_views_${k.toLowerCase()}`;
function loadViews(k: Kind): SavedView[] {
  try {
    return JSON.parse(localStorage.getItem(viewsKey(k)) ?? '[]');
  } catch {
    return [];
  }
}
function storeViews(k: Kind, v: SavedView[]) {
  try {
    localStorage.setItem(viewsKey(k), JSON.stringify(v));
  } catch {
    /* storage blocked: views last for this visit only */
  }
}

const counted = (e: FinanceEntry) => e.status === 'Posted';
const sum = (l: FinanceEntry[]) => l.reduce((a, e) => a + e.amount, 0);

export function FinanceLedgerPage({ kind }: { kind: Kind }) {
  const { incomeAll, expenseAll, methodsAll } = useFinanceLists();
  const navigate = useNavigate();
  const { access, view, setView } = useFinanceLevel();
  const { entries, isLocked } = useFinance();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(() => (params.get('missing') ? 'missing' : 'all'));
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [sheetId, setSheetId] = useState(() => params.get('sheet') ?? '');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [layout, setLayout] = useState<'list' | 'grid'>('list');
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<FinanceEntry | null>(null);
  const [saved, setSaved] = useState<SavedView[]>(() => loadViews(kind));
  const [toast, showToast] = useToast();

  // Links like ?missing=1 or ?sheet=… set the starting filter once, then leave the URL clean.
  useEffect(() => {
    if (params.get('missing') || params.get('sheet')) setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Switching between Income and Expenses reuses this page, so reset its state (but not on first render).
  const shownKind = useRef(kind);
  useEffect(() => {
    if (shownKind.current === kind) return;
    shownKind.current = kind;
    setTab('all');
    setFilters(EMPTY);
    setSheetId('');
    setSaved(loadViews(kind));
  }, [kind]);
  useEffect(() => setLimit(PAGE), [tab, filters, query, sort, view, sheetId]);

  const individual = useIndividualGiving();
  const inLevel = useMemo(() => entries.filter((e) => e.type === kind && (view === 'church' || e.ledgerId === view)), [entries, kind, view]);
  const recorders = useMemo(() => [...new Set(inLevel.map((e) => e.recordedBy))].sort(), [inLevel]);
  const payees = useMemo(() => [...new Set(inLevel.map((e) => e.payee).filter(Boolean) as string[])].sort(), [inLevel]);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    const f = filters;
    return inLevel.filter(
      (e) =>
        (!sheetId || e.sheetId === sheetId) &&
        (!f.from || e.date >= f.from) &&
        (!f.to || e.date <= f.to) &&
        (!f.category || e.category === f.category) &&
        (!f.method || e.method === f.method) &&
        (!f.service || e.service === f.service) &&
        (!f.department || (e.department ?? 'General') === f.department) &&
        (!f.payee || e.payee === f.payee) &&
        (!f.giver || (individual && e.giverName?.toLowerCase().includes(f.giver.toLowerCase()))) &&
        (!f.recordedBy || e.recordedBy === f.recordedBy) &&
        (!f.attachment || (f.attachment === 'yes') === !!e.attachment) &&
        (!q ||
          e.category.toLowerCase().includes(q) ||
          e.reference?.toLowerCase().includes(q) ||
          e.payee?.toLowerCase().includes(q) ||
          e.description?.toLowerCase().includes(q) ||
          (individual && e.giverName?.toLowerCase().includes(q))),
    );
  }, [inLevel, filters, q, individual, sheetId]);

  if (!access) return <Navigate to="/finance" replace />;
  if (!canSeeEntries(access)) {
    return (
      <div className="space-y-6 pb-10">
        <FinanceHeroCard title={kind === 'Income' ? 'Income ledger' : 'Expense ledger'} subtitle="Entry level detail" />
        <EmptyState icon={<Lock className="h-6 w-6" />} title="Treasury only" description="Your role sees totals on the Finance overview." />
      </div>
    );
  }

  const tabs = TABS[kind];
  const tabDef = tabs.find((t) => t.id === tab) ?? tabs[0];
  const rows = [...filtered.filter(tabDef.test)].sort((a, b) =>
    sort === 'newest' ? b.date.localeCompare(a.date) || b.recordedAt.localeCompare(a.recordedAt) : sort === 'oldest' ? a.date.localeCompare(b.date) : sort === 'high' ? b.amount - a.amount : a.amount - b.amount,
  );
  const live = rows.filter(counted);
  // KPIs follow the filters, not the tab, so the cards stay stable while switching tabs.
  const kpiLive = filtered.filter(counted);
  const entriesLabel = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'entry' : 'entries'}`;
  const activeFilters = Object.entries(filters).filter(([, v]) => v).length + (sheetId ? 1 : 0);
  const setF = (p: Partial<Filters>) => setFilters((f) => ({ ...f, ...p }));
  const showLedger = view === 'church';
  const canBulk = kind === 'Income' && individual && access.recordLedger && access.recordLedger !== 'hq' && view === access.recordLedger;

  const kpis: ReactNode =
    kind === 'Income' ? (
      <>
        <KpiTile float icon={<ArrowDownRight className="h-5 w-5" />} value={fmtGhs(sum(kpiLive))} label={`Income · ${entriesLabel(kpiLive.length)}`} />
        <KpiTile float icon={<ClipboardList className="h-5 w-5" />} value={fmtGhs(sum(kpiLive.filter((e) => e.source === 'Collection sheet')))} label="Service collections" />
        <KpiTile float icon={<UserRound className="h-5 w-5" />} value={individual ? fmtGhs(sum(kpiLive.filter((e) => e.giverName))) : 'Restricted'} label="Named giving" />
        <KpiTile float icon={<Users className="h-5 w-5" />} value={fmtGhs(sum(kpiLive.filter((e) => e.anonymous)))} label="Anonymous giving" />
      </>
    ) : (
      <>
        <KpiTile float icon={<ArrowUpRight className="h-5 w-5" />} value={fmtGhs(sum(kpiLive))} label={`Expenses · ${entriesLabel(kpiLive.length)}`} />
        <KpiTile float icon={<FileWarning className="h-5 w-5" />} value={String(filtered.filter((e) => !e.attachment && e.status !== 'Reversed').length)} label="Missing receipts" />
        <KpiTile float icon={<Hourglass className="h-5 w-5" />} value={String(filtered.filter((e) => e.status === 'Pending approval').length)} label="Awaiting approval" />
        <KpiTile float icon={<Tags className="h-5 w-5" />} value={fmtGhs(Math.max(0, ...expenseAll.map((c) => sum(kpiLive.filter((e) => e.category === c)))))} label="Largest category" />
      </>
    );

  const saveView = () => {
    const name = `View ${saved.length + 1}`;
    const next = [...saved, { name, filters, tab }];
    setSaved(next);
    storeViews(kind, next);
    showToast(`Saved as "${name}"`);
  };

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title={kind === 'Income' ? 'Income ledger' : 'Expense ledger'}
        chip={entriesLabel(rows.length)}
        subtitle={view === 'church' ? 'All ledgers, read only' : `${ledgerName(view)} ledger`}
        toolbar={access.views.length > 1 ? <LevelSwitcher views={access.views} value={view} onChange={setView} /> : <LedgerChip v={view} />}
        actions={
          <>
            {canBulk && (
              <button type="button" onClick={() => navigate('/finance/income/bulk')} className={heroGhostButtonClass}>
                <Users className="h-4 w-4" />
                Bulk tithe entry
              </button>
            )}
            <FinanceRecordActions view={view} onSaved={showToast} />
          </>
        }
        overlapBelow
      />

      <div className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">{kpis}</div>

      {kind === 'Expense' && (
        <div className="mt-6">
          <TopCategories list={inLevel.filter((e) => counted(e) && e.date.startsWith(DEMO_TODAY.slice(0, 7)))} />
        </div>
      )}

      {/* Filter row */}
      <div className="mt-8 space-y-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Entry type">
          {tabs.map((t) => {
            const n = filtered.filter(t.test).length;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${tab === t.id ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}
              >
                {t.label}
                <span className={`text-[11.5px] tabular-nums ${tab === t.id ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{n.toLocaleString()}</span>
              </button>
            );
          })}
          {saved.map((v) => (
            <span key={v.name} className="inline-flex h-10 items-center gap-1 rounded-full border border-dashed border-[#C3CCD9] bg-white pr-1.5 pl-3.5 text-[12.5px] font-bold text-[#2B4373]">
              <button type="button" onClick={() => {
                  setFilters(v.filters);
                  setTab(v.tab);
                }} className="inline-flex items-center gap-1.5">
                <Bookmark className="h-3.5 w-3.5" />
                {v.name}
              </button>
              <button
                type="button"
                aria-label={`Delete ${v.name}`}
                onClick={() => {
                  const next = saved.filter((x) => x.name !== v.name);
                  setSaved(next);
                  storeViews(kind, next);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#F2F4F8]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={kind === 'Income' ? (individual ? 'Search giver, reference or category' : 'Search reference or category') : 'Search payee, reference or description'}
              aria-label="Search entries"
              className="h-11 w-full rounded-full border border-[#DDE0E6] bg-white pr-4 pl-10 text-[13px] outline-none focus:border-[#2B4373]"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters} className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-bold ${showFilters || activeFilters ? 'border-[#2B4373] bg-[#EEF1F6] text-[#1B2A4E]' : 'border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}>
              <SlidersHorizontal className="h-4 w-4" />
              Filters{activeFilters ? ` · ${activeFilters}` : ''}
            </button>
            <button type="button" onClick={saveView} disabled={!activeFilters && tab === 'all'} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] disabled:cursor-not-allowed disabled:opacity-50">
              <Bookmark className="h-4 w-4" />
              Save view
            </button>
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="high">Amount: high to low</option>
              <option value="low">Amount: low to high</option>
            </select>
            <div className="inline-flex rounded-full border border-[#DDE0E6] bg-white p-1" role="group" aria-label="Layout">
              {(['list', 'grid'] as const).map((l) => (
                <button key={l} type="button" aria-pressed={layout === l} aria-label={l === 'list' ? 'List view' : 'Grid view'} onClick={() => setLayout(l)} className={`flex h-9 w-9 items-center justify-center rounded-full ${layout === l ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'}`}>
                  {l === 'list' ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DDE0E6] bg-white p-5 sm:grid-cols-2 xl:grid-cols-4">
            <FilterField label="From"><input type="date" value={filters.from} max={DEMO_TODAY} onChange={(e) => setF({ from: e.target.value })} className={fieldClass} /></FilterField>
            <FilterField label="To"><input type="date" value={filters.to} max={DEMO_TODAY} onChange={(e) => setF({ to: e.target.value })} className={fieldClass} /></FilterField>
            <FilterField label="Category">
              <select value={filters.category} onChange={(e) => setF({ category: e.target.value })} className={fieldClass}>
                <option value="">All categories</option>
                {(kind === 'Income' ? incomeAll : expenseAll).map((c) => <option key={c}>{c}</option>)}
              </select>
            </FilterField>
            <FilterField label="Method">
              <select value={filters.method} onChange={(e) => setF({ method: e.target.value })} className={fieldClass}>
                <option value="">All methods</option>
                {methodsAll.map((m) => <option key={m}>{m}</option>)}
              </select>
            </FilterField>
            {kind === 'Income' ? (
              <>
                <FilterField label="Service">
                  <select value={filters.service} onChange={(e) => setF({ service: e.target.value })} className={fieldClass}>
                    <option value="">Any service</option>
                    {SERVICE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </FilterField>
                <FilterField label="Giver">
                  {individual ? (
                    <input value={filters.giver} onChange={(e) => setF({ giver: e.target.value })} placeholder="Name" className={fieldClass} />
                  ) : (
                    <div className="flex h-11 items-center"><Restricted label="Treasury only" /></div>
                  )}
                </FilterField>
              </>
            ) : (
              <>
                <FilterField label="Department">
                  <select value={filters.department} onChange={(e) => setF({ department: e.target.value })} className={fieldClass}>
                    <option value="">All departments</option>
                    {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </FilterField>
                <FilterField label="Payee">
                  <select value={filters.payee} onChange={(e) => setF({ payee: e.target.value })} className={fieldClass}>
                    <option value="">All payees</option>
                    {payees.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </FilterField>
              </>
            )}
            <FilterField label="Recorded by">
              <select value={filters.recordedBy} onChange={(e) => setF({ recordedBy: e.target.value })} className={fieldClass}>
                <option value="">Anyone</option>
                {recorders.map((r) => <option key={r}>{r}</option>)}
              </select>
            </FilterField>
            <FilterField label={kind === 'Expense' ? 'Receipt' : 'Attachment'}>
              <select value={filters.attachment} onChange={(e) => setF({ attachment: e.target.value as Filters['attachment'] })} className={fieldClass}>
                <option value="">Any</option>
                <option value="yes">{kind === 'Expense' ? 'Has receipt' : 'Has attachment'}</option>
                <option value="no">{kind === 'Expense' ? 'Missing receipt' : 'No attachment'}</option>
              </select>
            </FilterField>
            {sheetId && (
              <FilterField label="Collection sheet">
                <button type="button" onClick={() => setSheetId('')} className="inline-flex h-11 items-center gap-2 text-[12.5px] font-bold text-[#2B4373]">
                  One sheet only <X className="h-3.5 w-3.5" />
                </button>
              </FilterField>
            )}
            <div className="flex items-end sm:col-span-2 xl:col-span-4">
              <button type="button" onClick={() => {
                  setFilters(EMPTY);
                  setSheetId('');
                }} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Clear filters</button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5">
        {rows.length === 0 ? (
          <EmptyState icon={<Search className="h-6 w-6" />} title="No entries match" description="Try another tab or clear the filters." />
        ) : layout === 'grid' ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.slice(0, limit).map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => setOpen(e)} className="flex w-full flex-col gap-2 rounded-2xl border border-[#DDE0E6] bg-white p-5 text-left hover:border-[#93A3BC]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#5C636B]">{fmtDate(e.date)}{showLedger ? ` · ${ledgerName(e.ledgerId)}` : ''}</span>
                    <StatusCell e={e} locked={isLocked(e.ledgerId, e.date)} />
                  </div>
                  <p className={`text-[18px] font-bold tabular-nums ${e.status === 'Reversed' ? 'text-[#8A919A] line-through' : 'text-[#1B2A4E]'}`}>{fmtGhs(e.amount)}</p>
                  <p className="truncate text-[13px] font-semibold text-[#363F48]">{e.category}</p>
                  <p className="flex items-center gap-1.5 truncate text-[12.5px] text-[#5C636B]"><MethodIcon method={e.method} className="h-3.5 w-3.5" />{kind === 'Income' ? <WhoCell e={e} individual={individual} /> : e.payee}</p>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="relative overflow-x-auto rounded-2xl border border-[#DDE0E6] bg-white">
            <table className="w-full min-w-[980px] text-[13px]">
              <thead>
                <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
                  <th className="px-5 py-3">Date</th>
                  {showLedger && <th className="px-3 py-3">Ledger</th>}
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Method</th>
                  <th className="px-3 py-3">{kind === 'Income' ? 'Giver' : 'Payee'}</th>
                  {kind === 'Expense' && <th className="px-3 py-3">Department</th>}
                  <th className="px-3 py-3">Reference</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Recorded by</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, limit).map((e) => (
                  <tr key={e.id} onClick={() => setOpen(e)} className="h-14 cursor-pointer border-t border-[#EEF1F6] hover:bg-[#F7F8FB]">
                    <td className="px-5 whitespace-nowrap text-[#363F48]">{fmtDate(e.date)}</td>
                    {showLedger && <td className="px-3 whitespace-nowrap text-[#363F48]">{ledgerName(e.ledgerId)}</td>}
                    <td className="max-w-[220px] truncate px-3 font-semibold text-[#1B2A4E]">{e.category}</td>
                    <td className="px-3 text-[#2B4373]"><MethodIcon method={e.method} /></td>
                    <td className="max-w-[200px] truncate px-3 text-[#363F48]">
                      {kind === 'Income' ? (
                        <WhoCell e={e} individual={individual} />
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          {e.payee}
                          {!e.attachment && <span title="Missing receipt"><FileWarning className="h-3.5 w-3.5 text-[#E5534B]" aria-label="Missing receipt" /></span>}
                        </span>
                      )}
                    </td>
                    {kind === 'Expense' && <td className="px-3 whitespace-nowrap text-[#5C636B]">{e.department ?? 'General'}</td>}
                    <td className="px-3 whitespace-nowrap text-[#5C636B] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        {e.reference ?? '—'}
                        {e.attachment && <Paperclip className="h-3.5 w-3.5 text-[#8A919A]" aria-label="Has attachment" />}
                      </span>
                    </td>
                    <td className={`px-3 text-right font-bold whitespace-nowrap tabular-nums ${e.status === 'Reversed' ? 'text-[#8A919A] line-through' : 'text-[#1B2A4E]'}`}>{fmtGhs(e.amount)}</td>
                    <td className="px-3 whitespace-nowrap text-[#5C636B]">{e.recordedBy}</td>
                    <td className="px-5"><StatusCell e={e} locked={isLocked(e.ledgerId, e.date)} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="h-14 border-t-2 border-[#1B2A4E]/20 font-bold text-[#1B2A4E]">
                  <td className="px-5" colSpan={showLedger ? 2 : 1}>Total posted</td>
                  <td colSpan={kind === 'Expense' ? 5 : 4} className="px-3 text-[12px] font-semibold text-[#5C636B]">{entriesLabel(live.length)} · reversed and pending excluded</td>
                  <td className="px-3 text-right tabular-nums">{fmtGhs(sum(live))}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {rows.length > limit && (
          <div className="mt-4 text-center">
            <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="text-[13px] font-bold text-[#2B4373] hover:underline">
              Show more ({(rows.length - limit).toLocaleString()} left)
            </button>
          </div>
        )}
      </div>

      <EntryDrawer entry={open ? entries.find((e) => e.id === open.id) ?? open : null} onClose={() => setOpen(null)} onDone={showToast} />
      <FinanceToast message={toast} />
    </div>
  );
}

const fieldClass = 'h-11 w-full rounded-xl border border-[#DDE0E6] bg-white px-3 text-[13px] text-[#363F48] outline-none focus:border-[#2B4373]';
function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-bold text-[#5C636B]">{label}</span>
      {children}
    </label>
  );
}

function WhoCell({ e, individual }: { e: FinanceEntry; individual: boolean }) {
  if (e.anonymous) return <span className="text-[#5C636B] italic">Anonymous</span>;
  if (e.source === 'Collection sheet') return <span className="text-[#5C636B]">Service collection</span>;
  if (e.giverName) return individual ? <>{e.giverName}</> : <Restricted />;
  return <span className="text-[#8A919A]">—</span>;
}

function StatusCell({ e, locked }: { e: FinanceEntry; locked: boolean }) {
  const style = e.status === 'Posted' ? 'bg-[#EEF1F6] text-[#2B4373]' : e.status === 'Reversed' || e.status === 'Rejected' ? 'bg-[#ECEEF2] text-[#5C636B]' : 'bg-[#F0A23B]/15 text-[#8A5A12]';
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${style}`}>{e.status === 'Pending approval' ? 'Awaiting approval' : e.status}</span>
      {locked && <Lock className="h-3.5 w-3.5 text-[#8A919A]" aria-label="Locked week" />}
    </span>
  );
}

function TopCategories({ list }: { list: FinanceEntry[] }) {
  const { expenseAll } = useFinanceLists();
  const total = sum(list);
  const rows = expenseAll.map((c) => ({ c, v: sum(list.filter((e) => e.category === c)) }))
    .filter((r) => r.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 6);
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <FinCard title="Top categories this month" action={<span className="text-[13px] font-bold text-[#1B2A4E] tabular-nums" data-no-count>{fmtGhs(total)}</span>}>
      {rows.length === 0 ? (
        <p className="text-[13px] text-[#5C636B]">No expenses this month yet.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.c}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-[12.5px]">
                <span className="truncate font-semibold text-[#363F48]">{r.c}</span>
                <span className="shrink-0 font-bold text-[#1B2A4E] tabular-nums">
                  {fmtGhs(r.v)} <span className="ml-1 font-semibold text-[#8A919A]">{total ? Math.round((r.v / total) * 100) : 0}%</span>
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#EEF1F6]">
                <div className="h-full rounded-full bg-[#2B4373]" style={{ width: `${(r.v / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </FinCard>
  );
}
