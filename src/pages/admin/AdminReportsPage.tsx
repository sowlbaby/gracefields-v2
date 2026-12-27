import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Boxes,
  ClipboardCheck,
  Download,
  FileText,
  HandHelping,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import {
  isChurchWideUser,
  reachableVaultBranches,
  userBranchIds,
  userHasHqAccess,
  visibleDocs,
} from '../../admin/access';
import { VAULT_CATEGORIES } from '../../admin/categories';
import { daysUntil } from '../../admin/fileService';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { downloadCsv, printLetter } from '../../components/finance/exportUtils';
import { useChurch } from '../../settings/useProcessRules';
import { getBranch, HQ } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import {
  ACard,
  adminDarkBtn,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
} from '../../components/admin/adminUi';

type ReportId =
  | 'vault'
  | 'assets'
  | 'loans'
  | 'compliance'
  | 'supplies'
  | 'registers';

const REPORT_DEFS: {
  id: ReportId;
  title: string;
  subtitle: string;
  icon: typeof FileText;
}[] = [
  { id: 'vault', title: 'Document vault', subtitle: 'Counts by category, access & expiry', icon: FileText },
  { id: 'assets', title: 'Asset register', subtitle: 'Inventory status, condition & value', icon: Boxes },
  { id: 'loans', title: 'Borrowing log', subtitle: 'Equipment out now & overdue returns', icon: HandHelping },
  { id: 'compliance', title: 'Compliance & contracts', subtitle: 'Deadlines, renewals & vendor values', icon: ShieldCheck },
  { id: 'supplies', title: 'Stock & supplies', subtitle: 'Low stock alerts & count variances', icon: ClipboardCheck },
  { id: 'registers', title: 'Church registers', subtitle: 'Baptism, marriage, dedication & funeral', icon: BookOpen },
];

