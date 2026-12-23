import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ArrowLeft,
  Edit3,
  Lock,
  Mail,
  MapPin,
  Phone,
  Users,
} from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { DEPARTMENTS, MemberStatus, PersonRecord } from '../data/peopleData';
import { BRANCHES } from '../data/mockData';
import { AssimPersonCard } from '../data/assimilationData';
import { PersonJourneyView } from '../components/assimilation/PersonJourneyView';
import {
  EmptyState,
  FormField,
  GfFormSection,
  Modal,
  ProgressRing,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';

type ProfileTab =
  | 'overview'
  | 'family'
  | 'groups'
  | 'attendance'
  | 'followups'
  | 'pathway'
  | 'giving';

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'family', label: 'Family' },
  { id: 'groups', label: 'Groups' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'followups', label: 'Follow ups' },
  { id: 'pathway', label: 'Pathway' },
  { id: 'giving', label: 'Giving' },
];

const AVATAR_TONES: Record<PersonRecord['avatarTone'], string> = {
  navy: 'bg-[#1B2A4E] text-white',
  blue: 'bg-[#2B4373] text-white',
  accent: 'bg-[#A6CE39] text-[#1B2A4E]',
  tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
};

function formatGhs(amount: number): string {
  return `GHS ${amount.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;
}

export function MemberProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getPersonById, updatePerson } = usePeople();
  const { roleId } = useAuthRole();

  const person = id ? getPersonById(id) : undefined;
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [journeyToast, setJourneyToast] = useState<string | null>(null);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editStatus, setEditStatus] = useState<MemberStatus>('Active');
  const [editBranch, setEditBranch] = useState('ahodwo');

  // Role-based access check for confidential giving summary (PRD FR-ACT-08)
  const canViewGiving =
    roleId === 'leadership' || roleId === 'treasurer' || roleId === 'member';
  const canViewAddress =
    roleId === 'leadership' || roleId === 'pastor' || roleId === 'admin';

  if (!person) {
    return (
      <EmptyState
        title="Member not found"
        description="This profile may have been removed or the link is out of date."
        action={
          <button
            type="button"
            onClick={() => navigate('/people')}
            className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
          >
            Back to People
          </button>
        }
      />
    );
  }

  const openEdit = () => {
    setEditName(person.fullName);
    setEditPhone(person.phone);
    setEditDept(person.department);
    setEditStatus(person.status);
    setEditBranch(person.branchId);
    setEditOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const branchObj = BRANCHES.find((b) => b.id === editBranch);
    updatePerson(person.id, {
      fullName: editName.trim() || person.fullName,
      phone: editPhone.trim() || person.phone,
      department: editDept,
      status: editStatus,
      branchId: editBranch,
      branchName: branchObj?.name ?? person.branchName,
    });
    setEditOpen(false);
  };

  const totalGiving = person.givingHistory.reduce(
    (sum, g) => sum + g.amountGhs,
    0,
  );

  return (
    <div className="space-y-6">
      {/* === Reference 5: Profile Header Band with Large Overlapping Avatar === */}
      <section className="gf-card overflow-hidden">
        <div className="gf-hero-gradient relative h-32 px-6 pt-5 sm:px-8">
          <button
            type="button"
            onClick={() => navigate('/people')}
            className="inline-flex items-center gap-2 rounded-full bg-white/14 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
          >
            <ArrowLeft className="h-4 w-4" />
            People
          </button>
        </div>

        <div className="relative px-6 pb-6 sm:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              {/* Large overlapping circular avatar */}
              <span
                className={`-mt-12 flex h-24 w-24 shrink-0 items-center justify-center rounded-full text-2xl font-bold ring-4 ring-white ${AVATAR_TONES[person.avatarTone]}`}
                style={{ boxShadow: '0 8px 20px rgba(27,42,78,0.14)' }}
              >
                {person.initials}
              </span>

              <div className="pb-1">
                <h2 className="text-[24px] font-bold leading-tight text-[#1B2A4E]">
                  {person.fullName}
                </h2>
                <p className="mt-0.5 text-[13px] font-medium tabular-nums text-[#8A919A]">
                  {person.membershipNo}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <StatusPill
                    label={person.status}
                    variant={
                      person.status === 'Active'
                        ? 'active'
                        : person.status === 'At risk'
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                  <StatusPill label={person.branchName} variant="info" />
                  <StatusPill label={person.department} variant="neutral" />
                  {person.baptised && (
                    <StatusPill label="Baptised" variant="accent" />
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={openEdit}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 self-start rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E] transition-transform hover:-translate-y-0.5 hover:bg-[#96BC2F] sm:self-end"
            >
              <Edit3 className="h-4 w-4" />
              Edit
            </button>
          </div>

          {/* Pill Tab Bar */}
          <nav
            aria-label="Member profile sections"
            className="mt-6 flex flex-wrap gap-2 border-t border-[#F2F4F8] pt-5"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#1B2A4E] text-white'
                      : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* === TAB CONTENT === */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="gf-card space-y-5 p-6 lg:col-span-8">
            <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
              Contact &amp; details
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-[14px] bg-[#F2F4F8] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#8A919A]">
                  <Phone className="h-4 w-4" />
                  Phone
                </div>
                <p className="mt-1.5 text-[15px] font-bold tabular-nums text-[#1B2A4E]">
                  {person.phone}
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F2F4F8] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#8A919A]">
                  <Mail className="h-4 w-4" />
                  Email
                </div>
                <p className="mt-1.5 truncate text-[15px] font-bold text-[#1B2A4E]">
                  {person.email}
                </p>
              </div>
              <div className="rounded-[14px] bg-[#E8ECF5]/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#8A919A]">
                  <Users className="h-4 w-4" />
                  Homecell
                </div>
                <p className="mt-1.5 text-[15px] font-bold text-[#1B2A4E]">
                  {person.homecell}
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F1F8E0]/80 p-4">
                <div className="text-xs font-semibold text-[#8A919A]">
                  Joined
                </div>
                <p className="mt-1.5 text-[15px] font-bold tabular-nums text-[#1B2A4E]">
                  {person.joinedDate}
                </p>
              </div>
            </div>

            <div className="rounded-[14px] bg-[#F2F4F8] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8A919A]">
                <MapPin className="h-4 w-4" />
                Residential address
              </div>
              {canViewAddress ? (
                <p className="mt-1.5 text-[14px] font-medium text-[#1B2A4E]">
                  {person.address}
                </p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[#8A919A]">
                  <Lock className="h-3.5 w-3.5" />
                  Restricted to Admin &amp; Pastoral roles
                </p>
              )}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-4">
            <div className="gf-card flex items-center justify-between gap-4 p-6">
              <div>
                <p className="text-[13px] font-medium text-[#8A919A]">
                  Attendance
                </p>
                <p className="mt-1 text-[32px] font-bold leading-none tabular-nums text-[#1B2A4E]">
                  {person.attendanceRate}%
                </p>
              </div>
              <ProgressRing
                value={person.attendanceRate}
                size={68}
                strokeWidth={6}
                progressColor={
                  person.attendanceRate >= 75
                    ? '#A6CE39'
                    : person.attendanceRate >= 50
                      ? '#F0A23B'
                      : '#E5534B'
                }
              />
            </div>

            <div className="gf-card space-y-3 p-6">
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Profile info
              </h3>
              <div className="space-y-2.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#8A919A]">Age band</span>
                  <span className="font-semibold text-[#1B2A4E]">
                    {person.ageGroup}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8A919A]">Marital status</span>
                  <span className="font-semibold text-[#1B2A4E]">
                    {person.maritalStatus}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8A919A]">Emergency</span>
                  <span className="truncate font-semibold text-[#1B2A4E]">
                    {person.emergencyContact}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'family' && (
        <section className="gf-card p-6">
          <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
            Household links
          </h3>
          {person.family.length === 0 ? (
            <p className="mt-4 rounded-[14px] bg-[#F2F4F8] p-5 text-[13px] text-[#8A919A]">
              No linked family members recorded yet.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {person.family.map((fam) => (
                <div
                  key={fam.id}
                  className="rounded-[16px] bg-[#F2F4F8] p-5 space-y-2"
                >
                  <p className="text-[15px] font-bold text-[#1B2A4E]">
                    {fam.name}
                  </p>
                  <StatusPill label={fam.relation} variant="info" />
                  <p className="text-[13px] text-[#8A919A]">{fam.status}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'groups' && (
        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {person.groups.length === 0 ? (
            <div className="gf-card p-6 sm:col-span-2 lg:col-span-3">
              <p className="text-[13px] text-[#8A919A]">
                Not assigned to a group yet.
              </p>
            </div>
          ) : (
            person.groups.map((grp) => (
              <div
                key={grp.name}
                className="gf-card flex items-center justify-between gap-4 p-6"
              >
                <div className="min-w-0">
                  <StatusPill label={grp.type} variant="info" />
                  <h3 className="mt-3 truncate text-[16px] font-bold text-[#1B2A4E]">
                    {grp.name}
                  </h3>
                  <p className="mt-0.5 text-[13px] text-[#8A919A]">
                    {grp.role} · {grp.joined}
                  </p>
                </div>
                <ProgressRing
                  value={grp.attendanceRate}
                  size={56}
                  strokeWidth={5}
                  progressColor="#A6CE39"
                />
              </div>
            ))
          )}
        </section>
      )}

      {activeTab === 'attendance' && (
        <section className="gf-card p-6">
          <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
            Attendance history
          </h3>
          {person.attendanceHistory.length === 0 ? (
            <p className="mt-4 text-[13px] text-[#8A919A]">
              No check-ins recorded yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="text-[13px] font-semibold text-[#8A919A]">
                    <th className="pb-3">#</th>
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Service</th>
                    <th className="pb-3">Method</th>
                    <th className="pb-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {person.attendanceHistory.map((row, idx) => (
                    <tr
                      key={`${row.date}-${row.service}`}
                      className="h-14 border-t border-[#F2F4F8]"
                    >
                      <td className="text-[13px] font-bold tabular-nums text-[#8A919A]">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="text-[14px] tabular-nums text-[#363F48]">
                        {row.date}
                      </td>
                      <td className="text-[14px] font-semibold text-[#1B2A4E]">
                        {row.service}
                      </td>
                      <td className="text-[14px] text-[#8A919A]">
                        {row.method}
                      </td>
                      <td className="text-right">
                        <StatusPill
                          label={row.status}
                          variant={
                            row.status === 'Present'
                              ? 'active'
                              : row.status === 'Excused'
                                ? 'warning'
                                : 'danger'
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'followups' && (
        <section className="gf-card p-6">
          <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
            Follow up log
          </h3>
          {person.followUps.length === 0 ? (
            <p className="mt-4 rounded-[14px] bg-[#F2F4F8] p-5 text-[13px] text-[#8A919A]">
              No open or past follow up entries.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {person.followUps.map((f, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between gap-2 rounded-[14px] bg-[#F2F4F8] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-[14px] font-semibold text-[#1B2A4E]">
                      {f.outcome}
                    </p>
                    <p className="mt-0.5 text-xs text-[#8A919A]">
                      {f.owner} · {f.date}
                    </p>
                  </div>
                  <StatusPill label={f.channel} variant="info" />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'pathway' && (() => {
        const journeyCard: AssimPersonCard = {
          id: person.id,
          name: person.fullName,
          initials: person.initials,
          branch: person.branchName,
          locality: person.branchName.replace(' (Main)', ''),
          phone: person.phone,
          stage: person.department ? 'threshing' : 'member',
          daysInStage: 14,
          assignedTo: 'Yaw Boakye',
          assignedInitials: 'YB',
          cohort: 'Threshingfield Q1 2027',
          progressDone: person.department ? 4 : 1,
          progressTotal: person.department ? 6 : 1,
          progressLabel: person.department ? '4/6 lessons' : person.membershipNo,
        };
        return (
          <PersonJourneyView
            person={journeyCard}
            compactHeader
            overrides={{
              homecell: person.homecell,
              membershipNo: person.membershipNo,
              department: person.department,
              joinedDate: person.joinedDate,
            }}
            onPrimaryAction={(p) => {
              setJourneyToast(`Action logged for ${p.name}`);
              window.setTimeout(() => setJourneyToast(null), 2800);
            }}
          />
        );
      })()}

      {activeTab === 'giving' && (
        <section className="gf-card p-6">
          {!canViewGiving ? (
            <div className="flex flex-col items-center py-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E8ECF5] text-[#1B2A4E]">
                <Lock className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-[16px] font-bold text-[#1B2A4E]">
                Giving summary restricted
              </h3>
              <p className="mt-1 text-[13px] text-[#8A919A]">
                Visible only to Leadership, Treasury, or the member.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                  Giving summary
                </h3>
                <span className="rounded-full bg-[#F1F8E0] px-4 py-1.5 text-[14px] font-bold tabular-nums text-[#1B2A4E]">
                  {formatGhs(totalGiving)}
                </span>
              </div>

              {person.givingHistory.length === 0 ? (
                <p className="mt-4 rounded-[14px] bg-[#F2F4F8] p-5 text-[13px] text-[#8A919A]">
                  No recorded contributions yet.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="text-[13px] font-semibold text-[#8A919A]">
                        <th className="pb-3">#</th>
                        <th className="pb-3">Date</th>
                        <th className="pb-3">Category</th>
                        <th className="pb-3">Method</th>
                        <th className="pb-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {person.givingHistory.map((g, idx) => (
                        <tr
                          key={`${g.date}-${g.category}`}
                          className="h-14 border-t border-[#F2F4F8]"
                        >
                          <td className="text-[13px] font-bold tabular-nums text-[#8A919A]">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="text-[14px] tabular-nums text-[#363F48]">
                            {g.date}
                          </td>
                          <td className="text-[14px] font-semibold text-[#1B2A4E]">
                            {g.category}
                          </td>
                          <td className="text-[14px]">
                            <StatusPill label={g.method} variant="info" />
                          </td>
                          <td className="text-right text-[14px] font-bold tabular-nums text-[#1B2A4E]">
                            {formatGhs(g.amountGhs)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit member"
        eyebrow="Member Profile"
        icon={<Edit3 className="h-5 w-5" />}
        description="Update branch, department, and activity status"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48] transition-colors hover:bg-[#F2F4F8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-member-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
            >
              Save changes
            </button>
          </>
        }
      >
        <form id="edit-member-form" onSubmit={handleSaveEdit} className="space-y-4">
          <GfFormSection title="Identity & contact">
            <FormField id="e-name" label="Full name" required>
              <input
                id="e-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="e-phone" label="Phone" required helper="024 000 0000">
              <input
                id="e-phone"
                type="tel"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
          </GfFormSection>

          <GfFormSection title="Assignment & status">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="e-branch" label="Branch">
                <select
                  id="e-branch"
                  value={editBranch}
                  onChange={(e) => setEditBranch(e.target.value)}
                  className={inputBaseClasses}
                >
                  {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="e-dept" label="Department">
                <select
                  id="e-dept"
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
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
            <FormField id="e-status" label="Activity status">
              <select
                id="e-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as MemberStatus)}
                className={inputBaseClasses}
              >
                <option value="Active">Active</option>
                <option value="At risk">At risk</option>
                <option value="Inactive">Inactive</option>
              </select>
            </FormField>
          </GfFormSection>
        </form>
      </Modal>
      {journeyToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {journeyToast}
        </div>
      )}
    </div>
  );
}
