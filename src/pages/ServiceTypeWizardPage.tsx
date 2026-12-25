import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, Check, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { CategoryPill, MethodIcons, SERVICE_ICONS, ServicesHeroCard, TYPE_COLORS, TypeIcon, heroGhostButtonClass } from '../components/services/servicesUi';
import { inputClass, labelClass } from '../components/finance/financeForm';
import { Chip, StepRail, StepTitle, Stepper, Toggle } from '../components/services/wizardUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { TYPE_ROLES, useServices } from '../context/ServicesContext';
import {
  AUDIENCES,
  AttendanceMethod,
  Audience,
  BRANCHES,
  ROSTER_ROLES,
  Recurrence,
  SEGMENT_NAMES,
  SVC_TODAY,
  Scope,
  ServiceType,
  SessionTemplate,
  SessionType,
  SubType,
  addDays,
  fmtDay,
  fmtTime,
  fromMin,
  occurs,
  recurrenceLabel,
  toMin,
} from '../data/servicesData';
import { useSettingValue } from '../settings/useProcessRules';

type StepId = 'basics' | 'schedule' | 'location' | 'sessions' | 'order' | 'roster' | 'attendance' | 'review';
const STEPS: StepId[] = ['basics', 'schedule', 'location', 'sessions', 'order', 'roster', 'attendance', 'review'];
const STEP_LABEL: Record<StepId, string> = { basics: 'Basics', schedule: 'Schedule', location: 'Location', sessions: 'Sessions', order: 'Order of service', roster: 'Roster roles', attendance: 'Attendance', review: 'Review' };
const SUB_TYPES: SubType[] = ['Sunday', 'Midweek', 'Special', 'Prayer', 'Bible study', 'Homecell', 'Department', 'Camp/Convention'];
const SESSION_TYPES: SessionType[] = ['Main service', 'Bible study', 'Children church', 'Breakout', 'Workshop', 'Prayer', 'Meal', 'Other'];
const METHODS: AttendanceMethod[] = ['Usher desk', 'Self check in', 'Roll call', 'Headcount'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const NTH = [[1, 'First'], [2, 'Second'], [3, 'Third'], [4, 'Fourth'], [-1, 'Last']] as const;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A new service type starts with the church check in window from Settings > Attendance. */
const blank = (checkIn: ServiceType['checkIn']): ServiceType => ({
  id: '',
  name: '',
  category: 'Worship service',
  subType: 'Special',
  color: TYPE_COLORS[0],
  icon: 'Church',
  recurrence: { kind: 'weekly', days: [0] },
  start: '09:00',
  duration: 120,
  venue: 'Main Auditorium',
  branches: ['Ahodwo (Main)'],
  sessions: [{ name: 'Main Service', type: 'Main service', offset: 0, duration: 120, method: 'Self check in', audience: 'Everyone' }],
  methods: ['Self check in'],
  approval: true,
  status: 'Active',
  checkIn,
  countsAbsentee: true,
  order: [
    { name: 'Call to worship', minutes: 10, session: 0 },
    { name: 'Praise & worship', minutes: 25, session: 0 },
    { name: 'Sermon', minutes: 60, session: 0 },
    { name: 'Offering', minutes: 15, session: 0 },
    { name: 'Benediction', minutes: 10, session: 0 },
  ],
  rosterRoles: [['Preacher', 1], ['MC', 1], ['P&W leader', 1], ['Ushers', 2]],
});
const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function ServiceTypeWizardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { types, saveType } = useServices();
  const editing = id ? types.find((t) => t.id === id) : undefined;
  const isEdit = !!id;
  const checkInBefore = useSettingValue<number>('attendance.checkInBefore');
  const checkInAfter = useSettingValue<number>('attendance.checkInAfter');
  const [draft, setDraft] = useState<ServiceType>(() => (editing ? structuredCloneType(editing) : blank({ before: checkInBefore, after: checkInAfter })));
  const [step, setStep] = useState<StepId>('basics');
  const [generate, setGenerate] = useState(!isEdit);
  const [done, setDone] = useState<{ added: number } | null>(null);
  const set = <K extends keyof ServiceType>(k: K, v: ServiceType[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const nameTaken = types.some((t) => t.id !== draft.id && t.name.trim().toLowerCase() === draft.name.trim().toLowerCase());
  const problems = useMemo<Partial<Record<StepId, string>>>(() => {
    const p: Partial<Record<StepId, string>> = {};
    if (!draft.name.trim()) p.basics = 'Give the type a name';
    else if (nameTaken) p.basics = 'Another type already has this name';
    const r = draft.recurrence;
    if (r.kind === 'weekly' && !r.days.length) p.schedule = 'Pick at least one day';
    else if (!draft.branches.length) p.schedule = 'Pick where it runs';
    else if (draft.duration < 15) p.schedule = 'Duration must be at least 15 minutes';
    if (draft.online !== undefined && !draft.online.trim()) p.location = 'Add the online link';
    else if (draft.online === undefined && !draft.venue.trim()) p.location = 'Add a venue';
    if (!draft.sessions.length) p.sessions = 'Add at least one session';
    else if (draft.sessions.some((x) => !x.name.trim() || x.duration < 5)) p.sessions = 'Each session needs a name and at least 5 minutes';
    else if (draft.sessions.some((x) => x.classes?.some((c) => !c.name.trim()))) p.sessions = 'Each class needs a name';
    if (draft.order.some((o) => !o.name.trim() || o.minutes < 1)) p.order = 'Each segment needs a name and minutes';
    if (draft.rosterRoles.some(([r]) => !r.trim())) p.roster = 'Each role needs a name';
    if (!draft.methods.length) p.attendance = 'Turn on at least one attendance method';
    return p;
  }, [draft, nameTaken]);

  if (!TYPE_ROLES.includes(roleId) || (isEdit && !editing)) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title={isEdit && !editing ? 'Type not found' : 'Service types'} subtitle={isEdit && !editing ? 'It may have been removed or the link is wrong' : 'Only admins, the Head of Administration and the General Overseer manage service types'} />
      </div>
    );
  }

  const index = STEPS.indexOf(step);
  const firstProblem = STEPS.slice(0, index + 1).find((s) => problems[s]);
  const nextDates = upcomingDates(draft.recurrence, 3);

  const submit = () => {
    const t: ServiceType = { ...draft, name: draft.name.trim(), id: draft.id || uniqueId(slug(draft.name), types) };
    const added = saveType(t, generate, role.personaName);
    setDone({ added });
  };

  if (done) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title={isEdit ? 'Type saved' : 'Type created'} subtitle={draft.name} />
        <section className="mx-auto max-w-xl rounded-[16px] border border-[#DDE0E6] bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#A6CE39]" />
          <h3 className="mt-3 text-[18px] font-bold text-[#1B2A4E]">{draft.name} {isEdit ? 'saved' : 'created'}</h3>
          <p className="mt-1 text-[13px] text-[#5C636B]">
            {done.added ? `${done.added} services generated for the next 8 weeks as drafts.` : generate ? 'No new dates fell in the next 8 weeks.' : 'Services already planned keep their own order of service and roster.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => navigate('/services/types')} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-bold text-[#1B2A4E]">Back to types</button>
            <button type="button" onClick={() => navigate('/services/calendar?view=list')} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]">
              <CalendarDays className="h-4 w-4" />
              Open calendar
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title={isEdit ? `Edit ${editing!.name}` : 'New service type'}
        subtitle={`Step ${index + 1} of ${STEPS.length} · ${STEP_LABEL[step]}`}
        actions={
          <button type="button" onClick={() => navigate('/services/types')} className={heroGhostButtonClass}>
            <X className="h-4 w-4" />
            Cancel
          </button>
        }
      />

      <StepRail steps={STEPS} labels={STEP_LABEL} step={step} problems={problems} onStep={setStep} />

      <div className="grid grid-cols-12 gap-6">
        <section className="col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-6 xl:col-span-8">
          {step === 'basics' && <BasicsStep draft={draft} set={set} />}
          {step === 'schedule' && <ScheduleStep draft={draft} set={set} />}
          {step === 'location' && <LocationStep draft={draft} set={set} />}
          {step === 'sessions' && <SessionsStep draft={draft} setDraft={setDraft} />}
          {step === 'order' && <OrderStep draft={draft} set={set} />}
          {step === 'roster' && <RosterStep draft={draft} set={set} />}
          {step === 'attendance' && <AttendanceStep draft={draft} set={set} />}
          {step === 'review' && <ReviewStep draft={draft} onEdit={setStep} generate={generate} setGenerate={setGenerate} isEdit={isEdit} nextDates={nextDates} />}

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#EEF1F6] pt-5">
            {index > 0 && (
              <button type="button" onClick={() => setStep(STEPS[index - 1])} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]">
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            )}
            {firstProblem && <span role="alert" className="text-[12.5px] font-semibold text-[#A42E27]">{problems[firstProblem]}</span>}
            <span className="flex-1" />
            {step === 'review' ? (
              <button type="button" disabled={STEPS.some((s) => problems[s])} onClick={submit} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40">
                {isEdit ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {isEdit ? 'Save type' : 'Create type'}
              </button>
            ) : (
              <button type="button" disabled={!!problems[step]} onClick={() => setStep(STEPS[index + 1])} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B2A4E] px-6 text-[13.5px] font-bold text-white hover:bg-[#2B4373] disabled:opacity-40">
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>

        <aside className="col-span-12 space-y-3 xl:col-span-4">
          <p className="px-1 text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">Preview</p>
          <div className="rounded-[16px] border border-[#DDE0E6] bg-white p-6">
            <div className="flex items-start gap-3">
              <TypeIcon t={draft} />
              <div className="min-w-0">
                <p className="font-bold text-[#1B2A4E]">{draft.name || 'Untitled type'}</p>
                <p className="text-[12.5px] text-[#5C636B]">{recurrenceLabel(draft)}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <CategoryPill category={draft.category} />
              {draft.sessions.map((x, i) => <span key={i} className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[11px] font-bold text-[#2B4373]">{x.name || 'Session'}</span>)}
            </div>
            <div className="mt-4 border-t border-[#EEF1F6] pt-3"><MethodIcons methods={draft.methods} /></div>
          </div>
          {nextDates.length > 0 && (
            <div className="rounded-[16px] border border-[#DDE0E6] bg-white p-5 text-[12.5px] text-[#363F48]">
              <p className="font-bold text-[#1B2A4E]">Next dates</p>
              <ul className="mt-1.5 space-y-0.5">{nextDates.map((d) => <li key={d}>{fmtDay(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {fmtTime(draft.start)}</li>)}</ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function structuredCloneType(t: ServiceType): ServiceType {
  // Functions (skip rules) are kept by reference; data is copied so edits stay in the draft.
  return { ...t, branches: [...t.branches], methods: [...t.methods], checkIn: { ...t.checkIn }, sessions: t.sessions.map((s) => ({ ...s, classes: s.classes?.map((c) => ({ ...c })) })), order: t.order.map((o) => ({ ...o })), rosterRoles: t.rosterRoles.map(([r, n]) => [r, n]), recurrence: JSON.parse(JSON.stringify(t.recurrence)) };
}
function uniqueId(base: string, types: ServiceType[]) {
  let id = base || 'type';
  for (let n = 2; types.some((t) => t.id === id); n++) id = `${base}-${n}`;
  return id;
}
function upcomingDates(r: Recurrence, n: number) {
  const out: string[] = [];
  for (let d = SVC_TODAY, i = 0; out.length < n && i < 400; d = addDays(d, 1), i++) if (occurs(r, d)) out.push(d);
  return out;
}

/* ============================== steps ============================== */

type SetFn = <K extends keyof ServiceType>(k: K, v: ServiceType[K]) => void;
const smallInput = 'h-10 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';

function BasicsStep({ draft, set }: { draft: ServiceType; set: SetFn }) {
  return (
    <div className="space-y-5">
      <StepTitle title="Basics" hint="Name, category and how it looks on the calendar." />
      <div>
        <label htmlFor="st-name" className={labelClass}>Name</label>
        <input id="st-name" value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Youth Service" className={inputClass} />
      </div>
      <div>
        <p className={labelClass}>Category</p>
        <div className="flex flex-wrap gap-2">
          {(['Worship service', 'Small group meeting'] as const).map((c) => (
            <Chip key={c} on={draft.category === c} onClick={() => { set('category', c); if (c === 'Small group meeting') set('approval', false); }}>{c}</Chip>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="st-sub" className={labelClass}>Sub type</label>
        <select id="st-sub" value={draft.subType} onChange={(e) => set('subType', e.target.value as SubType)} className={inputClass}>
          {SUB_TYPES.map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>
      <div>
        <p className={labelClass}>Colour</p>
        <div className="flex flex-wrap gap-2">
          {TYPE_COLORS.map((c) => (
            <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={draft.color === c} onClick={() => set('color', c)} className={`h-9 w-9 rounded-full ring-offset-2 ${draft.color === c ? 'ring-2 ring-[#1B2A4E]' : ''}`} style={{ backgroundColor: c }} />
          ))}
        </div>
      </div>
      <div>
        <p className={labelClass}>Icon</p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(SERVICE_ICONS).map(([name, Icon]) => (
            <button key={name} type="button" aria-label={`Icon ${name}`} aria-pressed={draft.icon === name} onClick={() => set('icon', name)} className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${draft.icon === name ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#2B4373]'}`}>
              <Icon className="h-4.5 w-4.5" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ScheduleStep({ draft, set }: { draft: ServiceType; set: SetFn }) {
  const r = draft.recurrence;
  const legacy = r.kind === 'nthRun' || r.kind === 'dates';
  const setKind = (k: string) => {
    if (k === 'weekly') set('recurrence', { kind: 'weekly', days: [0] });
    if (k === 'nth') set('recurrence', { kind: 'nth', nth: 1, day: 0 });
    if (k === 'annual') set('recurrence', { kind: 'annual', month: 12, day: 31 });
    if (k === 'adhoc') set('recurrence', { kind: 'adhoc' });
  };
  const churchWide = draft.branches.includes('Church wide');
  const toggleBranch = (b: Scope) => set('branches', draft.branches.includes(b) ? draft.branches.filter((x) => x !== b) : [...draft.branches.filter((x) => x !== 'Church wide'), b]);
  return (
    <div className="space-y-5">
      <StepTitle title="Schedule" hint="When it repeats, the time and where it runs." />
      <div>
        <label htmlFor="st-rec" className={labelClass}>Repeats</label>
        <select id="st-rec" value={legacy ? 'legacy' : r.kind} onChange={(e) => setKind(e.target.value)} className={inputClass}>
          {legacy && <option value="legacy">{recurrenceLabel(draft)} (current)</option>}
          <option value="weekly">Weekly</option>
          <option value="nth">Monthly, on a set weekday (first Sunday, last Tuesday…)</option>
          <option value="annual">Annual, on a date</option>
          <option value="adhoc">Ad hoc (create each one by hand)</option>
        </select>
      </div>
      {r.kind === 'weekly' && (
        <div>
          <p className={labelClass}>Days</p>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d, i) => <Chip key={d} on={r.days.includes(i)} onClick={() => set('recurrence', { kind: 'weekly', days: r.days.includes(i) ? r.days.filter((x) => x !== i) : [...r.days, i].sort() })}>{d}</Chip>)}
          </div>
        </div>
      )}
      {r.kind === 'nth' && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="st-nth" className={labelClass}>Which</label>
            <select id="st-nth" value={r.nth} onChange={(e) => set('recurrence', { ...r, nth: Number(e.target.value) })} className={inputClass}>{NTH.map(([n, l]) => <option key={n} value={n}>{l}</option>)}</select>
          </div>
          <div>
            <label htmlFor="st-day" className={labelClass}>Weekday</label>
            <select id="st-day" value={r.day} onChange={(e) => set('recurrence', { ...r, day: Number(e.target.value) })} className={inputClass}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          </div>
        </div>
      )}
      {r.kind === 'annual' && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="st-month" className={labelClass}>Month</label>
            <select id="st-month" value={r.month} onChange={(e) => set('recurrence', { ...r, month: Number(e.target.value) })} className={inputClass}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          </div>
          <div>
            <label htmlFor="st-dom" className={labelClass}>Day</label>
            <input id="st-dom" type="number" min={1} max={31} value={r.day} onChange={(e) => set('recurrence', { ...r, day: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })} className={inputClass} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="st-start" className={labelClass}>Start</label>
          <input id="st-start" type="time" value={draft.start} onChange={(e) => set('start', e.target.value)} className={inputClass} />
        </div>
        <div>
          <p className={labelClass}>Duration (minutes)</p>
          <Stepper label="duration" value={draft.duration} step={15} min={15} onChange={(n) => set('duration', n)} />
        </div>
      </div>
      <div>
        <p className={labelClass}>Runs at</p>
        <div className="flex flex-wrap gap-2">
          <Chip on={churchWide} onClick={() => set('branches', churchWide ? ['Ahodwo (Main)'] : ['Church wide'])}>Church wide (one service)</Chip>
          <Chip on={!churchWide && draft.branches.length === BRANCHES.length} onClick={() => set('branches', [...BRANCHES])}>All 9 locations</Chip>
        </div>
        {!churchWide && (
          <div className="mt-3 flex flex-wrap gap-2">
            {BRANCHES.map((b) => <Chip key={b} on={draft.branches.includes(b)} onClick={() => toggleBranch(b)}>{b}</Chip>)}
          </div>
        )}
      </div>
    </div>
  );
}

function LocationStep({ draft, set }: { draft: ServiceType; set: SetFn }) {
  const online = draft.online !== undefined;
  return (
    <div className="space-y-5">
      <StepTitle title="Location" hint="Branch venue and room, or an online link." />
      <div className="flex flex-wrap gap-2">
        <Chip on={!online} onClick={() => set('online', undefined)}>In person</Chip>
        <Chip on={online} onClick={() => { set('online', draft.online ?? ''); set('venue', 'Online'); }}>Online</Chip>
      </div>
      {online ? (
        <div>
          <label htmlFor="st-link" className={labelClass}>Zoom or meeting link</label>
          <input id="st-link" value={draft.online} onChange={(e) => set('online', e.target.value)} placeholder="Zoom 845 220 1931 or https://…" className={inputClass} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="st-venue" className={labelClass}>Venue</label>
            <input id="st-venue" value={draft.venue} onChange={(e) => set('venue', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="st-room" className={labelClass}>Room <span className="font-medium text-[#8A919A]">(optional)</span></label>
            <input id="st-room" value={draft.room ?? ''} onChange={(e) => set('room', e.target.value || undefined)} className={inputClass} />
          </div>
        </div>
      )}
      <p className="text-[12.5px] text-[#5C636B]">Each branch uses its own building for "{draft.venue || 'the venue'}".</p>
    </div>
  );
}

function SessionsStep({ draft, setDraft }: { draft: ServiceType; setDraft: (fn: (d: ServiceType) => ServiceType) => void }) {
  const patch = (i: number, p: Partial<SessionTemplate>) => setDraft((d) => ({ ...d, sessions: d.sessions.map((s, j) => (j === i ? { ...s, ...p } : s)) }));
  const add = () => setDraft((d) => ({ ...d, sessions: [...d.sessions, { name: 'Children Church', type: 'Children church', offset: 0, duration: d.duration, method: 'Roll call', audience: 'A class' }] }));
  const remove = (i: number) =>
    setDraft((d) => ({
      ...d,
      sessions: d.sessions.filter((_, j) => j !== i),
      // Segments of a removed session move to the first one.
      order: d.order.map((o) => ({ ...o, session: o.session === i ? 0 : o.session > i ? o.session - 1 : o.session })),
    }));
  return (
    <div className="space-y-5">
      <StepTitle title="Default sessions" hint="Each session keeps its own attendance. Times are minutes from the service start (negative means before)." />
      {draft.sessions.map((s, i) => (
        <fieldset key={i} className="rounded-[14px] border border-[#DDE0E6] p-4">
          <legend className="sr-only">Session {i + 1}</legend>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-bold text-[#1B2A4E]">{s.name || `Session ${i + 1}`} · {fmtTime(fromMin((toMin(draft.start) + s.offset + 1440) % 1440))}</p>
            {draft.sessions.length > 1 && <button type="button" onClick={() => remove(i)} aria-label={`Remove session ${i + 1}`} className="flex h-9 w-9 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-[12px] font-bold text-[#5C636B]">Name<input aria-label={`Session ${i + 1} name`} value={s.name} onChange={(e) => patch(i, { name: e.target.value })} className={smallInput} /></label>
            <label className="text-[12px] font-bold text-[#5C636B]">Type<select value={s.type} onChange={(e) => patch(i, { type: e.target.value as SessionType })} className={smallInput}>{SESSION_TYPES.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="text-[12px] font-bold text-[#5C636B]">Audience<select value={s.audience ?? 'Everyone'} onChange={(e) => patch(i, { audience: e.target.value as Audience })} className={smallInput}>{AUDIENCES.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="text-[12px] font-bold text-[#5C636B]">Starts (min from start)<input type="number" step={5} value={s.offset} onChange={(e) => patch(i, { offset: Number(e.target.value) || 0 })} className={smallInput} /></label>
            <label className="text-[12px] font-bold text-[#5C636B]">Minutes<input type="number" step={5} min={5} value={s.duration} onChange={(e) => patch(i, { duration: Number(e.target.value) || 0 })} className={smallInput} /></label>
            <label className="text-[12px] font-bold text-[#5C636B]">Attendance<select value={s.method} onChange={(e) => patch(i, { method: e.target.value as AttendanceMethod })} className={smallInput}>{METHODS.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="text-[12px] font-bold text-[#5C636B]">Venue or room<input value={s.venue ?? ''} onChange={(e) => patch(i, { venue: e.target.value || undefined })} placeholder={draft.venue} className={smallInput} /></label>
            <label className="text-[12px] font-bold text-[#5C636B]">Capacity<input type="number" min={0} value={s.capacity ?? ''} onChange={(e) => patch(i, { capacity: Number(e.target.value) || undefined })} placeholder="No limit" className={smallInput} /></label>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-bold text-[#5C636B]">Classes {s.classes ? `(${s.classes.length})` : ''}</p>
              <button type="button" onClick={() => patch(i, { classes: [...(s.classes ?? []), { name: '', teacher: '', room: '' }] })} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Add class</button>
            </div>
            {s.classes?.map((c, k) => (
              <div key={k} className="mt-2 grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                <input aria-label={`Class ${k + 1} name`} value={c.name} onChange={(e) => patch(i, { classes: s.classes!.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)) })} placeholder="Class" className={smallInput} />
                <input aria-label={`Class ${k + 1} teacher`} value={c.teacher} onChange={(e) => patch(i, { classes: s.classes!.map((x, j) => (j === k ? { ...x, teacher: e.target.value } : x)) })} placeholder="Teacher" className={smallInput} />
                <input aria-label={`Class ${k + 1} room`} value={c.room} onChange={(e) => patch(i, { classes: s.classes!.map((x, j) => (j === k ? { ...x, room: e.target.value } : x)) })} placeholder="Room" className={smallInput} />
                <button type="button" aria-label={`Remove class ${k + 1}`} onClick={() => { const rest = s.classes!.filter((_, j) => j !== k); patch(i, { classes: rest.length ? rest : undefined }); }} className="flex h-10 w-10 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      <button type="button" onClick={add} className="inline-flex h-11 items-center gap-2 rounded-full border border-dashed border-[#C3CCD9] px-5 text-[13px] font-bold text-[#2B4373] hover:bg-[#F7F8FB]">
        <Plus className="h-4 w-4" />
        Add session
      </button>
    </div>
  );
}

function OrderStep({ draft, set }: { draft: ServiceType; set: SetFn }) {
  const order = draft.order;
  const patch = (i: number, p: Partial<ServiceType['order'][number]>) => set('order', order.map((o, j) => (j === i ? { ...o, ...p } : o)));
  const move = (i: number, dir: number) => {
    const next = [...order];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    set('order', next);
  };
  return (
    <div className="space-y-5">
      <StepTitle title="Order of service template" hint="Default segments copied into each new service. The admin adjusts them every week." />
      <div className="space-y-2">
        {draft.sessions.map((ses, si) => {
          const planned = order.filter((o) => o.session === si).reduce((n, o) => n + o.minutes, 0);
          const over = planned > ses.duration;
          return (
            <div key={si} className="flex items-center gap-3 text-[12.5px]">
              <span className="w-32 shrink-0 truncate font-bold text-[#1B2A4E]">{ses.name}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF1F6]"><div className={`h-full rounded-full ${over ? 'bg-[#E5534B]' : 'bg-[#A6CE39]'}`} style={{ width: `${Math.min(100, (planned / ses.duration) * 100)}%` }} /></div>
              <span className={`w-28 shrink-0 text-right font-semibold tabular-nums ${over ? 'text-[#A42E27]' : 'text-[#5C636B]'}`}>{planned} of {ses.duration} min</span>
            </div>
          );
        })}
      </div>
      <ul className="divide-y divide-[#EEF1F6] rounded-[14px] border border-[#DDE0E6]">
        {order.map((o, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap">
            <div className="flex flex-col">
              <button type="button" aria-label={`Move ${o.name} up`} disabled={i === 0} onClick={() => move(i, -1)} className="text-[#8A919A] disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" aria-label={`Move ${o.name} down`} disabled={i === order.length - 1} onClick={() => move(i, 1)} className="text-[#8A919A] disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
            </div>
            <input aria-label={`Segment ${i + 1}`} list="segment-names" value={o.name} onChange={(e) => patch(i, { name: e.target.value })} className={`${smallInput} min-w-0 flex-1`} />
            {draft.sessions.length > 1 && (
              <select aria-label={`Session for ${o.name}`} value={o.session} onChange={(e) => patch(i, { session: Number(e.target.value) })} className={`${smallInput} w-40`}>
                {draft.sessions.map((s, si) => <option key={si} value={si}>{s.name}</option>)}
              </select>
            )}
            <Stepper label={`${o.name} minutes`} value={o.minutes} min={1} onChange={(n) => patch(i, { minutes: n })} />
            <button type="button" aria-label={`Remove ${o.name}`} onClick={() => set('order', order.filter((_, j) => j !== i))} className="flex h-9 w-9 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      <datalist id="segment-names">{SEGMENT_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
      <button type="button" onClick={() => set('order', [...order, { name: 'Testimonies', minutes: 10, session: draft.sessions.length - 1 }])} className="inline-flex h-11 items-center gap-2 rounded-full border border-dashed border-[#C3CCD9] px-5 text-[13px] font-bold text-[#2B4373] hover:bg-[#F7F8FB]">
        <Plus className="h-4 w-4" />
        Add segment
      </button>
    </div>
  );
}

function RosterStep({ draft, set }: { draft: ServiceType; set: SetFn }) {
  const roles = draft.rosterRoles;
  const unused = ROSTER_ROLES.filter((r) => !roles.some(([x]) => x === r));
  return (
    <div className="space-y-5">
      <StepTitle title="Roster roles" hint="Duties to fill for each service and how many people per role. Leave empty for meetings without a roster." />
      {roles.length === 0 && <p className="rounded-[12px] bg-[#F7F8FB] px-4 py-3 text-[13px] text-[#5C636B]">No roster for this type.</p>}
      <ul className="divide-y divide-[#EEF1F6] rounded-[14px] border border-[#DDE0E6]">
        {roles.map(([r, n], i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-2">
            <input aria-label={`Role ${i + 1}`} value={r} onChange={(e) => set('rosterRoles', roles.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))} className={`${smallInput} flex-1`} />
            <Stepper label={`${r} people`} value={n} min={1} step={1} onChange={(v) => set('rosterRoles', roles.map((x, j) => (j === i ? [x[0], v] : x)))} />
            <button type="button" aria-label={`Remove ${r}`} onClick={() => set('rosterRoles', roles.filter((_, j) => j !== i))} className="flex h-9 w-9 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {unused.map((r) => (
          <button key={r} type="button" onClick={() => set('rosterRoles', [...roles, [r, 1]])} className="inline-flex h-9 items-center gap-1 rounded-full bg-[#F2F4F8] px-3 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#E8ECF5]">
            <Plus className="h-3.5 w-3.5" />
            {r}
          </button>
        ))}
        <button type="button" onClick={() => set('rosterRoles', [...roles, ['', 1]])} className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-[#C3CCD9] px-3 text-[12.5px] font-bold text-[#2B4373]">
          <Plus className="h-3.5 w-3.5" />
          Custom role
        </button>
      </div>
    </div>
  );
}

function AttendanceStep({ draft, set }: { draft: ServiceType; set: SetFn }) {
  return (
    <div className="space-y-5">
      <StepTitle title="Attendance and approval" hint="How attendance is taken, when check in is open, and whether the weekly schedule needs approval." />
      <div>
        <p className={labelClass}>Methods</p>
        <div className="flex flex-wrap gap-2">
          {METHODS.map((m) => <Chip key={m} on={draft.methods.includes(m)} onClick={() => set('methods', draft.methods.includes(m) ? draft.methods.filter((x) => x !== m) : [...draft.methods, m])}>{m}</Chip>)}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className={labelClass}>Check in opens (min before)</p>
          <Stepper label="minutes before" value={draft.checkIn.before} onChange={(n) => set('checkIn', { ...draft.checkIn, before: n })} />
        </div>
        <div>
          <p className={labelClass}>Check in closes (min after start)</p>
          <Stepper label="minutes after" value={draft.checkIn.after} onChange={(n) => set('checkIn', { ...draft.checkIn, after: n })} />
        </div>
      </div>
      <Toggle on={draft.countsAbsentee} onChange={(v) => set('countsAbsentee', v)} label="Counts for absentee follow up" hint="Missing this service counts towards absentee rules in Attendance." />
      <Toggle on={draft.approval} onChange={(v) => set('approval', v)} label="Weekly schedule needs approval" hint="Resident Pastor > Head of Administration > General Overseer. Usually off for small group meetings." />
    </div>
  );
}

function ReviewStep({ draft, onEdit, generate, setGenerate, isEdit, nextDates }: { draft: ServiceType; onEdit: (s: StepId) => void; generate: boolean; setGenerate: (v: boolean) => void; isEdit: boolean; nextDates: string[] }) {
  const rows: [StepId, string, string][] = [
    ['basics', 'Basics', `${draft.name} · ${draft.category} · ${draft.subType}`],
    ['schedule', 'Schedule', `${recurrenceLabel(draft)} · ${draft.duration} min · ${draft.branches.includes('Church wide') ? 'Church wide' : `${draft.branches.length} location${draft.branches.length === 1 ? '' : 's'}`}`],
    ['location', 'Location', draft.online !== undefined ? `Online · ${draft.online}` : `${draft.venue}${draft.room ? `, ${draft.room}` : ''}`],
    ['sessions', 'Sessions', draft.sessions.map((s) => `${s.name}${s.classes ? ` (${s.classes.length} classes)` : ''}`).join(' + ')],
    ['order', 'Order of service', `${draft.order.length} segments · ${draft.order.reduce((n, o) => n + o.minutes, 0)} min`],
    ['roster', 'Roster roles', draft.rosterRoles.length ? draft.rosterRoles.map(([r, n]) => `${r}${n > 1 ? ` ×${n}` : ''}`).join(', ') : 'None'],
    ['attendance', 'Attendance', `${draft.methods.join(', ')} · opens ${draft.checkIn.before} min before · ${draft.approval ? 'needs approval' : 'no approval'}`],
  ];
  return (
    <div className="space-y-5">
      <StepTitle title="Review" hint="Check everything, then save." />
      <dl className="divide-y divide-[#EEF1F6] rounded-[14px] border border-[#DDE0E6]">
        {rows.map(([s, label, value]) => (
          <div key={s} className="flex min-h-[56px] items-center gap-4 px-4 py-2">
            <dt className="w-36 shrink-0 text-[12.5px] font-bold text-[#5C636B]">{label}</dt>
            <dd className="min-w-0 flex-1 text-[13px] text-[#1B2A4E]">{value}</dd>
            <button type="button" onClick={() => onEdit(s)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Edit</button>
          </div>
        ))}
      </dl>
      <Toggle
        on={generate}
        onChange={setGenerate}
        label="Generate upcoming services"
        hint={nextDates.length ? `Creates drafts for the next 8 weeks at each location${isEdit ? ' where none exist yet' : ''}.` : 'Ad hoc types have no dates to generate; create each service by hand.'}
      />
      {isEdit && <p className="text-[12.5px] text-[#5C636B]">Services already planned keep their own order of service, sessions and roster.</p>}
    </div>
  );
}
