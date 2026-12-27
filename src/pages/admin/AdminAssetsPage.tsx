import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  HandHelping,
  Plus,
  Printer,
  QrCode as QrIcon,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { daysUntil } from '../../admin/fileService';
import {
  AssetCategory,
  AssetCondition,
  AssetFault,
  AssetLoan,
  AssetRecord,
  AssetStatus,
} from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { useChurch } from '../../settings/useProcessRules';
import { QrCode } from '../../components/services/registrationUi';
import {
  ACard,
  adminDarkBtn,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
} from '../../components/admin/adminUi';
import { Modal } from '../../components/ui';

const CATEGORIES: AssetCategory[] = [
  'Audio & Media',
  'Computing',
  'Furniture',
  'Instruments',
  'Vehicles',
  'Power & Facilities',
  'Kitchen & Events',
];

const CONDITIONS: AssetCondition[] = ['Excellent', 'Good', 'Fair', 'Needs repair', 'Out of service'];

function branchLabel(b: BranchId | 'hq') {
  return b === 'hq' ? HQ.name : getBranch(b).name;
}

function AssetStatusPill({ status }: { status: AssetStatus }) {
  const cls =
    status === 'Available'
      ? 'bg-[#EEF5E1] text-[#2D4705]'
      : status === 'Borrowed'
        ? 'bg-[#E8ECF5] text-[#1B2A4E]'
        : status === 'In maintenance'
          ? 'bg-[#FFF4E0] text-[#7D4B0A]'
          : 'bg-[#F4F6FA] text-[#5C636B]';
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {status}
    </span>
  );
}

function SeverityPill({ severity }: { severity: AssetFault['severity'] }) {
  const cls =
    severity === 'Urgent'
      ? 'bg-[#FCECEB] text-[#8E241E]'
      : severity === 'Medium'
        ? 'bg-[#FFF4E0] text-[#7D4B0A]'
        : 'bg-[#E8ECF5] text-[#1B2A4E]';
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {severity}
    </span>
  );
}

