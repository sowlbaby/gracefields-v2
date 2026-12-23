import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Download,
  Lock,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { BRANCHES } from '../data/mockData';
import {
  DEPARTMENTS,
  PERSON_CATEGORIES,
  PersonCategory,
  PersonRecord,
  SavedPeopleView,
  TOTAL_DIRECTORY_SAMPLE_COUNT,
} from '../data/peopleData';
import { getPersonPermissions } from '../config/personPermissions';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  EmptyState,
  FormField,
  GfFormSection,
  Modal,
  SampleDataBadge,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';
import { InfoTooltip } from '../components/settings/SettingsPrimitives';
import {
  EMPTY_FILTERS,
  PeopleFilterBar,
  PeopleFilterState,
  PeopleSortKey,
  SummaryChipId,
  ViewMode,
} from '../components/people/PeopleFilterBar';
import { PeopleTable, RowActionType } from '../components/people/PeopleTable';
import { PeopleSubNav } from '../components/people/PeopleSubNav';
import {
  AVATAR_TONES,
  activityStatusVariant,
  displayNameWithTitle,
  exportPeopleCsv,
  formatGhanaPhone,
  getInitials,
  membershipStatusVariant,
  toTelHref,
  toWhatsAppHref,
} from '../components/people/personVisuals';

const PAGE_SIZE = 8;

