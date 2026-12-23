import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Plus,
  XCircle,
} from 'lucide-react';
import { BRANCHES } from '../data/mockData';
import { TransferReason, TransferStatus } from '../data/peopleData';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { PeopleSubNav } from '../components/people/PeopleSubNav';
import {
  EmptyState,
  FormField,
  Modal,
  SampleDataBadge,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';

type TransferTab = 'incoming' | 'outgoing' | 'history';

const REASONS: TransferReason[] = ['Relocation', 'Work', 'School', 'Marriage', 'Other'];

function statusVariant(s: TransferStatus) {
  if (s === 'Completed' || s === 'Approved') return 'active' as const;
  if (s === 'Requested') return 'warning' as const;
  return 'danger' as const;
}

export function TransfersPage() {
  const navigate = useNavigate();
  const { people, transfers, requestTransfer, approveTransfer, rejectTransfer } = usePeople();
  const { role, roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const [tab, setTab] = useState<TransferTab>('incoming');
  const [reqOpen, setReqOpen] = useState(false);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [personId, setPersonId] = useState(people[0]?.id ?? '');
  const [toBranchId, setToBranchId] = useState('branch-1');
  const [reason, setReason] = useState<TransferReason>('Relocation');
  const [effectiveDate, setEffectiveDate] = useState('2027-01-10');
  const [note, setNote] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const scopeBranchId =
    perms.branchScopeId === 'all' ? 'ahodwo' : perms.branchScopeId;

  const filtered = useMemo(() => {
    if (tab === 'history') {
      return transfers.filter((t) => t.status !== 'Requested');
    }
    if (tab === 'incoming') {
      return transfers.filter(
        (t) =>
          t.status === 'Requested' &&
          (perms.branchScopeId === 'all' || t.toBranchId === scopeBranchId),
      );
    }
    return transfers.filter(
      (t) =>
        t.status === 'Requested' &&
        (perms.branchScopeId === 'all' || t.fromBranchId === scopeBranchId),
    );
  }, [perms.branchScopeId, scopeBranchId, tab, transfers]);

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const person = people.find((p) => p.id === personId);
    const toBranch = BRANCHES.find((b) => b.id === toBranchId);
    if (!person || !toBranch || person.branchId === toBranchId) return;

    requestTransfer({
      personId: person.id,
      toBranchId: toBranch.id,
      toBranchName: toBranch.name,
      reason,
      effectiveDate,
      note: note.trim(),
      requestedBy: role.personaName,
    });
    setReqOpen(false);
    setNote('');
    setTab('outgoing');
    showToast(`Transfer requested for ${person.fullName}`);
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="gf-hero-gradient rounded-[24px] px-6 py-6 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[24px] font-bold text-white">Branch transfers</h2>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-[#A6CE39]">
                {transfers.filter((t) => t.status === 'Requested').length} pending
              </span>
              <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            </div>
            <p className="mt-1 text-[13px] text-white/75">
              Old branches remain in history and old branch groups end automatically on approval.
            </p>
          </div>
          {perms.canRequestTransfer && (
            <button
              type="button"
              onClick={() => setReqOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              Request transfer
            </button>
          )}
        </div>
      </section>

      <PeopleSubNav />

      {/* Tabs */}
      <div className="inline-flex rounded-full bg-white p-1 gf-soft-shadow">
        {([
          { id: 'incoming', label: 'Incoming' },
          { id: 'outgoing', label: 'Outgoing' },
          { id: 'history', label: 'History' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] rounded-full px-5 text-[13px] font-semibold transition-colors ${
              tab === t.id ? 'bg-[#1B2A4E] text-white' : 'text-[#363F48] hover:bg-[#F2F4F8]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<ArrowRightLeft className="h-6 w-6" />}
          title="No transfers here"
          description="Requests appear here as branches move members."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((trf) => (
            <article key={trf.id} className="gf-card space-y-4 p-6">
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/people/${trf.personId}`)}
                  className="text-left"
                >
                  <p className="text-[16px] font-bold text-[#1B2A4E] hover:underline">
                    {trf.personName}
                  </p>
                  <p className="text-xs text-[#8A919A]">
                    {trf.id} · Requested {trf.requestedDate}
                  </p>
                </button>
                <StatusPill label={trf.status} variant={statusVariant(trf.status)} />
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-[14px] bg-[#F4F6FA] px-4 py-3 text-[13px] font-semibold text-[#1B2A4E]">
                <span>{trf.fromBranchName}</span>
                <ArrowRight className="h-4 w-4 text-[#2B4373]" />
                <span className="text-[#2B4373]">{trf.toBranchName}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C636B]">
                <StatusPill label={trf.reason} variant="info" />
                <span>Effective: <strong className="tabular-nums text-[#1B2A4E]">{trf.effectiveDate}</strong></span>
                <span>· By {trf.requestedBy}</span>
              </div>

              {trf.note && <p className="text-[13px] text-[#363F48]">{trf.note}</p>}
              {trf.rejectionReason && (
                <p className="rounded-[10px] bg-[#E5534B]/10 px-3 py-2 text-xs font-medium text-[#A42E27]">
                  Rejected: {trf.rejectionReason}
                </p>
              )}

              {trf.status === 'Requested' && perms.canApproveTransfer && (
                <div className="flex flex-wrap gap-2 border-t border-[#F2F4F8] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      approveTransfer(trf.id, role.personaName);
                      showToast(`Transfer approved · ${trf.personName} moved to ${trf.toBranchName}`);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-xs font-bold text-[#1B2A4E]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectId(trf.id);
                      setRejectReason('');
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#E5534B]/12 px-5 text-xs font-bold text-[#A42E27]"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Request Transfer Modal */}
      <Modal
        open={reqOpen}
        onClose={() => setReqOpen(false)}
        title="Request transfer"
        icon={<ArrowRightLeft className="h-5 w-5" />}
        footer={
          <>
            <button type="button" onClick={() => setReqOpen(false)} className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" form="req-trf-form" className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]">
              Submit request
            </button>
          </>
        }
      >
        <form id="req-trf-form" onSubmit={handleRequestSubmit} className="space-y-4">
          <FormField id="trf-p" label="Person" required>
            <select id="trf-p" value={personId} onChange={(e) => setPersonId(e.target.value)} className={inputBaseClasses}>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.branchName})
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="trf-to" label="To branch" required>
            <select id="trf-to" value={toBranchId} onChange={(e) => setToBranchId(e.target.value)} className={inputBaseClasses}>
              {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </FormField>

          <div>
            <p className="mb-2 text-[13px] font-semibold text-[#1B2A4E]">Reason</p>
            <div className="flex flex-wrap gap-2">
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    reason === r ? 'bg-[#1B2A4E] text-[#A6CE39]' : 'bg-[#F2F4F8] text-[#363F48]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <FormField id="trf-date" label="Effective date" required>
            <input id="trf-date" type="date" required value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} className={inputBaseClasses} />
          </FormField>

          <FormField id="trf-note" label="Note">
            <textarea id="trf-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional transfer note..." className={inputBaseClasses} />
          </FormField>
        </form>
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectId)}
        onClose={() => setRejectId(null)}
        title="Reject transfer"
        icon={<XCircle className="h-5 w-5 text-[#A42E27]" />}
        footer={
          <>
            <button type="button" onClick={() => setRejectId(null)} className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (rejectId) {
                  rejectTransfer(rejectId, rejectReason.trim() || 'Declined by approver', role.personaName);
                  showToast('Transfer rejected');
                }
                setRejectId(null);
              }}
              className="rounded-full bg-[#E5534B] px-5 py-2.5 text-[13px] font-bold text-white"
            >
              Confirm reject
            </button>
          </>
        }
      >
        <FormField id="rej-reason" label="Reason" required>
          <textarea
            id="rej-reason"
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting this transfer..."
            className={inputBaseClasses}
          />
        </FormField>
      </Modal>

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
