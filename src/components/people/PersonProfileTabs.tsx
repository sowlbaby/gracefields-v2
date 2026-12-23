import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  Briefcase,
  CheckCircle2,
  Church,
  Clock,
  Droplets,
  HeartPulse,
  Home,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { PersonRecord, TimelineEventType } from '../../data/peopleData';
import { PersonPermissions } from '../../config/personPermissions';
import { AssimPersonCard } from '../../data/assimilationData';
import { PersonJourneyView } from '../assimilation/PersonJourneyView';
import { InfoTooltip } from '../settings/SettingsPrimitives';
import { ProgressRing, StatusPill } from '../ui';
import {
  AVATAR_TONES,
  activityStatusVariant,
  formatGhs,
} from './personVisuals';

export type ProfileTab =
  | 'overview'
  | 'family'
  | 'groups'
  | 'attendance'
  | 'journey'
  | 'followups'
  | 'activity'
  | 'giving'
  | 'timeline'
  | 'notes';

interface PersonProfileTabsProps {
  activeTab: ProfileTab;
  person: PersonRecord;
  perms: PersonPermissions;
  onAddNote: (text: string) => void;
  onAddFamilyClick: () => void;
  onJourneyToast: (msg: string) => void;
}

const TIMELINE_TYPES: ('All' | TimelineEventType)[] = [
  'All',
  'Registered',
  'Visit',
  'Attendance',
  'Stage',
  'Group',
  'Transfer',
  'Follow up',
  'Status',
  'Note',
];

function RestrictedCard({ label, note }: { label: string; note: string }) {
  return (
    <div className="gf-card flex flex-col items-center justify-center p-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E]">
        <Lock className="h-5 w-5" />
      </span>
      <h3 className="mt-3 text-[15px] font-bold text-[#1B2A4E]">{label}</h3>
      <p className="mt-1 text-[12.5px] text-[#8A919A]">{note}</p>
    </div>
  );
}

function FieldTile({ label, value, mono = false }: { label: string; value?: string; mono?: boolean }) {
  return (
    <div className="rounded-[14px] bg-[#F4F6FA] px-4 py-3">
      <p className="text-[11.5px] font-semibold text-[#8A919A]">{label}</p>
      <p className={`mt-1 truncate text-[14px] font-semibold text-[#1B2A4E] ${mono ? 'tabular-nums' : ''}`}>
        {value && value.trim() ? value : '—'}
      </p>
    </div>
  );
}

