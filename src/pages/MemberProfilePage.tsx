import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightLeft,
  Ban,
  Cake,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  GitMerge,
  Home,
  IdCard,
  Layers,
  Lock,
  MessageCircle,
  MessageSquare,
  Phone,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { ActivityStatus, DEPARTMENTS } from '../data/peopleData';
import { BRANCHES } from '../data/mockData';
import {
  EmptyState,
  FormField,
  GfFormSection,
  Modal,
  SampleDataBadge,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import {
  PersonProfileTabs,
  ProfileTab,
} from '../components/people/PersonProfileTabs';
import {
  AddFamilyMemberModal,
  ExemptionModal,
  StatusChangeModal,
} from '../components/people/ProfileWorkflowModals';
import { MemberCardModal } from '../components/people/MemberCardModal';
import {
  AVATAR_TONES,
  activityStatusVariant,
  displayNameWithTitle,
  formatGhanaPhone,
  getInitials,
  membershipStatusVariant,
  toTelHref,
  toWhatsAppHref,
} from '../components/people/personVisuals';
import { useSettingValue } from '../settings/useProcessRules';
import { formatMemberNo } from '../settings/modules';
import { FlagForCare } from './care/FlagForCare';
import { ProfileCare } from './care/ProfileCare';

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'family', label: 'Family' },
  { id: 'groups', label: 'Groups' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'journey', label: 'Journey' },
  { id: 'followups', label: 'Follow ups' },
  { id: 'activity', label: 'Activity' },
  { id: 'giving', label: 'Giving' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'notes', label: 'Notes' },
];

