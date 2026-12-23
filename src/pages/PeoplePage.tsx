import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  LayoutGrid,
  List,
  Mail,
  Phone,
  Plus,
  UserPlus,
} from 'lucide-react';
import { BRANCHES } from '../data/mockData';
import { DEPARTMENTS, MemberStatus, PersonRecord } from '../data/peopleData';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  EmptyState,
  FormField,
  GfFormSection,
  Modal,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';

type ViewMode = 'grid' | 'list';
type SavedListId = 'all' | 'active' | 'at_risk' | 'youth_no_dept' | 'new_2026';

const SAVED_LISTS: { id: SavedListId; label: string }[] = [
  { id: 'all', label: 'All members' },
  { id: 'active', label: 'Active' },
  { id: 'at_risk', label: 'At risk' },
  { id: 'new_2026', label: 'New in 2026' },
  { id: 'youth_no_dept', label: 'Youth no dept' },
];

const AVATAR_TONES: Record<PersonRecord['avatarTone'], string> = {
  navy: 'bg-[#1B2A4E] text-white',
  blue: 'bg-[#2B4373] text-white',
  accent: 'bg-[#A6CE39] text-[#1B2A4E]',
  tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
};

function statusVariant(status: MemberStatus) {
  if (status === 'Active') return 'active' as const;
  if (status === 'At risk') return 'warning' as const;
  return 'neutral' as const;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');
}