const formatGhs = (v: number) =>
  `GHS ${v.toLocaleString('en-GH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

const scopeLabel = (b: BranchId | 'hq') => (b === 'hq' ? HQ.name : getBranch(b).name);

export function AdminReportsPage() {
  const { user } = useSettings();
  const church = useChurch();
  const {
    docs,
    assets,
    loans,
    compliance,
    contracts,
    stockCounts,
    supplies,
    registers,
  } = useAdmin();

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const reachable = useMemo(() => reachableVaultBranches(user), [user]);

  const [selectedId, setSelectedId] = useState<ReportId>('vault');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const canSeeScope = (b: string) =>
    churchWide || (b === 'hq' ? hasHq : myBranches.includes(b as BranchId));

  const matchesFilter = (b: string) => {
    if (!canSeeScope(b)) return false;
    if (branchFilter === 'all') return true;
    return b === branchFilter;
  };

  // Always filter BEFORE counting.
  const myDocs = useMemo(() => {
    const allowed = visibleDocs(user, docs).filter((d) => d.status !== 'Bin');
    if (branchFilter === 'all') return allowed;
    if (branchFilter === 'hq') return allowed.filter((d) => d.scope === 'hq');
    return allowed.filter((d) => d.scope === 'branch' && d.branchId === branchFilter);
  }, [user, docs, branchFilter]);

  const myAssets = useMemo(
    () => assets.filter((a) => matchesFilter(a.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, branchFilter, churchWide, hasHq, myBranches],
  );
  const myLoans = useMemo(
    () => loans.filter((l) => matchesFilter(l.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loans, branchFilter, churchWide, hasHq, myBranches],
  );
  const myCompliance = useMemo(
    () => compliance.filter((c) => matchesFilter(c.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [compliance, branchFilter, churchWide, hasHq, myBranches],
  );
  const myContracts = useMemo(
    () => contracts.filter((c) => matchesFilter(c.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contracts, branchFilter, churchWide, hasHq, myBranches],
  );
  const mySupplies = useMemo(
    () => supplies.filter((s) => matchesFilter(s.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supplies, branchFilter, churchWide, hasHq, myBranches],
  );
  const myCounts = useMemo(
    () => stockCounts.filter((s) => matchesFilter(s.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stockCounts, branchFilter, churchWide, hasHq, myBranches],
  );
  const myRegisters = useMemo(
    () => registers.filter((r) => matchesFilter(r.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [registers, branchFilter, churchWide, hasHq, myBranches],
  );

  // Active report model (headers + rows + KPIs)
  const report = useMemo(() => {
    const scopeName = branchFilter === 'all' ? (churchWide ? 'All branches' : 'My scope') : scopeLabel(branchFilter as BranchId | 'hq');

    if (selectedId === 'vault') {
      const expiring = myDocs.filter((d) => {
        const n = daysUntil(d.expiryDate);
        return n !== null && n <= 60;
      }).length;
      const held = myDocs.filter((d) => d.legalHold).length;
      const review = myDocs.filter((d) => d.status === 'Needs review').length;
      const rows = VAULT_CATEGORIES.map((cat) => {
        const list = myDocs.filter((d) => d.category === cat.id);
        return [
          cat.label,
          String(list.length),
          String(list.filter((d) => d.accessLevel === 'Confidential' || d.accessLevel === 'Restricted').length),
          String(list.filter((d) => d.status === 'Needs review').length),
          cat.retentionRule,
        ];
      });
      return {
        title: 'Document vault summary',
        scopeName,
        kpis: [
          { label: 'Live files', value: String(myDocs.length) },
          { label: 'Needs review', value: String(review) },
          { label: 'Expiring ≤ 60d', value: String(expiring) },
          { label: 'On legal hold', value: String(held) },
        ],
        headers: ['Category', 'Files', 'Confidential / Restricted', 'Needs review', 'Retention rule'],
        rows,
      };
    }

    if (selectedId === 'assets') {
      const totalVal = myAssets.reduce((sum, a) => sum + a.purchaseCostGhs, 0);
      const outCount = myAssets.filter((a) => a.status === 'Borrowed').length;
      const maintCount = myAssets.filter((a) => a.status === 'In maintenance').length;
      const rows = myAssets.map((a) => [
        a.tag,
        a.name,
        a.category,
        scopeLabel(a.branchId),
        a.condition,
        a.status,
        formatGhs(a.purchaseCostGhs),
      ]);
      return {
        title: 'Asset register & valuation',
        scopeName,
        kpis: [
          { label: 'Total assets', value: String(myAssets.length) },
          { label: 'Total value', value: formatGhs(totalVal) },
          { label: 'Borrowed', value: String(outCount) },
          { label: 'In maintenance', value: String(maintCount) },
        ],
        headers: ['Tag', 'Asset', 'Category', 'Branch', 'Condition', 'Status', 'Cost'],
        rows,
      };
    }

    if (selectedId === 'loans') {
      const active = myLoans.filter((l) => l.status === 'Out');
      const overdue = active.filter((l) => {
        const d = daysUntil(l.dueBack);
        return d !== null && d < 0;
      });
      const returned = myLoans.filter((l) => l.status === 'Returned');
      const rows = myLoans.map((l) => [
        l.reference,
        l.assetName,
        l.borrowerName,
        l.department,
        scopeLabel(l.branchId),
        l.dueBack,
        l.status === 'Out' && (daysUntil(l.dueBack) ?? 0) < 0 ? 'Overdue' : l.status,
      ]);
      return {
        title: 'Equipment borrowing log',
        scopeName,
        kpis: [
          { label: 'Total loans', value: String(myLoans.length) },
          { label: 'Out now', value: String(active.length) },
          { label: 'Overdue', value: String(overdue.length) },
          { label: 'Returned', value: String(returned.length) },
        ],
        headers: ['Ref', 'Asset', 'Borrower', 'Department', 'Branch', 'Due back', 'Status'],
        rows,
      };
    }

    if (selectedId === 'compliance') {
      const overdueC = myCompliance.filter((c) => c.status !== 'Renewed' && (daysUntil(c.dueDate) ?? 0) < 0).length;
      const due60 = myCompliance.filter((c) => {
        if (c.status === 'Renewed') return false;
        const d = daysUntil(c.dueDate);
        return d !== null && d >= 0 && d <= 60;
      }).length;
      const activeVal = myContracts
        .filter((c) => c.status !== 'Terminated' && c.status !== 'Expired')
        .reduce((s, c) => s + c.valueGhs, 0);
      const rows = [
        ...myCompliance.map((c) => [
          c.reference,
          c.title,
          c.kind,
          scopeLabel(c.branchId),
          c.dueDate,
          c.status,
        ]),
        ...myContracts.map((c) => [
          c.reference,
          `${c.title} (${c.vendor})`,
          `Contract · ${c.category}`,
          scopeLabel(c.branchId),
          c.endDate,
          c.status,
        ]),
      ];
      return {
        title: 'Compliance & contracts report',
        scopeName,
        kpis: [
          { label: 'Deadlines', value: String(myCompliance.length) },
          { label: 'Overdue', value: String(overdueC) },
          { label: 'Due ≤ 60d', value: String(due60) },
          { label: 'Active contracts', value: formatGhs(activeVal) },
        ],
        headers: ['Ref', 'Item / Contract', 'Type', 'Branch', 'Due / End date', 'Status'],
        rows,
      };
    }

    if (selectedId === 'supplies') {
      const lowStock = mySupplies.filter((s) => s.quantity <= s.reorderLevel);
      const missingCount = myCounts.reduce(
        (sum, sc) => sum + sc.entries.filter((e) => e.outcome === 'Missing').length,
        0,
      );
      const movedCount = myCounts.reduce(
        (sum, sc) => sum + sc.entries.filter((e) => e.outcome === 'Moved').length,
        0,
      );
      const rows = mySupplies.map((s) => [
        s.sku,
        s.name,
        s.category,
        scopeLabel(s.branchId),
        `${s.quantity} ${s.unit}`,
        `${s.reorderLevel} ${s.unit}`,
        s.quantity <= s.reorderLevel ? 'Low stock' : 'OK',
      ]);
      return {
        title: 'Supplies & stock count variances',
        scopeName,
        kpis: [
          { label: 'Supply lines', value: String(mySupplies.length) },
          { label: 'Low stock', value: String(lowStock.length) },
          { label: 'Count missing', value: String(missingCount) },
          { label: 'Count moved', value: String(movedCount) },
        ],
        headers: ['SKU', 'Item', 'Category', 'Branch', 'On hand', 'Reorder at', 'Status'],
        rows,
      };
    }

    // Registers
    const bapt = myRegisters.filter((r) => r.kind === 'Baptism').length;
    const marr = myRegisters.filter((r) => r.kind === 'Marriage').length;
    const ded = myRegisters.filter((r) => r.kind === 'Child dedication').length;
    const fun = myRegisters.filter((r) => r.kind === 'Funeral').length;
    const rows = myRegisters.map((r) => [
      r.registerNo,
      r.kind === 'Marriage' ? 'Marriage (church record only)' : r.kind,
      r.secondaryName ? `${r.subjectName} & ${r.secondaryName}` : r.subjectName,
      scopeLabel(r.branchId),
      r.eventDate,
      r.officiant,
    ]);
    return {
      title: 'Church registers summary',
      scopeName,
      kpis: [
        { label: 'Baptism', value: String(bapt) },
        { label: 'Marriage (church)', value: String(marr) },
        { label: 'Dedication', value: String(ded) },
        { label: 'Funeral', value: String(fun) },
      ],
      headers: ['Register no.', 'Type', 'Name(s)', 'Branch', 'Date', 'Officiant'],
      rows,
    };
  }, [selectedId, branchFilter, churchWide, myDocs, myAssets, myLoans, myCompliance, myContracts, mySupplies, myCounts, myRegisters]);

  const handleExportCsv = () => {
    const file = `gracefields-admin-${selectedId}-${new Date().toISOString().slice(0, 10)}.csv`;
    downloadCsv(file, [report.headers, ...report.rows]);
    setNotice(`Downloaded ${file}`);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const handlePrint = () => {
    const lines = [
      `Scope: ${report.scopeName} · Generated ${new Date().toISOString().slice(0, 10)}`,
      ...report.kpis.map((k) => `${k.label}: ${k.value}`),
      selectedId === 'registers'
        ? 'Note: Marriage entries are church ceremony records only — not government marriage certificates.'
        : 'Confidentiality notice: Respect document and branch access rules when distributing.',
      ...report.rows.slice(0, 25).map((r) => r.join(' · ')),
      report.rows.length > 25 ? `… and ${report.rows.length - 25} more rows (use CSV export for the complete list).` : '',
    ].filter(Boolean);
    const activeBranch = branchFilter !== 'all' && branchFilter !== 'hq' ? getBranch(branchFilter as BranchId) : getBranch('ahodwo');
    const ok = printLetter({
      church: {
        name: church.name || 'Gracefields Chapel International',
        address: activeBranch.address || activeBranch.name,
        phone: activeBranch.phone || '',
      },
      title: report.title,
      to: `Leadership & Administration (${report.scopeName})`,
      reference: `GFC-RPT-${selectedId.toUpperCase()}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`,
      lines,
    });
    if (!ok) {
      setNotice('Print window was blocked by your browser. Allow pop-ups or use CSV export.');
      window.setTimeout(() => setNotice(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      <ACard>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/admin"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#DDE0E6] text-[#1B2A4E] hover:bg-[#F4F6FA]"
              aria-label="Back to Overview"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h2 className="text-[20px] font-bold text-[#1B2A4E]">Administration reports</h2>
              <p className="text-[12.5px] text-[#5C636B]">
                Scoped to your permitted branches and access level.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter report by branch"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className={`${adminInputCls} !w-auto min-w-[180px]`}
            >
              <option value="all">{churchWide ? 'All branches' : 'All my branches'}</option>
              {reachable.map((b) => (
                <option key={b} value={b}>
                  {scopeLabel(b)}
                </option>
              ))}
            </select>
            <button type="button" onClick={handlePrint} className={adminGhostBtn}>
              <Printer className="h-4 w-4" />
              Print PDF
            </button>
            <button type="button" onClick={handleExportCsv} className={adminPrimaryBtn}>
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>
        {notice && (
          <p role="status" className="mt-3 rounded-[10px] bg-[#EEF5E1] px-3 py-2 text-[12.5px] font-semibold text-[#1B2A4E]">
            {notice}
          </p>
        )}
      </ACard>

      {/* Report picker row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORT_DEFS.map((r) => {
          const Icon = r.icon;
          const active = r.id === selectedId;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className={`flex items-start gap-3.5 rounded-[16px] border p-5 text-left transition-colors ${
                active
                  ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white'
                  : 'border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${
                  active ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#E8ECF5] text-[#1B2A4E]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[14.5px] font-bold">{r.title}</p>
                <p className={`mt-0.5 text-[12px] ${active ? 'text-white/80' : 'text-[#5C636B]'}`}>
                  {r.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {report.kpis.map((k) => (
          <ACard key={k.label} className="!p-5">
            <p className="text-[24px] font-bold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
            <p className="mt-1.5 text-[12.5px] font-semibold text-[#5C636B]">{k.label}</p>
          </ACard>
        ))}
      </div>

      {/* Data table */}
      <ACard
        title={report.title}
        action={
          <Link to="/mobile/admin" className={`${adminDarkBtn} !h-9 !text-[12px]`}>
            Open phone view
          </Link>
        }
      >
        {selectedId === 'registers' && (
          <p className="mb-4 rounded-[10px] bg-[#FFF4E0] px-3.5 py-2 text-[12.5px] font-semibold text-[#7D4B0A]">
            Marriage entries are church ceremony records only — not government marriage certificates.
          </p>
        )}
        {report.rows.length === 0 ? (
          <p className="py-6 text-center text-[13.5px] text-[#5C636B]">
            No records in this scope.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase tracking-wide text-[#5C636B]">
                  {report.headers.map((h) => (
                    <th key={h} className="py-2.5 pr-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE0E6]">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F8FB]">
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`py-3 pr-4 ${
                          ci === 0 ? 'font-bold text-[#1B2A4E]' : 'text-[#363F48]'
                        } tabular-nums`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ACard>
    </div>
  );
}
