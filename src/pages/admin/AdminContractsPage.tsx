import { useMemo, useState } from 'react';
import { FileSignature, Plus } from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { daysUntil } from '../../admin/fileService';
import { ContractRecord } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import {
  ACard,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
} from '../../components/admin/adminUi';
import { Modal } from '../../components/ui';

const CATEGORIES: ContractRecord['category'][] = [
  'Lease',
  'Maintenance',
  'Security',
  'Utilities',
  'Equipment',
  'Services',
];

function branchLabel(b: BranchId | 'hq') {
  return b === 'hq' ? HQ.name : getBranch(b).name;
}

function ContractStatusPill({ status }: { status: ContractRecord['status'] }) {
  const cls =
    status === 'Active'
      ? 'bg-[#EEF5E1] text-[#2D4705]'
      : status === 'Expiring soon'
        ? 'bg-[#FFF4E0] text-[#7D4B0A]'
        : status === 'Expired'
          ? 'bg-[#FCECEB] text-[#8E241E]'
          : 'bg-[#E8ECF5] text-[#5C636B]';
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {status}
    </span>
  );
}

export function AdminContractsPage() {
  const { user } = useSettings();
  const { contracts, addContract, updateContractStatus } = useAdmin();

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const branchChoices = useMemo(() => reachableVaultBranches(user), [user]);
  const defaultBranch = (branchChoices[0] ?? 'hq') as BranchId | 'hq';

  const visibleContracts = useMemo(
    () =>
      (churchWide
        ? contracts
        : contracts.filter((c) => (c.branchId === 'hq' ? hasHq : myBranches.includes(c.branchId)))
      ).sort((a, b) => a.endDate.localeCompare(b.endDate)),
    [churchWide, contracts, hasHq, myBranches],
  );

  const [notice, setNotice] = useState('');
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3000);
  };

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    vendor: '',
    category: 'Maintenance' as ContractRecord['category'],
    branchId: defaultBranch,
    ownerName: user.name,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2027-12-31',
    valueGhs: '12000',
    billingCycle: 'Quarterly' as ContractRecord['billingCycle'],
    autoRenew: false,
    noticeDays: 30,
  });

  const handleAdd = () => {
    if (!form.title.trim() || !form.vendor.trim() || !form.endDate) return;
    addContract({
      title: form.title.trim(),
      vendor: form.vendor.trim(),
      category: form.category,
      branchId: form.branchId,
      ownerName: form.ownerName.trim() || user.name,
      startDate: form.startDate,
      endDate: form.endDate,
      valueGhs: Math.max(0, Number(form.valueGhs) || 0),
      billingCycle: form.billingCycle,
      autoRenew: form.autoRenew,
      noticeDays: form.noticeDays,
    });
    setAddOpen(false);
    setForm({ ...form, title: '', vendor: '' });
    flash('Contract added.');
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div role="status" className="rounded-[12px] border border-[#CFE3B8] bg-[#F2F7E8] px-4 py-3 text-[13px] font-bold text-[#2D4705]">
          {notice}
        </div>
      )}

      <ACard
        title="Contracts register"
        action={
          <button type="button" onClick={() => setAddOpen(true)} className={adminPrimaryBtn}>
            <Plus className="h-4 w-4" />
            Add contract
          </button>
        }
      >
        <p className="mb-4 text-[12.5px] text-[#5C636B]">
          Sample data · Leases, service agreements, and vendor renewals with notice windows.
        </p>

        {visibleContracts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
            <FileSignature className="h-7 w-7 text-[#8A919A]" />
            <p className="text-[13px] font-semibold">No contracts recorded.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                  <th className="py-2.5 pr-4">Contract</th>
                  <th className="py-2.5 pr-4">Vendor</th>
                  <th className="py-2.5 pr-4">Branch</th>
                  <th className="py-2.5 pr-4">Value (GHS)</th>
                  <th className="py-2.5 pr-4">End date</th>
                  <th className="py-2.5 pr-4">Notice</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE0E6]">
                {visibleContracts.map((c) => {
                  const days = daysUntil(c.endDate);
                  return (
                    <tr key={c.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">{c.title}</p>
                        <p className="font-mono text-[11px] text-[#5C636B]">
                          {c.reference} · {c.category}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-[#363F48]">{c.vendor}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(c.branchId)}</td>
                      <td className="py-3 pr-4 tabular-nums font-semibold text-[#1B2A4E]">
                        {c.valueGhs.toLocaleString()}
                        <span className="ml-1 text-[11px] font-normal text-[#5C636B]">/{c.billingCycle}</span>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        <p className="font-semibold text-[#1B2A4E]">{c.endDate}</p>
                        {days !== null && (
                          <p className={`text-[11px] font-semibold ${days < 0 ? 'text-[#8E241E]' : days <= 60 ? 'text-[#7D4B0A]' : 'text-[#5C636B]'}`}>
                            {days < 0 ? `${Math.abs(days)}d expired` : `${days}d left`}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-[#5C636B]">
                        {c.noticeDays}d{c.autoRenew ? ' · Auto-renew' : ''}
                      </td>
                      <td className="py-3">
                        <select
                          aria-label={`Status for ${c.reference}`}
                          value={c.status}
                          onChange={(e) => {
                            updateContractStatus(c.id, e.target.value as ContractRecord['status']);
                            flash('Contract status updated.');
                          }}
                          className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-bold text-[#1B2A4E]"
                        >
                          <option value="Active">Active</option>
                          <option value="Expiring soon">Expiring soon</option>
                          <option value="Expired">Expired</option>
                          <option value="Terminated">Terminated</option>
                        </select>
                        <div className="mt-1">
                          <ContractStatusPill status={c.status} />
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

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add contract" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Title</span>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Agreement title"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Vendor</span>
              <input
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                placeholder="Company or landlord"
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Category</span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ContractRecord['category'] })}
                className={adminInputCls}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value as BranchId | 'hq' })}
                className={adminInputCls}
              >
                {(branchChoices.length ? branchChoices : [defaultBranch]).map((b) => (
                  <option key={b} value={b}>{branchLabel(b)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Value (GHS)</span>
              <input
                type="number"
                min={0}
                value={form.valueGhs}
                onChange={(e) => setForm({ ...form, valueGhs: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Start date</span>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">End date</span>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <label className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#363F48]">
            <input
              type="checkbox"
              checked={form.autoRenew}
              onChange={(e) => setForm({ ...form, autoRenew: e.target.checked })}
              className="h-4 w-4 accent-[#1B2A4E]"
            />
            Auto-renews unless cancelled
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!form.title.trim() || !form.vendor.trim() || !form.endDate}
              onClick={handleAdd}
              className={adminPrimaryBtn}
            >
              Save contract
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
