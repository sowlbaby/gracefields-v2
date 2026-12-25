import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Lock,
  MapPin,
} from 'lucide-react';
import { BRANCHES } from '../data/mockData';
import {
  AgeBand,
  BaptismStatus,
  DEPARTMENTS,
  HOMECELLS,
  MEMBERSHIP_STATUSES,
  MembershipStatus,
  PERSON_CATEGORIES,
  PersonCategory,
  PersonRecord,
  PersonTitle,
} from '../data/peopleData';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { FormField, StatusPill, inputBaseClasses } from '../components/ui';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import { matchDuplicate } from '../components/people/duplicateUtils';
import { formatGhanaPhone, getInitials } from '../components/people/personVisuals';
import { useList, useSettingValue } from '../settings/useProcessRules';
import { ConsentNote, useConsentVersion } from '../components/settings/SystemPanels';
import { formatMemberNo } from '../settings/modules';

const STEPS = [
  { id: 0, label: 'Basics' },
  { id: 1, label: 'Contact' },
  { id: 2, label: 'Address' },
  { id: 3, label: 'Church' },
  { id: 4, label: 'More' },
  { id: 5, label: 'Review' },
];

const SKILLS_OPTIONS = [
  'Vocals',
  'Choir Direction',
  'Media',
  'Sound',
  'Hospitality',
  'Protocol',
  'Teaching',
  'Mentoring',
  'Evangelism',
  'Counselling',
  'Admin',
  'First Aid',
];

