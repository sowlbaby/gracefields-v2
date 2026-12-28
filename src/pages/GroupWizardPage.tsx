import { ReactNode, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarCheck, Check, CheckCircle2, Globe, Layers, MapPin, Pencil, Plus, ShieldCheck, X } from 'lucide-react';
import { GroupCard } from '../components/groups/GroupCard';
import { GroupsHeroCard, heroGhostButtonClass } from '../components/groups/GroupsHeroCard';
import { GroupsMap } from '../components/groups/GroupsMap';
import { Candidate, HomecellClashAlert, MemberPicker, searchCandidates, useMemberCandidates } from '../components/groups/MemberPicker';
import { ACCENT_OPTIONS, GROUP_ICONS, themeOf, MemberAvatar, scheduleLabel } from '../components/groups/groupUi';
import { EmptyState } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useGroups } from '../context/GroupsContext';
import {
  BRANCH_OPTIONS,
  Frequency,
  Group,
  GroupType,
  LOCALITIES,
  LOCALITY_NAMES,
  LeaderRole,
  MEETING_DAYS,
  MeetingDay,
  initialsOf,
  upcomingMeetings,
} from '../data/groupsData';
import { useGroupTypesHere, useSettingValue } from '../settings/useProcessRules';

type StepId = 'basics' | 'schedule' | 'leaders' | 'members' | 'review';

const STEP_LABEL: Record<StepId, string> = {
  basics: 'Type and basics',
  schedule: 'Schedule and place',
  leaders: 'Leaders',
  members: 'Members',
  review: 'Review',
};

const TYPE_BLURB: Record<GroupType, string> = {
  Homecell: 'Neighbourhood fellowship. One per person.',
  Department: 'Serves at services, with a duty roster.',
  Ministry: 'Youth, women, men, outreach and more.',
  Prayer: 'Intercession and prayer meetings.',
  Committee: 'Finance, building and other boards.',
  Class: 'Foundation, baptism and other courses.',
  'Bible study': 'Study groups that meet through the week.',
};

interface LeaderPick {
  name: string;
  phone: string;
  start: string;
  homecellClash?: string;
}

interface Draft {
  type: GroupType;
  name: string;
  branch: string;
  description: string;
  accent?: string;
  icon?: string;
  day: MeetingDay;
  time: string;
  frequency: Frequency;
  online: boolean;
  locality: string;
  pin?: [number, number];
  onlineLink: string;
  capacity: number;
  leaders: Partial<Record<LeaderRole, LeaderPick>>;
  members: Candidate[];
}

const blankDraft = (type: string = 'Homecell'): Draft => ({
  type,
  name: '',
  branch: 'Ahodwo (Main)',
  description: '',
  day: 'Wed',
  time: '18:30',
  frequency: 'Weekly',
  online: false,
  locality: 'Ahodwo',
  onlineLink: '',
  capacity: 25,
  leaders: {},
  members: [],
});

const fromGroup = (g: Group): Draft => ({
  ...blankDraft(),
  type: g.type,
  name: g.name,
  branch: g.branch,
  description: g.description,
  accent: g.accent,
  icon: g.icon,
  day: g.day,
  time: g.time,
  frequency: g.frequency,
  online: !!g.onlineLink,
  locality: g.locality,
  pin: g.pin,
  onlineLink: g.onlineLink ?? '',
  capacity: g.capacity,
});

const monthYear = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

const field =
  'mt-1.5 h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 text-[13.5px] text-[#1B2A4E] outline-none focus:border-[#A6CE39] focus:bg-white';
const label = 'text-[12px] font-bold text-[#5C636B]';

