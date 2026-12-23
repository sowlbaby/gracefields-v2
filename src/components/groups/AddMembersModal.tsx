import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Modal } from '../ui';
import { Group } from '../../data/groupsData';
import { Candidate, MemberPicker, useMemberCandidates } from './MemberPicker';

interface AddMembersModalProps {
  group: Group | null;
  onClose: () => void;
  onAdd: (people: { name: string; phone: string }[]) => void;
}

export function AddMembersModal({ group, onClose, onAdd }: AddMembersModalProps) {
  const [picked, setPicked] = useState<Candidate[]>([]);
  const candidates = useMemberCandidates(group?.type ?? 'Homecell', {
    excludeGroupId: group?.id,
    groupName: group?.name,
    excludeNames: group?.members.map((m) => m.name),
  });

  if (!group) return null;

  const close = () => {
    setPicked([]);
    onClose();
  };

  return (
    <Modal
      open
      onClose={close}
      size="lg"
      title={`Add members to ${group.name}`}
      description="Search the directory, or add someone by name and phone."
      icon={<UserPlus className="h-5 w-5" />}
      footer={
        <>
          <button type="button" onClick={close} className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]">
            Cancel
          </button>
          <button
            type="button"
            disabled={picked.length === 0}
            onClick={() => {
              onAdd(picked.map((p) => ({ name: p.name, phone: p.phone })));
              close();
            }}
            className="min-h-[44px] rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] disabled:opacity-40"
          >
            Add {picked.length || ''} {picked.length === 1 ? 'member' : 'members'}
          </button>
        </>
      }
    >
      <MemberPicker candidates={candidates} picked={picked} onChange={setPicked} allowImport autoFocus />
    </Modal>
  );
}
