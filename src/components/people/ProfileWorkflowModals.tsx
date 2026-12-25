import { useState } from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  ExemptionReason,
  PersonRecord,
} from '../../data/peopleData';
import { FormField, Modal, inputBaseClasses } from '../ui';
import { formatGhanaPhone } from './personVisuals';
import { useExemptionReasons } from '../../settings/useProcessRules';

/* === P7. Activity Exemption Modal === */
export function ExemptionModal({
  open,
  onClose,
  person,
  approverDefault,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  person: PersonRecord;
  approverDefault: string;
  onConfirm: (data: {
    reason: ExemptionReason;
    startDate: string;
    endDate: string;
    note: string;
    approver: string;
  }) => void;
}) {
  const reasons = useExemptionReasons();
  const [reason, setReason] = useState<ExemptionReason>(reasons[0] ?? 'Other');
  const [startDate, setStartDate] = useState('2026-12-23');
  const [endDate, setEndDate] = useState('2027-01-31');
  const [note, setNote] = useState('');
  const [approver, setApprover] = useState(approverDefault);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({ reason, startDate, endDate, note: note.trim(), approver });
    setNote('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record exemption"
      eyebrow="Activity status"
      icon={<ShieldCheck className="h-5 w-5" />}
      description={`Pauses nightly activity checks for ${person.fullName} until end date`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="exemption-form"
            className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
          >
            Save exemption
          </button>
        </>
      }
    >
      <form id="exemption-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField id="ex-reason" label="Reason" required>
          <select
            id="ex-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value as ExemptionReason)}
            className={inputBaseClasses}
          >
            {reasons.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="ex-start" label="Start date" required>
            <input
              id="ex-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputBaseClasses}
            />
          </FormField>
          <FormField id="ex-end" label="End date" required>
            <input
              id="ex-end"
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputBaseClasses}
            />
          </FormField>
        </div>

        <FormField id="ex-approver" label="Approver" required>
          <input
            id="ex-approver"
            type="text"
            required
            value={approver}
            onChange={(e) => setApprover(e.target.value)}
            className={inputBaseClasses}
          />
        </FormField>

        <FormField id="ex-note" label="Note">
          <textarea
            id="ex-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional context..."
            className={inputBaseClasses}
          />
        </FormField>
      </form>
    </Modal>
  );
}

/* === F10. Lifecycle Status Change Modal (Deceased, Relocated, Left church) === */
export function StatusChangeModal({
  open,
  onClose,
  person,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  person: PersonRecord;
  onConfirm: (data: {
    status: 'Deceased' | 'Relocated' | 'Left church';
    date: string;
    note: string;
  }) => void;
}) {
  const [status, setStatus] = useState<'Deceased' | 'Relocated' | 'Left church'>('Relocated');
  const [date, setDate] = useState('2026-12-23');
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({ status, date, note: note.trim() });
    setNote('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change status"
      eyebrow="Lifecycle status"
      icon={<AlertTriangle className="h-5 w-5 text-[#945B12]" />}
      description="Records are preserved permanently and never deleted"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="lifecycle-status-form"
            className={`rounded-full px-6 py-2.5 text-[13px] font-bold text-white ${
              status === 'Deceased' ? 'bg-[#1B2A4E]' : 'bg-[#E5534B]'
            }`}
          >
            Confirm status
          </button>
        </>
      }
    >
      <form id="lifecycle-status-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField id="lc-status" label="New status" required>
          <select
            id="lc-status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as 'Deceased' | 'Relocated' | 'Left church')
            }
            className={inputBaseClasses}
          >
            <option value="Relocated">Relocated</option>
            <option value="Left church">Left church</option>
            <option value="Deceased">Deceased</option>
          </select>
        </FormField>

        {status === 'Deceased' && (
          <div className="rounded-[14px] bg-[#E8ECF5] p-3.5 text-[12.5px] font-medium text-[#1B2A4E]">
            Marking <strong>{person.fullName}</strong> as Deceased automatically stops all SMS, WhatsApp, and call messages and shows a subtle memorial marker.
          </div>
        )}

        <FormField id="lc-date" label="Effective date" required>
          <input
            id="lc-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputBaseClasses}
          />
        </FormField>

        <FormField id="lc-note" label="Note">
          <textarea
            id="lc-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Brief note for record history..."
            className={inputBaseClasses}
          />
        </FormField>
      </form>
    </Modal>
  );
}