function computeAgeBandFromDob(dobIso: string): { age: number; band: AgeBand } | null {
  if (!dobIso) return null;
  const d = new Date(dobIso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  if (age < 0) return null;
  const band: AgeBand =
    age <= 12
      ? 'Child'
      : age <= 17
        ? 'Teen'
        : age <= 24
          ? 'Youth'
          : age <= 34
            ? 'Young adult'
            : age <= 59
              ? 'Adult'
              : 'Senior';
  return { age, band };
}

function toIsoDate(humanDate?: string): string {
  if (!humanDate) return '';
  const parsed = new Date(humanDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function toHumanDate(iso: string): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function toBirthdayMonth(iso: string): string {
  if (!iso) return 'Jan';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Jan';
  return parsed.toLocaleDateString('en-GB', { month: 'short' });
}

export function PersonFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { people, getPersonById, addPerson, updatePerson, logAudit } = usePeople();
  const memberNoFormat = useSettingValue<string>('people.memberNoFormat');
  const { role, roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const existing = id ? getPersonById(id) : undefined;

  const [step, setStep] = useState(0);
  const [mobileOpenStep, setMobileOpenStep] = useState<number>(0);

  // Step 1: Basics
  const [photoUrl, setPhotoUrl] = useState(existing?.photoUrl ?? '');
  const [title, setTitle] = useState<PersonTitle | ''>(existing?.title ?? '');
  const [firstName, setFirstName] = useState(existing?.firstName ?? '');
  const [middleName, setMiddleName] = useState(existing?.middleName ?? '');
  const [lastName, setLastName] = useState(existing?.lastName ?? '');
  const [preferredName, setPreferredName] = useState(existing?.preferredName ?? '');
  const [gender, setGender] = useState<'Male' | 'Female'>(existing?.gender ?? 'Female');
  const [dobIso, setDobIso] = useState(toIsoDate(existing?.dob));
  const [ageBand, setAgeBand] = useState<AgeBand>(existing?.ageBand ?? 'Adult');
  const [categories, setCategories] = useState<PersonCategory[]>(
    existing?.categories ?? ['Adult', 'Member'],
  );

  // Step 2: Contact
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [whatsappSame, setWhatsappSame] = useState(existing?.whatsappSameAsPhone ?? true);
  const [whatsapp, setWhatsapp] = useState(existing?.whatsapp ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [preferredContact, setPreferredContact] = useState<'Call' | 'WhatsApp' | 'SMS' | 'Email'>(
    existing?.preferredContact ?? 'WhatsApp',
  );
  const [consentSms, setConsentSms] = useState(existing?.consentSms ?? true);
  const [consentWhatsapp, setConsentWhatsapp] = useState(existing?.consentWhatsapp ?? true);
  const [consentCall, setConsentCall] = useState(existing?.consentCall ?? true);

  // Step 3: Confidential Address
  const [address, setAddress] = useState(existing?.address ?? '');
  const [locality, setLocality] = useState(existing?.locality ?? 'Ahodwo');
  const [ghanaPostAddress, setGhanaPostAddress] = useState(existing?.ghanaPostAddress ?? '');
  const [gpsPin, setGpsPin] = useState(existing?.gpsPin ?? '');
  const [houseNumber, setHouseNumber] = useState(existing?.houseNumber ?? '');
  const [landmark, setLandmark] = useState(existing?.landmark ?? '');

  // Step 4: Church
  const [branchId, setBranchId] = useState(existing?.branchId ?? 'ahodwo');
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus>(
    existing?.membershipStatus ?? 'Member',
  );
  const [membershipDateIso, setMembershipDateIso] = useState(
    toIsoDate(existing?.membershipDate) || '2026-12-23',
  );
  const [homecell, setHomecell] = useState(existing?.homecell ?? 'Pending placement');
  const [departments, setDepartments] = useState<string[]>(existing?.departments ?? []);
  const [baptismStatus, setBaptismStatus] = useState<BaptismStatus>(
    existing?.baptismStatus ?? 'Unknown',
  );
  const [baptismDateIso, setBaptismDateIso] = useState(toIsoDate(existing?.baptismDate));
  const [baptismPlace, setBaptismPlace] = useState(existing?.baptismPlace ?? '');
  const [previousChurch, setPreviousChurch] = useState(existing?.previousChurch ?? '');

  // Step 5: More
  const [maritalStatus, setMaritalStatus] = useState<PersonRecord['maritalStatus']>(
    existing?.maritalStatus ?? 'Single',
  );
  const [anniversaryIso, setAnniversaryIso] = useState(toIsoDate(existing?.weddingAnniversary));
  const [employmentStatus, setEmploymentStatus] = useState(existing?.employmentStatus ?? '');
  const consentVersion = useConsentVersion();
  const titleOptions = useList('lists.titles', title);
  const maritalOptions = useList('lists.marital', maritalStatus);
  const employmentOptions = useList('lists.employment', employmentStatus);
  const localityOptions = useList('lists.localities', locality);
  const [occupation, setOccupation] = useState(existing?.occupation ?? '');
  const [education, setEducation] = useState(existing?.education ?? '');
  const [skills, setSkills] = useState<string[]>(existing?.skills ?? []);
  const [emergencyName, setEmergencyName] = useState(existing?.emergencyName ?? '');
  const [emergencyRelation, setEmergencyRelation] = useState(existing?.emergencyRelation ?? 'Spouse');
  const [emergencyPhone, setEmergencyPhone] = useState(existing?.emergencyPhone ?? '');

  // F2 Duplicate handling
  const [createAnywayReason, setCreateAnywayReason] = useState('');
  const [createAnywayConfirmed, setCreateAnywayConfirmed] = useState(false);
  const [showError, setShowError] = useState<string | null>(null);

  const fullName = `${firstName} ${middleName ? `${middleName} ` : ''}${lastName}`.replace(/\s+/g, ' ').trim();
  const branchObj = BRANCHES.find((b) => b.id === branchId) ?? BRANCHES[1];
  const membershipPreviewNo =
    existing?.membershipNo ||
    (membershipStatus === 'Member'
      ? formatMemberNo(memberNoFormat, branchObj.code, 2027, people.filter((p) => p.branchId === branchObj.id && p.membershipNo).length + 1)
      : 'Issued on becoming Member');

  const todayIso = new Date().toISOString().slice(0, 10);
  const dobInFuture = Boolean(dobIso && dobIso > todayIso);
  const phoneDigits = phone.replace(/\D/g, '');
  const phoneInvalid = Boolean(phone && phoneDigits.length > 0 && phoneDigits.length < 10);

  const duplicateMatches = useMemo(() => {
    if (isEdit) return [];
    if (phoneDigits.length < 7 && fullName.length < 4) return [];
    return matchDuplicate(
      { fullName, phone, dob: toHumanDate(dobIso) },
      people,
      existing?.id,
    );
  }, [dobIso, existing?.id, fullName, isEdit, people, phone, phoneDigits.length]);

  const toggleCategory = (cat: PersonCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const toggleDept = (dept: string) => {
    setDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept],
    );
  };

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
    );
  };

  const handleDobChange = (nextIso: string) => {
    setDobIso(nextIso);
    const calc = computeAgeBandFromDob(nextIso);
    if (calc) setAgeBand(calc.band);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const validateAndSubmit = () => {
    if (!firstName.trim() || !lastName.trim()) {
      setShowError('First name and last name are required.');
      setStep(0);
      return;
    }
    if (dobInFuture) {
      setShowError('Date of birth cannot be in the future.');
      setStep(0);
      return;
    }
    if (phoneDigits.length < 10) {
      setShowError('Enter a valid 10-digit Ghana phone number.');
      setStep(1);
      return;
    }
    if (duplicateMatches.length > 0 && !createAnywayConfirmed) {
      setShowError('Resolve the possible duplicate match before saving.');
      return;
    }
    if (duplicateMatches.length > 0 && createAnywayConfirmed && !createAnywayReason.trim()) {
      setShowError('Provide a reason to create anyway.');
      return;
    }

    setShowError(null);
    const ageCalc = computeAgeBandFromDob(dobIso);
    const finalWhatsapp = whatsappSame ? phone : formatGhanaPhone(whatsapp);
    const nowLabel = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    if (isEdit && existing) {
      updatePerson(
        existing.id,
        {
          title: title || undefined,
          firstName: firstName.trim(),
          middleName: middleName.trim() || undefined,
          lastName: lastName.trim(),
          preferredName: preferredName.trim() || undefined,
          fullName,
          initials: getInitials(fullName) || existing.initials,
          photoUrl: photoUrl || undefined,
          gender,
          dob: dobIso ? toHumanDate(dobIso) : existing.dob,
          age: ageCalc?.age ?? existing.age,
          ageBand,
          birthdayMonth: dobIso ? toBirthdayMonth(dobIso) : existing.birthdayMonth,
          categories: categories.length ? categories : ['Adult'],
          phone: formatGhanaPhone(phone),
          whatsapp: finalWhatsapp,
          whatsappSameAsPhone: whatsappSame,
          email: email.trim(),
          preferredContact,
          consentSms,
          consentWhatsapp,
          consentCall,
          address: address.trim(),
          locality,
          ghanaPostAddress: ghanaPostAddress.trim(),
          gpsPin: gpsPin.trim(),
          houseNumber: houseNumber.trim(),
          landmark: landmark.trim(),
          branchId,
          branchName: branchObj.name,
          membershipStatus,
          membershipDate: membershipStatus === 'Member' ? toHumanDate(membershipDateIso) : undefined,
          membershipNo:
            existing.membershipNo ||
            (membershipStatus === 'Member' ? membershipPreviewNo : ''),
          homecell,
          departments,
          department: departments[0] ?? 'Unassigned',
          baptismStatus,
          baptised: baptismStatus === 'Baptised',
          baptismDate: baptismDateIso ? toHumanDate(baptismDateIso) : undefined,
          baptismPlace: baptismPlace.trim() || undefined,
          previousChurch: previousChurch.trim() || undefined,
          maritalStatus,
          weddingAnniversary: anniversaryIso ? toHumanDate(anniversaryIso) : undefined,
          employmentStatus: employmentStatus.trim() || undefined,
          occupation: occupation.trim() || undefined,
          education: education.trim() || undefined,
          skills,
          emergencyName: emergencyName.trim(),
          emergencyRelation,
          emergencyPhone: formatGhanaPhone(emergencyPhone),
          emergencyContact: emergencyName.trim()
            ? `${emergencyName.trim()} (${emergencyRelation}) · ${formatGhanaPhone(emergencyPhone)}`
            : existing.emergencyContact,
        },
        role.personaName,
        'Saved from 5-step edit wizard',
      );
      navigate(`/people/${existing.id}`);
      return;
    }

    // Create new record
    const newId = `PER-${Math.floor(2000 + Math.random() * 7999)}`;
    const newRecord: PersonRecord = {
      id: newId,
      membershipNo: membershipStatus === 'Member' ? membershipPreviewNo : '',
      title: title || undefined,
      firstName: firstName.trim(),
      middleName: middleName.trim() || undefined,
      lastName: lastName.trim(),
      preferredName: preferredName.trim() || undefined,
      fullName,
      initials: getInitials(fullName) || 'GF',
      avatarTone: 'accent',
      photoUrl: photoUrl || undefined,
      gender,
      dob: dobIso ? toHumanDate(dobIso) : '—',
      age: ageCalc?.age ?? 30,
      ageBand,
      ageGroup: ageBand === 'Youth' ? 'Youth' : ageBand === 'Teen' || ageBand === 'Child' ? 'Teen' : 'Adult',
      roleTitle: categories[0] ?? 'Member',
      category: categories.includes('Child')
        ? 'Child'
        : categories.includes('Leader')
          ? 'Leader'
          : categories.includes('Member')
            ? 'Member'
            : 'Visitor',
      categories: categories.length ? categories : ['Adult'],
      membershipStatus,
      membershipDate: membershipStatus === 'Member' ? toHumanDate(membershipDateIso) : undefined,
      status: 'Active',
      phone: formatGhanaPhone(phone),
      whatsapp: finalWhatsapp,
      whatsappSameAsPhone: whatsappSame,
      email: email.trim(),
      preferredContact,
      branchId,
      branchName: branchObj.name,
      branchHistory: [{ branchName: branchObj.name, from: nowLabel, to: 'Present' }],
      department: departments[0] ?? 'Unassigned',
      departments,
      ministries: [],
      homecell,
      leadershipPositions: [],
      previousChurch: previousChurch.trim() || undefined,
      joinedDate: nowLabel,
      joinedSort: Number(todayIso.replace(/-/g, '')),
      lastAttended: nowLabel,
      lastAttendedSort: Number(todayIso.replace(/-/g, '')),
      birthdayMonth: dobIso ? toBirthdayMonth(dobIso) : 'Jan',
      maritalStatus,
      weddingAnniversary: anniversaryIso ? toHumanDate(anniversaryIso) : undefined,
      employmentStatus: employmentStatus.trim() || undefined,
      occupation: occupation.trim() || undefined,
      education: education.trim() || undefined,
      address: address.trim() || 'Pending update',
      locality,
      ghanaPostAddress: ghanaPostAddress.trim() || '—',
      gpsPin: gpsPin.trim() || '—',
      houseNumber: houseNumber.trim() || '—',
      landmark: landmark.trim() || '—',
      emergencyName: emergencyName.trim() || 'Pending',
      emergencyRelation,
      emergencyPhone: formatGhanaPhone(emergencyPhone),
      emergencyContact: emergencyName.trim()
        ? `${emergencyName.trim()} (${emergencyRelation}) · ${formatGhanaPhone(emergencyPhone)}`
        : 'Pending',
      consentSms,
      consentWhatsapp,
      consentCall,
      consentDate: nowLabel,
      consentVersion,
      optOuts: [
        ...(!consentSms ? ['SMS'] : []),
        ...(!consentWhatsapp ? ['WhatsApp'] : []),
        ...(!consentCall ? ['Voice calls'] : []),
      ],
      createdBy: role.personaName,
      createdDate: nowLabel,
      lastUpdatedBy: role.personaName,
      lastUpdatedDate: nowLabel,
      source: membershipStatus === 'Member' ? 'Existing member' : 'Registration',
      attendanceRate: 100,
      last12Weeks: [],
      baptised: baptismStatus === 'Baptised',
      baptismStatus,
      baptismDate: baptismDateIso ? toHumanDate(baptismDateIso) : undefined,
      baptismPlace: baptismPlace.trim() || undefined,
      skills,
      family: [],
      groups: [],
      attendanceHistory: [],
      followUps: [],
      activityHistory: [
        {
          id: `ah-${Date.now()}`,
          date: nowLabel,
          from: 'Active',
          to: 'Active',
          reason:
            duplicateMatches.length > 0
              ? `Created anyway: ${createAnywayReason}`
              : 'Registered via 5-step form',
          actor: role.personaName,
        },
      ],
      pathway: [
        { stage: 'Visitor', date: nowLabel, done: true },
        { stage: 'New Members Class', date: 'Upcoming', done: false, current: membershipStatus !== 'Member' },
      ],
      tithePaidThisPeriod: false,
      givingHistory: [],
      timeline: [
        {
          id: `tl-${Date.now()}`,
          date: nowLabel,
          type: 'Registered',
          title: 'Record created',
          detail: `${membershipStatus} · ${branchObj.name}`,
          actor: role.personaName,
        },
      ],
      notes: [],
    };

    if (duplicateMatches.length > 0 && createAnywayReason.trim()) {
      logAudit(
        'Duplicate override',
        fullName,
        `Reason: ${createAnywayReason.trim()}`,
        role.personaName,
      );
    }

    addPerson(newRecord, role.personaName);
    navigate(`/people/${newRecord.id}`);
  };

  if (!perms.canCreate && !isEdit) {
    return (
      <div className="gf-card mx-auto max-w-lg p-10 text-center">
        <Lock className="mx-auto h-8 w-8 text-[#1B2A4E]" />
        <h2 className="mt-3 text-[18px] font-bold text-[#1B2A4E]">Restricted</h2>
        <p className="mt-1 text-[13px] text-[#8A919A]">
          Your current role cannot create new people records.
        </p>
        <button
          type="button"
          onClick={() => navigate('/people')}
          className="mt-5 rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
        >
          Back to People
        </button>
      </div>
    );
  }

  const renderStepContent = (idx: number) => {
    if (idx === 0) {
      return (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            <label className="group relative flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-[#E8ECF5] text-lg font-bold text-[#1B2A4E]">
              {photoUrl ? (
                <img src={photoUrl} alt="Person preview" className="h-full w-full object-cover" />
              ) : (
                <span>{getInitials(fullName) || 'GF'}</span>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-[#1B2A4E]/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
                <Camera className="h-5 w-5" />
              </span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
            </label>
            <div>
              <p className="text-[13px] font-bold text-[#1B2A4E]">Photo</p>
              <p className="text-xs text-[#8A919A]">Click circle to upload (optional)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="pf-title" label="Title">
              <select
                id="pf-title"
                value={title}
                onChange={(e) => setTitle(e.target.value as PersonTitle | '')}
                className={inputBaseClasses}
              >
                <option value="">None</option>
                {titleOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="pf-first" label="First name" required>
              <input
                id="pf-first"
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ama"
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-last" label="Last name" required>
              <input
                id="pf-last"
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Owusu"
                className={inputBaseClasses}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="pf-mid" label="Middle name">
              <input
                id="pf-mid"
                type="text"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-pref" label="Preferred name">
              <input
                id="pf-pref"
                type="text"
                value={preferredName}
                onChange={(e) => setPreferredName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-gender" label="Gender" required>
              <select
                id="pf-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female')}
                className={inputBaseClasses}
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="pf-dob"
              label="Date of birth"
              error={dobInFuture ? 'Cannot be in the future' : undefined}
            >
              <input
                id="pf-dob"
                type="date"
                max={todayIso}
                value={dobIso}
                onChange={(e) => handleDobChange(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <FormField
              id="pf-band"
              label="Age band"
              helper="Auto-suggested from DOB"
            >
              <select
                id="pf-band"
                value={ageBand}
                onChange={(e) => setAgeBand(e.target.value as AgeBand)}
                className={inputBaseClasses}
              >
                {['Child', 'Teen', 'Youth', 'Young adult', 'Adult', 'Senior'].map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-[#1B2A4E]">
              <span>Categories</span>
              <InfoTooltip text="A person can hold several categories at once (for example Member + Deacon + Staff)." />
            </div>
            <div className="flex flex-wrap gap-2">
              {PERSON_CATEGORIES.map((cat) => {
                const active = categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#1B2A4E] text-[#A6CE39]'
                        : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (idx === 1) {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="pf-phone"
              label="Phone"
              required
              helper="024 000 0000 or +233"
              error={phoneInvalid ? 'Enter 10 digits' : undefined}
            >
              <input
                id="pf-phone"
                type="tel"
                required
                placeholder="024 412 8830"
                value={phone}
                onChange={(e) => setPhone(formatGhanaPhone(e.target.value))}
                className={inputBaseClasses}
              />
            </FormField>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="pf-wa" className="text-[13px] font-semibold text-[#1B2A4E]">
                  WhatsApp
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#2B4373]">
                  <input
                    type="checkbox"
                    checked={whatsappSame}
                    onChange={(e) => setWhatsappSame(e.target.checked)}
                    className="gf-checkbox h-4 w-4"
                  />
                  Same as phone
                </label>
              </div>
              <input
                id="pf-wa"
                type="tel"
                disabled={whatsappSame}
                value={whatsappSame ? phone : whatsapp}
                onChange={(e) => setWhatsapp(formatGhanaPhone(e.target.value))}
                placeholder="024 000 0000"
                className={inputBaseClasses}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="pf-email" label="Email">
              <input
                id="pf-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gracefields.org"
                className={inputBaseClasses}
              />
            </FormField>

            <FormField id="pf-pref-c" label="Preferred method">
              <select
                id="pf-pref-c"
                value={preferredContact}
                onChange={(e) =>
                  setPreferredContact(e.target.value as typeof preferredContact)
                }
                className={inputBaseClasses}
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="Call">Call</option>
                <option value="SMS">SMS</option>
                <option value="Email">Email</option>
              </select>
            </FormField>
          </div>

          <div className="rounded-[16px] bg-[#F4F6FA] p-4">
            <p className="mb-3 flex items-center gap-1.5 text-[13px] font-bold text-[#1B2A4E]">
              <span>Contact consent</span>
              <InfoTooltip text="Consent is required before sending SMS or WhatsApp messages." />
            </p>
            <div className="flex flex-wrap gap-5">
              {[
                { label: 'SMS', checked: consentSms, set: setConsentSms },
                { label: 'WhatsApp', checked: consentWhatsapp, set: setConsentWhatsapp },
                { label: 'Call', checked: consentCall, set: setConsentCall },
              ].map((t) => (
                <label
                  key={t.label}
                  className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]"
                >
                  <input
                    type="checkbox"
                    checked={t.checked}
                    onChange={(e) => t.set(e.target.checked)}
                    className="gf-checkbox"
                  />
                  {t.label}
                </label>
              ))}
            </div>
            <ConsentNote className="mt-3" />
          </div>
        </div>
      );
    }

    if (idx === 2) {
      return (
        <div className="space-y-5">
          <div className="flex items-center gap-2 rounded-[14px] bg-[#F0A23B]/14 px-4 py-3 text-[12.5px] font-semibold text-[#945B12]">
            <Lock className="h-4 w-4 shrink-0" />
            <span>Confidential group · Visible only to permitted roles</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="pf-addr" label="Address">
              <input
                id="pf-addr"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Plot 18, Ridge Avenue"
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-loc" label="Locality">
              <select
                id="pf-loc"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className={inputBaseClasses}
              >
                {localityOptions.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="pf-gp" label="GhanaPost GPS">
              <input
                id="pf-gp"
                type="text"
                value={ghanaPostAddress}
                onChange={(e) => setGhanaPostAddress(e.target.value.toUpperCase())}
                placeholder="AK-048-1120"
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-pin" label="GPS pin">
              <div className="flex gap-2">
                <input
                  id="pf-pin"
                  type="text"
                  value={gpsPin}
                  onChange={(e) => setGpsPin(e.target.value)}
                  placeholder="6.6782, -1.6224"
                  className={inputBaseClasses}
                />
                <button
                  type="button"
                  onClick={() => setGpsPin('6.6782, -1.6224')}
                  title="Pin Ahodwo Kumasi"
                  className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E] hover:bg-[#A6CE39]"
                >
                  <MapPin className="h-4 w-4" />
                </button>
              </div>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="pf-hse" label="House number">
              <input
                id="pf-hse"
                type="text"
                value={houseNumber}
                onChange={(e) => setHouseNumber(e.target.value)}
                placeholder="Hse 14"
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-land" label="Landmark">
              <input
                id="pf-land"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Near Melcom"
                className={inputBaseClasses}
              />
            </FormField>
          </div>
        </div>
      );
    }

    if (idx === 3) {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="pf-branch" label="Home branch" required>
              <select
                id="pf-branch"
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
            <FormField id="pf-mstat" label="Membership status" required>
              <select
                id="pf-mstat"
                value={membershipStatus}
                onChange={(e) => setMembershipStatus(e.target.value as MembershipStatus)}
                className={inputBaseClasses}
              >
                {MEMBERSHIP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {membershipStatus === 'Member' && (
            <div className="grid grid-cols-1 gap-4 rounded-[16px] bg-[#F1F8E0]/80 p-4 sm:grid-cols-2">
              <FormField id="pf-mdate" label="Membership date">
                <input
                  id="pf-mdate"
                  type="date"
                  value={membershipDateIso}
                  onChange={(e) => setMembershipDateIso(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>
              <div>
                <p className="mb-1.5 text-[13px] font-semibold text-[#1B2A4E]">
                  Member number preview
                </p>
                <div className="flex min-h-[46px] items-center rounded-[14px] bg-white px-4 text-[14px] font-bold tabular-nums text-[#1B2A4E]">
                  {membershipPreviewNo}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="pf-hc" label="Homecell">
              <select
                id="pf-hc"
                value={homecell}
                onChange={(e) => setHomecell(e.target.value)}
                className={inputBaseClasses}
              >
                {HOMECELLS.filter((h) => h !== 'All homecells').map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="pf-prev" label="Previous church">
              <input
                id="pf-prev"
                type="text"
                value={previousChurch}
                onChange={(e) => setPreviousChurch(e.target.value)}
                placeholder="Optional"
                className={inputBaseClasses}
              />
            </FormField>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-semibold text-[#1B2A4E]">Departments</p>
            <div className="flex flex-wrap gap-2">
              {DEPARTMENTS.filter((d) => d !== 'All departments' && d !== 'Unassigned').map(
                (dept) => {
                  const active = departments.includes(dept);
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => toggleDept(dept)}
                      className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#1B2A4E] text-[#A6CE39]'
                          : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                      }`}
                    >
                      {dept}
                    </button>
                  );
                },
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="pf-bap" label="Baptism status">
              <select
                id="pf-bap"
                value={baptismStatus}
                onChange={(e) => setBaptismStatus(e.target.value as BaptismStatus)}
                className={inputBaseClasses}
              >
                <option value="Unknown">Unknown</option>
                <option value="Baptised">Baptised</option>
                <option value="Not baptised">Not baptised</option>
              </select>
            </FormField>
            <FormField id="pf-bap-d" label="Baptism date">
              <input
                id="pf-bap-d"
                type="date"
                value={baptismDateIso}
                onChange={(e) => setBaptismDateIso(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-bap-p" label="Place">
              <input
                id="pf-bap-p"
                type="text"
                value={baptismPlace}
                onChange={(e) => setBaptismPlace(e.target.value)}
                placeholder="Ahodwo Sanctuary"
                className={inputBaseClasses}
              />
            </FormField>
          </div>
        </div>
      );
    }

    if (idx === 4) {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="pf-mar" label="Marital status">
              <select
                id="pf-mar"
                value={maritalStatus}
                onChange={(e) =>
                  setMaritalStatus(e.target.value as PersonRecord['maritalStatus'])
                }
                className={inputBaseClasses}
              >
                {maritalOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="pf-ann" label="Anniversary">
              <input
                id="pf-ann"
                type="date"
                value={anniversaryIso}
                onChange={(e) => setAnniversaryIso(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-emp" label="Employment">
              <select
                id="pf-emp"
                value={employmentStatus}
                onChange={(e) => setEmploymentStatus(e.target.value)}
                className={inputBaseClasses}
              >
                <option value="">Not given</option>
                {employmentOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="pf-occ" label="Occupation">
              <input
                id="pf-occ"
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="Teacher"
                className={inputBaseClasses}
              />
            </FormField>
            <FormField id="pf-edu" label="Education">
              <input
                id="pf-edu"
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder="Optional"
                className={inputBaseClasses}
              />
            </FormField>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-semibold text-[#1B2A4E]">Skills</p>
            <div className="flex flex-wrap gap-2">
              {SKILLS_OPTIONS.map((sk) => {
                const active = skills.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => toggleSkill(sk)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#1B2A4E] text-[#A6CE39]'
                        : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                    }`}
                  >
                    {sk}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[16px] bg-[#F4F6FA] p-4">
            <p className="mb-3 text-[13px] font-bold text-[#1B2A4E]">Emergency contact</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="pf-em-n" label="Name">
                <input
                  id="pf-em-n"
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>
              <FormField id="pf-em-r" label="Relation">
                <select
                  id="pf-em-r"
                  value={emergencyRelation}
                  onChange={(e) => setEmergencyRelation(e.target.value)}
                  className={inputBaseClasses}
                >
                  <option value="Spouse">Spouse</option>
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Guardian">Guardian</option>
                  <option value="Friend">Friend</option>
                </select>
              </FormField>
              <FormField id="pf-em-p" label="Phone">
                <input
                  id="pf-em-p"
                  type="tel"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(formatGhanaPhone(e.target.value))}
                  placeholder="024 000 0000"
                  className={inputBaseClasses}
                />
              </FormField>
            </div>
          </div>
        </div>
      );
    }

    // Step 5: Review
    const reviewGroups = [
      {
        label: 'Basics',
        stepIdx: 0,
        items: `${title ? `${title} ` : ''}${fullName || '—'} · ${gender} · ${ageBand} · ${categories.join(', ')}`,
      },
      {
        label: 'Contact',
        stepIdx: 1,
        items: `${phone || '—'} · ${email || 'No email'} · Consent: ${consentSms ? 'SMS ' : ''}${consentWhatsapp ? 'WA ' : ''}${consentCall ? 'Call' : ''}`,
      },
      {
        label: 'Address (confidential)',
        stepIdx: 2,
        items: `${address || '—'} · ${locality} · ${ghanaPostAddress || 'No GPS'}`,
      },
      {
        label: 'Church',
        stepIdx: 3,
        items: `${branchObj.name} · ${membershipStatus} · ${homecell} · ${membershipPreviewNo}`,
      },
      {
        label: 'More',
        stepIdx: 4,
        items: `${maritalStatus} · ${occupation || '—'} · Emergency: ${emergencyName || '—'}`,
      },
    ];

    return (
      <div className="space-y-4">
        {reviewGroups.map((g) => (
          <div
            key={g.label}
            className="flex flex-col justify-between gap-2 rounded-[16px] bg-[#F4F6FA] p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#8A919A]">{g.label}</p>
              <p className="mt-0.5 text-[14px] font-semibold text-[#1B2A4E]">{g.items}</p>
            </div>
            <button
              type="button"
              onClick={() => setStep(g.stepIdx)}
              className="self-start rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#2B4373] hover:bg-[#E8ECF5] sm:self-center"
            >
              Edit
            </button>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(isEdit && existing ? `/people/${existing.id}` : '/people')}
            className="gf-soft-shadow flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#1B2A4E] hover:bg-[#E8ECF5]"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="text-[22px] font-bold text-[#1B2A4E]">
              {isEdit ? `Edit ${existing?.fullName ?? 'person'}` : 'Add person'}
            </h2>
            <p className="text-xs font-medium text-[#8A919A]">
              One person, one record · live duplicate detection active
            </p>
          </div>
        </div>
      </div>

      {/* F2 Live Duplicate Warning Panel */}
      {duplicateMatches.length > 0 && (
        <section
          role="alert"
          className="gf-card border border-[#F0A23B]/40 bg-[#F0A23B]/[0.08] p-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#945B12]" />
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h3 className="text-[15px] font-bold text-[#78350F]">
                  Possible match found ({duplicateMatches.length})
                </h3>
                <p className="text-xs text-[#78350F]/85">
                  Choose Use existing, Merge, or Create anyway with a logged reason.
                </p>
              </div>

              <div className="space-y-2">
                {duplicateMatches.slice(0, 2).map((m) => (
                  <div
                    key={m.person.id}
                    className="flex flex-col justify-between gap-3 rounded-[14px] bg-white p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-bold text-[#1B2A4E]">
                          {m.person.fullName}
                        </span>
                        <StatusPill label={`${m.score}% match`} variant="warning" />
                        {m.reasons.map((r) => (
                          <span
                            key={r}
                            className="rounded-full bg-[#F2F4F8] px-2 py-0.5 text-[10.5px] font-semibold text-[#2B4373]"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                      <p className="mt-0.5 text-xs text-[#8A919A]">
                        {m.person.phone} · {m.person.branchName} · {m.person.membershipStatus}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/people/${m.person.id}`)}
                        className="rounded-full bg-[#E8ECF5] px-3.5 py-1.5 text-xs font-bold text-[#1B2A4E]"
                      >
                        Use existing
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/people/duplicates')}
                        className="rounded-full bg-[#1B2A4E] px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        Merge
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#78350F]">
                  <input
                    type="checkbox"
                    checked={createAnywayConfirmed}
                    onChange={(e) => setCreateAnywayConfirmed(e.target.checked)}
                    className="gf-checkbox h-4 w-4"
                  />
                  Create anyway (requires reason, logged to audit)
                </label>
                {createAnywayConfirmed && (
                  <input
                    type="text"
                    placeholder="Reason (e.g. Different person sharing family phone)"
                    value={createAnywayReason}
                    onChange={(e) => setCreateAnywayReason(e.target.value)}
                    className="gf-input min-h-[40px] bg-white py-2 text-[13px]"
                  />
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {showError && (
        <div className="rounded-[14px] bg-[#E5534B]/12 px-4 py-3 text-[13px] font-semibold text-[#A42E27]">
          {showError}
        </div>
      )}

      {/* Desktop: Side Stepper + Card */}
      <div className="hidden gap-6 lg:grid lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="gf-card sticky top-6 p-4">
            <ol className="space-y-1">
              {STEPS.map((s) => {
                const active = step === s.id;
                const done = step > s.id;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setStep(s.id)}
                      className={`flex w-full items-center gap-3 rounded-[14px] px-3.5 py-3 text-left text-[13.5px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#1B2A4E] text-white'
                          : 'text-[#363F48] hover:bg-[#F2F4F8]'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                          active
                            ? 'bg-[#A6CE39] text-[#1B2A4E]'
                            : done
                              ? 'bg-[#3BA776]/15 text-[#246E4C]'
                              : 'bg-[#F2F4F8] text-[#8A919A]'
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : s.id + 1}
                      </span>
                      <span>{s.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        <section className="gf-card p-7 lg:col-span-9">
          <h3 className="mb-5 text-[18px] font-bold text-[#1B2A4E]">
            {STEPS[step].label}
          </h3>
          {renderStepContent(step)}

          <div className="mt-8 flex items-center justify-between border-t border-[#F2F4F8] pt-5">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F2F4F8] px-5 text-[13px] font-semibold text-[#1B2A4E] disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B2A4E] px-6 text-[13px] font-bold text-white hover:bg-[#2B4373]"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={validateAndSubmit}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-7 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isEdit ? 'Save changes' : 'Save person'}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Mobile: Single-scroll collapsible sections */}
      <div className="space-y-4 lg:hidden">
        {STEPS.map((s) => {
          const open = mobileOpenStep === s.id;
          return (
            <section key={s.id} className="gf-card overflow-hidden">
              <button
                type="button"
                onClick={() => setMobileOpenStep(open ? -1 : s.id)}
                className="flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1B2A4E] text-xs font-bold tabular-nums text-[#A6CE39]">
                    {s.id + 1}
                  </span>
                  <span className="text-[15px] font-bold text-[#1B2A4E]">{s.label}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#8A919A] transition-transform ${open ? 'rotate-180' : ''}`}
                />
              </button>
              {open && <div className="border-t border-[#F2F4F8] p-5">{renderStepContent(s.id)}</div>}
            </section>
          );
        })}

        <button
          type="button"
          onClick={validateAndSubmit}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"
        >
          <CheckCircle2 className="h-4 w-4" />
          {isEdit ? 'Save changes' : 'Save person'}
        </button>
      </div>
    </div>
  );
}