export function PeoplePage() {
  const navigate = useNavigate();
  const { people, addPerson } = usePeople();
  const { searchQuery } = useAuthRole();

  const [savedList, setSavedList] = useState<SavedListId>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [deptFilter, setDeptFilter] = useState<string>('All departments');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Add member modal state
  const [addOpen, setAddOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [branchId, setBranchId] = useState('ahodwo');
  const [department, setDepartment] = useState('Akwaaba');
  const [roleTitle, setRoleTitle] = useState('Member');
  const [ageGroup, setAgeGroup] = useState<'Adult' | 'Youth' | 'Teen'>('Adult');

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return people.filter((p) => {
      if (savedList === 'active' && p.status !== 'Active') return false;
      if (savedList === 'at_risk' && p.status !== 'At risk') return false;
      if (savedList === 'new_2026' && !p.joinedDate.includes('2026')) return false;
      if (
        savedList === 'youth_no_dept' &&
        !(p.ageGroup === 'Youth' && p.department === 'Unassigned')
      ) {
        return false;
      }

      if (branchFilter !== 'all' && p.branchId !== branchFilter) return false;
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (deptFilter !== 'All departments' && p.department !== deptFilter) {
        return false;
      }

      if (q) {
        const hit =
          p.fullName.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          p.branchName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [branchFilter, deptFilter, people, savedList, searchQuery, statusFilter]);

  // Duplicate detection on phone digits or full name
  const duplicateMatch = useMemo(() => {
    const normPhone = phone.replace(/\D/g, '');
    const normName = fullName.trim().toLowerCase();
    if (normPhone.length < 7 && normName.length < 4) return null;
    return (
      people.find((p) => {
        const pDigits = p.phone.replace(/\D/g, '');
        const phoneHit = normPhone.length >= 7 && pDigits === normPhone;
        const nameHit =
          normName.length >= 4 && p.fullName.toLowerCase() === normName;
        return phoneHit || nameHit;
      }) ?? null
    );
  }, [fullName, people, phone]);

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) return;
    const branchObj = BRANCHES.find((b) => b.id === branchId) ?? BRANCHES[1];
    const newRecord: PersonRecord = {
      id: `p-${Date.now()}`,
      membershipNo: `GFC-${branchObj.code}-2026-${String(
        Math.floor(500 + Math.random() * 499),
      )}`,
      fullName: fullName.trim(),
      initials: getInitials(fullName) || 'GF',
      avatarTone: 'accent',
      roleTitle: roleTitle.trim() || 'Member',
      category: ageGroup === 'Youth' ? 'Youth' : 'Member',
      status: 'Active',
      phone: phone.trim(),
      email: email.trim() || 'pending@gracefields.org',
      branchId: branchObj.id,
      branchName: branchObj.name,
      department,
      homecell: 'Pending placement',
      joinedDate: '22 Dec 2026',
      ageGroup,
      maritalStatus: 'Unspecified',
      address: 'Pending update',
      emergencyContact: 'Pending update',
      attendanceRate: 100,
      baptised: false,
      skills: [],
      family: [],
      groups: [],
      attendanceHistory: [],
      followUps: [],
      pathway: [
        { stage: 'Visitor', date: 'Dec 2026', done: true },
        { stage: 'New Members Class', date: 'Queued', done: false, current: true },
        { stage: 'Encounter', date: 'Upcoming', done: false },
        { stage: 'Passed out', date: 'Upcoming', done: false },
        { stage: 'Department', date: 'Upcoming', done: false },
        { stage: 'Threshingfield', date: 'Upcoming', done: false },
      ],
      givingHistory: [],
    };
    addPerson(newRecord);
    setAddOpen(false);
    setFullName('');
    setPhone('');
    setEmail('');
    navigate(`/people/${newRecord.id}`);
  };

  return (
    <div className="space-y-6">
      {/* === Dark Blue Header Band (mirrors Leadership + Reference 4 rhythm) === */}
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-center gap-4">
            <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
              People
            </h2>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">
              {filteredPeople.length} shown
            </span>
            <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80 sm:inline-flex">
              Sample data
            </span>
          </div>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E] transition-transform hover:-translate-y-0.5 hover:bg-[#96BC2F] lg:self-auto"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add member
          </button>
        </div>

        {/* Pill Filter Dropdowns + View Toggle (Reference 4) */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by branch"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-10 cursor-pointer rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
            >
              {BRANCHES.map((b) => (
                <option key={b.id} value={b.id} className="text-[#1B2A4E]">
                  {b.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 cursor-pointer rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
            >
              {['All', 'Active', 'At risk', 'Inactive'].map((s) => (
                <option key={s} value={s} className="text-[#1B2A4E]">
                  {s === 'All' ? 'All statuses' : s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-10 cursor-pointer rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d} className="text-[#1B2A4E]">
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Directory view mode"
            className="inline-flex items-center rounded-full bg-white/14 p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Card grid view"
              aria-pressed={viewMode === 'grid'}
              className={`flex h-8 w-10 items-center justify-center rounded-full transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#A6CE39] text-[#1B2A4E]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Table list view"
              aria-pressed={viewMode === 'list'}
              className={`flex h-8 w-10 items-center justify-center rounded-full transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#A6CE39] text-[#1B2A4E]'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Saved List Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {SAVED_LISTS.map((list) => {
          const active = savedList === list.id;
          return (
            <button
              key={list.id}
              type="button"
              onClick={() => setSavedList(list.id)}
              className={`min-h-[38px] rounded-full px-4 py-2 text-[13px] font-semibold transition-all ${
                active
                  ? 'bg-[#1B2A4E] text-white'
                  : 'gf-soft-shadow bg-white text-[#363F48] hover:bg-[#E8ECF5]'
              }`}
            >
              {list.label}
            </button>
          );
        })}
      </div>

      {/* Empty state */}
      {filteredPeople.length === 0 ? (
        <EmptyState
          title="No members match these filters"
          description="Try resetting your branch, department, saved list, or search term."
          action={
            <button
              type="button"
              onClick={() => {
                setSavedList('all');
                setBranchFilter('all');
                setStatusFilter('All');
                setDeptFilter('All departments');
              }}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Reset filters
            </button>
          }
        />
      ) : viewMode === 'grid' ? (
        /* === Reference 4: Tall People Card Grid === */
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredPeople.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => navigate(`/people/${person.id}`)}
              className="gf-card gf-card-hover flex flex-col items-center p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
            >
              {/* Centred avatar */}
              <span
                className={`flex h-[68px] w-[68px] items-center justify-center rounded-full text-xl font-bold ${AVATAR_TONES[person.avatarTone]}`}
              >
                {person.initials}
              </span>

              <h3 className="mt-4 text-[16px] font-bold text-[#1B2A4E]">
                {person.fullName}
              </h3>
              <p className="mt-0.5 text-[13px] font-medium text-[#8A919A]">
                {person.roleTitle}
              </p>

              <div className="mt-3">
                <StatusPill
                  label={person.status}
                  variant={statusVariant(person.status)}
                />
              </div>

              {/* Soft grey inner panel: Contact details */}
              <div className="mt-5 w-full space-y-2 rounded-[14px] bg-[#F2F4F8] p-3.5 text-left text-[13px]">
                <div className="flex items-center gap-2.5 text-[#363F48]">
                  <Mail className="h-4 w-4 shrink-0 text-[#8A919A]" aria-hidden="true" />
                  <span className="truncate">{person.email}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#363F48]">
                  <Phone className="h-4 w-4 shrink-0 text-[#8A919A]" aria-hidden="true" />
                  <span className="tabular-nums">{person.phone}</span>
                </div>
              </div>

              {/* Tinted inner panel: Department & Date */}
              <div className="mt-3 w-full space-y-1.5 rounded-[14px] bg-[#E8ECF5]/70 p-3.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#8A919A]">Department</span>
                  <span className="truncate font-semibold text-[#1B2A4E]">
                    {person.department}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#8A919A]">Joined</span>
                  <span className="tabular-nums font-semibold text-[#1B2A4E]">
                    {person.joinedDate}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        /* === Clean Numbered List View (desktop table + mobile cards) === */
        <section className="gf-card p-6">
          <div className="hidden overflow-x-auto md:block gf-scroll">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="text-[13px] font-semibold text-[#8A919A]">
                  <th className="w-12 pb-3 pl-3">#</th>
                  <th className="pb-3">Name</th>
                  <th className="pb-3">Branch</th>
                  <th className="pb-3">Department</th>
                  <th className="pb-3">Phone</th>
                  <th className="pb-3">Joined</th>
                  <th className="pb-3 pr-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredPeople.map((person, idx) => (
                  <tr
                    key={person.id}
                    onClick={() => navigate(`/people/${person.id}`)}
                    className="h-14 cursor-pointer border-t border-[#F2F4F8] transition-colors hover:bg-[#F4F6FA]"
                  >
                    <td className="pl-3 text-[13px] font-bold tabular-nums text-[#8A919A]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_TONES[person.avatarTone]}`}
                        >
                          {person.initials}
                        </span>
                        <span className="text-[14px] font-semibold text-[#1B2A4E]">
                          {person.fullName}
                        </span>
                      </div>
                    </td>
                    <td className="text-[14px] text-[#363F48]">
                      {person.branchName}
                    </td>
                    <td className="text-[14px] text-[#363F48]">
                      {person.department}
                    </td>
                    <td className="text-[14px] tabular-nums text-[#363F48]">
                      {person.phone}
                    </td>
                    <td className="text-[14px] tabular-nums text-[#8A919A]">
                      {person.joinedDate}
                    </td>
                    <td className="pr-3 text-right">
                      <StatusPill
                        label={person.status}
                        variant={statusVariant(person.status)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {filteredPeople.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => navigate(`/people/${person.id}`)}
                className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-[#F2F4F8] p-4 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_TONES[person.avatarTone]}`}
                  >
                    {person.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold text-[#1B2A4E]">
                      {person.fullName}
                    </p>
                    <p className="truncate text-xs text-[#8A919A]">
                      {person.branchName} · {person.department}
                    </p>
                  </div>
                </div>
                <StatusPill
                  label={person.status}
                  variant={statusVariant(person.status)}
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* === Add Member Modal with Live Duplicate Warning === */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add member"
        eyebrow="People & Membership"
        icon={<UserPlus className="h-5 w-5" />}
        description="Single person record with automatic duplicate check"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48] transition-colors hover:bg-[#F2F4F8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-member-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
            >
              Save member
            </button>
          </>
        }
      >
        <form
          id="add-member-form"
          onSubmit={handleCreateMember}
          className="space-y-4"
        >
          {duplicateMatch && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-[16px] border border-[#F0A23B]/35 bg-[#F0A23B]/[0.12] p-4 text-[#78350F]"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1 text-[13px]">
                <p className="font-bold">Possible duplicate found</p>
                <p className="mt-0.5">
                  Matches <strong>{duplicateMatch.fullName}</strong> (
                  {duplicateMatch.phone} · {duplicateMatch.branchName}).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAddOpen(false);
                    navigate(`/people/${duplicateMatch.id}`);
                  }}
                  className="mt-2 font-bold underline"
                >
                  Open existing profile
                </button>
              </div>
            </div>
          )}

          <GfFormSection title="Personal details" badge="Step 1">
            <FormField id="m-name" label="Full name" required>
              <input
                id="m-name"
                type="text"
                required
                placeholder="e.g. Ama Owusu"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="m-phone" label="Phone" required helper="024 000 0000">
                <input
                  id="m-phone"
                  type="tel"
                  required
                  placeholder="024 412 8830"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>

              <FormField id="m-email" label="Email">
                <input
                  id="m-email"
                  type="email"
                  placeholder="name@gracefields.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>
            </div>
          </GfFormSection>

          <GfFormSection title="Branch & placement" badge="Step 2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="m-branch" label="Branch" required>
                <select
                  id="m-branch"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className={inputBaseClasses}
                >
                  {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="m-dept" label="Department">
                <select
                  id="m-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className={inputBaseClasses}
                >
                  {DEPARTMENTS.filter((d) => d !== 'All departments').map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="m-role" label="Role">
                <input
                  id="m-role"
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>

              <FormField id="m-age" label="Age band">
                <select
                  id="m-age"
                  value={ageGroup}
                  onChange={(e) =>
                    setAgeGroup(e.target.value as 'Adult' | 'Youth' | 'Teen')
                  }
                  className={inputBaseClasses}
                >
                  <option value="Adult">Adult</option>
                  <option value="Youth">Youth</option>
                  <option value="Teen">Teen</option>
                </select>
              </FormField>
            </div>
          </GfFormSection>
        </form>
      </Modal>
    </div>
  );
}
