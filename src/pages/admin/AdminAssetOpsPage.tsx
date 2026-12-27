import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  XCircle,
} from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { AssetDisposalRecord, StockCountEntry, SupplyItem } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { chainFor, holdersOf, positionLabel } from '../../settings/approvals';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import {
  ACard,
  adminDarkBtn,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
} from '../../components/admin/adminUi';
import { Modal } from '../../components/ui';

const SUPPLY_CATEGORIES: SupplyItem['category'][] = [
  'Stationery',
  'Cleaning',
  'Communion',
  'Kitchen',
  'Printing',
  'Maintenance',
];

const DISPOSAL_METHODS: AssetDisposalRecord['method'][] = ['Sold', 'Donated', 'Scrapped', 'Written off'];

function branchLabel(b: BranchId | 'hq') {
  return b === 'hq' ? HQ.name : getBranch(b).name;
}

export function AdminAssetOpsPage() {
  const { pathname } = useLocation();
  const { user, state: settingsState } = useSettings();
  const {
    assets,
    stockCounts,
    supplies,
    disposals,
    startStockCount,
    setStockEntryOutcome,
    completeStockCount,
    adjustSupply,
    addSupplyItem,
    requestDisposal,
    decideDisposal,
  } = useAdmin();

  const section = useMemo<'stock' | 'supplies' | 'disposed'>(() => {
    if (pathname.includes('/supplies')) return 'supplies';
    if (pathname.includes('/disposed')) return 'disposed';
    return 'stock';
  }, [pathname]);

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const roleIds = useMemo(() => new Set(user.assignments.map((a) => a.roleId)), [user.assignments]);
  const canApproveDisposal =
    roleIds.has('general-overseer') ||
    roleIds.has('head-admin') ||
    roleIds.has('super-admin');

  const branchChoices = useMemo(() => reachableVaultBranches(user), [user]);
  const defaultBranch = (branchChoices[0] ?? 'ahodwo') as BranchId | 'hq';
  const canSee = (b: BranchId | 'hq') =>
    churchWide || (b === 'hq' ? hasHq : myBranches.includes(b));

  // Filter BEFORE counting/rendering
  const visibleAssets = useMemo(
    () => assets.filter((a) => canSee(a.branchId) && a.status !== 'Disposed'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, churchWide, hasHq, myBranches],
  );
  const visibleCounts = useMemo(
    () => stockCounts.filter((s) => canSee(s.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stockCounts, churchWide, hasHq, myBranches],
  );
  const visibleSupplies = useMemo(
    () => supplies.filter((s) => canSee(s.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supplies, churchWide, hasHq, myBranches],
  );
  const visibleDisposals = useMemo(
    () => disposals.filter((d) => canSee(d.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disposals, churchWide, hasHq, myBranches],
  );

  const [notice, setNotice] = useState('');
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3000);
  };

  // Stock count state
  const [newCountOpen, setNewCountOpen] = useState(false);
  const [countForm, setCountForm] = useState({ title: '', branchId: defaultBranch });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const activeSession = visibleCounts.find((s) => s.id === activeSessionId) ?? null;

  // Supplies state
  const [supplyOpen, setSupplyOpen] = useState(false);
  const [supplyForm, setSupplyForm] = useState({
    sku: 'SUP-NEW-01',
    name: '',
    category: 'Stationery' as SupplyItem['category'],
    branchId: defaultBranch,
    quantity: '10',
    unit: 'packs',
    reorderLevel: '5',
  });

  // Disposal state
  const [disposalOpen, setDisposalOpen] = useState(false);
  const [disposalForm, setDisposalForm] = useState({
    assetId: visibleAssets[0]?.id ?? '',
    method: 'Written off' as AssetDisposalRecord['method'],
    reason: '',
    proceedsGhs: '0',
  });

  const disposalChain = chainFor(settingsState, 'asset-disposal').chain;
  const lowStockCount = visibleSupplies.filter((s) => s.quantity <= s.reorderLevel).length;

  const handleStartCount = () => {
    if (!countForm.title.trim()) return;
    const created = startStockCount(countForm, user);
    setNewCountOpen(false);
    setCountForm({ ...countForm, title: '' });
    setActiveSessionId(created.id);
    flash(`Started ${created.reference}.`);
  };

  const handleAddSupply = () => {
    if (!supplyForm.name.trim()) return;
    addSupplyItem({
      sku: supplyForm.sku.trim() || 'SUP-001',
      name: supplyForm.name.trim(),
      category: supplyForm.category,
      branchId: supplyForm.branchId,
      quantity: Math.max(0, Number(supplyForm.quantity) || 0),
      unit: supplyForm.unit.trim() || 'units',
      reorderLevel: Math.max(0, Number(supplyForm.reorderLevel) || 0),
    });
    setSupplyOpen(false);
    setSupplyForm({ ...supplyForm, name: '' });
    flash('Supply item added.');
  };

  const handleRequestDisposal = () => {
    if (!disposalForm.assetId || !disposalForm.reason.trim()) return;
    requestDisposal(
      {
        assetId: disposalForm.assetId,
        method: disposalForm.method,
        reason: disposalForm.reason,
        proceedsGhs: Number(disposalForm.proceedsGhs) || 0,
      },
      user,
    );
    setDisposalOpen(false);
    setDisposalForm({ ...disposalForm, reason: '', proceedsGhs: '0' });
    flash('Disposal request submitted for approval.');
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div role="status" className="rounded-[12px] border border-[#CFE3B8] bg-[#F2F7E8] px-4 py-3 text-[13px] font-bold text-[#2D4705]">
          {notice}
        </div>
      )}

      {/* STOCK COUNT */}
      {section === 'stock' && (
        <ACard
          title="Stock count sessions"
          action={
            <button type="button" onClick={() => setNewCountOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              Start count
            </button>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Verify every tagged asset on site and flag missing or moved items.
          </p>
          {visibleCounts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <ClipboardCheck className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No stock counts yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Session</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Lead</th>
                    <th className="py-2.5 pr-4">Progress</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleCounts.map((s) => {
                    const checked = s.entries.filter((e) => e.outcome !== 'Unchecked').length;
                    return (
                      <tr key={s.id} className="hover:bg-[#F7F8FB]">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#1B2A4E]">{s.title}</p>
                          <p className="font-mono text-[11px] text-[#5C636B]">{s.reference}</p>
                        </td>
                        <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(s.branchId)}</td>
                        <td className="py-3 pr-4 tabular-nums text-[#5C636B]">{s.countDate}</td>
                        <td className="py-3 pr-4 text-[#5C636B]">{s.leadName}</td>
                        <td className="py-3 pr-4 tabular-nums font-semibold text-[#1B2A4E]">
                          {checked} / {s.entries.length}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              s.status === 'Completed'
                                ? 'bg-[#EEF5E1] text-[#2D4705]'
                                : 'bg-[#FFF4E0] text-[#7D4B0A]'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button type="button" onClick={() => setActiveSessionId(s.id)} className={adminGhostBtn}>
                            Open sheet
                          </button>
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

      {/* SUPPLIES */}
      {section === 'supplies' && (
        <ACard
          title="Consumable supplies"
          action={
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-bold text-[#8E241E] tabular-nums">
                {lowStockCount} low stock
              </span>
              <button type="button" onClick={() => setSupplyOpen(true)} className={adminPrimaryBtn}>
                <Plus className="h-4 w-4" />
                Add supply
              </button>
            </div>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Adjust quantities as items are issued or restocked.
          </p>
          {visibleSupplies.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <ShoppingBag className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No supplies logged yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Reorder at</th>
                    <th className="py-2.5 pr-4">On hand</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleSupplies.map((item) => {
                    const low = item.quantity <= item.reorderLevel;
                    return (
                      <tr key={item.id} className="hover:bg-[#F7F8FB]">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#1B2A4E]">{item.name}</p>
                          <p className="font-mono text-[11px] text-[#5C636B]">{item.sku}</p>
                        </td>
                        <td className="py-3 pr-4 text-[#363F48]">{item.category}</td>
                        <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(item.branchId)}</td>
                        <td className="py-3 pr-4 tabular-nums text-[#5C636B]">
                          {item.reorderLevel} {item.unit}
                        </td>
                        <td className="py-3 pr-4 tabular-nums font-bold text-[#1B2A4E]">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              low ? 'bg-[#FCECEB] text-[#8E241E]' : 'bg-[#EEF5E1] text-[#2D4705]'
                            }`}
                          >
                            {low ? 'Low stock' : 'In stock'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Use 1 ${item.name}`}
                              onClick={() => adjustSupply(item.id, -1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F4F6FA]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Restock 1 ${item.name}`}
                              onClick={() => adjustSupply(item.id, 1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F4F6FA]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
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

      {/* DISPOSED */}
      {section === 'disposed' && (
        <div className="space-y-6">
          {disposalChain && (
            <ACard title="Approval chain">
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-[#363F48]">
                {disposalChain.steps.map((s, idx) => {
                  const holders = holdersOf(settingsState, s.position);
                  return (
                    <span key={s.id}>
                      <strong className="text-[#1B2A4E]">
                        {idx + 1}. {positionLabel(s.position, disposalChain)}
                      </strong>
                      {holders.length ? ` (${holders[0]})` : ''}
                    </span>
                  );
                })}
              </div>
            </ACard>
          )}

          <ACard
            title="Disposed assets"
            action={
              <button
                type="button"
                disabled={visibleAssets.length === 0}
                onClick={() => {
                  setDisposalForm({
                    assetId: visibleAssets[0]?.id ?? '',
                    method: 'Written off',
                    reason: '',
                    proceedsGhs: '0',
                  });
                  setDisposalOpen(true);
                }}
                className={adminPrimaryBtn}
              >
                <Trash2 className="h-4 w-4" />
                Request disposal
              </button>
            }
          >
            <p className="mb-4 text-[12.5px] text-[#5C636B]">
              Sample data · Approved disposals remove items from active circulation while keeping full history.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Asset</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5 pr-4">Reason</th>
                    <th className="py-2.5 pr-4">Proceeds</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleDisposals.map((d) => (
                    <tr key={d.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">{d.assetName}</p>
                        <p className="font-mono text-[11px] text-[#5C636B]">
                          {d.assetTag} · {d.reference}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-[#363F48]">{d.method}</td>
                      <td className="py-3 pr-4 max-w-[240px] text-[#5C636B]">{d.reason}</td>
                      <td className="py-3 pr-4 tabular-nums font-semibold text-[#1B2A4E]">
                        GHS {d.proceedsGhs.toLocaleString()}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            d.status === 'Approved in the system'
                              ? 'bg-[#EEF5E1] text-[#2D4705]'
                              : d.status === 'Rejected'
                                ? 'bg-[#FCECEB] text-[#8E241E]'
                                : 'bg-[#FFF4E0] text-[#7D4B0A]'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {canApproveDisposal && d.status === 'Pending' && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                decideDisposal(d.id, 'Approved in the system', user);
                                flash('Disposal approved in the system.');
                              }}
                              className={adminPrimaryBtn}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                decideDisposal(d.id, 'Rejected', user);
                                flash('Disposal rejected.');
                              }}
                              className={adminGhostBtn}
                            >
                              <XCircle className="h-3.5 w-3.5 text-[#B42318]" />
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ACard>
        </div>
      )}

      {/* Stock Count Sheet Modal */}
      <Modal
        open={Boolean(activeSession)}
        onClose={() => setActiveSessionId(null)}
        title={activeSession ? `${activeSession.title} · ${activeSession.reference}` : 'Stock count'}
        size="lg"
      >
        {activeSession && (
          <div className="space-y-4 text-[13px]">
            <p className="text-[#5C636B]">
              {branchLabel(activeSession.branchId)} · Lead: {activeSession.leadName} · {activeSession.countDate}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2 pr-3">Asset</th>
                    <th className="py-2 pr-3">Expected location</th>
                    <th className="py-2">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {activeSession.entries.map((entry) => (
                    <tr key={entry.assetId}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[#1B2A4E]">{entry.assetName}</p>
                        <p className="font-mono text-[11px] text-[#5C636B]">{entry.assetTag}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-[#5C636B]">{entry.expectedLocation}</td>
                      <td className="py-2.5">
                        <select
                          aria-label={`Outcome for ${entry.assetTag}`}
                          disabled={activeSession.status === 'Completed'}
                          value={entry.outcome}
                          onChange={(e) =>
                            setStockEntryOutcome(
                              activeSession.id,
                              entry.assetId,
                              e.target.value as StockCountEntry['outcome'],
                            )
                          }
                          className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-bold text-[#1B2A4E]"
                        >
                          <option value="Unchecked">Unchecked</option>
                          <option value="Found">Found</option>
                          <option value="Moved">Moved</option>
                          <option value="Missing">Missing</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setActiveSessionId(null)} className={adminGhostBtn}>
                Close
              </button>
              {activeSession.status !== 'Completed' && (
                <button
                  type="button"
                  onClick={() => {
                    completeStockCount(activeSession.id);
                    flash('Stock count completed.');
                  }}
                  className={adminDarkBtn}
                >
                  Complete count
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Start Stock Count Modal */}
      <Modal open={newCountOpen} onClose={() => setNewCountOpen(false)} title="Start stock count" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Title</span>
            <input
              value={countForm.title}
              onChange={(e) => setCountForm({ ...countForm, title: e.target.value })}
              placeholder="e.g. Q1 Equipment Audit"
              className={adminInputCls}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
            <select
              value={countForm.branchId}
              onChange={(e) => setCountForm({ ...countForm, branchId: e.target.value as BranchId | 'hq' })}
              className={adminInputCls}
            >
              {(branchChoices.length ? branchChoices : [defaultBranch]).map((b) => (
                <option key={b} value={b}>{branchLabel(b)}</option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewCountOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" disabled={!countForm.title.trim()} onClick={handleStartCount} className={adminPrimaryBtn}>
              Start session
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Supply Modal */}
      <Modal open={supplyOpen} onClose={() => setSupplyOpen(false)} title="Add supply item" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Item name</span>
            <input
              value={supplyForm.name}
              onChange={(e) => setSupplyForm({ ...supplyForm, name: e.target.value })}
              placeholder="e.g. Printer Toner Cartridge"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Category</span>
              <select
                value={supplyForm.category}
                onChange={(e) => setSupplyForm({ ...supplyForm, category: e.target.value as SupplyItem['category'] })}
                className={adminInputCls}
              >
                {SUPPLY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={supplyForm.branchId}
                onChange={(e) => setSupplyForm({ ...supplyForm, branchId: e.target.value as BranchId | 'hq' })}
                className={adminInputCls}
              >
                {(branchChoices.length ? branchChoices : [defaultBranch]).map((b) => (
                  <option key={b} value={b}>{branchLabel(b)}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Quantity</span>
              <input
                type="number"
                min={0}
                value={supplyForm.quantity}
                onChange={(e) => setSupplyForm({ ...supplyForm, quantity: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Unit</span>
              <input
                value={supplyForm.unit}
                onChange={(e) => setSupplyForm({ ...supplyForm, unit: e.target.value })}
                placeholder="boxes, packs..."
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Reorder at</span>
              <input
                type="number"
                min={0}
                value={supplyForm.reorderLevel}
                onChange={(e) => setSupplyForm({ ...supplyForm, reorderLevel: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSupplyOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" disabled={!supplyForm.name.trim()} onClick={handleAddSupply} className={adminPrimaryBtn}>
              Save item
            </button>
          </div>
        </div>
      </Modal>

      {/* Request Disposal Modal */}
      <Modal open={disposalOpen} onClose={() => setDisposalOpen(false)} title="Request asset disposal" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Asset</span>
            <select
              value={disposalForm.assetId}
              onChange={(e) => setDisposalForm({ ...disposalForm, assetId: e.target.value })}
              className={adminInputCls}
            >
              {visibleAssets.map((a) => (
                <option key={a.id} value={a.id}>{a.tag} · {a.name}</option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Method</span>
              <select
                value={disposalForm.method}
                onChange={(e) => setDisposalForm({ ...disposalForm, method: e.target.value as AssetDisposalRecord['method'] })}
                className={adminInputCls}
              >
                {DISPOSAL_METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Proceeds (GHS)</span>
              <input
                type="number"
                min={0}
                value={disposalForm.proceedsGhs}
                onChange={(e) => setDisposalForm({ ...disposalForm, proceedsGhs: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Reason</span>
            <textarea
              rows={3}
              value={disposalForm.reason}
              onChange={(e) => setDisposalForm({ ...disposalForm, reason: e.target.value })}
              placeholder="Explain why this asset is being disposed"
              className={`${adminInputCls} h-auto py-2.5`}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDisposalOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!disposalForm.assetId || !disposalForm.reason.trim()}
              onClick={handleRequestDisposal}
              className={adminPrimaryBtn}
            >
              Submit for approval
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