function CardTitle({
  icon: Icon,
  title,
  tooltip,
  tileClass = 'bg-[#E8ECF5] text-[#1B2A4E]',
}: {
  icon: typeof Users;
  title: string;
  tooltip?: string;
  tileClass?: string;
}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${tileClass}`}>
        <Icon className="h-4 w-4" />
      </span>
      <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">{title}</h3>
      {tooltip && <InfoTooltip text={tooltip} />}
    </div>
  );
}

export function PersonProfileTabs({
  activeTab,
  person,
  perms,
  onAddNote,
  onAddFamilyClick,
  onJourneyToast,
}: PersonProfileTabsProps) {
  const navigate = useNavigate();
  const [timelineFilter, setTimelineFilter] = useState<'All' | TimelineEventType>('All');
  const [noteText, setNoteText] = useState('');

  const isChild = person.categories.includes('Child');
  const isAssignedVisitor = Boolean(person.assignedOutreach);
  const canViewConfAddress =
    perms.canViewConfidentialAddress ||
    (Boolean(perms.confidentialOnlyAssigned) && isAssignedVisitor);

  const filteredTimeline = useMemo(() => {
    if (timelineFilter === 'All') return person.timeline;
    return person.timeline.filter((e) => e.type === timelineFilter);
  }, [person.timeline, timelineFilter]);

  const totalGiving = useMemo(
    () => person.givingHistory.reduce((sum, g) => sum + g.amountGhs, 0),
    [person.givingHistory],
  );

  // Child record protection
  if (isChild && !perms.canViewChildren && activeTab !== 'giving') {
    return (
      <RestrictedCard
        label="Restricted"
        note="Child records are visible only to Children's ministry, parents or guardians, and permitted leaders."
      />
    );
  }

  /* === 1. OVERVIEW === */
  if (activeTab === 'overview') {
    return (
      <div className="space-y-6">
        {/* Personal (max 6 fields) */}
        <section className="gf-card p-6">
          <CardTitle icon={Briefcase} title="Personal" tooltip="Core identity and life details." />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <FieldTile label="Gender" value={person.gender} />
            <FieldTile label="Date of birth" value={`${person.dob} (${person.age})`} mono />
            <FieldTile label="Marital status" value={person.maritalStatus} />
            <FieldTile label="Anniversary" value={person.weddingAnniversary} mono />
            <FieldTile label="Employment" value={person.employmentStatus} />
            <FieldTile label="Occupation" value={person.occupation} />
          </div>
          {person.skills.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-semibold text-[#8A919A]">Skills:</span>
              {person.skills.map((s) => (
                <StatusPill key={s} label={s} variant="info" />
              ))}
            </div>
          )}
        </section>

        {/* Contact (max 6 fields) — strictly hidden for Treasurer */}
        {perms.canViewContact ? (
          <section className="gf-card p-6">
            <CardTitle
              icon={Phone}
              title="Contact"
              tooltip="Respects SMS, WhatsApp, and call consent before messaging."
              tileClass="bg-[#F1F8E0] text-[#1B2A4E]"
            />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <FieldTile label="Phone" value={person.phone} mono />
              <FieldTile
                label="WhatsApp"
                value={person.whatsappSameAsPhone ? `${person.phone} (Same)` : person.whatsapp}
                mono
              />
              <FieldTile label="Email" value={person.email} />
              <FieldTile label="Preferred method" value={person.preferredContact} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <StatusPill label={`SMS: ${person.consentSms ? 'On' : 'Opted out'}`} variant={person.consentSms ? 'active' : 'neutral'} />
              <StatusPill label={`WhatsApp: ${person.consentWhatsapp ? 'On' : 'Opted out'}`} variant={person.consentWhatsapp ? 'active' : 'neutral'} />
              <StatusPill label={`Call: ${person.consentCall ? 'On' : 'Opted out'}`} variant={person.consentCall ? 'active' : 'neutral'} />
              <span className="text-xs text-[#8A919A]">Consent: {person.consentDate}</span>
            </div>
          </section>
        ) : (
          <RestrictedCard
            label="Contact restricted"
            note="Finance role displays name and giving details only."
          />
        )}

        {/* Confidential address group */}
        <section className="gf-card p-6">
          <CardTitle
            icon={Lock}
            title="Confidential address"
            tooltip="Address, locality, GhanaPost digital address, GPS pin, house number, and landmark."
            tileClass="bg-[#F0A23B]/15 text-[#945B12]"
          />
          {canViewConfAddress ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <FieldTile label="Address" value={person.address} />
              <FieldTile label="Locality" value={person.locality} />
              <FieldTile label="GhanaPost GPS" value={person.ghanaPostAddress} mono />
              <FieldTile label="GPS pin" value={person.gpsPin} mono />
              <FieldTile label="House number" value={person.houseNumber} />
              <FieldTile label="Landmark" value={person.landmark} />
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-[14px] bg-[#F4F6FA] px-4 py-4 text-[13px] font-medium text-[#8A919A]">
              <Lock className="h-4 w-4 shrink-0 text-[#5C636B]" />
              <span>Restricted · Visible only to permitted roles</span>
            </div>
          )}
        </section>

        {/* Church & Baptism (split, max 6 fields each) */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="gf-card p-6">
            <CardTitle icon={Church} title="Church" />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <FieldTile label="Home branch" value={person.branchName} />
              <FieldTile label="Member date" value={person.membershipDate ?? 'Not yet'} mono />
              <FieldTile label="Homecell" value={person.homecell} />
              <FieldTile label="Previous church" value={person.previousChurch} />
            </div>
          </section>

          <section className="gf-card p-6">
            <CardTitle
              icon={Droplets}
              title="Baptism"
              tileClass="bg-[#2BA69A]/14 text-[#1E756C]"
            />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <FieldTile label="Status" value={person.baptismStatus} />
              <FieldTile label="Date" value={person.baptismDate} mono />
              <div className="sm:col-span-2">
                <FieldTile label="Place" value={person.baptismPlace} />
              </div>
            </div>
          </section>
        </div>

        {/* Child Safety Card (only if Child) */}
        {isChild && (
          <section className="gf-card p-6">
            <CardTitle
              icon={ShieldAlert}
              title="Child safety"
              tooltip="Pickup authorised adults and medical flags. Children have no login."
              tileClass="bg-[#E5534B]/12 text-[#A42E27]"
            />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <FieldTile label="Class" value={person.childClass} />
              <FieldTile label="Medical flag" value={person.medicalFlag ?? 'None recorded'} />
              <div className="sm:col-span-2">
                <FieldTile
                  label="Authorised pickup"
                  value={person.pickupAuthorised?.join(', ') || 'Guardians only'}
                />
              </div>
            </div>
          </section>
        )}

        {/* Emergency Contact & System Audit */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="gf-card p-6">
            <CardTitle
              icon={HeartPulse}
              title="Emergency contact"
              tileClass="bg-[#E5534B]/12 text-[#A42E27]"
            />
            {perms.canViewContact ? (
              <div className="grid grid-cols-1 gap-3.5">
                <FieldTile label="Name" value={person.emergencyName} />
                <div className="grid grid-cols-2 gap-3.5">
                  <FieldTile label="Relation" value={person.emergencyRelation} />
                  <FieldTile label="Phone" value={person.emergencyPhone} mono />
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-[#8A919A]">Restricted</p>
            )}
          </section>

          <section className="gf-card p-6">
            <CardTitle
              icon={Shield}
              title="System record"
              tooltip="One person, one record with full audit trail."
            />
            <div className="grid grid-cols-2 gap-3.5">
              <FieldTile label="System ID" value={person.id} mono />
              <FieldTile label="Source" value={person.source} />
              <FieldTile label="Created by" value={person.createdBy} />
              <FieldTile label="Last updated" value={`${person.lastUpdatedBy} · ${person.lastUpdatedDate}`} />
            </div>
          </section>
        </div>
      </div>
    );
  }

  /* === 2. FAMILY === */
  if (activeTab === 'family') {
    return (
      <section className="gf-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#E8ECF5] text-[#1B2A4E]">
              <Home className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                {person.householdName || 'Household'}
              </h3>
              <p className="text-xs text-[#8A919A]">
                {person.family.length} linked {person.family.length === 1 ? 'member' : 'members'}
              </p>
            </div>
          </div>

          {perms.canEdit && (
            <button
              type="button"
              onClick={onAddFamilyClick}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 py-2 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              <Plus className="h-4 w-4" />
              Add family member
            </button>
          )}
        </div>

        {person.family.length === 0 ? (
          <div className="rounded-[16px] bg-[#F4F6FA] p-6 text-center text-[13px] text-[#8A919A]">
            No linked family members recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {person.family.map((fam) => {
              const inner = (
                <div className="flex items-center gap-3.5">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold ${AVATAR_TONES[fam.avatarTone]}`}
                  >
                    {fam.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold text-[#1B2A4E]">
                      {fam.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <StatusPill label={fam.relation} variant="info" />
                      {fam.isHead && <StatusPill label="Head" variant="accent" />}
                    </div>
                    <p className="mt-1 text-xs text-[#8A919A]">{fam.status}</p>
                  </div>
                </div>
              );

              return fam.personId ? (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => navigate(`/people/${fam.personId}`)}
                  className="rounded-[16px] bg-[#F4F6FA] p-4 text-left transition-colors hover:bg-[#E8ECF5]"
                >
                  {inner}
                </button>
              ) : (
                <div key={fam.id} className="rounded-[16px] bg-[#F4F6FA] p-4">
                  {inner}
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  /* === 3. GROUPS === */
  if (activeTab === 'groups') {
    return (
      <div className="space-y-6">
        {person.leadershipPositions.length > 0 && (
          <section className="gf-card p-6">
            <CardTitle
              icon={Award}
              title="Leadership positions"
              tileClass="bg-[#F1F8E0] text-[#1B2A4E]"
            />
            <div className="flex flex-wrap gap-3">
              {person.leadershipPositions.map((pos) => (
                <div
                  key={`${pos.title}-${pos.startDate}`}
                  className="rounded-[14px] bg-[#F4F6FA] px-4 py-3"
                >
                  <p className="text-[14px] font-bold text-[#1B2A4E]">{pos.title}</p>
                  <p className="text-xs text-[#8A919A]">Since {pos.startDate}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {person.groups.length === 0 ? (
            <div className="gf-card p-8 text-center text-[13px] text-[#8A919A] sm:col-span-2">
              Not assigned to a group or department yet.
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
                    {grp.role} · Joined {grp.joined}
                  </p>
                </div>
                <ProgressRing
                  value={grp.attendanceRate}
                  size={58}
                  strokeWidth={5}
                  progressColor={grp.attendanceRate >= 75 ? '#A6CE39' : '#F0A23B'}
                />
              </div>
            ))
          )}
        </section>
      </div>
    );
  }

  /* === 4. ATTENDANCE === */
  if (activeTab === 'attendance') {
    const attendedCount = person.last12Weeks.filter((w) => w.status === 'Present').length;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="gf-card flex items-center justify-between gap-4 p-6 md:col-span-5">
            <div>
              <p className="text-[12.5px] font-semibold text-[#8A919A]">
                Attendance rate
              </p>
              <p className="mt-1 text-[34px] font-bold leading-none tabular-nums text-[#1B2A4E]">
                {person.attendanceRate}%
              </p>
              <p className="mt-2 text-xs text-[#8A919A]">
                {attendedCount} of 12 weeks present
              </p>
            </div>
            <ProgressRing
              value={person.attendanceRate}
              size={76}
              strokeWidth={7}
              progressColor={
                person.attendanceRate >= 75
                  ? '#A6CE39'
                  : person.attendanceRate >= 50
                    ? '#F0A23B'
                    : '#E5534B'
              }
            />
          </div>

          <div className="gf-card p-6 md:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">
                  Last 12 weeks
                </h3>
                <InfoTooltip text="Green attended, amber excused, red missed." />
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-[#8A919A]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3BA776]" />
                  Present
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F0A23B]" />
                  Excused
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5534B]" />
                  Missed
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-6 gap-2.5 sm:grid-cols-12">
              {person.last12Weeks.map((wk) => {
                const bg =
                  wk.status === 'Present'
                    ? 'bg-[#3BA776]'
                    : wk.status === 'Excused'
                      ? 'bg-[#F0A23B]'
                      : 'bg-[#E5534B]/80';
                return (
                  <div
                    key={wk.weekLabel}
                    title={`${wk.date} · ${wk.status}`}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className={`h-7 w-7 rounded-full ${bg}`} />
                    <span className="text-[10px] font-semibold tabular-nums text-[#8A919A]">
                      {wk.date.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <section className="gf-card p-6">
          <h3 className="mb-4 text-[15.5px] font-bold text-[#1B2A4E]">
            By service
          </h3>
          {person.attendanceHistory.length === 0 ? (
            <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#8A919A]">
              No check-ins recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="text-[12.5px] font-semibold text-[#8A919A]">
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Service</th>
                    <th className="pb-3">Method</th>
                    <th className="pb-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {person.attendanceHistory.map((row, idx) => (
                    <tr
                      key={`${row.date}-${row.service}-${idx}`}
                      className="h-14 border-t border-[#F2F4F8]"
                    >
                      <td className="text-[13.5px] tabular-nums text-[#363F48]">
                        {row.date}
                      </td>
                      <td className="text-[13.5px] font-semibold text-[#1B2A4E]">
                        {row.service}
                      </td>
                      <td className="text-[13px] text-[#8A919A]">{row.method}</td>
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
      </div>
    );
  }

  /* === 5. JOURNEY === */
  if (activeTab === 'journey') {
    const journeyCard: AssimPersonCard = {
      id: person.id,
      name: person.fullName,
      initials: person.initials,
      branch: person.branchName,
      locality: person.locality,
      phone: person.phone,
      stage: person.membershipStatus === 'Member' ? 'member' : 'nmc',
      daysInStage: 14,
      assignedTo: person.assignedOutreach || 'Yaw Darko',
      assignedInitials: 'YD',
      cohort: 'Threshingfield Q1 2027',
      progressDone: person.pathway.filter((s) => s.done).length,
      progressTotal: Math.max(1, person.pathway.length),
      progressLabel: person.membershipNo || person.membershipStatus,
    };
    return (
      <PersonJourneyView
        person={journeyCard}
        compactHeader
        overrides={{
          homecell: person.homecell,
          membershipNo: person.membershipNo || 'Pending',
          department: person.department,
          joinedDate: person.joinedDate,
        }}
        onPrimaryAction={(p) => onJourneyToast(`Action logged for ${p.name}`)}
      />
    );
  }

  /* === 6. FOLLOW UPS === */
  if (activeTab === 'followups') {
    if (!perms.canViewFollowUps) {
      return (
        <RestrictedCard
          label="Follow ups restricted"
          note="Your role does not have access to follow up tasks."
        />
      );
    }

    return (
      <section className="gf-card p-6">
        <CardTitle
          icon={UserCheck}
          title="Follow ups"
          tooltip="Shared task queue across visitors, absentees, and new members."
        />
        {person.followUps.length === 0 ? (
          <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#8A919A]">
            No open or past follow up tasks.
          </p>
        ) : (
          <div className="space-y-3">
            {person.followUps.map((f, idx) => (
              <div
                key={f.id ?? idx}
                className="flex flex-col justify-between gap-3 rounded-[16px] bg-[#F4F6FA] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-bold text-[#1B2A4E]">
                      {f.outcome}
                    </p>
                    {f.dueLabel && (
                      <StatusPill
                        label={f.dueLabel}
                        variant={f.dueLabel.includes('Overdue') ? 'danger' : 'warning'}
                      />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#8A919A]">
                    {f.owner} · {f.date} {f.attempt ? `· Attempt ${f.attempt}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusPill label={f.channel} variant="info" />
                  {f.status && (
                    <StatusPill
                      label={f.status}
                      variant={
                        f.status === 'Closed'
                          ? 'active'
                          : f.status === 'Overdue'
                            ? 'danger'
                            : 'warning'
                      }
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  /* === 7. ACTIVITY === */
  if (activeTab === 'activity') {
    return (
      <section className="gf-card p-6">
        <CardTitle
          icon={Activity}
          title="Activity history"
          tooltip="Calculated nightly. Low activity never removes membership."
        />
        {person.activityHistory.length === 0 ? (
          <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#8A919A]">
            No activity status changes recorded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {person.activityHistory.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-[16px] bg-[#F4F6FA] p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill label={item.from} variant={activityStatusVariant(item.from)} />
                    <span className="text-xs font-bold text-[#8A919A]">→</span>
                    <StatusPill label={item.to} variant={activityStatusVariant(item.to)} />
                  </div>
                  <p className="mt-2 text-[14px] font-semibold text-[#1B2A4E]">
                    {item.reason}
                  </p>
                  {item.note && (
                    <p className="text-xs text-[#5C636B]">{item.note}</p>
                  )}
                  <p className="mt-1 text-xs text-[#8A919A]">
                    {item.date} {item.endDate ? `until ${item.endDate}` : ''} · {item.actor}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  /* === 8. GIVING (Strict Tithe Privacy!) === */
  if (activeTab === 'giving') {
    if (!perms.canViewGivingAmounts && !perms.canViewTitheFlag) {
      return (
        <RestrictedCard
          label="Giving restricted"
          note="Only Treasury views amounts. Permitted leaders see a tithe paid flag."
        />
      );
    }

    if (!perms.canViewGivingAmounts) {
      return (
        <section className="gf-card p-6">
          <CardTitle
            icon={Wallet}
            title="Giving"
            tooltip="Amounts are visible to Treasury only. Other permitted roles see Yes or No."
          />
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-[#F4F6FA] p-5">
            <div>
              <p className="text-[13px] font-semibold text-[#8A919A]">
                Tithe paid this period
              </p>
              <p className="mt-1 text-[22px] font-bold text-[#1B2A4E]">
                {person.tithePaidThisPeriod ? 'Yes' : 'No'}
              </p>
            </div>
            <StatusPill
              label={person.tithePaidThisPeriod ? 'Paid' : 'Not recorded'}
              variant={person.tithePaidThisPeriod ? 'active' : 'neutral'}
            />
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-[#8A919A]">
            <Lock className="h-3.5 w-3.5" />
            Amounts are restricted to the Treasury role.
          </p>
        </section>
      );
    }

    return (
      <section className="gf-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <CardTitle
            icon={Wallet}
            title="Giving summary"
            tooltip="Visible to Treasury only."
            tileClass="bg-[#F1F8E0] text-[#1B2A4E]"
          />
          <span className="rounded-full bg-[#F1F8E0] px-4 py-1.5 text-[14px] font-bold tabular-nums text-[#1B2A4E]">
            {formatGhs(totalGiving)}
          </span>
        </div>

        {person.givingHistory.length === 0 ? (
          <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#8A919A]">
            No contributions recorded.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="text-[12.5px] font-semibold text-[#8A919A]">
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Method</th>
                  <th className="pb-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {person.givingHistory.map((g, idx) => (
                  <tr
                    key={`${g.date}-${g.category}-${idx}`}
                    className="h-14 border-t border-[#F2F4F8]"
                  >
                    <td className="text-[13.5px] tabular-nums text-[#363F48]">{g.date}</td>
                    <td className="text-[13.5px] font-semibold text-[#1B2A4E]">{g.category}</td>
                    <td>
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
      </section>
    );
  }

  /* === 9. TIMELINE === */
  if (activeTab === 'timeline') {
    if (!perms.canViewTimeline) {
      return (
        <RestrictedCard
          label="Timeline restricted"
          note="Your role does not have access to activity timeline."
        />
      );
    }

    return (
      <section className="gf-card p-6">
        <CardTitle icon={Clock} title="Timeline" />
        <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 gf-no-scrollbar">
          {TIMELINE_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTimelineFilter(t)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                timelineFilter === t
                  ? 'bg-[#1B2A4E] text-white'
                  : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {filteredTimeline.length === 0 ? (
          <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#8A919A]">
            No events for this filter.
          </p>
        ) : (
          <ol className="space-y-3">
            {filteredTimeline.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-col justify-between gap-2 rounded-[14px] bg-[#F4F6FA] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill label={ev.type} variant="info" />
                    <span className="text-[14px] font-bold text-[#1B2A4E]">
                      {ev.title}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] text-[#363F48]">{ev.detail}</p>
                </div>
                <div className="shrink-0 text-left sm:text-right">
                  <p className="text-xs font-semibold tabular-nums text-[#1B2A4E]">
                    {ev.date}
                  </p>
                  <p className="text-[11.5px] text-[#8A919A]">{ev.actor}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  }

  /* === 10. NOTES === */
  if (!perms.canViewNotes) {
    return (
      <RestrictedCard
        label="Notes restricted"
        note="General notes are visible only to permitted administrative and outreach roles."
      />
    );
  }

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(noteText.trim());
    setNoteText('');
  };

  return (
    <section className="gf-card space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle
          icon={MessageSquare}
          title="General notes"
          tooltip="Pastoral notes live privately inside Pastoral care, never here."
        />
        <span className="text-xs font-medium text-[#8A919A]">
          Pastoral notes live in Pastoral care
        </span>
      </div>

      {perms.canAddNotes && (
        <form onSubmit={handleNoteSubmit} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add a general note..."
            className="gf-input flex-1"
          />
          <button
            type="submit"
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
          >
            <Send className="h-4 w-4" />
            Save note
          </button>
        </form>
      )}

      {person.notes.length === 0 ? (
        <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#8A919A]">
          No general notes yet.
        </p>
      ) : (
        <div className="space-y-3">
          {person.notes.map((n) => (
            <div key={n.id} className="rounded-[14px] bg-[#F4F6FA] p-4">
              <p className="text-[14px] text-[#1B2A4E]">{n.text}</p>
              <p className="mt-1.5 text-xs text-[#8A919A]">
                {n.author} · {n.date}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