export function AdminAssetsPage() {
  const { pathname } = useLocation();
  const { user } = useSettings();
  const church = useChurch();
  const {
    assets,
    loans,
    faults,
    addAsset,
    updateAssetCondition,
    borrowAsset,
    returnAsset,
    reportFault,
    updateFaultStatus,
  } = useAdmin();

  const section = useMemo<'register' | 'borrowed' | 'maintenance'>(() => {
    if (pathname.includes('/borrowed')) return 'borrowed';
    if (pathname.includes('/maintenance')) return 'maintenance';
    return 'register';
  }, [pathname]);

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const branchChoices = useMemo(() => reachableVaultBranches(user), [user]);
  const defaultBranch = (branchChoices[0] ?? 'ahodwo') as BranchId | 'hq';

  const canSee = (b: BranchId | 'hq') =>
    churchWide || (b === 'hq' ? hasHq : myBranches.includes(b));

  // Filter BEFORE searching, counting, or rendering
  const visibleAssets = useMemo(
    () => assets.filter((a) => canSee(a.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, churchWide, hasHq, myBranches],
  );
  const visibleLoans = useMemo(
    () => loans.filter((l) => canSee(l.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loans, churchWide, hasHq, myBranches],
  );
  const visibleFaults = useMemo(
    () => faults.filter((f) => canSee(f.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [faults, churchWide, hasHq, myBranches],
  );

  // Register filters
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AssetCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AssetStatus>('all');

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleAssets.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.tag.toLowerCase().includes(q) ||
        a.serialNo.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.custodian.toLowerCase().includes(q)
      );
    });
  }, [visibleAssets, query, categoryFilter, statusFilter]);

  const borrowableAvailable = useMemo(
    () => visibleAssets.filter((a) => a.borrowable && a.status === 'Available'),
    [visibleAssets],
  );

  const [notice, setNotice] = useState<{ msg: string; tone?: 'ok' | 'err' } | null>(null);
  const flash = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ msg, tone });
    window.setTimeout(() => setNotice(null), 3200);
  };

  // Modals
  const [labelAsset, setLabelAsset] = useState<AssetRecord | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [assetForm, setAssetForm] = useState({
    name: '',
    category: 'Audio & Media' as AssetCategory,
    serialNo: '',
    branchId: defaultBranch,
    location: '',
    custodian: user.name,
    purchaseDate: new Date().toISOString().slice(0, 10),
    purchaseCostGhs: '0',
    warrantyUntil: '',
    condition: 'Good' as AssetCondition,
    borrowable: true,
    notes: '',
  });

  const [borrowOpen, setBorrowOpen] = useState(false);
  const [borrowForm, setBorrowForm] = useState({
    assetId: '',
    borrowerName: '',
    borrowerPhone: '',
    department: '',
    purpose: '',
    dueBack: '2027-01-05',
  });

  const [returnTarget, setReturnTarget] = useState<AssetLoan | null>(null);
  const [returnCondition, setReturnCondition] = useState<AssetCondition>('Good');

  const [faultOpen, setFaultOpen] = useState(false);
  const [faultForm, setFaultForm] = useState({
    assetId: '',
    severity: 'Medium' as AssetFault['severity'],
    issue: '',
    assignedVendor: '',
    estimatedCostGhs: '',
  });

  const activeLoans = visibleLoans.filter((l) => l.status === 'Out');
  const overdueLoans = activeLoans.filter((l) => {
    const d = daysUntil(l.dueBack);
    return d !== null && d < 0;
  });
  const openFaults = visibleFaults.filter((f) => f.status !== 'Resolved');

  const totalValueGhs = visibleAssets
    .filter((a) => a.status !== 'Disposed')
    .reduce((sum, a) => sum + a.purchaseCostGhs, 0);

  const openBorrowModal = (preselectedAssetId?: string) => {
    const fallback = preselectedAssetId || borrowableAvailable[0]?.id || '';
    setBorrowForm({
      assetId: fallback,
      borrowerName: '',
      borrowerPhone: '',
      department: '',
      purpose: '',
      dueBack: '2027-01-05',
    });
    setBorrowOpen(true);
  };

  const openFaultModal = (preselectedAssetId?: string) => {
    setFaultForm({
      assetId: preselectedAssetId || visibleAssets[0]?.id || '',
      severity: 'Medium',
      issue: '',
      assignedVendor: '',
      estimatedCostGhs: '',
    });
    setFaultOpen(true);
  };

  const handleAddAsset = () => {
    if (!assetForm.name.trim() || !assetForm.location.trim()) return;
    const created = addAsset({
      name: assetForm.name.trim(),
      category: assetForm.category,
      serialNo: assetForm.serialNo.trim() || 'N/A',
      branchId: assetForm.branchId,
      location: assetForm.location.trim(),
      custodian: assetForm.custodian.trim() || user.name,
      purchaseDate: assetForm.purchaseDate,
      purchaseCostGhs: Math.max(0, Number(assetForm.purchaseCostGhs) || 0),
      warrantyUntil: assetForm.warrantyUntil || undefined,
      condition: assetForm.condition,
      borrowable: assetForm.borrowable,
      notes: assetForm.notes.trim() || undefined,
    });
    setAddOpen(false);
    setAssetForm({ ...assetForm, name: '', serialNo: '', location: '', purchaseCostGhs: '0', notes: '' });
    setLabelAsset(created);
    flash(`Added ${created.tag}.`);
  };

  const handleBorrowSubmit = () => {
    if (!borrowForm.assetId || !borrowForm.borrowerName.trim() || !borrowForm.dueBack) return;
    const res = borrowAsset(borrowForm, user);
    if (!res.ok) {
      flash(res.error ?? 'Could not borrow item.', 'err');
      return;
    }
    setBorrowOpen(false);
    flash('Item checked out.');
  };

  const handleReturnSubmit = () => {
    if (!returnTarget) return;
    returnAsset(returnTarget.id, returnCondition);
    setReturnTarget(null);
    flash(
      returnCondition === 'Needs repair' || returnCondition === 'Out of service'
        ? 'Returned and moved to maintenance.'
        : 'Item returned and available.',
    );
  };

  const handleFaultSubmit = () => {
    if (!faultForm.assetId || !faultForm.issue.trim()) return;
    reportFault(
      {
        assetId: faultForm.assetId,
        severity: faultForm.severity,
        issue: faultForm.issue,
        assignedVendor: faultForm.assignedVendor || undefined,
        estimatedCostGhs: faultForm.estimatedCostGhs ? Number(faultForm.estimatedCostGhs) : undefined,
      },
      user,
    );
    setFaultOpen(false);
    flash('Fault logged and item marked in maintenance.');
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role="status"
          className={`rounded-[12px] border px-4 py-3 text-[13px] font-bold ${
            notice.tone === 'err'
              ? 'border-[#F2C7C4] bg-[#FCECEB] text-[#8E241E]'
              : 'border-[#CFE3B8] bg-[#F2F7E8] text-[#2D4705]'
          }`}
        >
          {notice.msg}
        </div>
      )}

      {/* REGISTER */}
      {section === 'register' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ACard className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
                <Boxes className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-bold leading-none tabular-nums text-[#1B2A4E]">{visibleAssets.length}</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#5C636B]">Total items</p>
              </div>
            </ACard>
            <ACard className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#EEF5E1] text-[#2D4705]">
                <HandHelping className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-bold leading-none tabular-nums text-[#1B2A4E]">{activeLoans.length}</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#5C636B]">Borrowed out</p>
              </div>
            </ACard>
            <ACard className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#FFF4E0] text-[#7D4B0A]">
                <Wrench className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-bold leading-none tabular-nums text-[#1B2A4E]">
                  GHS {totalValueGhs.toLocaleString()}
                </p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#5C636B]">Register value</p>
              </div>
            </ACard>
          </div>

          <ACard
            title="Asset register"
            action={
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openBorrowModal()} className={adminGhostBtn}>
                  <HandHelping className="h-4 w-4" />
                  Borrow item
                </button>
                <button type="button" onClick={() => setAddOpen(true)} className={adminPrimaryBtn}>
                  <Plus className="h-4 w-4" />
                  Add asset
                </button>
              </div>
            }
          >
            <div className="mb-5 flex flex-wrap gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tag, name, serial, location"
                  className={`${adminInputCls} pl-9`}
                />
              </div>
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | AssetCategory)}
                className={`${adminInputCls} w-auto min-w-[160px]`}
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | AssetStatus)}
                className={`${adminInputCls} w-auto min-w-[150px]`}
              >
                <option value="all">All statuses</option>
                <option value="Available">Available</option>
                <option value="Borrowed">Borrowed</option>
                <option value="In maintenance">In maintenance</option>
                <option value="Disposed">Disposed</option>
              </select>
            </div>

            {filteredAssets.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-[#5C636B]">No assets match your search.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[840px] border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                      <th className="py-2.5 pr-4">Tag / Item</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Branch & location</th>
                      <th className="py-2.5 pr-4">Custodian</th>
                      <th className="py-2.5 pr-4">Condition</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDE0E6]">
                    {filteredAssets.map((a) => (
                      <tr key={a.id} className="hover:bg-[#F7F8FB]">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#1B2A4E]">{a.name}</p>
                          <p className="font-mono text-[11px] text-[#5C636B]">
                            {a.tag} · S/N {a.serialNo}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-[#363F48]">{a.category}</td>
                        <td className="py-3 pr-4">
                          <p className="text-[#1B2A4E]">{branchLabel(a.branchId)}</p>
                          <p className="text-[11.5px] text-[#5C636B]">{a.location}</p>
                        </td>
                        <td className="py-3 pr-4 text-[#5C636B]">{a.custodian}</td>
                        <td className="py-3 pr-4">
                          <select
                            aria-label={`Condition for ${a.tag}`}
                            value={a.condition}
                            onChange={(e) => {
                              updateAssetCondition(a.id, e.target.value as AssetCondition);
                              flash('Condition updated.');
                            }}
                            className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-semibold text-[#1B2A4E]"
                          >
                            {CONDITIONS.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-4">
                          <AssetStatusPill status={a.status} />
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button type="button" onClick={() => setLabelAsset(a)} className={adminGhostBtn}>
                              <QrIcon className="h-3.5 w-3.5" />
                              Label
                            </button>
                            {a.borrowable && a.status === 'Available' && (
                              <button type="button" onClick={() => openBorrowModal(a.id)} className={adminDarkBtn}>
                                Borrow
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ACard>
        </>
      )}

      {/* BORROWED */}
      {section === 'borrowed' && (
        <ACard
          title="Borrowed equipment"
          action={
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-bold text-[#5C636B] tabular-nums">
                {activeLoans.length} out{overdueLoans.length > 0 ? ` · ${overdueLoans.length} overdue` : ''}
              </span>
              <button
                type="button"
                disabled={borrowableAvailable.length === 0}
                onClick={() => openBorrowModal()}
                className={adminPrimaryBtn}
              >
                <Plus className="h-4 w-4" />
                Borrow item
              </button>
            </div>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Log equipment out in under a minute and inspect condition on return.
          </p>
          {visibleLoans.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#5C636B]">No borrowing records yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Borrower</th>
                    <th className="py-2.5 pr-4">Department</th>
                    <th className="py-2.5 pr-4">Out / Due back</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleLoans.map((l) => {
                    const days = daysUntil(l.dueBack);
                    const overdue = l.status === 'Out' && days !== null && days < 0;
                    return (
                      <tr key={l.id} className="hover:bg-[#F7F8FB]">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#1B2A4E]">{l.assetName}</p>
                          <p className="font-mono text-[11px] text-[#5C636B]">
                            {l.assetTag} · {l.reference}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#1B2A4E]">{l.borrowerName}</p>
                          <p className="text-[11.5px] text-[#5C636B]">{l.borrowerPhone}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="text-[#363F48]">{l.department}</p>
                          <p className="text-[11.5px] text-[#5C636B]">{l.purpose}</p>
                        </td>
                        <td className="py-3 pr-4 tabular-nums">
                          <p className="text-[12px] text-[#5C636B]">Out: {l.borrowedAt}</p>
                          <p className={`font-semibold ${overdue ? 'text-[#8E241E]' : 'text-[#1B2A4E]'}`}>
                            Due: {l.dueBack}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          {l.status === 'Returned' ? (
                            <span className="inline-flex rounded-full bg-[#EEF5E1] px-2.5 py-0.5 text-[11px] font-bold text-[#2D4705]">
                              Returned ({l.conditionIn ?? l.conditionOut})
                            </span>
                          ) : overdue && days !== null ? (
                            <span className="inline-flex rounded-full bg-[#FCECEB] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#8E241E]">
                              {Math.abs(days)}d overdue
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
                              Out now
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {l.status === 'Out' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReturnCondition(l.conditionOut);
                                setReturnTarget(l);
                              }}
                              className={adminPrimaryBtn}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Return
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ACard>
      )}

      {/* MAINTENANCE / FAULTS */}
      {section === 'maintenance' && (
        <ACard
          title="Maintenance and faults"
          action={
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-bold text-[#5C636B] tabular-nums">
                {openFaults.length} open
              </span>
              <button
                type="button"
                disabled={visibleAssets.length === 0}
                onClick={() => openFaultModal()}
                className={adminPrimaryBtn}
              >
                <AlertTriangle className="h-4 w-4" />
                Report a fault
              </button>
            </div>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Resolving a fault returns the asset to Available automatically.
          </p>
          {visibleFaults.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#5C636B]">No faults reported.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Asset</th>
                    <th className="py-2.5 pr-4">Issue</th>
                    <th className="py-2.5 pr-4">Severity</th>
                    <th className="py-2.5 pr-4">Reported</th>
                    <th className="py-2.5 pr-4">Vendor / Est.</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleFaults.map((f) => (
                    <tr key={f.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">{f.assetName}</p>
                        <p className="font-mono text-[11px] text-[#5C636B]">
                          {f.assetTag} · {f.reference}
                        </p>
                      </td>
                      <td className="py-3 pr-4 max-w-[260px] text-[#363F48]">{f.issue}</td>
                      <td className="py-3 pr-4"><SeverityPill severity={f.severity} /></td>
                      <td className="py-3 pr-4 tabular-nums">
                        <p className="text-[#1B2A4E]">{f.reportedAt}</p>
                        <p className="text-[11.5px] text-[#5C636B]">{f.reportedBy}</p>
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-[#5C636B]">
                        <p>{f.assignedVendor ?? 'Unassigned'}</p>
                        {f.estimatedCostGhs ? (
                          <p className="tabular-nums font-semibold text-[#1B2A4E]">
                            GHS {f.estimatedCostGhs.toLocaleString()}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3">
                        <select
                          aria-label={`Status for ${f.reference}`}
                          value={f.status}
                          onChange={(e) => {
                            const next = e.target.value as AssetFault['status'];
                            updateFaultStatus(f.id, next);
                            flash(next === 'Resolved' ? 'Resolved — asset is now Available.' : 'Fault status updated.');
                          }}
                          className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-bold text-[#1B2A4E]"
                        >
                          <option value="Reported">Reported</option>
                          <option value="In repair">In repair</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ACard>
      )}

      {/* QR Asset Label Modal */}
      <Modal
        open={Boolean(labelAsset)}
        onClose={() => setLabelAsset(null)}
        title={labelAsset ? `Asset label · ${labelAsset.tag}` : 'Asset label'}
        size="sm"
      >
        {labelAsset && (
          <div className="space-y-5 text-center">
            <div className="mx-auto max-w-[280px] rounded-[12px] border border-[#DDE0E6] bg-white p-6">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5C636B]">
                {church.name || 'Gracefields Chapel'}
              </p>
              <div className="my-4 flex justify-center">
                <QrCode seed={labelAsset.tag} size={132} label={`QR label for ${labelAsset.tag}`} />
              </div>
              <p className="font-mono text-[15px] font-bold text-[#1B2A4E]">{labelAsset.tag}</p>
              <p className="mt-1 text-[12.5px] font-semibold text-[#363F48]">{labelAsset.name}</p>
              <p className="mt-1 text-[11px] text-[#5C636B]">
                {branchLabel(labelAsset.branchId)} · {labelAsset.location}
              </p>
            </div>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => window.print()} className={adminDarkBtn}>
                <Printer className="h-4 w-4" />
                Print label
              </button>
              <button type="button" onClick={() => setLabelAsset(null)} className={adminGhostBtn}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Asset Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add asset" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Item name</span>
            <input
              value={assetForm.name}
              onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
              placeholder="e.g. Yamaha DXR12 Speaker"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Category</span>
              <select
                value={assetForm.category}
                onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value as AssetCategory })}
                className={adminInputCls}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={assetForm.branchId}
                onChange={(e) => setAssetForm({ ...assetForm, branchId: e.target.value as BranchId | 'hq' })}
                className={adminInputCls}
              >
                {(branchChoices.length ? branchChoices : [defaultBranch]).map((b) => (
                  <option key={b} value={b}>{branchLabel(b)}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Location / Room</span>
              <input
                value={assetForm.location}
                onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })}
                placeholder="Media store, office..."
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Serial number</span>
              <input
                value={assetForm.serialNo}
                onChange={(e) => setAssetForm({ ...assetForm, serialNo: e.target.value })}
                placeholder="Manufacturer S/N"
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Purchase cost (GHS)</span>
              <input
                type="number"
                min={0}
                value={assetForm.purchaseCostGhs}
                onChange={(e) => setAssetForm({ ...assetForm, purchaseCostGhs: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Custodian</span>
              <input
                value={assetForm.custodian}
                onChange={(e) => setAssetForm({ ...assetForm, custodian: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <label className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#363F48]">
            <input
              type="checkbox"
              checked={assetForm.borrowable}
              onChange={(e) => setAssetForm({ ...assetForm, borrowable: e.target.checked })}
              className="h-4 w-4 accent-[#1B2A4E]"
            />
            Allow leaders to borrow this item
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!assetForm.name.trim() || !assetForm.location.trim()}
              onClick={handleAddAsset}
              className={adminPrimaryBtn}
            >
              Add & generate QR
            </button>
          </div>
        </div>
      </Modal>

      {/* Borrow Item Modal */}
      <Modal open={borrowOpen} onClose={() => setBorrowOpen(false)} title="Borrow equipment" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Item</span>
            <select
              value={borrowForm.assetId}
              onChange={(e) => setBorrowForm({ ...borrowForm, assetId: e.target.value })}
              className={adminInputCls}
            >
              {borrowableAvailable.length === 0 ? (
                <option value="">No borrowable items available</option>
              ) : (
                borrowableAvailable.map((a) => (
                  <option key={a.id} value={a.id}>{a.tag} · {a.name}</option>
                ))
              )}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Borrower name</span>
              <input
                value={borrowForm.borrowerName}
                onChange={(e) => setBorrowForm({ ...borrowForm, borrowerName: e.target.value })}
                placeholder="Full name"
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Phone</span>
              <input
                value={borrowForm.borrowerPhone}
                onChange={(e) => setBorrowForm({ ...borrowForm, borrowerPhone: e.target.value })}
                placeholder="0244..."
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Department</span>
              <input
                value={borrowForm.department}
                onChange={(e) => setBorrowForm({ ...borrowForm, department: e.target.value })}
                placeholder="Youth, Choir, Outreach..."
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Return date</span>
              <input
                type="date"
                value={borrowForm.dueBack}
                onChange={(e) => setBorrowForm({ ...borrowForm, dueBack: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Purpose</span>
            <input
              value={borrowForm.purpose}
              onChange={(e) => setBorrowForm({ ...borrowForm, purpose: e.target.value })}
              placeholder="Event or service"
              className={adminInputCls}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBorrowOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!borrowForm.assetId || !borrowForm.borrowerName.trim() || !borrowForm.dueBack}
              onClick={handleBorrowSubmit}
              className={adminPrimaryBtn}
            >
              Check out item
            </button>
          </div>
        </div>
      </Modal>

      {/* Return Item Modal */}
      <Modal open={Boolean(returnTarget)} onClose={() => setReturnTarget(null)} title="Return item" size="sm">
        <div className="space-y-4">
          <p className="text-[13px] font-semibold text-[#1B2A4E]">{returnTarget?.assetName}</p>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Condition on return</span>
            <select
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value as AssetCondition)}
              className={adminInputCls}
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          {(returnCondition === 'Needs repair' || returnCondition === 'Out of service') && (
            <p className="text-[12px] font-semibold text-[#7D4B0A]">
              This item will be moved to maintenance automatically.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnTarget(null)} className={adminGhostBtn}>Cancel</button>
            <button type="button" onClick={handleReturnSubmit} className={adminPrimaryBtn}>Confirm return</button>
          </div>
        </div>
      </Modal>

      {/* Report Fault Modal */}
      <Modal open={faultOpen} onClose={() => setFaultOpen(false)} title="Report a fault" size="md">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Asset</span>
              <select
                value={faultForm.assetId}
                onChange={(e) => setFaultForm({ ...faultForm, assetId: e.target.value })}
                className={adminInputCls}
              >
                {visibleAssets.map((a) => (
                  <option key={a.id} value={a.id}>{a.tag} · {a.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Severity</span>
              <select
                value={faultForm.severity}
                onChange={(e) => setFaultForm({ ...faultForm, severity: e.target.value as AssetFault['severity'] })}
                className={adminInputCls}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="Urgent">Urgent</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Issue</span>
            <textarea
              rows={3}
              value={faultForm.issue}
              onChange={(e) => setFaultForm({ ...faultForm, issue: e.target.value })}
              placeholder="Describe the fault"
              className={`${adminInputCls} h-auto py-2.5`}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Assigned vendor (optional)</span>
              <input
                value={faultForm.assignedVendor}
                onChange={(e) => setFaultForm({ ...faultForm, assignedVendor: e.target.value })}
                placeholder="Repair company"
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Est. cost GHS (optional)</span>
              <input
                type="number"
                min={0}
                value={faultForm.estimatedCostGhs}
                onChange={(e) => setFaultForm({ ...faultForm, estimatedCostGhs: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFaultOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!faultForm.assetId || !faultForm.issue.trim()}
              onClick={handleFaultSubmit}
              className={adminPrimaryBtn}
            >
              Log fault
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
