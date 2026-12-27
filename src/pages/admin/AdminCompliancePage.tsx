import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Clock, FileBadge, Plus, Scale } from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { daysUntil } from '../../admin/fileService';
import { ComplianceItem, ComplianceKind, PolicyRecord } from '../../admin/types';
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

const COMPLIANCE_KINDS: ComplianceKind[] = [
  'Annual filing',
  'Insurance',
  'Licence',
  'Permit',
  'Safety inspection',
  'Tax & statutory',
  'Audit',
];

const POLICY_CATEGORIES: PolicyRecord['category'][] = [
  'Governance',
  'Finance',
  'Safeguarding',
  'HR & Conduct',
  'Operations',
  'Data & Privacy',
];

function branchLabel(b: BranchId | 'hq') {
  return b === 'hq' ? HQ.name : getBranch(b).name;
}

function DueBadge({ dueDate, status }: { dueDate: string; status: ComplianceItem['status'] }) {
  const days = daysUntil(dueDate);
  if (status === 'Renewed') {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-[#EEF5E1] px-2.5 py-0.5 text-[11px] font-bold text-[#2D4705]">
        Renewed
      </span>
    );
  }
  if (days !== null && days < 0) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-[#FCECEB] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#8E241E]">
        {Math.abs(days)}d overdue
      </span>
    );
  }
  if (days !== null && days <= 30) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-[#FFF4E0] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#7D4B0A]">
        {days}d left
      </span>
    );
  }
  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
      {days !== null ? `${days}d left` : 'Active'}
    </span>
  );
}

