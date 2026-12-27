import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Eye,
  Lock,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { ChurchRegisterEntry, RegisterKind, StaffFileRecord } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { useChurch } from '../../settings/useProcessRules';
import { printLetter } from '../../components/finance/exportUtils';
import { QrCode } from '../../components/services/registrationUi';
import {
  ACard,
  adminDarkBtn,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
} from '../../components/admin/adminUi';
import { Modal } from '../../components/ui';

function branchLabel(b: BranchId | 'hq') {
  return b === 'hq' ? HQ.name : getBranch(b).name;
}

export function AdminRecordsPage() {
  const { pathname } = useLocation();
  const { user } = useSettings();
  const church = useChurch();
  const { registers, staffFiles, addRegisterEntry, addStaffFile, updateStaffStatus } = useAdmin();

  const section = useMemo<'Baptism' | 'Marriage' | 'Child dedication' | 'Funeral' | 'staff'>(() => {
    if (pathname.includes('/marriage')) return 'Marriage';
    if (pathname.includes('/dedication')) return 'Child dedication';
    if (pathname.includes('/funeral')) return 'Funeral';
    if (pathname.includes('/staff')) return 'staff';
    return 'Baptism';
  }, [pathname]);

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const roleIds = useMemo(() => new Set(user.assignments.map((a) => a.roleId)), [user.assignments]);

  // Restricted access gate for Staff files
  const canSeeStaffFiles =
    roleIds.has('general-overseer') ||
    roleIds.has('head-admin') ||
    roleIds.has('super-admin') ||
    roleIds.has('resident-pastor');

  const branchChoices = useMemo(() => {
    const raw = reachableVaultBranches(user).filter((b): b is BranchId => b !== 'hq');
    return raw.length ? raw : (['ahodwo'] as BranchId[]);
  }, [user]);
  const defaultBranch = branchChoices[0];
  const allScopeChoices = useMemo(() => reachableVaultBranches(user), [user]);

  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<{ msg: string; tone?: 'ok' | 'err' } | null>(null);
  const flash = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ msg, tone });
    window.setTimeout(() => setNotice(null), 3200);
  };

  // Filter BEFORE searching, counting, or rendering
  const visibleRegisters = useMemo(() => {
    if (section === 'staff') return [];
    const q = query.trim().toLowerCase();
    return registers
      .filter((r) => r.kind === section && (churchWide || myBranches.includes(r.branchId)))
      .filter((r) => {
        if (!q) return true;
        return (
          r.subjectName.toLowerCase().includes(q) ||
          (r.secondaryName ?? '').toLowerCase().includes(q) ||
          r.registerNo.toLowerCase().includes(q) ||
          r.officiant.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  }, [section, registers, churchWide, myBranches, query]);

  const visibleStaff = useMemo(() => {
    if (!canSeeStaffFiles) return [];
    const q = query.trim().toLowerCase();
    return staffFiles
      .filter((s) => churchWide || (s.branchId === 'hq' ? hasHq : myBranches.includes(s.branchId)))
      .filter((s) => {
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.roleTitle.toLowerCase().includes(q) ||
          s.staffCode.toLowerCase().includes(q)
        );
      });
  }, [canSeeStaffFiles, staffFiles, churchWide, hasHq, myBranches, query]);

  // Modals
  const [previewEntry, setPreviewEntry] = useState<ChurchRegisterEntry | null>(null);
  const [addRegOpen, setAddRegOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    subjectName: '',
    secondaryName: '',
    eventDate: new Date().toISOString().slice(0, 10),
    branchId: defaultBranch,
    officiant: 'Rev. Daniel Mensah',
    witnesses: '',
    location: '',
    notes: '',
  });

  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    roleTitle: '',
    branchId: (allScopeChoices[0] ?? 'ahodwo') as BranchId | 'hq',
    employmentType: 'Full-time' as StaffFileRecord['employmentType'],
    startDate: new Date().toISOString().slice(0, 10),
    nextReviewDate: '2027-12-01',
  });

  const handleAddRegister = () => {
    if (section === 'staff' || !regForm.subjectName.trim() || !regForm.eventDate) return;
    const created = addRegisterEntry({
      kind: section as RegisterKind,
      subjectName: regForm.subjectName.trim(),
      secondaryName: regForm.secondaryName.trim() || undefined,
      eventDate: regForm.eventDate,
      branchId: regForm.branchId,
      officiant: regForm.officiant.trim() || 'Resident Pastor',
      witnesses: regForm.witnesses.trim() || undefined,
      location: regForm.location.trim() || getBranch(regForm.branchId).name,
      notes: regForm.notes.trim() || undefined,
    });
    setAddRegOpen(false);
    setRegForm({ ...regForm, subjectName: '', secondaryName: '', witnesses: '', location: '', notes: '' });
    setPreviewEntry(created);
    flash(`Added ${created.registerNo}.`);
  };

  const handleAddStaff = () => {
    if (!staffForm.fullName.trim() || !staffForm.roleTitle.trim()) return;
    addStaffFile({
      fullName: staffForm.fullName.trim(),
      roleTitle: staffForm.roleTitle.trim(),
      branchId: staffForm.branchId,
      employmentType: staffForm.employmentType,
      startDate: staffForm.startDate,
      nextReviewDate: staffForm.nextReviewDate || undefined,
      status: 'Active',
      itemsOnFile: ['Appointment letter', 'Signed contract'],
    });
    setAddStaffOpen(false);
    setStaffForm({ ...staffForm, fullName: '', roleTitle: '' });
    flash('Staff file created.');
  };

  const handlePrintExtract = (entry: ChurchRegisterEntry) => {
    const branch = getBranch(entry.branchId);
    const ok = printLetter({
      church: {
        name: church.name || 'Gracefields Chapel International',
        address: branch.address || branch.name,
        phone: branch.phone || '',
      },
      title: `${entry.kind} Register Extract`,
      to: entry.secondaryName ? `${entry.subjectName} & ${entry.secondaryName}` : entry.subjectName,
      reference: entry.registerNo,
      lines: [
        `Event date: ${entry.eventDate}`,
        `Location: ${entry.location}`,
        `Officiant: ${entry.officiant}`,
        ...(entry.witnesses ? [`Witnesses: ${entry.witnesses}`] : []),
        ...(entry.churchOnlyNotice ? ['Church record only — not a government certificate.'] : []),
      ],
    });
    if (!ok) {
      flash('Pop-up blocked. Use the in-app preview to save or print.', 'err');
    } else {
      flash('Print window opened.');
    }
  };

  // Deny by default for Staff files
  if (section === 'staff' && !canSeeStaffFiles) {
    return (
      <ACard>
        <div className="flex flex-col items-start gap-3 py-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#FCECEB] text-[#8E241E]">
            <Lock className="h-5 w-5" />
          </span>
          <h2 className="text-[18px] font-bold text-[#1B2A4E]">Restricted area</h2>
          <p className="text-[13px] text-[#5C636B]">
            Staff files are limited to authorised church leadership.
          </p>
        </div>
      </ACard>
    );
  }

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

      {/* Prominent church-only warning on Marriage register */}
      {section === 'Marriage' && (
        <div className="flex items-start gap-3 rounded-[14px] border border-[#F3D299] bg-[#FFF4E0] px-4 py-3.5 text-[13px] font-bold text-[#7D4B0A]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Church record only — not a government certificate.</span>
        </div>
      )}

      {/* CHURCH REGISTERS (Baptism, Marriage, Child dedication, Funeral) */}
      {section !== 'staff' && (
        <ACard
          title={`${section} register`}
          action={
            <button type="button" onClick={() => setAddRegOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              Add entry
            </button>
          }
        >
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search register number, name, officiant"
                className={`${adminInputCls} pl-9`}
              />
            </div>
            <span className="text-[12px] font-semibold text-[#5C636B]">Sample data</span>
          </div>

          {visibleRegisters.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#5C636B]">No entries found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Register #</th>
                    <th className="py-2.5 pr-4">
                      {section === 'Marriage' ? 'Couple' : section === 'Child dedication' ? 'Child & parents' : 'Name'}
                    </th>
                    <th className="py-2.5 pr-4">Event date</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Officiant</th>
                    <th className="py-2.5 text-right">Extract</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleRegisters.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#1B2A4E]">
                        {r.registerNo}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">
                          {r.secondaryName && section === 'Marriage'
                            ? `${r.subjectName} & ${r.secondaryName}`
                            : r.subjectName}
                        </p>
                        {r.secondaryName && section !== 'Marriage' && (
                          <p className="text-[11.5px] text-[#5C636B]">{r.secondaryName}</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-[#5C636B]">{r.eventDate}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{getBranch(r.branchId).name}</td>
                      <td className="py-3 pr-4 text-[#363F48]">{r.officiant}</td>
                      <td className="py-3 text-right">
                        <button type="button" onClick={() => setPreviewEntry(r)} className={adminGhostBtn}>
                          <Eye className="h-3.5 w-3.5" />
                          View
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

      {/* STAFF FILES (Restricted) */}
      {section === 'staff' && (
        <ACard
          title="Staff files"
          action={
            <button type="button" onClick={() => setAddStaffOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              New staff file
            </button>
          }
        >
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search staff code, name, or role"
                className={`${adminInputCls} pl-9`}
              />
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FCECEB] px-2.5 py-1 text-[11px] font-bold text-[#8E241E]">
              <Lock className="h-3 w-3" />
              Restricted · Sample data
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                  <th className="py-2.5 pr-4">Staff member</th>
                  <th className="py-2.5 pr-4">Branch</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Documents on file</th>
                  <th className="py-2.5 pr-4">Next review</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE0E6]">
                {visibleStaff.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F8FB]">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-[#1B2A4E]">{s.fullName}</p>
                      <p className="font-mono text-[11px] text-[#5C636B]">
                        {s.staffCode} · {s.roleTitle}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(s.branchId)}</td>
                    <td className="py-3 pr-4 text-[#363F48]">{s.employmentType}</td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1">
                        {s.itemsOnFile.map((item) => (
                          <span
                            key={item}
                            className="rounded-full bg-[#F4F6FA] px-2 py-0.5 text-[10.5px] font-semibold text-[#363F48]"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-[#5C636B]">{s.nextReviewDate ?? '—'}</td>
                    <td className="py-3">
                      <select
                        aria-label={`Status for ${s.fullName}`}
                        value={s.status}
                        onChange={(e) => {
                          updateStaffStatus(s.id, e.target.value as StaffFileRecord['status']);
                          flash('Status updated.');
                        }}
                        className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-bold text-[#1B2A4E]"
                      >
                        <option value="Active">Active</option>
                        <option value="On leave">On leave</option>
                        <option value="Ended">Ended</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ACard>
      )}

      {/* Register Extract Preview Modal */}
      <Modal
        open={Boolean(previewEntry)}
        onClose={() => setPreviewEntry(null)}
        title={previewEntry ? `${previewEntry.kind} · ${previewEntry.registerNo}` : 'Register extract'}
        size="md"
      >
        {previewEntry && (
          <div className="space-y-5">
            {previewEntry.churchOnlyNotice && (
              <div className="flex items-start gap-2 rounded-[10px] border border-[#F3D299] bg-[#FFF4E0] px-3 py-2.5 text-[12.5px] font-bold text-[#7D4B0A]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Church record only — not a government certificate.</span>
              </div>
            )}
            <div className="rounded-[12px] border border-[#DDE0E6] bg-white p-6 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C636B]">
                {church.name || 'Gracefields Chapel International'}
              </p>
              <h3 className="mt-1 text-[20px] font-bold text-[#1B2A4E]">{previewEntry.kind} Register</h3>
              <p className="mt-3 text-[18px] font-bold text-[#1B2A4E]">
                {previewEntry.secondaryName && previewEntry.kind === 'Marriage'
                  ? `${previewEntry.subjectName} & ${previewEntry.secondaryName}`
                  : previewEntry.subjectName}
              </p>
              {previewEntry.secondaryName && previewEntry.kind !== 'Marriage' && (
                <p className="mt-1 text-[13px] text-[#5C636B]">{previewEntry.secondaryName}</p>
              )}
              <dl className="mx-auto mt-5 grid max-w-[360px] grid-cols-[110px_1fr] gap-y-2 text-left text-[12.5px]">
                <dt className="text-[#5C636B]">Date</dt>
                <dd className="tabular-nums font-semibold text-[#1B2A4E]">{previewEntry.eventDate}</dd>
                <dt className="text-[#5C636B]">Branch</dt>
                <dd className="font-semibold text-[#1B2A4E]">{getBranch(previewEntry.branchId).name}</dd>
                <dt className="text-[#5C636B]">Location</dt>
                <dd className="text-[#363F48]">{previewEntry.location}</dd>
                <dt className="text-[#5C636B]">Officiant</dt>
                <dd className="font-semibold text-[#1B2A4E]">{previewEntry.officiant}</dd>
                {previewEntry.witnesses && (
                  <>
                    <dt className="text-[#5C636B]">Witnesses</dt>
                    <dd className="text-[#363F48]">{previewEntry.witnesses}</dd>
                  </>
                )}
              </dl>
              <div className="mt-5 flex flex-col items-center gap-1">
                <QrCode seed={previewEntry.registerNo} size={88} label={`Verify ${previewEntry.registerNo}`} />
                <span className="font-mono text-[11px] font-semibold text-[#5C636B]">{previewEntry.registerNo}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreviewEntry(null)} className={adminGhostBtn}>
                Close
              </button>
              <button type="button" onClick={() => handlePrintExtract(previewEntry)} className={adminDarkBtn}>
                <Printer className="h-4 w-4" />
                Print / PDF
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Register Entry Modal */}
      <Modal open={addRegOpen} onClose={() => setAddRegOpen(false)} title={`Add ${section} entry`} size="md">
        <div className="space-y-4">
          {section === 'Marriage' && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#F3D299] bg-[#FFF4E0] px-3 py-2.5 text-[12.5px] font-bold text-[#7D4B0A]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Church record only — not a government certificate.</span>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">
                {section === 'Marriage' ? 'Spouse 1 name' : section === 'Child dedication' ? 'Child name' : 'Full name'}
              </span>
              <input
                value={regForm.subjectName}
                onChange={(e) => setRegForm({ ...regForm, subjectName: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">
                {section === 'Marriage' ? 'Spouse 2 name' : section === 'Child dedication' ? 'Parents' : 'Family / contact (optional)'}
              </span>
              <input
                value={regForm.secondaryName}
                onChange={(e) => setRegForm({ ...regForm, secondaryName: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Event date</span>
              <input
                type="date"
                value={regForm.eventDate}
                onChange={(e) => setRegForm({ ...regForm, eventDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={regForm.branchId}
                onChange={(e) => setRegForm({ ...regForm, branchId: e.target.value as BranchId })}
                className={adminInputCls}
              >
                {branchChoices.map((b) => (
                  <option key={b} value={b}>{getBranch(b).name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Officiant</span>
              <input
                value={regForm.officiant}
                onChange={(e) => setRegForm({ ...regForm, officiant: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Location</span>
              <input
                value={regForm.location}
                onChange={(e) => setRegForm({ ...regForm, location: e.target.value })}
                placeholder="Sanctuary, pool..."
                className={adminInputCls}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Witnesses (optional)</span>
            <input
              value={regForm.witnesses}
              onChange={(e) => setRegForm({ ...regForm, witnesses: e.target.value })}
              className={adminInputCls}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddRegOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!regForm.subjectName.trim() || !regForm.eventDate}
              onClick={handleAddRegister}
              className={adminPrimaryBtn}
            >
              Save entry
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Staff File Modal */}
      <Modal open={addStaffOpen} onClose={() => setAddStaffOpen(false)} title="New staff file" size="md">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Full name</span>
              <input
                value={staffForm.fullName}
                onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Role title</span>
              <input
                value={staffForm.roleTitle}
                onChange={(e) => setStaffForm({ ...staffForm, roleTitle: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={staffForm.branchId}
                onChange={(e) => setStaffForm({ ...staffForm, branchId: e.target.value as BranchId | 'hq' })}
                className={adminInputCls}
              >
                {allScopeChoices.map((b) => (
                  <option key={b} value={b}>{branchLabel(b)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Employment type</span>
              <select
                value={staffForm.employmentType}
                onChange={(e) => setStaffForm({ ...staffForm, employmentType: e.target.value as StaffFileRecord['employmentType'] })}
                className={adminInputCls}
              >
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Bi-vocational">Bi-vocational</option>
                <option value="Volunteer Lead">Volunteer Lead</option>
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Start date</span>
              <input
                type="date"
                value={staffForm.startDate}
                onChange={(e) => setStaffForm({ ...staffForm, startDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Next review</span>
              <input
                type="date"
                value={staffForm.nextReviewDate}
                onChange={(e) => setStaffForm({ ...staffForm, nextReviewDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddStaffOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!staffForm.fullName.trim() || !staffForm.roleTitle.trim()}
              onClick={handleAddStaff}
              className={adminPrimaryBtn}
            >
              Create file
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
