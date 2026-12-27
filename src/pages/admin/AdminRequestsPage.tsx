import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  FileCheck2,
  Inbox,
  Mail,
  Plus,
  Printer,
  Undo2,
} from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { checkLetterPrivacy } from '../../admin/requestsData';
import {
  CertificateKind,
  CertificateRecord,
  GeneralRequest,
  IncomingLetter,
  LetterKind,
  LetterRequest,
  RequestStatus,
} from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { chainFor, holdersOf, positionLabel } from '../../settings/approvals';
import { HQ, getBranch } from '../../settings/branches';
import { useChurch } from '../../settings/useProcessRules';
import { BranchId } from '../../settings/types';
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

const LETTER_KINDS: LetterKind[] = [
  'Reference',
  'Introduction',
  'Membership verification',
  'Visa support',
  'Baptism verification',
  'Transfer letter',
];

const CERT_KINDS: CertificateKind[] = [
  'Baptism',
  'Child dedication',
  'Encounter completion',
  'Church marriage record',
];

const GENERAL_CATEGORIES: GeneralRequest['category'][] = [
  'Keys',
  'Printing',
  'Stationery',
  'Signage',
  'Other',
];

function StatusPill({ status }: { status: RequestStatus | IncomingLetter['status'] | GeneralRequest['status'] }) {
  const cls =
    status === 'Issued' || status === 'Done' || status === 'Filed'
      ? 'bg-[#EEF5E1] text-[#2D4705]'
      : status === 'Approved in the system' || status === 'Replied' || status === 'In progress'
        ? 'bg-[#E8ECF5] text-[#1B2A4E]'
        : status === 'Returned'
          ? 'bg-[#FCECEB] text-[#8E241E]'
          : 'bg-[#FFF4E0] text-[#7D4B0A]';
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {status}
    </span>
  );
}

function canApproveRequests(roleIds: Set<string>): boolean {
  return (
    roleIds.has('general-overseer') ||
    roleIds.has('head-admin') ||
    roleIds.has('super-admin') ||
    roleIds.has('resident-pastor') ||
    roleIds.has('branch-admin')
  );
}