export function AdminCompliancePage() {
  const { pathname } = useLocation();
  const { user } = useSettings();
  const {
    compliance,
    policies,
    addComplianceItem,
    markComplianceRenewed,
    addPolicy,
    markPolicyReviewed,
  } = useAdmin();

  const section = useMemo<'deadlines' | 'licences' | 'policies'>(() => {
    if (pathname.includes('/licences')) return 'licences';
    if (pathname.includes('/policies')) return 'policies';
    return 'deadlines';
  }, [pathname]);

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const branchChoices = useMemo(() => reachableVaultBranches(user), [user]);
  const defaultBranch = (branchChoices[0] ?? 'hq') as BranchId | 'hq';

  // Filter BEFORE counting or rendering
  const visibleCompliance = useMemo(
    () =>
      (churchWide
        ? compliance
        : compliance.filter((c) => (c.branchId === 'hq' ? hasHq : myBranches.includes(c.branchId)))
      ).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [churchWide, compliance, hasHq, myBranches],
  );

  const licenceItems = useMemo(
    () =>
      visibleCompliance.filter((c) =>
        ['Insurance', 'Licence', 'Permit', 'Safety inspection'].includes(c.kind),
      ),
    [visibleCompliance],
  );

  const [notice, setNotice] = useState('');
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3000);
  };

  // Add compliance modal
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    kind: (section === 'licences' ? 'Insurance' : 'Annual filing') as ComplianceKind,
    issuer: '',
    branchId: defaultBranch,
    ownerName: user.name,
    dueDate: '2027-06-30',
    reminderDays: 30,
    frequency: 'Annual' as ComplianceItem['frequency'],
    notes: '',
  });

  // Renew compliance modal
  const [renewTarget, setRenewTarget] = useState<ComplianceItem | null>(null);
  const [nextDue, setNextDue] = useState('2028-01-31');

  // Add policy modal
  const [policyOpen, setPolicyOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    code: 'POL-OPS-02',
    title: '',
    category: 'Operations' as PolicyRecord['category'],
    ownerName: user.name,
    version: 'v1.0',
    approvedDate: new Date().toISOString().slice(0, 10),
    nextReviewDate: '2028-01-15',
  });

  // Mark policy reviewed modal
  const [reviewTarget, setReviewTarget] = useState<PolicyRecord | null>(null);
  const [nextReviewDate, setNextReviewDate] = useState('2028-01-15');

  const listToShow = section === 'licences' ? licenceItems : visibleCompliance;
  const overdueCount = listToShow.filter((c) => {
    if (c.status === 'Renewed') return false;
    const d = daysUntil(c.dueDate);
    return d !== null && d < 0;
  }).length;
  const dueSoonCount = listToShow.filter((c) => {
    if (c.status === 'Renewed') return false;
    const d = daysUntil(c.dueDate);
    return d !== null && d >= 0 && d <= 60;
  }).length;

  const handleAddCompliance = () => {
    if (!form.title.trim() || !form.issuer.trim() || !form.dueDate) return;
    addComplianceItem({
      title: form.title.trim(),
      kind: form.kind,
      issuer: form.issuer.trim(),
      branchId: form.branchId,
      ownerName: form.ownerName.trim() || user.name,
      dueDate: form.dueDate,
      reminderDays: form.reminderDays,
      frequency: form.frequency,
      notes: form.notes.trim() || undefined,
    });
    setAddOpen(false);
    setForm({ ...form, title: '', issuer: '', notes: '' });
    flash('Deadline added.');
  };

  const handleRenew = () => {
    if (!renewTarget || !nextDue) return;
    markComplianceRenewed(renewTarget.id, nextDue);
    setRenewTarget(null);
    flash('Marked as renewed.');
  };

  const handleAddPolicy = () => {
    if (!policyForm.title.trim() || !policyForm.code.trim()) return;
    addPolicy({
      ...policyForm,
      title: policyForm.title.trim(),
      code: policyForm.code.trim(),
    });
    setPolicyOpen(false);
    setPolicyForm({ ...policyForm, title: '' });
    flash('Policy added.');
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div role="status" className="rounded-[12px] border border-[#CFE3B8] bg-[#F2F7E8] px-4 py-3 text-[13px] font-bold text-[#2D4705]">
          {notice}
        </div>
      )}

      {/* DEADLINES & LICENCES */}
      {(section === 'deadlines' || section === 'licences') && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ACard className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#FCECEB] text-[#8E241E]">
                <Clock className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-bold leading-none tabular-nums text-[#1B2A4E]">{overdueCount}</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#5C636B]">Overdue</p>
              </div>
            </ACard>
            <ACard className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#FFF4E0] text-[#7D4B0A]">
                <FileBadge className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-bold leading-none tabular-nums text-[#1B2A4E]">{dueSoonCount}</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#5C636B]">Due in 60 days</p>
              </div>
            </ACard>
            <ACard className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#EEF5E1] text-[#2D4705]">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-bold leading-none tabular-nums text-[#1B2A4E]">{listToShow.length}</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#5C636B]">Total tracked</p>
              </div>
            </ACard>
          </div>

          <ACard
            title={section === 'licences' ? 'Licences and insurance' : 'Compliance deadlines'}
            action={
              <button
                type="button"
                onClick={() => {
                  setForm({
                    ...form,
                    kind: section === 'licences' ? 'Insurance' : 'Annual filing',
                  });
                  setAddOpen(true);
                }}
                className={adminPrimaryBtn}
              >
                <Plus className="h-4 w-4" />
                Add item
              </button>
            }
          >
            <p className="mb-4 text-[12.5px] text-[#5C636B]">Sample data · Renewals stay on record with their next due date.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Issuer</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Owner</th>
                    <th className="py-2.5 pr-4">Due date</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {listToShow.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">{item.title}</p>
                        <p className="font-mono text-[11px] text-[#5C636B]">{item.reference}</p>
                      </td>
                      <td className="py-3 pr-4 text-[#363F48]">{item.kind}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{item.issuer}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(item.branchId)}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{item.ownerName}</td>
                      <td className="py-3 pr-4 tabular-nums font-semibold text-[#1B2A4E]">{item.dueDate}</td>
                      <td className="py-3 pr-4">
                        <DueBadge dueDate={item.dueDate} status={item.status} />
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const nextYear = String(Number(item.dueDate.slice(0, 4)) + 1) + item.dueDate.slice(4);
                            setNextDue(nextYear);
                            setRenewTarget(item);
                          }}
                          className={adminGhostBtn}
                        >
                          Renew
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ACard>
        </>
      )}

      {/* POLICIES */}
      {section === 'policies' && (
        <ACard
          title="Policies"
          action={
            <button type="button" onClick={() => setPolicyOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              Add policy
            </button>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">Sample data · Approved church policies and scheduled review dates.</p>
          {policies.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <Scale className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No policies added yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Code</th>
                    <th className="py-2.5 pr-4">Policy</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Version</th>
                    <th className="py-2.5 pr-4">Owner</th>
                    <th className="py-2.5 pr-4">Next review</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {policies.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#1B2A4E]">{p.code}</td>
                      <td className="py-3 pr-4 font-semibold text-[#1B2A4E]">{p.title}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{p.category}</td>
                      <td className="py-3 pr-4 font-mono text-[12px] text-[#363F48]">{p.version}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{p.ownerName}</td>
                      <td className="py-3 pr-4 tabular-nums text-[#5C636B]">{p.nextReviewDate}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            p.status === 'Current'
                              ? 'bg-[#EEF5E1] text-[#2D4705]'
                              : p.status === 'Review due'
                                ? 'bg-[#FFF4E0] text-[#7D4B0A]'
                                : 'bg-[#E8ECF5] text-[#1B2A4E]'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const nextYear = String(Number(p.nextReviewDate.slice(0, 4)) + 1) + p.nextReviewDate.slice(4);
                            setNextReviewDate(nextYear);
                            setReviewTarget(p);
                          }}
                          className={adminGhostBtn}
                        >
                          Mark reviewed
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ACard>
      )}

      {/* Add compliance modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add compliance item" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Title</span>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Filing, licence, or policy cover"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Type</span>
              <select
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as ComplianceKind })}
                className={adminInputCls}
              >
                {COMPLIANCE_KINDS.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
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
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Issuer</span>
              <input
                value={form.issuer}
                onChange={(e) => setForm({ ...form, issuer: e.target.value })}
                placeholder="Agency or insurer"
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Due date</span>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!form.title.trim() || !form.issuer.trim() || !form.dueDate}
              onClick={handleAddCompliance}
              className={adminPrimaryBtn}
            >
              Save
            </button>
          </div>
        </div>
      </Modal>

      {/* Renew modal */}
      <Modal open={Boolean(renewTarget)} onClose={() => setRenewTarget(null)} title="Record renewal" size="sm">
        <div className="space-y-4">
          <p className="text-[13px] text-[#5C636B]">{renewTarget?.title}</p>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Next due date</span>
            <input
              type="date"
              value={nextDue}
              onChange={(e) => setNextDue(e.target.value)}
              className={adminInputCls}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRenewTarget(null)} className={adminGhostBtn}>Cancel</button>
            <button type="button" onClick={handleRenew} className={adminPrimaryBtn}>Confirm renewal</button>
          </div>
        </div>
      </Modal>

      {/* Add policy modal */}
      <Modal open={policyOpen} onClose={() => setPolicyOpen(false)} title="Add policy" size="md">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Code</span>
              <input
                value={policyForm.code}
                onChange={(e) => setPolicyForm({ ...policyForm, code: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Category</span>
              <select
                value={policyForm.category}
                onChange={(e) => setPolicyForm({ ...policyForm, category: e.target.value as PolicyRecord['category'] })}
                className={adminInputCls}
              >
                {POLICY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Policy title</span>
            <input
              value={policyForm.title}
              onChange={(e) => setPolicyForm({ ...policyForm, title: e.target.value })}
              placeholder="Short title"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Version</span>
              <input
                value={policyForm.version}
                onChange={(e) => setPolicyForm({ ...policyForm, version: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Next review date</span>
              <input
                type="date"
                value={policyForm.nextReviewDate}
                onChange={(e) => setPolicyForm({ ...policyForm, nextReviewDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPolicyOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!policyForm.title.trim() || !policyForm.code.trim()}
              onClick={handleAddPolicy}
              className={adminPrimaryBtn}
            >
              Save policy
            </button>
          </div>
        </div>
      </Modal>

      {/* Mark policy reviewed modal */}
      <Modal open={Boolean(reviewTarget)} onClose={() => setReviewTarget(null)} title="Record policy review" size="sm">
        <div className="space-y-4">
          <p className="text-[13px] text-[#5C636B]">{reviewTarget?.title}</p>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Next review date</span>
            <input
              type="date"
              value={nextReviewDate}
              onChange={(e) => setNextReviewDate(e.target.value)}
              className={adminInputCls}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewTarget(null)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (!reviewTarget) return;
                markPolicyReviewed(reviewTarget.id, nextReviewDate);
                setReviewTarget(null);
                flash('Policy review recorded.');
              }}
              className={adminPrimaryBtn}
            >
              Confirm
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