/* === F9. Quick Add Family Member Modal (from profile) === */
export function AddFamilyMemberModal({
  open,
  onClose,
  person,
  allPeople,
  onLinkExisting,
  onQuickCreate,
}: {
  open: boolean;
  onClose: () => void;
  person: PersonRecord;
  allPeople: PersonRecord[];
  onLinkExisting: (targetId: string, relation: 'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Sibling' | 'Relative', sharedAddress: boolean) => void;
  onQuickCreate: (data: { fullName: string; phone: string; relation: 'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Sibling' | 'Relative'; isChild: boolean; sharedAddress: boolean }) => void;
}) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [relation, setRelation] = useState<'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Sibling' | 'Relative'>('Spouse');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [isChild, setIsChild] = useState(false);
  const [sharedAddress, setSharedAddress] = useState(true);

  const candidates = allPeople.filter(
    (p) =>
      p.id !== person.id &&
      !person.family.some((f) => f.personId === p.id) &&
      (p.fullName.toLowerCase().includes(search.toLowerCase()) ||
        p.phone.includes(search)),
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'existing') {
      if (!selectedId) return;
      onLinkExisting(selectedId, relation, sharedAddress);
    } else {
      if (!newName.trim()) return;
      onQuickCreate({
        fullName: newName.trim(),
        phone: formatGhanaPhone(newPhone || person.phone),
        relation,
        isChild,
        sharedAddress,
      });
    }
    setSearch('');
    setSelectedId('');
    setNewName('');
    setNewPhone('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add family member"
      eyebrow={person.householdName || 'Household'}
      icon={<UserPlus className="h-5 w-5" />}
      description="Link an existing person or quick-create a household member"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="add-family-form"
            className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
          >
            Add to household
          </button>
        </>
      }
    >
      <form id="add-family-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="inline-flex rounded-full bg-[#F2F4F8] p-1">
          <button
            type="button"
            onClick={() => setMode('existing')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              mode === 'existing' ? 'bg-[#1B2A4E] text-white' : 'text-[#363F48]'
            }`}
          >
            Search existing
          </button>
          <button
            type="button"
            onClick={() => setMode('new')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              mode === 'new' ? 'bg-[#1B2A4E] text-white' : 'text-[#363F48]'
            }`}
          >
            Quick create
          </button>
        </div>

        {mode === 'existing' ? (
          <div className="space-y-3">
            <FormField id="fam-search" label="Find person">
              <input
                id="fam-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or phone..."
                className={inputBaseClasses}
              />
            </FormField>
            <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-[14px] bg-[#F4F6FA] p-2 gf-scroll">
              {candidates.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`flex w-full items-center justify-between rounded-[12px] px-3 py-2 text-left text-[13px] transition-colors ${
                    selectedId === c.id
                      ? 'bg-[#1B2A4E] text-white'
                      : 'bg-white text-[#1B2A4E] hover:bg-[#E8ECF5]'
                  }`}
                >
                  <span className="font-semibold">{c.fullName}</span>
                  <span className={`text-xs ${selectedId === c.id ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>
                    {c.branchName}
                  </span>
                </button>
              ))}
              {candidates.length === 0 && (
                <p className="p-3 text-center text-xs text-[#8A919A]">No matches found</p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <FormField id="fam-new-name" label="Full name" required>
              <input
                id="fam-new-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Nana Kwame Owusu"
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="fam-new-phone" label="Phone">
              <input
                id="fam-new-phone"
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(formatGhanaPhone(e.target.value))}
                placeholder={person.phone}
                className={inputBaseClasses}
              />
            </FormField>
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1B2A4E]">
              <input
                type="checkbox"
                checked={isChild}
                onChange={(e) => setIsChild(e.target.checked)}
                className="gf-checkbox"
              />
              Child record (no login, protected visibility)
            </label>
          </div>
        )}

        <FormField id="fam-rel" label="Relation" required>
          <select
            id="fam-rel"
            value={relation}
            onChange={(e) => setRelation(e.target.value as typeof relation)}
            className={inputBaseClasses}
          >
            <option value="Spouse">Spouse</option>
            <option value="Child">Child</option>
            <option value="Parent">Parent</option>
            <option value="Guardian">Guardian</option>
            <option value="Sibling">Sibling</option>
            <option value="Relative">Relative</option>
          </select>
        </FormField>

        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1B2A4E]">
          <input
            type="checkbox"
            checked={sharedAddress}
            onChange={(e) => setSharedAddress(e.target.checked)}
            className="gf-checkbox"
          />
          Share household address
        </label>
      </form>
    </Modal>
  );
}