export function MemberProfilePage() {
  const memberNoFormat = useSettingValue<string>('people.memberNoFormat');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    people,
    households,
    mergedRedirects,
    getPersonById,
    addPerson,
    updatePerson,
    addNote,
    deactivatePerson,
    recordExemption,
    changeLifecycleStatus,
    createHousehold,
    addHouseholdMember,
    logAudit,
  } = usePeople();
  const { role, roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const redirectedTo = id ? mergedRedirects[id] : undefined;
  const person = id ? getPersonById(id) : undefined;
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [exemptionOpen, setExemptionOpen] = useState(false);
  const [statusChangeOpen, setStatusChangeOpen] = useState(false);
  const [addFamilyOpen, setAddFamilyOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editStatus, setEditStatus] = useState<ActivityStatus>('Active');
  const [editBranch, setEditBranch] = useState('ahodwo');
  const [smsText, setSmsText] = useState('');
  const [deactivateReason, setDeactivateReason] = useState('Relocated');

  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  if (!person) {
    return (
      <EmptyState
        title="Person not found"
        description="This record may have been merged or the link is out of date."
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

  // Member role can only see their own record
  if (perms.branchScopeId === 'self' && person.id !== perms.selfPersonId) {
    return (
      <EmptyState
        icon={<Lock className="h-6 w-6" />}
        title="Restricted"
        description="Members can only view their own profile."
        action={
          <button
            type="button"
            onClick={() => navigate(`/people/${perms.selfPersonId}`)}
            className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
          >
            Open my profile
          </button>
        }
      />
    );
  }

  const isDeceased = person.membershipStatus === 'Deceased';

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
    updatePerson(
      person.id,
      {
        fullName: editName.trim() || person.fullName,
        phone: formatGhanaPhone(editPhone) || person.phone,
        department: editDept,
        status: editStatus,
        branchId: editBranch,
        branchName: branchObj?.name ?? person.branchName,
      },
      role.personaName,
      'Quick edit saved from profile',
    );
    setEditOpen(false);
    showToast('Saved');
  };

  const handleSendSms = (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsText.trim()) return;
    logAudit('Sent SMS', person.fullName, smsText.trim().slice(0, 60), role.personaName);
    setSmsOpen(false);
    setSmsText('');
    showToast(`SMS sent to ${person.fullName}`);
  };

  return (
    <div className="space-y-6 pb-8">
      {redirectedTo && (
        <div className="rounded-[16px] bg-[#E8ECF5] px-5 py-3 text-[13px] font-semibold text-[#1B2A4E]">
          Duplicate record <strong>{id}</strong> was merged into this profile. Showing the active record with all history preserved.
        </div>
      )}

      {/* === Profile Header Card === */}
      <section className="gf-card overflow-visible">
        <div className="gf-hero-gradient flex items-center justify-between rounded-t-[20px] px-6 pt-5 pb-14 sm:px-8">
          <button
            type="button"
            onClick={() => navigate('/people')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-white/14 px-4 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
          >
            <ArrowLeft className="h-4 w-4" />
            People
          </button>
          <div className="flex items-center gap-2">
            <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
          </div>
        </div>

        <div className="relative px-6 pb-6 sm:px-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            {/* Avatar + Name + Badges */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <span
                className={`-mt-12 flex h-24 w-24 shrink-0 items-center justify-center rounded-full text-2xl font-bold ring-4 ring-white ${
                  isDeceased
                    ? 'bg-[#E6EAF2] text-[#5C636B]'
                    : AVATAR_TONES[person.avatarTone]
                }`}
                style={{ boxShadow: '0 10px 24px rgba(27,42,78,0.16)' }}
              >
                {person.initials}
              </span>

              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-[22px] font-bold leading-tight text-[#1B2A4E] sm:text-[26px]">
                    {displayNameWithTitle(person)}
                  </h2>
                  {isDeceased && (
                    <span className="rounded-full bg-[#E6EAF2] px-3 py-1 text-xs font-semibold text-[#5C636B]">
                      In loving memory · {person.memorialDate}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] font-medium tabular-nums text-[#8A919A]">
                  <span>{person.membershipNo || 'Member no pending'}</span>
                  {!person.membershipNo && (
                    <InfoTooltip text={`Issued automatically when becoming a Member (format: ${formatMemberNo(memberNoFormat, 'AH', 2027, 1)}).`} />
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{person.id}</span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {person.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#2B4373]"
                    >
                      {cat}
                    </span>
                  ))}
                  <StatusPill
                    label={person.membershipStatus}
                    variant={membershipStatusVariant(person.membershipStatus)}
                  />
                  <StatusPill
                    label={person.status}
                    variant={activityStatusVariant(person.status)}
                  />
                  <StatusPill label={person.branchName} variant="info" />
                </div>
              </div>
            </div>

            {/* Quick action buttons: Call, WhatsApp, SMS, Edit, More */}
            <div className="flex flex-wrap items-center gap-2 lg:self-end">
              {perms.canViewContact && !isDeceased && (
                <>
                  <a
                    href={toTelHref(person.phone)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                  >
                    <Phone className="h-4 w-4 text-[#2B4373]" />
                    <span className="hidden sm:inline">Call</span>
                  </a>
                  <a
                    href={toWhatsAppHref(person.whatsapp || person.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-semibold text-[#246E4C] hover:bg-[#3BA776]/15"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span className="hidden sm:inline">WhatsApp</span>
                  </a>
                  {perms.canSendSms && person.consentSms && (
                    <button
                      type="button"
                      onClick={() => {
                        setSmsText('');
                        setSmsOpen(true);
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                    >
                      <MessageSquare className="h-4 w-4 text-[#2B4373]" />
                      <span className="hidden sm:inline">SMS</span>
                    </button>
                  )}
                </>
              )}

              {!isDeceased && <FlagForCare personId={person.id} personName={person.fullName} />}

              {perms.canEdit && (
                <button
                  type="button"
                  onClick={() => navigate(`/people/${person.id}/edit`)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit
                </button>
              )}

              <div className="relative" ref={moreRef}>
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  onClick={() => setMoreOpen((v) => !v)}
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-[#1B2A4E] px-4 text-[13px] font-semibold text-white hover:bg-[#2B4373]"
                >
                  More
                  <ChevronDown className="h-4 w-4" />
                </button>

                {moreOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-30 mt-2 w-52 rounded-[18px] bg-white p-1.5 text-left"
                    style={{ boxShadow: '0 14px 36px rgba(27,42,78,0.16)' }}
                  >
                    {perms.canRequestTransfer && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          navigate('/people/transfers');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                      >
                        <ArrowRightLeft className="h-4 w-4 text-[#2B4373]" />
                        Transfer
                      </button>
                    )}
                    {perms.canMerge && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          navigate('/people/duplicates');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                      >
                        <GitMerge className="h-4 w-4 text-[#2B4373]" />
                        Merge
                      </button>
                    )}
                    {perms.canEdit && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          setAddFamilyOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                      >
                        <UserPlus className="h-4 w-4 text-[#2B4373]" />
                        Add to household
                      </button>
                    )}
                    {perms.canRecordExemption && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          setExemptionOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                      >
                        <ShieldCheck className="h-4 w-4 text-[#2B4373]" />
                        Record exemption
                      </button>
                    )}
                    {perms.canDeleteOrDeactivate && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          setStatusChangeOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#945B12] hover:bg-[#F0A23B]/15"
                      >
                        <Clock className="h-4 w-4" />
                        Change status
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreOpen(false);
                        setCardOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                    >
                      <IdCard className="h-4 w-4 text-[#2B4373]" />
                      Print member card
                    </button>
                    {perms.canDeleteOrDeactivate && person.status !== 'Inactive' && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          setDeactivateOpen(true);
                        }}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-[10px] border-t border-[#F2F4F8] px-3 py-2 text-[13px] font-semibold text-[#A42E27] hover:bg-[#E5534B]/10"
                      >
                        <Ban className="h-4 w-4" />
                        Deactivate
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Horizontal-scrolling tab bar (mobile friendly) */}
          <nav
            aria-label="Person profile sections"
            className="mt-6 flex items-center gap-2 overflow-x-auto border-t border-[#F2F4F8] pt-5 pb-1 gf-no-scrollbar"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] shrink-0 rounded-full px-4 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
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

      {/* === Body: Main Tab Area (8 cols) + Key Facts Side Card (4 cols) === */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="order-2 lg:order-1 lg:col-span-8">
          <PersonProfileTabs
            activeTab={activeTab}
            person={person}
            perms={perms}
            onAddNote={(text) => {
              addNote(person.id, text, role.personaName);
              showToast('Note saved');
            }}
            onAddFamilyClick={() => setAddFamilyOpen(true)}
            onJourneyToast={showToast}
          />
        </div>

        {/* Sticky Key Facts Side Card */}
        <aside className="order-1 space-y-6 lg:order-2 lg:col-span-4">
          <ProfileCare personId={person.id} personName={person.fullName} />
          <div className="gf-card space-y-4 p-6 lg:sticky lg:top-6">
            <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">Key facts</h3>

            <ul className="space-y-3 text-[13px]">
              <li className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#E8ECF5] text-[#1B2A4E]">
                  <Phone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8A919A]">Phone</p>
                  <p className="truncate font-semibold tabular-nums text-[#1B2A4E]">
                    {perms.canViewContact ? person.phone : 'Restricted'}
                  </p>
                </div>
              </li>

              <li className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#F1F8E0] text-[#1B2A4E]">
                  <Cake className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8A919A]">Birthday &amp; age</p>
                  <p className="truncate font-semibold tabular-nums text-[#1B2A4E]">
                    {person.dob} · {person.age} yrs ({person.ageBand})
                  </p>
                </div>
              </li>

              <li className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#E8ECF5] text-[#2B4373]">
                  <Home className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8A919A]">Homecell</p>
                  <p className="truncate font-semibold text-[#1B2A4E]">{person.homecell}</p>
                </div>
              </li>

              <li className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#E8ECF5] text-[#1B2A4E]">
                  <Layers className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8A919A]">Departments</p>
                  <p className="truncate font-semibold text-[#1B2A4E]">
                    {person.departments.length > 0 ? person.departments.join(', ') : 'Unassigned'}
                  </p>
                </div>
              </li>

              <li className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#3BA776]/12 text-[#246E4C]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8A919A]">Member since</p>
                  <p className="truncate font-semibold tabular-nums text-[#1B2A4E]">
                    {person.membershipDate ?? 'Not a member yet'}
                  </p>
                </div>
              </li>

              <li className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#F0A23B]/15 text-[#945B12]">
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8A919A]">Last attended</p>
                  <p className="truncate font-semibold tabular-nums text-[#1B2A4E]">
                    {person.lastAttended}
                  </p>
                </div>
              </li>
            </ul>

            <div className="border-t border-[#F2F4F8] pt-4 text-[11.5px] text-[#8A919A]">
              Last updated by <strong className="text-[#1B2A4E]">{person.lastUpdatedBy}</strong> ·{' '}
              {person.lastUpdatedDate}
            </div>
          </div>
        </aside>
      </div>

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit person"
        eyebrow="Person Profile"
        icon={<Edit3 className="h-5 w-5" />}
        description="Quick edit (full 5-step edit wizard arrives in Phase 2)"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-person-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Save changes
            </button>
          </>
        }
      >
        <form id="edit-person-form" onSubmit={handleSaveEdit} className="space-y-4">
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
                onChange={(e) => setEditPhone(formatGhanaPhone(e.target.value))}
                className={inputBaseClasses}
              />
            </FormField>
          </GfFormSection>

          <GfFormSection title="Placement & status">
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
                onChange={(e) => setEditStatus(e.target.value as ActivityStatus)}
                className={inputBaseClasses}
              >
                <option value="Active">Active</option>
                <option value="At risk">At risk</option>
                <option value="Inactive">Inactive</option>
                <option value="Exempt">Exempt</option>
              </select>
            </FormField>
          </GfFormSection>
        </form>
      </Modal>

      {/* SMS Modal */}
      <Modal
        open={smsOpen}
        onClose={() => setSmsOpen(false)}
        title={`SMS ${person.fullName}`}
        icon={<MessageSquare className="h-5 w-5" />}
        description={`Sending to ${person.phone} (consent verified)`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSmsOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="profile-sms-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Send SMS
            </button>
          </>
        }
      >
        <form id="profile-sms-form" onSubmit={handleSendSms}>
          <FormField id="prof-sms" label="Message" required>
            <textarea
              id="prof-sms"
              required
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="Write a short message..."
              className={inputBaseClasses}
            />
          </FormField>
        </form>
      </Modal>

      {/* Deactivate Modal */}
      <Modal
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        title="Deactivate record"
        icon={<Ban className="h-5 w-5 text-[#A42E27]" />}
        description="Activity becomes Inactive while membership history stays intact"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeactivateOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                deactivatePerson(person.id, deactivateReason, role.personaName);
                setDeactivateOpen(false);
                showToast('Marked Inactive (logged)');
              }}
              className="rounded-full bg-[#E5534B] px-5 py-2.5 text-[13px] font-bold text-white"
            >
              Confirm
            </button>
          </>
        }
      >
        <FormField id="p-deact" label="Reason">
          <select
            id="p-deact"
            value={deactivateReason}
            onChange={(e) => setDeactivateReason(e.target.value)}
            className={inputBaseClasses}
          >
            <option value="Relocated">Relocated</option>
            <option value="Long absence">Long absence</option>
            <option value="Requested pause">Requested pause</option>
            <option value="Other">Other</option>
          </select>
        </FormField>
      </Modal>

      <ExemptionModal
        open={exemptionOpen}
        onClose={() => setExemptionOpen(false)}
        person={person}
        approverDefault={role.personaName}
        onConfirm={(data) => {
          recordExemption(person.id, data, role.personaName);
          showToast('Exemption recorded (status set to Exempt)');
        }}
      />

      <StatusChangeModal
        open={statusChangeOpen}
        onClose={() => setStatusChangeOpen(false)}
        person={person}
        onConfirm={(data) => {
          changeLifecycleStatus(person.id, data.status, data.date, data.note, role.personaName);
          showToast(
            data.status === 'Deceased'
              ? 'Marked Deceased · all messages stopped'
              : `Status changed to ${data.status}`,
          );
        }}
      />

      <AddFamilyMemberModal
        open={addFamilyOpen}
        onClose={() => setAddFamilyOpen(false)}
        person={person}
        allPeople={people}
        onLinkExisting={(targetId, relation, sharedAddress) => {
          const target = people.find((p) => p.id === targetId);
          if (!target) return;
          let hh = households.find((h) => h.members.some((m) => m.personId === person.id));
          if (!hh) {
            hh = createHousehold(
              person.householdName || `${person.lastName} household`,
              person.branchId,
              person.branchName,
              person,
              sharedAddress,
              role.personaName,
            );
          }
          addHouseholdMember(hh.id, target, relation, sharedAddress, role.personaName);
          showToast(`Linked ${target.fullName} to ${hh.name}`);
        }}
        onQuickCreate={(data) => {
          const parts = data.fullName.split(/\s+/);
          const newPerson = {
            ...person,
            id: `PER-${Math.floor(3000 + Math.random() * 6999)}`,
            membershipNo: '',
            firstName: parts[0] ?? data.fullName,
            lastName: parts.slice(1).join(' ') || person.lastName,
            fullName: data.fullName,
            initials: getInitials(data.fullName) || 'GF',
            avatarTone: 'tint' as const,
            phone: data.phone,
            whatsapp: data.phone,
            ageBand: data.isChild ? ('Child' as const) : ('Adult' as const),
            categories: data.isChild ? (['Child'] as const).slice() : (['Adult', 'Other contact'] as const).slice(),
            membershipStatus: 'Contact' as const,
            status: 'Active' as const,
            family: [],
            groups: [],
            timeline: [],
            notes: [],
            givingHistory: [],
          };
          addPerson(newPerson, role.personaName);
          let hh = households.find((h) => h.members.some((m) => m.personId === person.id));
          if (!hh) {
            hh = createHousehold(
              person.householdName || `${person.lastName} household`,
              person.branchId,
              person.branchName,
              person,
              data.sharedAddress,
              role.personaName,
            );
          }
          addHouseholdMember(hh.id, newPerson, data.relation, data.sharedAddress, role.personaName);
          showToast(`Created & linked ${data.fullName}`);
        }}
      />

      <MemberCardModal open={cardOpen} onClose={() => setCardOpen(false)} person={person} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
