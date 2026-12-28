import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Crown,
  Home,
  Lock,
  MapPin,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { HouseholdRecord } from '../data/peopleData';
import { coverSquares } from '../components/people/PersonCard';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { PeopleHeroCard, heroGhostButtonClass } from '../components/people/PeopleHeroCard';
import {
  FormField,
  Modal,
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
      <PeopleHeroCard
        title="Households"
        badge={`${households.length} households`}
        subtitle="Group adults, children, and visiting relatives under one household."
        extraActions={
          perms.canEdit && (
            <button type="button" onClick={() => setCreateOpen(true)} className={heroGhostButtonClass}>
              <Plus className="h-4 w-4" />
              New household
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Household Cards */}
        <div className="grid grid-cols-1 gap-4 self-start sm:grid-cols-2 lg:col-span-7">
          {households.map((hh) => (
            <HouseholdCard
              key={hh.id}
              household={hh}
              selected={active?.id === hh.id}
              showAddress={perms.canViewConfidentialAddress}
              onSelect={() => setSelectedId(hh.id)}
            />
          ))}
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

/** Same shape as the Directory cards: a navy cover, the family's faces on its edge, a short summary below. */
function HouseholdCard({
  household: hh,
  selected,
  showAddress,
  onSelect,
}: {
  household: HouseholdRecord;
  selected: boolean;
  showAddress: boolean;
  onSelect: () => void;
}) {
  const head = hh.members.find((m) => m.personId === hh.headPersonId) ?? hh.members[0];
  const children = hh.members.filter((m) => m.relation === 'Child').length;
  const extra = hh.members.length - 4;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`group relative flex flex-col overflow-hidden rounded-[20px] border bg-[#F5F7FB] text-left shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_10px_24px_rgba(27,42,78,0.10)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#A6CE39] focus-visible:ring-offset-2 ${
        selected ? 'border-[#A6CE39] ring-2 ring-[#A6CE39]' : 'border-[#DDE0E6]'
      }`}
    >
      <div className="relative h-20 w-full shrink-0 overflow-hidden bg-[#1B2A4E]">
        {coverSquares(hh.id).map((sq, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="absolute transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:translate-x-1"
            style={{ left: `${sq.left}%`, top: sq.top }}
          >
            <span
              className="block rounded-[8px] bg-white"
              style={{ width: sq.size, height: sq.size, opacity: sq.opacity, transform: `rotate(${sq.rotate}deg)` }}
            />
          </span>
        ))}
        <span className="absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-md">
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span
          className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            selected ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-white/20 text-white backdrop-blur-md'
          }`}
        >
          {selected && <Check className="h-3 w-3" aria-hidden="true" />}
          {selected ? 'Open' : `${hh.members.length} ${hh.members.length === 1 ? 'person' : 'people'}`}
        </span>
      </div>

      {/* The family's faces sit on the cover edge, head first. */}
      <span className="absolute left-4 top-[54px] flex items-center -space-x-2.5">
        {hh.members.slice(0, 4).map((m) => (
          <span
            key={m.personId}
            title={`${m.name} · ${m.relation}`}
            className={`flex h-11 w-11 items-center justify-center rounded-full text-[12px] font-bold ring-[3px] ring-white shadow-[0_4px_10px_rgba(27,42,78,0.14)] ${AVATAR_TONES[m.avatarTone]}`}
          >
            {m.initials}
          </span>
        ))}
        {extra > 0 && (
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[12px] font-bold text-[#1B2A4E] ring-[3px] ring-white shadow-[0_4px_10px_rgba(27,42,78,0.14)]">
            +{extra}
          </span>
        )}
      </span>

      <div className="flex w-full flex-1 flex-col px-4 pb-3.5 pt-9">
        <h3 className="truncate text-[15px] font-bold leading-tight text-[#1B2A4E]">{hh.name}</h3>
        <p className="mt-1 flex min-w-0 items-center gap-1 text-[12px] text-[#5C636B]">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{showAddress ? `${hh.branchName} · ${hh.locality}` : hh.branchName}</span>
        </p>
        <p className="mt-2.5 inline-flex min-w-0 items-center gap-1.5 self-start rounded-full bg-[#F1F8E0] px-2.5 py-1 text-[11.5px] font-semibold text-[#1B2A4E]">
          <Crown className="h-3.5 w-3.5 shrink-0 text-[#5E8A12]" aria-hidden="true" />
          <span className="truncate">Head: {head?.name ?? '—'}</span>
        </p>

        <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-[#E8EBF1] pt-3">
          <HouseholdStat value={String(hh.members.length - children)} label={hh.members.length - children === 1 ? 'Adult' : 'Adults'} />
          <HouseholdStat value={String(children)} label={children === 1 ? 'Child' : 'Children'} />
          {showAddress ? (
            <HouseholdStat value={hh.sharedAddress ? 'Shared' : 'Own'} label="Address" />
          ) : (
            <div className="min-w-0">
              <dt className="sr-only">Address</dt>
              <dd className="flex items-center gap-1 text-[12.5px] font-bold leading-tight text-[#5C636B]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Private
              </dd>
              <dd aria-hidden="true" className="text-[11px] font-medium text-[#5C636B]">Address</dd>
            </div>
          )}
        </dl>
      </div>
    </button>
  );
}

function HouseholdStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <dt className="sr-only">{label}</dt>
      <dd className="truncate text-[14px] font-extrabold leading-tight tabular-nums text-[#1B2A4E]">{value}</dd>
      <dd aria-hidden="true" className="truncate text-[11px] font-medium text-[#5C636B]">{label}</dd>
    </div>
  );
}
