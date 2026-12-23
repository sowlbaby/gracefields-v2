import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Crown,
  Home,
  Lock,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { PeopleSubNav } from '../components/people/PeopleSubNav';
import {
  FormField,
  Modal,
  SampleDataBadge,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';
import { AVATAR_TONES } from '../components/people/personVisuals';

export function HouseholdsPage() {
  const navigate = useNavigate();
  const {
    households,
    people,
    createHousehold,
    addHouseholdMember,
    removeHouseholdMember,
    setHouseholdHead,
    toggleHouseholdSharedAddress,
  } = usePeople();
  const { role, roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const [selectedId, setSelectedId] = useState<string>(households[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [headId, setHeadId] = useState(people[0]?.id ?? '');
  const [sharedAddr, setSharedAddr] = useState(true);

  const [memberId, setMemberId] = useState('');
  const [relation, setRelation] = useState<'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Sibling' | 'Relative'>('Spouse');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const active = households.find((h) => h.id === selectedId) ?? households[0] ?? null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const head = people.find((p) => p.id === headId);
    if (!newName.trim() || !head) return;
    const hh = createHousehold(
      newName.trim(),
      head.branchId,
      head.branchName,
      head,
      sharedAddr,
      role.personaName,
    );
    setSelectedId(hh.id);
    setNewName('');
    setCreateOpen(false);
    showToast(`Created ${hh.name}`);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !memberId) return;
    const p = people.find((x) => x.id === memberId);
    if (!p) return;
    addHouseholdMember(active.id, p, relation, active.sharedAddress, role.personaName);
    setMemberId('');
    setAddMemberOpen(false);
    showToast(`Added ${p.fullName} to ${active.name}`);
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="gf-hero-gradient rounded-[24px] px-6 py-6 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[24px] font-bold text-white">Households</h2>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">
                {households.length} households
              </span>
              <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            </div>
            <p className="mt-1 text-[13px] text-white/75">
              Group adults, children, and visiting relatives under one household.
            </p>
          </div>
          {perms.canEdit && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              New household
            </button>
          )}
        </div>
      </section>

      <PeopleSubNav />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Household Cards */}
        <div className="grid grid-cols-1 gap-4 self-start sm:grid-cols-2 lg:col-span-7">
          {households.map((hh) => {
            const head = hh.members.find((m) => m.personId === hh.headPersonId) ?? hh.members[0];
            const isSelected = active?.id === hh.id;
            return (
              <button
                key={hh.id}
                type="button"
                onClick={() => setSelectedId(hh.id)}
                className={`gf-card gf-card-hover flex flex-col gap-4 p-6 text-left ${
                  isSelected ? 'ring-2 ring-[#A6CE39]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E]">
                      <Home className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-[16px] font-bold text-[#1B2A4E]">{hh.name}</h3>
                      <p className="text-xs text-[#8A919A]">{hh.branchName}</p>
                    </div>
                  </div>
                  <StatusPill label={`${hh.members.length} members`} variant="info" />
                </div>

                {/* Head & Avatar Stack */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center -space-x-2">
                    {hh.members.slice(0, 5).map((m) => (
                      <span
                        key={m.personId}
                        title={m.name}
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-bold ring-2 ring-white ${AVATAR_TONES[m.avatarTone]}`}
                      >
                        {m.initials}
                      </span>
                    ))}
                  </div>
                  <span className="truncate text-xs font-semibold text-[#5C636B]">
                    Head: {head?.name ?? '—'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 border-t border-[#F2F4F8] pt-3 text-xs text-[#8A919A]">
                  {perms.canViewConfidentialAddress ? (
                    <span className="truncate">{hh.locality} · {hh.sharedAddress ? 'Shared address' : 'Individual'}</span>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Address restricted</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Detail Panel */}
        {active && (
          <section className="gf-card space-y-5 p-6 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-bold text-[#1B2A4E]">{active.name}</h3>
                <p className="text-xs text-[#8A919A]">{active.branchName}</p>
              </div>
              {perms.canEdit && (
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-xs font-bold text-[#1B2A4E]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add member
                </button>
              )}
            </div>

            {/* Address Block */}
            <div className="rounded-[14px] bg-[#F4F6FA] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#8A919A]">
                  <Lock className="h-3.5 w-3.5" />
                  Household address
                </span>
                {perms.canEdit && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1B2A4E]">
                    <input
                      type="checkbox"
                      checked={active.sharedAddress}
                      onChange={() => {
                        toggleHouseholdSharedAddress(active.id, role.personaName);
                        showToast('Updated shared address');
                      }}
                      className="gf-checkbox h-4 w-4"
                    />
                    Shared
                  </label>
                )}
              </div>
              <p className="mt-1.5 text-[13.5px] font-semibold text-[#1B2A4E]">
                {perms.canViewConfidentialAddress ? active.address : 'Restricted to permitted roles'}
              </p>
            </div>

            {/* Member List */}
            <div className="space-y-2.5">
              {active.members.map((m) => {
                const isHead = m.personId === active.headPersonId;
                return (
                  <div
                    key={m.personId}
                    className="flex items-center justify-between gap-3 rounded-[14px] bg-[#F4F6FA] p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/people/${m.personId}`)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_TONES[m.avatarTone]}`}
                      >
                        {m.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{m.name}</p>
                        <StatusPill label={m.relation} variant={isHead ? 'accent' : 'info'} />
                      </div>
                    </button>

                    {perms.canEdit && (
                      <div className="flex shrink-0 items-center gap-1">
                        {!isHead && (
                          <button
                            type="button"
                            title="Set as head"
                            aria-label={`Set ${m.name} as head`}
                            onClick={() => {
                              setHouseholdHead(active.id, m.personId, role.personaName);
                              showToast(`${m.name} set as head`);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#2B4373] hover:bg-[#A6CE39] hover:text-[#1B2A4E]"
                          >
                            <Crown className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Remove from household"
                          aria-label={`Remove ${m.name}`}
                          onClick={() => {
                            removeHouseholdMember(active.id, m.personId, role.personaName);
                            showToast(`Removed ${m.name}`);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#A42E27] hover:bg-[#E5534B]/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Create Household Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New household"
        icon={<Home className="h-5 w-5" />}
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" form="create-hh-form" className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]">
              Create
            </button>
          </>
        }
      >
        <form id="create-hh-form" onSubmit={handleCreate} className="space-y-4">
          <FormField id="hh-name" label="Household name" required>
            <input id="hh-name" type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Mensah household" className={inputBaseClasses} />
          </FormField>
          <FormField id="hh-head" label="Head of household" required>
            <select id="hh-head" value={headId} onChange={(e) => setHeadId(e.target.value)} className={inputBaseClasses}>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.branchName})
                </option>
              ))}
            </select>
          </FormField>
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-[#1B2A4E]">
            <input type="checkbox" checked={sharedAddr} onChange={(e) => setSharedAddr(e.target.checked)} className="gf-checkbox" />
            Share head&apos;s address across household
          </label>
        </form>
      </Modal>

      {/* Add Member Modal */}
      <Modal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        title={`Add to ${active?.name ?? 'household'}`}
        icon={<UserPlus className="h-5 w-5" />}
        footer={
          <>
            <button type="button" onClick={() => setAddMemberOpen(false)} className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" form="hh-add-m" className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]">
              Add
            </button>
          </>
        }
      >
        <form id="hh-add-m" onSubmit={handleAddMember} className="space-y-4">
          <FormField id="hh-pick" label="Person" required>
            <select id="hh-pick" required value={memberId} onChange={(e) => setMemberId(e.target.value)} className={inputBaseClasses}>
              <option value="">Select a person...</option>
              {people
                .filter((p) => !active?.members.some((m) => m.personId === p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.branchName})
                  </option>
                ))}
            </select>
          </FormField>
          <FormField id="hh-rel" label="Relation" required>
            <select id="hh-rel" value={relation} onChange={(e) => setRelation(e.target.value as typeof relation)} className={inputBaseClasses}>
              <option value="Spouse">Spouse</option>
              <option value="Child">Child</option>
              <option value="Parent">Parent</option>
              <option value="Guardian">Guardian</option>
              <option value="Sibling">Sibling</option>
              <option value="Relative">Relative</option>
            </select>
          </FormField>
        </form>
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