export function GroupWizardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { groups, getGroup, createGroup, updateSettings } = useGroups();
  const { role, roleId } = useAuthRole();
  const editing = id ? getGroup(id) : undefined;
  const isEdit = !!id;
  // A new group starts on a type this branch uses; Homecell is left out where Homecells is off.
  const typesHere = useGroupTypesHere();

  const [draft, setDraft] = useState<Draft>(() => (editing ? fromGroup(editing) : blankDraft(typesHere.includes('Homecell') ? 'Homecell' : typesHere[0])));
  const [step, setStep] = useState<StepId>('basics');
  const [createdId, setCreatedId] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const steps: StepId[] = isEdit ? ['basics', 'schedule', 'review'] : ['basics', 'schedule', 'leaders', 'members', 'review'];
  const index = steps.indexOf(step);
  const leaderNames = Object.values(draft.leaders).map((l) => l!.name);

  const nameTaken = groups.some((g) => g.id !== id && g.status !== 'Closed' && g.name.trim().toLowerCase() === draft.name.trim().toLowerCase());
  const problems: Record<StepId, string | null> = {
    basics: draft.name.trim().length < 3 ? 'Give the group a name' : nameTaken ? 'Another group already has this name' : null,
    schedule: draft.online ? (/^https?:\/\/\S+\.\S+/.test(draft.onlineLink) ? null : 'Add the online meeting link') : draft.locality ? null : 'Pick a locality',
    leaders: draft.leaders.Leader ? null : 'Pick a group leader',
    members: null,
    review: null,
  };
  const firstProblem = steps.slice(0, index + 1).find((s) => problems[s]);

  if (roleId === 'member') {
    return (
      <div className="space-y-6 pb-10">
        <GroupsHeroCard title="New group" subtitle="Groups are set up by leaders and admins" hideStandardActions />
        <EmptyState icon={<Layers className="h-6 w-6" />} title="You can't create groups" description="Ask your pastor or a church admin to set up the group." />
      </div>
    );
  }
  if (isEdit && !editing) {
    return (
      <div className="space-y-6 pb-10">
        <GroupsHeroCard title="Group not found" subtitle="It may have been removed or the link is wrong" hideStandardActions />
        <EmptyState icon={<Layers className="h-6 w-6" />} title="No such group" description="Go back to the groups list to find it." />
      </div>
    );
  }

  const preview: Group = {
    id: editing?.id ?? 'grp-preview',
    name: draft.name.trim() || 'New group',
    type: draft.type,
    branch: draft.branch,
    description: draft.description,
    accent: draft.accent,
    icon: draft.icon,
    day: draft.day,
    time: draft.time,
    frequency: draft.frequency,
    locality: draft.online ? 'Online' : draft.locality,
    onlineLink: draft.online ? draft.onlineLink || 'https://' : undefined,
    status: 'Active',
    capacity: draft.capacity,
    attendanceRequired: true,
    memberCount: editing?.memberCount ?? new Set([...leaderNames, ...draft.members.map((m) => m.name)]).size,
    avgAttendance: editing?.avgAttendance ?? 0,
    lastMeeting: editing?.lastMeeting ?? '—',
    newThisQuarter: 0,
    members:
      editing?.members ??
      [...leaderNames, ...draft.members.map((m) => m.name)].map((n, i) => ({
        id: `p${i}`,
        name: n,
        initials: initialsOf(n),
        phone: '',
        role: (Object.entries(draft.leaders).find(([, l]) => l!.name === n)?.[0] as LeaderRole) ?? 'Member',
        joined: '',
        attendance: 0,
        lastAttended: '',
      })),
    leaders:
      editing?.leaders ??
      Object.entries(draft.leaders).map(([r, l], i) => ({ id: `l${i}`, role: r as LeaderRole, memberId: `p${i}`, name: l!.name, initials: initialsOf(l!.name), start: '' })),
    meetings: [],
    requests: [],
    roster: [],
    history: [],
  };

  const submit = () => {
    const base = {
      name: draft.name.trim(),
      type: draft.type,
      branch: draft.branch,
      description: draft.description.trim(),
      accent: draft.accent,
      icon: draft.icon,
      day: draft.day,
      time: draft.time,
      frequency: draft.frequency,
      locality: draft.online ? 'Online' : draft.locality,
      pin: draft.online ? undefined : draft.pin,
      onlineLink: draft.online ? draft.onlineLink.trim() : undefined,
      capacity: draft.capacity,
    };
    if (editing) {
      updateSettings(editing.id, base, role.personaName);
      navigate(`/groups/${editing.id}`);
      return;
    }
    const newId = createGroup(
      {
        ...base,
        leaders: Object.keys(draft.leaders).filter((r) => draft.leaders[r]).map((r) => ({ role: r, ...draft.leaders[r]!, start: monthYear(draft.leaders[r]!.start) })),
        members: draft.members.map((m) => ({ name: m.name, phone: m.phone })),
      },
      role.personaName,
    );
    setCreatedId(newId);
  };

  /* ------------------------------ success ------------------------------ */
  const created = createdId ? getGroup(createdId) : undefined;
  if (created) {
    const next = upcomingMeetings(created, 1)[0];
    const current = created.leaders.filter((l) => !l.end);
    return (
      <div className="space-y-6 pb-10">
        <GroupsHeroCard title="Group created" subtitle={`${created.name} · ${created.branch}`} hideStandardActions />
        <section className="gf-card gf-feed-in mx-auto max-w-2xl overflow-hidden p-0">
          <div className="flex flex-col items-center gap-3 px-6 pt-8 pb-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#A6CE39]/25 text-[#3F5D0A]">
              <CheckCircle2 className="h-8 w-8" />
            </span>
            <h2 className="text-[22px] font-extrabold text-[#1B2A4E]">{created.name} is ready</h2>
            <p className="text-[13.5px] text-[#5C636B]">
              {created.type} · {scheduleLabel(created)} · {created.onlineLink ? 'Online' : created.locality}
            </p>
          </div>
          <ul className="space-y-2.5 border-t border-[#EEF1F6] px-6 py-5 text-[13px]">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3BA776]" />
              <span>
                <strong className="text-[#1B2A4E]">Leader access granted</strong> to {current.map((l) => `${l.name} (${l.role})`).join(', ')}.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3BA776]" />
              <span>
                <strong className="text-[#1B2A4E]">{created.memberCount} members</strong> added, with today as their join date.
              </span>
            </li>
            {next && (
              <li className="flex items-start gap-3">
                <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3BA776]" />
                <span>
                  <strong className="text-[#1B2A4E]">First meeting scheduled</strong> for {next.label} at {created.time}. It now shows on the leader's home.
                </span>
              </li>
            )}
          </ul>
          <div className="flex flex-col gap-2 border-t border-[#EEF1F6] bg-[#F7F8FB] px-6 py-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setCreatedId(null);
                setDraft(blankDraft(typesHere.includes('Homecell') ? 'Homecell' : typesHere[0]));
                setStep('basics');
              }}
              className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]"
            >
              Create another
            </button>
            <button
              type="button"
              onClick={() => navigate(`/groups/${created.id}`)}
              className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]"
            >
              View group
            </button>
            <button
              type="button"
              onClick={() => navigate(`/groups/${created.id}?tab=attendance&take=1`)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              <CalendarCheck className="h-4 w-4" />
              Take first attendance
            </button>
          </div>
        </section>
      </div>
    );
  }

  /* ------------------------------ wizard ------------------------------ */
  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard
        title={isEdit ? `Edit ${editing!.name}` : 'New group'}
        subtitle={`Step ${index + 1} of ${steps.length} · ${STEP_LABEL[step]}`}
        hideStandardActions
        extraActions={
          <button type="button" onClick={() => navigate(isEdit ? `/groups/${id}` : '/groups')} className={heroGhostButtonClass}>
            <X className="h-4 w-4" />
            Cancel
          </button>
        }
      />

      {/* Stepper */}
      <ol className="flex flex-wrap gap-1 rounded-[26px] bg-white p-1.5 ring-1 ring-[#E6EAF2]" aria-label={`Wizard steps, step ${index + 1} of ${steps.length}`}>
        {steps.map((s, i) => {
          const done = i < index;
          const reachable = i <= index || !steps.slice(0, i).some((p) => problems[p]);
          return (
            <li key={s} className="shrink-0">
              <button
                type="button"
                aria-current={s === step ? 'step' : undefined}
                disabled={!reachable}
                onClick={() => setStep(s)}
                className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full px-2 text-[13px] sm:px-4 font-bold transition-colors disabled:opacity-40 ${
                  s === step ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:bg-[#F2F4F8]'
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                    done ? 'bg-[#A6CE39] text-[#1B2A4E]' : s === step ? 'bg-white/20' : 'bg-[#F2F4F8]'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className={s === step ? '' : 'sr-only sm:not-sr-only'}>{STEP_LABEL[s]}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="gf-card p-5 sm:p-6 xl:col-span-8">
          {step === 'basics' && <BasicsStep draft={draft} set={set} setDraft={setDraft} nameTaken={nameTaken} />}
          {step === 'schedule' && <ScheduleStep draft={draft} set={set} />}
          {step === 'leaders' && <LeadersStep draft={draft} set={set} />}
          {step === 'members' && <MembersStep draft={draft} set={set} leaderNames={leaderNames} />}
          {step === 'review' && <ReviewStep draft={draft} isEdit={isEdit} onEdit={setStep} />}

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#EEF1F6] pt-5">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setStep(steps[index - 1])}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            )}
            {firstProblem && <span className="text-[12.5px] font-semibold text-[#A42E27]">{problems[firstProblem]}</span>}
            <span className="flex-1" />
            {step === 'review' ? (
              <button
                type="button"
                disabled={!!steps.find((s) => problems[s])}
                onClick={submit}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40"
              >
                {isEdit ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {isEdit ? 'Save changes' : 'Create group'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!!problems[step]}
                onClick={() => setStep(steps[index + 1])}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B2A4E] px-6 text-[13.5px] font-bold text-white hover:bg-[#2B4373] disabled:opacity-40"
              >
                {step === 'members' && draft.members.length === 0 ? 'Skip for now' : 'Next'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>

        <aside className="space-y-3 xl:col-span-4">
          <p className="px-1 text-[12px] font-bold tracking-wide text-[#8A919A] uppercase">Card preview</p>
          <div className="pointer-events-none max-w-sm" aria-hidden="true">
            <GroupCard group={preview} onOpen={() => {}} />
          </div>
          {isEdit && (
            <p className="rounded-[14px] bg-[#F2F4F8] p-4 text-[12.5px] text-[#5C636B]">
              Leaders and members are changed on the group's Leaders and Members tabs, so appointment and join dates stay in the history.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ============================== Steps ============================== */

type SetFn = <K extends keyof Draft>(k: K, v: Draft[K]) => void;

function BasicsStep({ draft, set, setDraft, nameTaken }: { draft: Draft; set: SetFn; setDraft: (fn: (d: Draft) => Draft) => void; nameTaken: boolean }) {
  const groupTypes = useGroupTypesHere();
  const theme = themeOf(draft.type);
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-[15px] font-bold text-[#1B2A4E]">What kind of group?</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Group type">
          {(groupTypes.includes(draft.type) ? groupTypes : [...groupTypes, draft.type]).map((t) => {
            const th = themeOf(t);
            const Icon = th.icon;
            const on = draft.type === t;
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={on}
                // A new type brings its own colour and icon unless the user picks again.
                onClick={() => setDraft((d) => ({ ...d, type: t, accent: undefined, icon: undefined }))}
                className={`flex items-start gap-3 rounded-[16px] border-2 p-3.5 text-left transition-colors ${
                  on ? 'border-[#1B2A4E] bg-[#F7F8FB]' : 'border-[#E6EAF2] hover:border-[#C3CCD9]'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]" style={{ backgroundColor: th.cover }}>
                  <Icon className={`h-5 w-5 ${th.onCover}`} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-bold text-[#1B2A4E]">{t}</span>
                  <span className="block text-[11.5px] leading-snug text-[#5C636B]">{TYPE_BLURB[t]}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={label}>Name</span>
          <input
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder={draft.type === 'Homecell' ? 'e.g. Ahodwo Homecell B' : draft.type === 'Class' ? 'e.g. New Members Class Jan 2027' : 'e.g. Choir'}
            aria-invalid={nameTaken}
            className={`${field} ${nameTaken ? 'border-[#E5534B]' : ''}`}
          />
        </label>
        <label>
          <span className={label}>Branch</span>
          <select value={draft.branch} onChange={(e) => set('branch', e.target.value)} className={field}>
            {BRANCH_OPTIONS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <label>
          <span className={label}>Capacity</span>
          <input type="number" min={1} value={draft.capacity} onChange={(e) => set('capacity', Math.max(1, Number(e.target.value) || 1))} className={field} />
        </label>
        <label className="sm:col-span-2">
          <span className={label}>Short description</span>
          <textarea
            value={draft.description}
            onChange={(e) => set('description', e.target.value)}
            rows={2}
            placeholder="Who it's for and what happens at meetings"
            className="mt-1.5 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 py-3 text-[13.5px] text-[#1B2A4E] outline-none focus:border-[#A6CE39] focus:bg-white"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <fieldset>
          <legend className={label}>Colour</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[undefined, ...ACCENT_OPTIONS.filter((c) => c !== theme.cover)].map((c) => {
              const on = draft.accent === c;
              return (
                <button
                  key={c ?? 'default'}
                  type="button"
                  aria-label={c ? `Colour ${c}` : `Default ${draft.type} colour`}
                  aria-pressed={on}
                  onClick={() => set('accent', c)}
                  className={`relative h-10 w-10 rounded-full ring-offset-2 transition-shadow ${on ? 'ring-2 ring-[#1B2A4E]' : 'ring-1 ring-[#DDE0E6]'}`}
                  style={{ backgroundColor: c ?? theme.cover }}
                >
                  {!c && <span className="absolute -top-1.5 -right-1.5 rounded-full bg-white px-1 text-[9px] font-extrabold text-[#1B2A4E] shadow">TYPE</span>}
                  {on && <Check className={`absolute inset-0 m-auto h-4 w-4 ${(c ?? theme.cover) === '#A6CE39' ? 'text-[#1B2A4E]' : 'text-white'}`} strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className={label}>Icon</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[undefined, ...Object.keys(GROUP_ICONS)].map((k) => {
              const Icon = k ? GROUP_ICONS[k] : theme.icon;
              const on = draft.icon === k;
              return (
                <button
                  key={k ?? 'default'}
                  type="button"
                  aria-label={k ? `Icon ${k}` : 'Default icon'}
                  aria-pressed={on}
                  onClick={() => set('icon', k)}
                  className={`flex h-10 w-10 items-center justify-center rounded-[12px] transition-colors ${
                    on ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#2B4373] hover:bg-[#E6EAF2]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
    </div>
  );
}

function ScheduleStep({ draft, set }: { draft: Draft; set: SetFn }) {
  const pin = draft.pin ?? LOCALITIES[draft.locality]?.coords;
  const pins = useMemo(
    () => (pin ? [{ id: 'here', coords: pin, badge: '•', label: draft.name.trim() || 'Meeting place', tone: 'navy' as const }] : []),
    [pin, draft.name],
  );
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-[15px] font-bold text-[#1B2A4E]">When does it meet?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Meeting day">
          {MEETING_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={draft.day === d}
              onClick={() => set('day', d)}
              className={`min-h-[44px] min-w-[56px] rounded-[12px] px-3 text-[13px] font-bold transition-colors ${
                draft.day === d ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#5C636B] hover:bg-[#E6EAF2]'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label>
            <span className={label}>Time</span>
            <input type="time" value={draft.time} onChange={(e) => set('time', e.target.value)} className={field} />
          </label>
          <div>
            <span className={label}>Frequency</span>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-[12px] bg-[#F2F4F8] p-1" role="radiogroup" aria-label="Frequency">
              {(['Weekly', 'Fortnightly', 'Monthly'] as Frequency[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={draft.frequency === f}
                  onClick={() => set('frequency', f)}
                  className={`min-h-[36px] rounded-[10px] text-[12.5px] font-bold ${draft.frequency === f ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-[15px] font-bold text-[#1B2A4E]">Where?</legend>
        <div className="mb-4 inline-grid grid-cols-2 gap-1 rounded-full bg-[#F2F4F8] p-1" role="radiogroup" aria-label="Meeting place">
          {[
            { on: false, label: 'In person', icon: MapPin },
            { on: true, label: 'Online', icon: Globe },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={draft.online === o.on}
              onClick={() => set('online', o.on)}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold ${
                draft.online === o.on ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'
              }`}
            >
              <o.icon className="h-4 w-4" />
              {o.label}
            </button>
          ))}
        </div>
        {draft.online ? (
          <label className="block">
            <span className={label}>Online meeting link</span>
            <input value={draft.onlineLink} onChange={(e) => set('onlineLink', e.target.value)} placeholder="https://meet.google.com/…" inputMode="url" className={field} />
          </label>
        ) : (
          <div className="space-y-3">
            <label className="block max-w-sm">
              <span className={label}>Locality</span>
              <select
                value={draft.locality}
                onChange={(e) => {
                  set('locality', e.target.value);
                  set('pin', undefined);
                }}
                className={field}
              >
                {LOCALITY_NAMES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <div className="overflow-hidden rounded-[16px] ring-1 ring-[#E6EAF2]">
              <GroupsMap pins={pins} onMapClick={(c) => set('pin', c)} fitKey={draft.locality} className="h-[280px] sm:h-[320px]" />
            </div>
            <p className="text-[12px] text-[#5C636B]">
              <MapPin className="mr-1 inline h-3.5 w-3.5 text-[#2B4373]" />
              {draft.pin ? `Pin dropped at ${draft.pin[0]}, ${draft.pin[1]}.` : `Pinned at the centre of ${draft.locality}.`} Tap the map to move it to the exact house or venue.
            </p>
          </div>
        )}
      </fieldset>
    </div>
  );
}

function LeadersStep({ draft, set }: { draft: Draft; set: SetFn }) {
  const leaderRoles = useSettingValue<string[]>('groups.leaderRoles');
  const taken = Object.values(draft.leaders).map((l) => l!.name);
  const candidates = useMemberCandidates(draft.type, { groupName: draft.name, excludeNames: taken });
  const [searching, setSearching] = useState<LeaderRole | null>('Leader');
  const [query, setQuery] = useState('');
  const results = searchCandidates(candidates, query, 6);

  const pick = (r: LeaderRole, c: Candidate) => {
    set('leaders', { ...draft.leaders, [r]: { name: c.name, phone: c.phone, start: draft.leaders[r]?.start ?? '2027-01-01', homecellClash: c.homecellClash } });
    setSearching(null);
    setQuery('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-[15px] font-bold text-[#1B2A4E]">Who leads it?</h3>
        <p className="mt-0.5 text-[12.5px] text-[#5C636B]">Only the leader is required. Everyone appointed here gets leader access for this group automatically.</p>
      </div>
      <ul className="space-y-3">
        {leaderRoles.map((r) => {
          const l = draft.leaders[r];
          return (
            <li key={r} className="rounded-[16px] border border-[#E6EAF2] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-24 text-[13px] font-bold text-[#1B2A4E]">
                  {r}
                  {r === 'Leader' && <span className="text-[#A42E27]"> *</span>}
                </span>
                {l ? (
                  <>
                    <MemberAvatar name={l.name} initials={initialsOf(l.name)} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{l.name}</span>
                      <span className="block text-[11.5px] text-[#5C636B]">{l.phone}</span>
                    </span>
                    <label className="flex items-center gap-2 text-[12px] font-semibold text-[#5C636B]">
                      From
                      <input
                        type="date"
                        value={l.start}
                        onChange={(e) => set('leaders', { ...draft.leaders, [r]: { ...l, start: e.target.value } })}
                        aria-label={`${r} start date`}
                        className="h-10 rounded-[10px] border border-[#DDE0E6] bg-white px-2 text-[13px] outline-none focus:border-[#A6CE39]"
                      />
                    </label>
                    <button
                      type="button"
                      aria-label={`Remove ${r}`}
                      onClick={() => {
                        const next = { ...draft.leaders };
                        delete next[r];
                        set('leaders', next);
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[#8A919A] hover:bg-[#F2F4F8] hover:text-[#A42E27]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  searching !== r && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearching(r);
                        setQuery('');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-dashed border-[#C3CCD9] px-4 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F7F8FB]"
                    >
                      <Plus className="h-4 w-4" />
                      Pick {r.toLowerCase()}
                    </button>
                  )
                )}
              </div>
              {!l && searching === r && (
                <div className="mt-3 space-y-1.5">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoFocus
                    placeholder="Search by name or phone"
                    aria-label={`Search for ${r}`}
                    className="h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 text-[13.5px] outline-none focus:border-[#A6CE39] focus:bg-white"
                  />
                  {results.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => pick(r, c)}
                      className="flex w-full items-center gap-3 rounded-[12px] p-2 text-left hover:bg-[#F7F8FB]"
                    >
                      <MemberAvatar name={c.name} initials={initialsOf(c.name)} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-[#1B2A4E]">{c.name}</span>
                        <span className="block truncate text-[11.5px] text-[#5C636B]">{c.detail}</span>
                      </span>
                      {c.homecellClash && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F0A23B]/15 px-2 py-0.5 text-[10.5px] font-bold text-[#945B12]">
                          <AlertTriangle className="h-3 w-3" />
                          In {c.homecellClash}
                        </span>
                      )}
                    </button>
                  ))}
                  {query.trim().length >= 2 && results.length === 0 && <p className="py-2 text-[12.5px] text-[#8A919A]">No one found.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <HomecellClashAlert people={Object.values(draft.leaders).map((l) => l!)} />
    </div>
  );
}

function MembersStep({ draft, set, leaderNames }: { draft: Draft; set: SetFn; leaderNames: string[] }) {
  const candidates = useMemberCandidates(draft.type, { groupName: draft.name, excludeNames: leaderNames });
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[15px] font-bold text-[#1B2A4E]">Add members</h3>
        <p className="mt-0.5 text-[12.5px] text-[#5C636B]">
          Leaders are already in the group. You can add more people later from the group's Members tab.
          {draft.type === 'Homecell' && ' People already in another Homecell are flagged.'}
        </p>
      </div>
      <MemberPicker candidates={candidates} picked={draft.members} onChange={(m) => set('members', m)} allowImport />
    </div>
  );
}

function ReviewStep({ draft, isEdit, onEdit }: { draft: Draft; isEdit: boolean; onEdit: (s: StepId) => void }) {
  const leaders = Object.keys(draft.leaders).filter((r) => draft.leaders[r]);
  const total = new Set([...leaders.map((r) => draft.leaders[r]!.name), ...draft.members.map((m) => m.name)]).size;
  const Section = ({ step, title, children }: { step: StepId; title: string; children: ReactNode }) => (
    <div className="rounded-[16px] bg-[#F7F8FB] p-4">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-[13.5px] font-bold text-[#1B2A4E]">{title}</h4>
        <button type="button" onClick={() => onEdit(step)} className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2B4373]" aria-label={`Edit ${title}`}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </button>
      </div>
      <div className="text-[13px] text-[#363F48]">{children}</div>
    </div>
  );
  return (
    <div className="space-y-3">
      <h3 className="text-[15px] font-bold text-[#1B2A4E]">{isEdit ? 'Check your changes' : 'Review and create'}</h3>
      <Section step="basics" title="Type and basics">
        <p>
          <strong>{draft.name}</strong> · {draft.type} · {draft.branch}
        </p>
        {draft.description && <p className="mt-0.5 text-[#5C636B]">{draft.description}</p>}
        <p className="mt-0.5 text-[#5C636B]">Capacity {draft.capacity}</p>
      </Section>
      <Section step="schedule" title="Schedule and place">
        <p>{scheduleLabel(draft)}</p>
        <p className="mt-0.5 text-[#5C636B]">{draft.online ? draft.onlineLink : `${draft.locality}${draft.pin ? ' · exact pin set' : ''}`}</p>
      </Section>
      {!isEdit && (
        <>
          <Section step="leaders" title="Leaders">
            <ul className="space-y-1.5">
              {leaders.map((r) => (
                <li key={r} className="flex items-center gap-2">
                  <MemberAvatar name={draft.leaders[r]!.name} initials={initialsOf(draft.leaders[r]!.name)} size={26} />
                  <span>
                    <strong>{draft.leaders[r]!.name}</strong> · {r} from {monthYear(draft.leaders[r]!.start)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
          <Section step="members" title="Members">
            <p>
              {total} {total === 1 ? 'person' : 'people'} including leaders
            </p>
            {draft.members.length > 0 && <p className="mt-0.5 line-clamp-2 text-[#5C636B]">{draft.members.map((m) => m.name).join(', ')}</p>}
          </Section>
          <HomecellClashAlert people={[...leaders.map((r) => draft.leaders[r]!), ...draft.members]} />
        </>
      )}
    </div>
  );
}