export function PeoplePage() {
  const navigate = useNavigate();
  const {
    people,
    savedViews,
    addPerson,
    deactivatePerson,
    bulkAddCategory,
    bulkAddDepartment,
    saveView,
    deleteSavedView,
    logAudit,
  } = usePeople();
  const { role, roleId, searchQuery } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const [filters, setFilters] = useState<PeopleFilterState>(EMPTY_FILTERS);
  const [localSearch, setLocalSearch] = useState('');
  const [sortKey, setSortKey] = useState<PeopleSortKey>('name_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [bulkCatOpen, setBulkCatOpen] = useState(false);
  const [bulkGroupOpen, setBulkGroupOpen] = useState(false);
  const [smsTarget, setSmsTarget] = useState<PersonRecord[] | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<PersonRecord | null>(null);

  // Quick Add state (full stepped form arrives in Phase 2)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [branchId, setBranchId] = useState('ahodwo');
  const [department, setDepartment] = useState('Akwaaba');
  const [ageGroup, setAgeGroup] = useState<'Adult' | 'Youth' | 'Teen'>('Adult');

  // Bulk / SMS / Deactivate fields
  const [bulkCategory, setBulkCategory] = useState<PersonCategory>('Volunteer/Worker');
  const [bulkDept, setBulkDept] = useState('Akwaaba');
  const [smsMessage, setSmsMessage] = useState('');
  const [deactivateReason, setDeactivateReason] = useState('Relocated');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  // Enforce role-based scoping first
  const scopedPeople = useMemo(() => {
    return people.filter((p) => {
      if (perms.branchScopeId === 'self') return p.id === perms.selfPersonId;
      if (perms.branchScopeId === 'group') return p.homecell === perms.homecellScope;
      if (perms.branchScopeId !== 'all' && p.branchId !== perms.branchScopeId) {
        return false;
      }
      if (!perms.canViewChildren && p.categories.includes('Child')) {
        return false;
      }
      return true;
    });
  }, [people, perms]);

  const summaryCounts = useMemo<Record<SummaryChipId, number>>(
    () => ({
      all: scopedPeople.length,
      members: scopedPeople.filter((p) => p.membershipStatus === 'Member').length,
      visitors: scopedPeople.filter(
        (p) =>
          p.membershipStatus === 'First time visitor' ||
          p.membershipStatus === 'Regular visitor',
      ).length,
      children: scopedPeople.filter((p) => p.categories.includes('Child')).length,
      leaders: scopedPeople.filter((p) => p.categories.includes('Leader')).length,
      at_risk: scopedPeople.filter((p) => p.status === 'At risk').length,
      inactive: scopedPeople.filter((p) => p.status === 'Inactive').length,
    }),
    [scopedPeople],
  );

  const filteredPeople = useMemo(() => {
    const q = (localSearch || searchQuery).trim().toLowerCase();
    const list = scopedPeople.filter((p) => {
      if (filters.summaryChip === 'members' && p.membershipStatus !== 'Member') return false;
      if (
        filters.summaryChip === 'visitors' &&
        p.membershipStatus !== 'First time visitor' &&
        p.membershipStatus !== 'Regular visitor'
      ) {
        return false;
      }
      if (filters.summaryChip === 'children' && !p.categories.includes('Child')) return false;
      if (filters.summaryChip === 'leaders' && !p.categories.includes('Leader')) return false;
      if (filters.summaryChip === 'at_risk' && p.status !== 'At risk') return false;
      if (filters.summaryChip === 'inactive' && p.status !== 'Inactive') return false;

      if (filters.branch !== 'all' && p.branchId !== filters.branch) return false;
      if (filters.category !== 'all' && !p.categories.includes(filters.category as PersonCategory)) {
        return false;
      }
      if (filters.membershipStatus !== 'all' && p.membershipStatus !== filters.membershipStatus) {
        return false;
      }
      if (filters.activityStatus !== 'all' && p.status !== filters.activityStatus) return false;
      if (filters.ageBand !== 'all' && p.ageBand !== filters.ageBand) return false;
      if (filters.gender !== 'all' && p.gender !== filters.gender) return false;
      if (filters.homecell !== 'all' && p.homecell !== filters.homecell) return false;
      if (
        filters.department !== 'all' &&
        p.department !== filters.department &&
        !p.departments.includes(filters.department)
      ) {
        return false;
      }
      if (filters.maritalStatus !== 'all' && p.maritalStatus !== filters.maritalStatus) return false;
      if (filters.baptism !== 'all' && p.baptismStatus !== filters.baptism) return false;
      if (filters.birthdayMonth !== 'all' && p.birthdayMonth !== filters.birthdayMonth) {
        return false;
      }
      if (filters.joinedRange === '2026' && !p.joinedDate.includes('2026')) return false;
      if (
        filters.joinedRange === '2024_2025' &&
        !p.joinedDate.includes('2024') &&
        !p.joinedDate.includes('2025')
      ) {
        return false;
      }
      if (filters.joinedRange === 'before_2024' && p.joinedSort >= 20240101) return false;

      if (q) {
        const digits = q.replace(/\D/g, '');
        const hit =
          p.fullName.toLowerCase().includes(q) ||
          displayNameWithTitle(p).toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          (p.membershipNo && p.membershipNo.toLowerCase().includes(q)) ||
          (perms.canViewContact &&
            (p.phone.toLowerCase().includes(q) ||
              (digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits)))) ||
          p.branchName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortKey === 'name_asc') return a.fullName.localeCompare(b.fullName);
      if (sortKey === 'name_desc') return b.fullName.localeCompare(a.fullName);
      if (sortKey === 'joined_desc') return b.joinedSort - a.joinedSort;
      return b.lastAttendedSort - a.lastAttendedSort;
    });
  }, [filters, localSearch, perms.canViewContact, scopedPeople, searchQuery, sortKey]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredPeople.slice(start, start + PAGE_SIZE);
  }, [filteredPeople, page]);

  const duplicateMatch = useMemo(() => {
    const normPhone = phone.replace(/\D/g, '');
    const normName = fullName.trim().toLowerCase();
    if (normPhone.length < 7 && normName.length < 4) return null;
    return (
      people.find((p) => {
        const pDigits = p.phone.replace(/\D/g, '');
        return (
          (normPhone.length >= 7 && pDigits === normPhone) ||
          (normName.length >= 4 && p.fullName.toLowerCase() === normName)
        );
      }) ?? null
    );
  }, [fullName, people, phone]);

  const handleFilterChange = <K extends keyof PeopleFilterState>(
    key: K,
    value: PeopleFilterState[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
    setSelectedIds([]);
  };

  const handleResetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setLocalSearch('');
    setPage(1);
  };

  const handleApplySavedView = (view: SavedPeopleView) => {
    setFilters({
      ...EMPTY_FILTERS,
      ...view.filters,
      summaryChip: (view.filters.summaryChip as SummaryChipId) || 'all',
    });
    setPage(1);
    showToast(`Applied "${view.name}"`);
  };

  const handleSaveView = (name: string) => {
    saveView({
      id: `sv-${Date.now()}`,
      name,
      filters: { ...filters },
    });
    showToast(`Saved view "${name}"`);
  };

  const handleExport = (targetRows: PersonRecord[]) => {
    exportPeopleCsv(targetRows, perms.canViewContact);
    logAudit(
      'Exported CSV',
      `${targetRows.length} people`,
      perms.canViewContact ? 'Includes contact fields' : 'No contact fields',
      role.personaName,
    );
    showToast(`Exported ${targetRows.length} records (logged)`);
  };

  const handleRowAction = (action: RowActionType, person: PersonRecord) => {
    if (action === 'view') {
      navigate(`/people/${person.id}`);
      return;
    }
    if (action === 'edit') {
      navigate(`/people/${person.id}/edit`);
      return;
    }
    if (action === 'sms') {
      setSmsTarget([person]);
      setSmsMessage('');
      return;
    }
    if (action === 'transfer') {
      navigate('/people/transfers');
      return;
    }
    if (action === 'merge') {
      navigate('/people/duplicates');
      return;
    }
    if (action === 'deactivate') {
      setDeactivateTarget(person);
    }
  };

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) return;
    const parts = fullName.trim().split(/\s+/);
    const firstName = parts[0] ?? 'Member';
    const lastName = parts.slice(1).join(' ') || 'Record';
    const branchObj = BRANCHES.find((b) => b.id === branchId) ?? BRANCHES[1];
    const formattedPhone = formatGhanaPhone(phone);
    const seq = String(Math.floor(500 + Math.random() * 499)).padStart(4, '0');
    const newRecord: PersonRecord = {
      id: `PER-${Date.now().toString().slice(-4)}`,
      membershipNo: `GFC/${branchObj.code}/2027/${seq}`,
      firstName,
      lastName,
      fullName: fullName.trim(),
      initials: getInitials(fullName) || 'GF',
      avatarTone: 'accent',
      gender: 'Female',
      dob: '01 Jan 1995',
      age: 31,
      ageBand: ageGroup === 'Youth' ? 'Youth' : ageGroup === 'Teen' ? 'Teen' : 'Adult',
      ageGroup,
      roleTitle: 'Member',
      category: ageGroup === 'Youth' ? 'Youth' : 'Member',
      categories: ageGroup === 'Youth' ? ['Youth/Teen', 'Member'] : ['Adult', 'Member'],
      membershipStatus: 'Member',
      membershipDate: '23 Dec 2026',
      status: 'Active',
      phone: formattedPhone,
      whatsapp: formattedPhone,
      whatsappSameAsPhone: true,
      email: email.trim(),
      preferredContact: 'WhatsApp',
      branchId: branchObj.id,
      branchName: branchObj.name,
      branchHistory: [{ branchName: branchObj.name, from: 'Dec 2026', to: 'Present' }],
      department,
      departments: department === 'Unassigned' ? [] : [department],
      ministries: [],
      homecell: 'Pending placement',
      leadershipPositions: [],
      joinedDate: '23 Dec 2026',
      joinedSort: 20261223,
      lastAttended: '23 Dec 2026',
      lastAttendedSort: 20261223,
      birthdayMonth: 'Jan',
      maritalStatus: 'Unspecified',
      address: 'Pending update',
      locality: 'Ahodwo',
      ghanaPostAddress: '—',
      gpsPin: '—',
      houseNumber: '—',
      landmark: '—',
      emergencyContact: 'Pending update',
      emergencyName: 'Pending',
      emergencyRelation: '—',
      emergencyPhone: '—',
      consentSms: true,
      consentWhatsapp: true,
      consentCall: true,
      consentDate: '23 Dec 2026',
      optOuts: [],
      createdBy: role.personaName,
      createdDate: '23 Dec 2026',
      lastUpdatedBy: role.personaName,
      lastUpdatedDate: '23 Dec 2026',
      source: 'Registration',
      attendanceRate: 100,
      last12Weeks: [],
      baptised: false,
      baptismStatus: 'Unknown',
      skills: [],
      family: [],
      groups: [],
      attendanceHistory: [],
      followUps: [],
      activityHistory: [
        {
          id: `ah-${Date.now()}`,
          date: '23 Dec 2026',
          from: 'Active',
          to: 'Active',
          reason: 'Quick registered',
          actor: role.personaName,
        },
      ],
      pathway: [
        { stage: 'Visitor', date: 'Dec 2026', done: true },
        { stage: 'New Members Class', date: 'Queued', done: false, current: true },
      ],
      tithePaidThisPeriod: false,
      givingHistory: [],
      timeline: [
        {
          id: `tl-${Date.now()}`,
          date: '23 Dec 2026',
          type: 'Registered',
          title: 'Person created',
          detail: `${branchObj.name} · ${department}`,
          actor: role.personaName,
        },
      ],
      notes: [],
    };
    addPerson(newRecord, role.personaName);
    setAddOpen(false);
    setFullName('');
    setPhone('');
    setEmail('');
    navigate(`/people/${newRecord.id}`);
  };

  const handleConfirmSms = (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsTarget || !smsMessage.trim()) return;
    const consented = smsTarget.filter((p) => p.consentSms && p.membershipStatus !== 'Deceased');
    logAudit(
      'Sent SMS',
      `${consented.length} recipients`,
      smsMessage.trim().slice(0, 60),
      role.personaName,
    );
    showToast(`SMS queued to ${consented.length} consented contact${consented.length === 1 ? '' : 's'}`);
    setSmsTarget(null);
    setSmsMessage('');
    setSelectedIds([]);
  };

  const selectedRecords = people.filter((p) => selectedIds.includes(p.id));

  return (
    <div className="space-y-6 pb-8">
      {/* === Hero Header Band === */}
      <section className="gf-hero-gradient rounded-[24px] px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[24px] font-bold text-white sm:text-[28px]">
                People
              </h2>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">
                {perms.branchScopeId === 'all'
                  ? `${TOTAL_DIRECTORY_SAMPLE_COUNT.toLocaleString('en-GH')} total`
                  : `${scopedPeople.length} in scope`}
              </span>
              <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
              <InfoTooltip text={`Viewing as ${perms.label} · ${perms.scopeLabel}. Switch roles in the top bar to preview permissions.`} />
            </div>
            <p className="text-[13px] font-medium text-white/75">
              {perms.scopeLabel}
              {perms.branchScopeId === 'all' && ` · ${scopedPeople.length} detailed sample records loaded`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {perms.canImport && (
              <button
                type="button"
                onClick={() => navigate('/people/import')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
              >
                <Upload className="h-4 w-4" />
                Import
              </button>
            )}

            {perms.canExport && (
              <button
                type="button"
                onClick={() => handleExport(filteredPeople)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
              >
                <Download className="h-4 w-4" />
                Export
              </button>
            )}

            {perms.canCreate && (
              <button
                type="button"
                onClick={() => navigate('/people/new')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E] transition-transform hover:-translate-y-0.5 hover:bg-[#96BC2F]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add person
              </button>
            )}
          </div>
        </div>
      </section>

      <PeopleSubNav />

      {/* Member own-record banner */}
      {perms.branchScopeId === 'self' && (
        <div className="gf-card flex items-center gap-3 p-4 text-[13px] font-medium text-[#1B2A4E]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#E8ECF5]">
            <Lock className="h-4 w-4" />
          </span>
          <span>Members see their own record only. Switch role in the top bar to preview others.</span>
        </div>
      )}

      {/* === Summary Chips + Sticky Search + 12 Filter Pills + Saved Views + View Toggle === */}
      {perms.branchScopeId !== 'self' && (
        <PeopleFilterBar
          filters={filters}
          onChangeFilter={handleFilterChange}
          onResetFilters={handleResetFilters}
          onApplySavedView={handleApplySavedView}
          savedViews={savedViews}
          onSaveView={handleSaveView}
          onDeleteSavedView={deleteSavedView}
          summaryCounts={summaryCounts}
          showChildrenChip={perms.canViewChildren}
          localSearch={localSearch}
          onSearchChange={(val) => {
            setLocalSearch(val);
            setPage(1);
          }}
          sortKey={sortKey}
          onSortChange={setSortKey}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          lockBranchId={
            perms.branchScopeId !== 'all' && perms.branchScopeId !== 'group'
              ? perms.branchScopeId
              : undefined
          }
        />
      )}

      {/* === Bulk Actions Bar === */}
      {selectedIds.length > 0 && perms.canBulkEdit && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[#1B2A4E] px-5 py-3 text-white"
          style={{ boxShadow: '0 10px 28px rgba(27,42,78,0.22)' }}
        >
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[#A6CE39] px-3 py-1 text-xs font-extrabold tabular-nums text-[#1B2A4E]">
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-white/80 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkGroupOpen(true)}
              className="rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold hover:bg-white/22"
            >
              Add to group
            </button>
            <button
              type="button"
              onClick={() => setBulkCatOpen(true)}
              className="rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold hover:bg-white/22"
            >
              Change category
            </button>
            <button
              type="button"
              onClick={() => {
                setSmsTarget(selectedRecords);
                setSmsMessage('');
              }}
              className="rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold hover:bg-white/22"
            >
              Send SMS
            </button>
            <button
              type="button"
              onClick={() => {
                logAudit(
                  'Assigned follow up',
                  `${selectedIds.length} people`,
                  'Bulk queued to Outreach lead',
                  role.personaName,
                );
                showToast(`Follow up queued for ${selectedIds.length} people (logged)`);
                setSelectedIds([]);
              }}
              className="rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold hover:bg-white/22"
            >
              Assign follow up
            </button>
            {perms.canExport && (
              <button
                type="button"
                onClick={() => handleExport(selectedRecords)}
                className="rounded-full bg-[#A6CE39] px-3.5 py-2 text-xs font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                Export
              </button>
            )}
          </div>
        </div>
      )}

      {/* === Content: Empty / Card Grid / Table === */}
      {filteredPeople.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No people match these filters"
          description="Try clearing a filter pill or changing your search term."
          action={
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Reset filters
            </button>
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pagedRows.map((person) => {
              const isDeceased = person.membershipStatus === 'Deceased';
              return (
                <article
                  key={person.id}
                  onClick={() => navigate(`/people/${person.id}`)}
                  className="gf-card gf-card-hover flex cursor-pointer flex-col items-center p-6 text-center"
                >
                  <span
                    className={`flex h-[68px] w-[68px] items-center justify-center rounded-full text-xl font-bold ${
                      isDeceased
                        ? 'bg-[#E6EAF2] text-[#5C636B]'
                        : AVATAR_TONES[person.avatarTone]
                    }`}
                  >
                    {person.initials}
                  </span>

                  <h3 className="mt-4 text-[16px] font-bold text-[#1B2A4E]">
                    {displayNameWithTitle(person)}
                  </h3>
                  <p className="mt-0.5 text-[12.5px] font-medium text-[#8A919A]">
                    {isDeceased ? 'Memorial record' : person.branchName}
                  </p>

                  {/* Category pills */}
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                    {person.categories.slice(0, 2).map((cat) => (
                      <span
                        key={cat}
                        className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#2B4373]"
                      >
                        {cat}
                      </span>
                    ))}
                    {person.categories.length > 2 && (
                      <span className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
                        +{person.categories.length - 2}
                      </span>
                    )}
                  </div>

                  {/* Status pills: Lifecycle + Activity */}
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                    <StatusPill
                      label={person.membershipStatus}
                      variant={membershipStatusVariant(person.membershipStatus)}
                    />
                    <StatusPill
                      label={person.status}
                      variant={activityStatusVariant(person.status)}
                    />
                  </div>

                  {/* Bottom quick contact actions (hidden for Treasurer) */}
                  <div
                    className="mt-5 flex w-full items-center justify-center gap-2 border-t border-[#F2F4F8] pt-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {perms.canViewContact && !isDeceased ? (
                      <>
                        <a
                          href={toTelHref(person.phone)}
                          aria-label={`Call ${person.fullName}`}
                          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F4F8] text-[#1B2A4E] transition-colors hover:bg-[#A6CE39]"
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                        <a
                          href={toWhatsAppHref(person.whatsapp || person.phone)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`WhatsApp ${person.fullName}`}
                          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F4F8] text-[#246E4C] transition-colors hover:bg-[#3BA776]/20"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                        {perms.canSendSms && person.consentSms && (
                          <button
                            type="button"
                            aria-label={`SMS ${person.fullName}`}
                            onClick={() => {
                              setSmsTarget([person]);
                              setSmsMessage('');
                            }}
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F4F8] text-[#2B4373] transition-colors hover:bg-[#E8ECF5]"
                          >
                            <MessageSquare className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    ) : !perms.canViewContact ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8A919A]">
                        <Lock className="h-3.5 w-3.5" />
                        Restricted
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-[#8A919A]">
                        Messages stopped
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {filteredPeople.length > PAGE_SIZE && (
            <div className="gf-card flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-[13px]">
              <p className="tabular-nums text-[#8A919A]">
                Showing{' '}
                <strong className="text-[#1B2A4E]">
                  {(page - 1) * PAGE_SIZE + 1}–{Math.min(filteredPeople.length, page * PAGE_SIZE)}
                </strong>{' '}
                of <strong className="text-[#1B2A4E]">{filteredPeople.length}</strong>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-full bg-[#F2F4F8] px-4 py-2 font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5] disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="px-2 font-bold tabular-nums text-[#1B2A4E]">
                  {page} / {Math.ceil(filteredPeople.length / PAGE_SIZE)}
                </span>
                <button
                  type="button"
                  disabled={page >= Math.ceil(filteredPeople.length / PAGE_SIZE)}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full bg-[#F2F4F8] px-4 py-2 font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <PeopleTable
          rows={pagedRows}
          totalCount={filteredPeople.length}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          selectedIds={selectedIds}
          onToggleSelect={(id) =>
            setSelectedIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
            )
          }
          onToggleSelectAll={() => {
            const visibleIds = pagedRows.map((r) => r.id);
            const allChecked = visibleIds.every((id) => selectedIds.includes(id));
            setSelectedIds(
              allChecked
                ? selectedIds.filter((id) => !visibleIds.includes(id))
                : Array.from(new Set([...selectedIds, ...visibleIds])),
            );
          }}
          onRowAction={handleRowAction}
          perms={perms}
        />
      )}

      {/* === Quick Add Modal (Phase 2 replaces with 5-step wizard) === */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add person"
        eyebrow="People & Membership"
        icon={<UserPlus className="h-5 w-5" />}
        description="Quick record creation with live duplicate detection"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48] hover:bg-[#F2F4F8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="quick-add-person-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              Save person
            </button>
          </>
        }
      >
        <form id="quick-add-person-form" onSubmit={handleCreateMember} className="space-y-4">
          {duplicateMatch && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-[16px] bg-[#F0A23B]/[0.14] p-4 text-[#78350F]"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1 text-[13px]">
                <p className="font-bold">Possible duplicate found</p>
                <p className="mt-0.5">
                  Matches <strong>{duplicateMatch.fullName}</strong> ({duplicateMatch.phone} ·{' '}
                  {duplicateMatch.branchName}).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAddOpen(false);
                    navigate(`/people/${duplicateMatch.id}`);
                  }}
                  className="mt-2 font-bold underline"
                >
                  Open existing record
                </button>
              </div>
            </div>
          )}

          <GfFormSection title="Basics" badge="Quick add">
            <FormField id="p-name" label="Full name" required>
              <input
                id="p-name"
                type="text"
                required
                placeholder="e.g. Ama Owusu"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="p-phone" label="Phone" required helper="024 000 0000">
                <input
                  id="p-phone"
                  type="tel"
                  required
                  placeholder="024 412 8830"
                  value={phone}
                  onChange={(e) => setPhone(formatGhanaPhone(e.target.value))}
                  className={inputBaseClasses}
                />
              </FormField>
              <FormField id="p-email" label="Email">
                <input
                  id="p-email"
                  type="email"
                  placeholder="name@gracefields.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>
            </div>
          </GfFormSection>

          <GfFormSection title="Branch & group">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="p-branch" label="Branch" required>
                <select
                  id="p-branch"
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
              <FormField id="p-dept" label="Department">
                <select
                  id="p-dept"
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
              <FormField id="p-age" label="Age band">
                <select
                  id="p-age"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value as 'Adult' | 'Youth' | 'Teen')}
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

      {/* === Bulk Category Modal === */}
      <Modal
        open={bulkCatOpen}
        onClose={() => setBulkCatOpen(false)}
        title="Change category"
        eyebrow="Bulk action"
        description={`Add a category to ${selectedIds.length} selected records`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setBulkCatOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                bulkAddCategory(selectedIds, bulkCategory, role.personaName);
                setBulkCatOpen(false);
                showToast(`Updated ${selectedIds.length} people (logged)`);
                setSelectedIds([]);
              }}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Apply
            </button>
          </>
        }
      >
        <FormField id="bulk-cat" label="Category">
          <select
            id="bulk-cat"
            value={bulkCategory}
            onChange={(e) => setBulkCategory(e.target.value as PersonCategory)}
            className={inputBaseClasses}
          >
            {PERSON_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FormField>
      </Modal>

      {/* === Bulk Group Modal === */}
      <Modal
        open={bulkGroupOpen}
        onClose={() => setBulkGroupOpen(false)}
        title="Add to group"
        eyebrow="Bulk action"
        description={`Assign ${selectedIds.length} selected records to a department`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setBulkGroupOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                bulkAddDepartment(selectedIds, bulkDept, role.personaName);
                setBulkGroupOpen(false);
                showToast(`Assigned ${selectedIds.length} people (logged)`);
                setSelectedIds([]);
              }}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Assign
            </button>
          </>
        }
      >
        <FormField id="bulk-dept" label="Department">
          <select
            id="bulk-dept"
            value={bulkDept}
            onChange={(e) => setBulkDept(e.target.value)}
            className={inputBaseClasses}
          >
            {DEPARTMENTS.filter((d) => d !== 'All departments').map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </FormField>
      </Modal>

      {/* === SMS Modal (checks consent automatically) === */}
      <Modal
        open={Boolean(smsTarget)}
        onClose={() => setSmsTarget(null)}
        title="Send SMS"
        icon={<MessageSquare className="h-5 w-5" />}
        description="Opted-out and deceased records are excluded automatically"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSmsTarget(null)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="people-sms-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Send SMS
            </button>
          </>
        }
      >
        <form id="people-sms-form" onSubmit={handleConfirmSms} className="space-y-4">
          <p className="rounded-[12px] bg-[#F4F6FA] px-4 py-3 text-[13px] text-[#363F48]">
            Recipients:{' '}
            <strong className="text-[#1B2A4E]">
              {smsTarget?.filter((p) => p.consentSms && p.membershipStatus !== 'Deceased').length ?? 0}
            </strong>{' '}
            consented of {smsTarget?.length ?? 0} selected.
          </p>
          <FormField id="sms-body" label="Message" required>
            <textarea
              id="sms-body"
              required
              value={smsMessage}
              onChange={(e) => setSmsMessage(e.target.value)}
              placeholder="Write a short message..."
              className={inputBaseClasses}
            />
          </FormField>
        </form>
      </Modal>

      {/* === Deactivate Modal === */}
      <Modal
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        title="Deactivate record"
        icon={<Ban className="h-5 w-5 text-[#A42E27]" />}
        description="Activity becomes Inactive while membership history stays intact"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeactivateTarget(null)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (deactivateTarget) {
                  deactivatePerson(deactivateTarget.id, deactivateReason, role.personaName);
                  showToast(`${deactivateTarget.fullName} marked Inactive (logged)`);
                }
                setDeactivateTarget(null);
              }}
              className="rounded-full bg-[#E5534B] px-5 py-2.5 text-[13px] font-bold text-white"
            >
              Confirm
            </button>
          </>
        }
      >
        <FormField id="deact-reason" label="Reason">
          <select
            id="deact-reason"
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

      {/* Toast */}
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