export function AdminRequestsPage() {
  const { pathname } = useLocation();
  const { user, state: settingsState } = useSettings();
  const church = useChurch();
  const {
    letters,
    certificates,
    incoming,
    generalRequests,
    addLetterRequest,
    decideLetter,
    issueLetter,
    addCertificate,
    decideCertificate,
    issueCertificate,
    addIncomingLetter,
    setIncomingStatus,
    addGeneralRequest,
    setGeneralStatus,
  } = useAdmin();

  const section = useMemo<'letters' | 'certificates' | 'incoming' | 'general'>(() => {
    if (pathname.includes('/certificates')) return 'certificates';
    if (pathname.includes('/incoming')) return 'incoming';
    if (pathname.includes('/general')) return 'general';
    return 'letters';
  }, [pathname]);

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const roleIds = useMemo(
    () => new Set(user.assignments.map((a) => a.roleId)),
    [user.assignments],
  );
  const canApprove = canApproveRequests(roleIds);

  const branchChoices = useMemo(() => {
    const raw = reachableVaultBranches(user).filter((b): b is BranchId => b !== 'hq');
    return raw.length ? raw : (['ahodwo'] as BranchId[]);
  }, [user]);
  const defaultBranch = branchChoices[0];

  const visibleLetters = useMemo(
    () => (churchWide ? letters : letters.filter((l) => myBranches.includes(l.branchId) || l.requestedBy === user.name)),
    [churchWide, letters, myBranches, user.name],
  );
  const visibleCerts = useMemo(
    () => (churchWide ? certificates : certificates.filter((c) => myBranches.includes(c.branchId))),
    [churchWide, certificates, myBranches],
  );
  const visibleIncoming = useMemo(
    () =>
      churchWide
        ? incoming
        : incoming.filter((i) => (i.branchId === 'hq' ? hasHq : myBranches.includes(i.branchId))),
    [churchWide, incoming, hasHq, myBranches],
  );
  const visibleGeneral = useMemo(
    () =>
      churchWide
        ? generalRequests
        : generalRequests.filter((g) => myBranches.includes(g.branchId) || g.requestedBy === user.name),
    [churchWide, generalRequests, myBranches, user.name],
  );

  const [notice, setNotice] = useState<{ msg: string; tone?: 'ok' | 'err' } | null>(null);
  const flash = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ msg, tone });
    window.setTimeout(() => setNotice(null), 3200);
  };

  // Preview modals
  const [previewLetter, setPreviewLetter] = useState<LetterRequest | null>(null);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  // Return modal for letters
  const [returnLetterTarget, setReturnLetterTarget] = useState<LetterRequest | null>(null);
  const [returnReason, setReturnReason] = useState('');

  // New letter modal
  const [newLetterOpen, setNewLetterOpen] = useState(false);
  const [letterForm, setLetterForm] = useState({
    kind: 'Membership verification' as LetterKind,
    subjectName: '',
    addressedTo: '',
    purpose: '',
    branchId: defaultBranch,
  });

  // New certificate modal
  const [newCertOpen, setNewCertOpen] = useState(false);
  const [certForm, setCertForm] = useState({
    kind: 'Baptism' as CertificateKind,
    recipientName: '',
    eventDate: new Date().toISOString().slice(0, 10),
    branchId: defaultBranch,
    officiant: 'Rev. Daniel Mensah',
  });

  // New incoming letter modal
  const [newIncomingOpen, setNewIncomingOpen] = useState(false);
  const [incomingForm, setIncomingForm] = useState({
    fromOrg: '',
    subject: '',
    branchId: defaultBranch as BranchId | 'hq',
    assignedTo: user.name,
    dueDate: '',
  });

  // New general request modal
  const [newGeneralOpen, setNewGeneralOpen] = useState(false);
  const [generalForm, setGeneralForm] = useState({
    title: '',
    category: 'Printing' as GeneralRequest['category'],
    branchId: defaultBranch,
  });

  const privacyCheck = useMemo(
    () => checkLetterPrivacy(`${letterForm.purpose} ${letterForm.addressedTo} ${letterForm.subjectName}`),
    [letterForm.purpose, letterForm.addressedTo, letterForm.subjectName],
  );

  const letterChain = chainFor(settingsState, 'church-letter', previewLetter?.branchId ?? defaultBranch).chain;
  const certChain = chainFor(settingsState, 'certificate-issue', previewCert?.branchId ?? defaultBranch).chain;

  const printDoc = (title: string, to: string, reference: string, lines: string[], branchId: BranchId) => {
    const branch = getBranch(branchId);
    const ok = printLetter({
      church: {
        name: church.name || 'Gracefields Chapel International',
        address: branch.address || branch.name,
        phone: branch.phone || '',
      },
      title,
      to,
      reference,
      lines,
    });
    if (!ok) {
      flash('Pop-up blocked. Use the in-app preview to save or print.', 'err');
    } else {
      flash('Print window opened.');
    }
  };

  const handleSubmitLetter = () => {
    if (!privacyCheck.safe || !letterForm.subjectName.trim() || !letterForm.addressedTo.trim() || !letterForm.purpose.trim()) {
      return;
    }
    const created = addLetterRequest(letterForm, user);
    setNewLetterOpen(false);
    setLetterForm({ ...letterForm, subjectName: '', addressedTo: '', purpose: '' });
    setPreviewLetter(created);
    flash(`Created ${created.reference}.`);
  };

  const handleSubmitCert = () => {
    if (!certForm.recipientName.trim() || !certForm.eventDate || !certForm.officiant.trim()) return;
    const created = addCertificate(certForm, user);
    setNewCertOpen(false);
    setCertForm({ ...certForm, recipientName: '' });
    setPreviewCert(created);
    flash(`Created ${created.reference}.`);
  };

  const handleSubmitIncoming = () => {
    if (!incomingForm.fromOrg.trim() || !incomingForm.subject.trim()) return;
    addIncomingLetter(incomingForm);
    setNewIncomingOpen(false);
    setIncomingForm({ ...incomingForm, fromOrg: '', subject: '', dueDate: '' });
    flash('Incoming letter logged.');
  };

  const handleSubmitGeneral = () => {
    if (!generalForm.title.trim()) return;
    addGeneralRequest(generalForm, user);
    setNewGeneralOpen(false);
    setGeneralForm({ ...generalForm, title: '' });
    flash('Request submitted.');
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

      {/* LETTERS */}
      {section === 'letters' && (
        <ACard
          title="Official letters"
          action={
            <button type="button" onClick={() => setNewLetterOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              New letter
            </button>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Letters never include giving figures, care notes, or activity status.
          </p>
          {visibleLetters.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <Mail className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No letter requests yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Member</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleLetters.map((l) => (
                    <tr key={l.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#1B2A4E]">{l.reference}</td>
                      <td className="py-3 pr-4 font-semibold text-[#1B2A4E]">{l.kind}</td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">{l.subjectName}</p>
                        <p className="text-[11.5px] text-[#5C636B]">To: {l.addressedTo}</p>
                      </td>
                      <td className="py-3 pr-4 text-[#5C636B]">{getBranch(l.branchId).name}</td>
                      <td className="py-3 pr-4">
                        <StatusPill status={l.status} />
                        {l.returnReason && (
                          <p className="mt-1 max-w-[200px] truncate text-[11px] text-[#8E241E]">{l.returnReason}</p>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button type="button" onClick={() => setPreviewLetter(l)} className={adminGhostBtn}>
                            <Eye className="h-3.5 w-3.5" />
                            Preview
                          </button>
                          {l.savedDocId && (
                            <Link to={`/admin/documents/${l.savedDocId}`} className="text-[12px] font-bold text-[#2B4373] hover:underline">
                              Vault
                            </Link>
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
      )}

      {/* CERTIFICATES */}
      {section === 'certificates' && (
        <ACard
          title="Certificates"
          action={
            <button type="button" onClick={() => setNewCertOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              New certificate
            </button>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Church marriage records are marked as church records only, not government certificates.
          </p>
          {visibleCerts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <Award className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No certificates yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Recipient</th>
                    <th className="py-2.5 pr-4">Event date</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleCerts.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#1B2A4E]">{c.reference}</td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">{c.kind}</p>
                        {c.churchOnlyNotice && (
                          <p className="text-[11px] font-bold text-[#7D4B0A]">Church record only</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#1B2A4E]">{c.recipientName}</td>
                      <td className="py-3 pr-4 tabular-nums text-[#5C636B]">{c.eventDate}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{getBranch(c.branchId).name}</td>
                      <td className="py-3 pr-4"><StatusPill status={c.status} /></td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button type="button" onClick={() => setPreviewCert(c)} className={adminGhostBtn}>
                            <Eye className="h-3.5 w-3.5" />
                            Preview
                          </button>
                          {c.savedDocId && (
                            <Link to={`/admin/documents/${c.savedDocId}`} className="text-[12px] font-bold text-[#2B4373] hover:underline">
                              Vault
                            </Link>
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
      )}

      {/* INCOMING LETTERS */}
      {section === 'incoming' && (
        <ACard
          title="Incoming letters"
          action={
            <button type="button" onClick={() => setNewIncomingOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              Log letter
            </button>
          }
        >
          {visibleIncoming.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <Inbox className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No incoming letters logged.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">From</th>
                    <th className="py-2.5 pr-4">Subject</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Assigned</th>
                    <th className="py-2.5 pr-4">Due</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleIncoming.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#1B2A4E]">{item.reference}</td>
                      <td className="py-3 pr-4 font-semibold text-[#1B2A4E]">{item.fromOrg}</td>
                      <td className="py-3 pr-4 text-[#363F48]">{item.subject}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{item.branchId === 'hq' ? HQ.name : getBranch(item.branchId).name}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{item.assignedTo}</td>
                      <td className="py-3 pr-4 tabular-nums text-[#5C636B]">{item.dueDate ?? '—'}</td>
                      <td className="py-3">
                        <select
                          aria-label={`Status for ${item.reference}`}
                          value={item.status}
                          onChange={(e) => {
                            setIncomingStatus(item.id, e.target.value as IncomingLetter['status']);
                            flash('Status updated.');
                          }}
                          className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-bold text-[#1B2A4E]"
                        >
                          <option value="Open">Open</option>
                          <option value="Replied">Replied</option>
                          <option value="Filed">Filed</option>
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

      {/* GENERAL REQUESTS */}
      {section === 'general' && (
        <ACard
          title="General requests"
          action={
            <button type="button" onClick={() => setNewGeneralOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              New request
            </button>
          }
        >
          {visibleGeneral.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#5C636B]">No general requests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Request</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Requested by</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {visibleGeneral.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#1B2A4E]">{g.reference}</td>
                      <td className="py-3 pr-4 font-semibold text-[#1B2A4E]">{g.title}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{g.category}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{g.requestedBy}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{getBranch(g.branchId).name}</td>
                      <td className="py-3">
                        <select
                          aria-label={`Status for ${g.reference}`}
                          value={g.status}
                          onChange={(e) => {
                            setGeneralStatus(g.id, e.target.value as GeneralRequest['status']);
                            flash('Status updated.');
                          }}
                          className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-bold text-[#1B2A4E]"
                        >
                          <option value="Open">Open</option>
                          <option value="In progress">In progress</option>
                          <option value="Done">Done</option>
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

      {/* Preview Letter Modal */}
      <Modal
        open={Boolean(previewLetter)}
        onClose={() => setPreviewLetter(null)}
        title={previewLetter ? `${previewLetter.kind} · ${previewLetter.reference}` : 'Letter preview'}
        size="lg"
      >
        {previewLetter && (
          <div className="space-y-5">
            <div className="rounded-[12px] border border-[#DDE0E6] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DDE0E6] pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C636B]">
                    {church.name || 'Gracefields Chapel International'}
                  </p>
                  <h3 className="mt-1 text-[18px] font-bold text-[#1B2A4E]">{previewLetter.kind}</h3>
                  <p className="mt-1 font-mono text-[12px] text-[#5C636B]">Ref: {previewLetter.reference}</p>
                  <p className="mt-1 text-[12px] text-[#5C636B]">{getBranch(previewLetter.branchId).name}</p>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <QrCode seed={previewLetter.reference} size={88} label={`Verify ${previewLetter.reference}`} />
                  <span className="text-[10px] font-semibold text-[#5C636B]">Verify code</span>
                </div>
              </div>
              <div className="mt-5 space-y-3 text-[13.5px] leading-relaxed text-[#363F48]">
                {previewLetter.lines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE0E6] pt-4">
                <StatusPill status={previewLetter.status} />
                {previewLetter.approvedBy && (
                  <p className="text-[12px] font-semibold text-[#1F6B4A]">
                    Approved in the system · {previewLetter.approvedBy} ({previewLetter.approvedAt})
                  </p>
                )}
              </div>
            </div>

            {letterChain && (
              <div className="rounded-[10px] bg-[#F4F6FA] px-4 py-3 text-[12px] text-[#363F48]">
                <p className="mb-1.5 font-bold text-[#1B2A4E]">Approval chain</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {letterChain.steps.map((s, idx) => {
                    const holders = holdersOf(settingsState, s.position, previewLetter.branchId);
                    return (
                      <span key={s.id}>
                        <strong>{idx + 1}. {positionLabel(s.position, letterChain)}</strong>
                        {holders.length ? ` (${holders[0]})` : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {canApprove && previewLetter.status === 'Pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        decideLetter(previewLetter.id, 'Approved in the system', user);
                        setPreviewLetter({
                          ...previewLetter,
                          status: 'Approved in the system',
                          approvedBy: user.name,
                          approvedAt: new Date().toISOString().slice(0, 10),
                        });
                        flash('Approved in the system.');
                      }}
                      className={adminPrimaryBtn}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve in the system
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReturnLetterTarget(previewLetter);
                        setReturnReason('');
                      }}
                      className={adminGhostBtn}
                    >
                      <Undo2 className="h-4 w-4" />
                      Return
                    </button>
                  </>
                )}
                {canApprove && previewLetter.status === 'Approved in the system' && (
                  <button
                    type="button"
                    onClick={() => {
                      issueLetter(previewLetter.id, user, true);
                      setPreviewLetter(null);
                      flash('Issued and saved to Vault.');
                    }}
                    className={adminPrimaryBtn}
                  >
                    <FileCheck2 className="h-4 w-4" />
                    Issue & save to Vault
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printDoc(
                      previewLetter.kind,
                      previewLetter.addressedTo,
                      previewLetter.reference,
                      previewLetter.lines,
                      previewLetter.branchId,
                    )
                  }
                  className={adminDarkBtn}
                >
                  <Printer className="h-4 w-4" />
                  Print / PDF
                </button>
                <button type="button" onClick={() => setPreviewLetter(null)} className={adminGhostBtn}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Return letter modal */}
      <Modal open={Boolean(returnLetterTarget)} onClose={() => setReturnLetterTarget(null)} title="Return letter request" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Reason</span>
            <textarea
              rows={3}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="What needs checking or correcting?"
              className={`${adminInputCls} h-auto py-2.5`}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnLetterTarget(null)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!returnReason.trim()}
              onClick={() => {
                if (!returnLetterTarget) return;
                decideLetter(returnLetterTarget.id, 'Returned', user, returnReason.trim());
                setReturnLetterTarget(null);
                setPreviewLetter(null);
                flash('Letter returned.');
              }}
              className={adminDarkBtn}
            >
              Return
            </button>
          </div>
        </div>
      </Modal>

      {/* Preview Certificate Modal */}
      <Modal
        open={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        title={previewCert ? `${previewCert.kind} · ${previewCert.reference}` : 'Certificate preview'}
        size="lg"
      >
        {previewCert && (
          <div className="space-y-5">
            {previewCert.churchOnlyNotice && (
              <div className="flex items-start gap-3 rounded-[12px] border border-[#F3D299] bg-[#FFF4E0] px-4 py-3 text-[13px] font-bold text-[#7D4B0A]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Church record only — not a government certificate.</span>
              </div>
            )}
            <div className="rounded-[12px] border border-[#DDE0E6] bg-white p-6 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C636B]">
                {church.name || 'Gracefields Chapel International'}
              </p>
              <h3 className="mt-2 text-[22px] font-bold text-[#1B2A4E]">{previewCert.kind}</h3>
              <p className="mt-4 text-[13px] text-[#5C636B]">Awarded / recorded for</p>
              <p className="mt-1 text-[20px] font-bold text-[#1B2A4E]">{previewCert.recipientName}</p>
              <p className="mt-3 text-[13px] text-[#363F48]">
                Date: <strong className="tabular-nums">{previewCert.eventDate}</strong> · Officiant: <strong>{previewCert.officiant}</strong>
              </p>
              <p className="mt-1 text-[12.5px] text-[#5C636B]">{getBranch(previewCert.branchId).name}</p>
              <div className="mt-5 flex flex-col items-center gap-1">
                <QrCode seed={previewCert.reference} size={88} label={`Verify ${previewCert.reference}`} />
                <span className="font-mono text-[11px] font-semibold text-[#5C636B]">{previewCert.reference}</span>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <StatusPill status={previewCert.status} />
                {(previewCert.status === 'Approved in the system' || previewCert.status === 'Issued') && (
                  <span className="text-[12px] font-semibold text-[#1F6B4A]">Approved in the system</span>
                )}
              </div>
            </div>

            {certChain && (
              <div className="rounded-[10px] bg-[#F4F6FA] px-4 py-3 text-[12px] text-[#363F48]">
                <p className="mb-1.5 font-bold text-[#1B2A4E]">Approval chain</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {certChain.steps.map((s, idx) => {
                    const holders = holdersOf(settingsState, s.position, previewCert.branchId);
                    return (
                      <span key={s.id}>
                        <strong>{idx + 1}. {positionLabel(s.position, certChain)}</strong>
                        {holders.length ? ` (${holders[0]})` : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {canApprove && previewCert.status === 'Pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        decideCertificate(previewCert.id, 'Approved in the system', user);
                        setPreviewCert({ ...previewCert, status: 'Approved in the system' });
                        flash('Approved in the system.');
                      }}
                      className={adminPrimaryBtn}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve in the system
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        decideCertificate(previewCert.id, 'Returned', user);
                        setPreviewCert(null);
                        flash('Certificate returned.');
                      }}
                      className={adminGhostBtn}
                    >
                      <Undo2 className="h-4 w-4" />
                      Return
                    </button>
                  </>
                )}
                {canApprove && previewCert.status === 'Approved in the system' && (
                  <button
                    type="button"
                    onClick={() => {
                      issueCertificate(previewCert.id, user, true);
                      setPreviewCert(null);
                      flash('Issued and saved to Vault.');
                    }}
                    className={adminPrimaryBtn}
                  >
                    <FileCheck2 className="h-4 w-4" />
                    Issue & save to Vault
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printDoc(
                      `${previewCert.kind} Certificate`,
                      previewCert.recipientName,
                      previewCert.reference,
                      [
                        `Event date: ${previewCert.eventDate}`,
                        `Officiant: ${previewCert.officiant}`,
                        `Branch: ${getBranch(previewCert.branchId).name}`,
                        ...(previewCert.churchOnlyNotice
                          ? ['Church record only — not a government certificate.']
                          : []),
                      ],
                      previewCert.branchId,
                    )
                  }
                  className={adminDarkBtn}
                >
                  <Printer className="h-4 w-4" />
                  Print / PDF
                </button>
                <button type="button" onClick={() => setPreviewCert(null)} className={adminGhostBtn}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* New Letter Request Modal */}
      <Modal open={newLetterOpen} onClose={() => setNewLetterOpen(false)} title="New letter request" size="md">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Letter type</span>
              <select
                value={letterForm.kind}
                onChange={(e) => setLetterForm({ ...letterForm, kind: e.target.value as LetterKind })}
                className={adminInputCls}
              >
                {LETTER_KINDS.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={letterForm.branchId}
                onChange={(e) => setLetterForm({ ...letterForm, branchId: e.target.value as BranchId })}
                className={adminInputCls}
              >
                {branchChoices.map((b) => (
                  <option key={b} value={b}>{getBranch(b).name}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Member name</span>
            <input
              value={letterForm.subjectName}
              onChange={(e) => setLetterForm({ ...letterForm, subjectName: e.target.value })}
              placeholder="Full name"
              className={adminInputCls}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Addressed to</span>
            <input
              value={letterForm.addressedTo}
              onChange={(e) => setLetterForm({ ...letterForm, addressedTo: e.target.value })}
              placeholder="Organisation or office"
              className={adminInputCls}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Purpose</span>
            <textarea
              rows={2}
              value={letterForm.purpose}
              onChange={(e) => setLetterForm({ ...letterForm, purpose: e.target.value })}
              placeholder="Reason for letter"
              className={`${adminInputCls} h-auto py-2.5`}
            />
          </label>
          {!privacyCheck.safe && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#F2C7C4] bg-[#FCECEB] px-3 py-2.5 text-[12.5px] font-bold text-[#8E241E]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{privacyCheck.warning}</span>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewLetterOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!privacyCheck.safe || !letterForm.subjectName.trim() || !letterForm.addressedTo.trim() || !letterForm.purpose.trim()}
              onClick={handleSubmitLetter}
              className={adminPrimaryBtn}
            >
              Submit request
            </button>
          </div>
        </div>
      </Modal>

      {/* New Certificate Modal */}
      <Modal open={newCertOpen} onClose={() => setNewCertOpen(false)} title="New certificate" size="md">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Certificate type</span>
              <select
                value={certForm.kind}
                onChange={(e) => setCertForm({ ...certForm, kind: e.target.value as CertificateKind })}
                className={adminInputCls}
              >
                {CERT_KINDS.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={certForm.branchId}
                onChange={(e) => setCertForm({ ...certForm, branchId: e.target.value as BranchId })}
                className={adminInputCls}
              >
                {branchChoices.map((b) => (
                  <option key={b} value={b}>{getBranch(b).name}</option>
                ))}
              </select>
            </label>
          </div>
          {certForm.kind === 'Church marriage record' && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#F3D299] bg-[#FFF4E0] px-3 py-2.5 text-[12.5px] font-bold text-[#7D4B0A]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Church record only — not a government certificate.</span>
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Recipient name</span>
            <input
              value={certForm.recipientName}
              onChange={(e) => setCertForm({ ...certForm, recipientName: e.target.value })}
              placeholder="Full name"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Event date</span>
              <input
                type="date"
                value={certForm.eventDate}
                onChange={(e) => setCertForm({ ...certForm, eventDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Officiant</span>
              <input
                value={certForm.officiant}
                onChange={(e) => setCertForm({ ...certForm, officiant: e.target.value })}
                placeholder="Pastor name"
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewCertOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!certForm.recipientName.trim() || !certForm.eventDate || !certForm.officiant.trim()}
              onClick={handleSubmitCert}
              className={adminPrimaryBtn}
            >
              Create certificate
            </button>
          </div>
        </div>
      </Modal>

      {/* Log Incoming Letter Modal */}
      <Modal open={newIncomingOpen} onClose={() => setNewIncomingOpen(false)} title="Log incoming letter" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">From organisation</span>
            <input
              value={incomingForm.fromOrg}
              onChange={(e) => setIncomingForm({ ...incomingForm, fromOrg: e.target.value })}
              placeholder="Sender name"
              className={adminInputCls}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Subject</span>
            <input
              value={incomingForm.subject}
              onChange={(e) => setIncomingForm({ ...incomingForm, subject: e.target.value })}
              placeholder="Brief subject"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={incomingForm.branchId}
                onChange={(e) => setIncomingForm({ ...incomingForm, branchId: e.target.value as BranchId | 'hq' })}
                className={adminInputCls}
              >
                {hasHq && <option value="hq">{HQ.name}</option>}
                {branchChoices.map((b) => (
                  <option key={b} value={b}>{getBranch(b).name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Due date</span>
              <input
                type="date"
                value={incomingForm.dueDate}
                onChange={(e) => setIncomingForm({ ...incomingForm, dueDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Assigned to</span>
            <input
              value={incomingForm.assignedTo}
              onChange={(e) => setIncomingForm({ ...incomingForm, assignedTo: e.target.value })}
              className={adminInputCls}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewIncomingOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!incomingForm.fromOrg.trim() || !incomingForm.subject.trim()}
              onClick={handleSubmitIncoming}
              className={adminPrimaryBtn}
            >
              Log letter
            </button>
          </div>
        </div>
      </Modal>

      {/* New General Request Modal */}
      <Modal open={newGeneralOpen} onClose={() => setNewGeneralOpen(false)} title="New general request" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">What do you need?</span>
            <input
              value={generalForm.title}
              onChange={(e) => setGeneralForm({ ...generalForm, title: e.target.value })}
              placeholder="Short description"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Category</span>
              <select
                value={generalForm.category}
                onChange={(e) => setGeneralForm({ ...generalForm, category: e.target.value as GeneralRequest['category'] })}
                className={adminInputCls}
              >
                {GENERAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={generalForm.branchId}
                onChange={(e) => setGeneralForm({ ...generalForm, branchId: e.target.value as BranchId })}
                className={adminInputCls}
              >
                {branchChoices.map((b) => (
                  <option key={b} value={b}>{getBranch(b).name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewGeneralOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!generalForm.title.trim()}
              onClick={handleSubmitGeneral}
              className={adminPrimaryBtn}
            >
              Submit
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
