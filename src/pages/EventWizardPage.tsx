import { ReactNode, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, FileText, ImagePlus, MapPin, Plus, Save, Send, Trash2, X } from 'lucide-react';
import { ServicesHeroCard, heroGhostButtonClass } from '../components/services/servicesUi';
import { EVENT_COLORS, EVENT_TYPES, EventCard } from '../components/services/eventsUi';
import { Chip, StepRail, StepTitle, Stepper, Toggle } from '../components/services/wizardUi';
import { inputClass, labelClass } from '../components/finance/financeForm';
import { useAuthRole } from '../context/AuthRoleContext';
import { EVENT_ROLES, useServices } from '../context/ServicesContext';
import { useGroups } from '../context/GroupsContext';
import { usePeople } from '../context/PeopleContext';
import {
  AttendanceMethod,
  BRANCHES,
  ChurchEvent,
  DEFAULT_COMMS,
  DEFAULT_FIELDS,
  EventSetup,
  FormField,
  INCOME_CATEGORIES,
  PayMethod,
  REMINDERS,
  SVC_TODAY,
  Scope,
  Visibility,
  WhoCanRegister,
  addDays,
  daysBetween,
  eventSetup,
  feeLabel,
  fmtDay,
  toMin,
} from '../data/servicesData';
import { useSettingValue } from '../settings/useProcessRules';
import { reminderLabel } from '../settings/modules';

type StepId = 'basics' | 'dates' | 'programme' | 'registration' | 'fees' | 'logistics' | 'comms' | 'review';
const STEPS: StepId[] = ['basics', 'dates', 'programme', 'registration', 'fees', 'logistics', 'comms', 'review'];
const STEP_LABEL: Record<StepId, string> = { basics: 'Basics', dates: 'Dates and venue', programme: 'Programme', registration: 'Registration', fees: 'Fees and payment', logistics: 'Logistics', comms: 'Communication', review: 'Review' };
const VISIBILITY: Visibility[] = ['Public', 'Members only', 'Group only', 'Invite only'];
const WHO: WhoCanRegister[] = ['Anyone', 'Members only', 'Specific groups', 'Age range'];
const PAY: PayMethod[] = ['Cash', 'MoMo', 'Bank', 'Payment link'];
const METHODS: AttendanceMethod[] = ['Self check in', 'Usher desk', 'Roll call', 'Headcount'];
const TICKET_PRESETS: [string, number][] = [['Adult', 150], ['Student', 100], ['Child', 50], ['Day pass', 40]];
const MERGE = ['{first_name}', '{event}', '{reg_no}', '{balance}', '{room}', '{team}', '{qr_link}'];
const smallInput = 'h-10 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';
const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;

/** A new event starts with the reminder from Settings > Services and events. */
function blank(coordinator: string, reminderDays: number): ChurchEvent {
  const start = addDays(SVC_TODAY, 45);
  const e: ChurchEvent = { id: '', name: '', type: 'Conference', start, end: start, startTime: '09:00', endTime: '13:00', venue: 'Main Auditorium, Ahodwo', scope: 'Church wide', color: EVENT_COLORS[0], status: 'Draft', coordinator, blurb: '' };
  const x = eventSetup(e);
  return { ...e, setup: { ...x, coordinators: [coordinator], rooms: ['Main hall'], programme: [{ id: uid('p'), day: start, name: 'Opening session', start: '09:00', end: '11:00', room: 'Main hall', speaker: '', method: 'Self check in' }], reg: { ...x.reg, required: true, capacity: 300, opens: addDays(SVC_TODAY, 7), closes: addDays(start, -3) }, comms: { ...x.comms, reminders: [reminderLabel(reminderDays)] } } };
}
/** Form fields that follow the logistics toggles. */
const LOGISTIC_FIELDS: [keyof EventSetup['logistics'], FormField][] = [
  ['tshirt', { id: 'f-tshirt', kind: 'tshirt', label: 'T shirt size', required: true, visibleTo: 'Registrant' }],
  ['medical', { id: 'f-medical', kind: 'medical', label: 'Medical or dietary needs', required: false, visibleTo: 'Registrant' }],
  ['guardian', { id: 'f-guardian', kind: 'guardian', label: 'Parent or guardian', required: true, visibleTo: 'Registrant' }],
];
function syncForm(x: EventSetup): FormField[] {
  let form = x.form.length ? x.form : DEFAULT_FIELDS;
  LOGISTIC_FIELDS.forEach(([k, f]) => {
    const on = !!x.logistics[k];
    const has = form.some((g) => g.kind === f.kind);
    if (on && !has) form = [...form, f];
    if (!on && has) form = form.filter((g) => g.kind !== f.kind);
  });
  return form;
}

type SetX = <K extends keyof EventSetup>(k: K, v: EventSetup[K]) => void;
type SetE = <K extends keyof ChurchEvent>(k: K, v: ChurchEvent[K]) => void;

export default function EventWizardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { events, plans, saveEvent, publishEvent } = useServices();
  const existing = id ? events.find((e) => e.id === id) : undefined;
  const isEdit = !!id;
  const reminderDays = useSettingValue<number>('events.reminderDays');
  const outreachApproval = useSettingValue<boolean>('events.outreachApproval');
  const [draft, setDraft] = useState<ChurchEvent>(() => (existing ? { ...existing, setup: structuredClone(eventSetup(existing)) } : blank(role.personaName, reminderDays)));
  const [step, setStep] = useState<StepId>('basics');
  const [done, setDone] = useState<{ message: string; published: boolean; id: string } | null>(null);
  const x = draft.setup!;
  const setE: SetE = (k, v) =>
    setDraft((d) => {
      const next = { ...d, [k]: v };
      // Choosing Outreach on a new event applies the church rule for registration approval.
      if (k === 'type' && v === 'Outreach' && !existing) next.setup = { ...next.setup!, reg: { ...next.setup!.reg, approval: outreachApproval } };
      return next;
    });
  const setX: SetX = (k, v) => setDraft((d) => ({ ...d, setup: { ...d.setup!, [k]: v } }));

  const nameTaken = events.some((e) => e.id !== draft.id && e.name.trim().toLowerCase() === draft.name.trim().toLowerCase());
  const problems = useMemo<Partial<Record<StepId, string>>>(() => {
    const p: Partial<Record<StepId, string>> = {};
    if (!draft.name.trim()) p.basics = 'Give the event a name';
    else if (nameTaken) p.basics = 'Another event already has this name';
    else if (!x.description.trim()) p.basics = 'Add a short description';
    else if (x.description.length > 240) p.basics = 'Keep the description under 240 characters';
    else if (!x.coordinators.length) p.basics = 'Add at least one coordinator';
    else if (x.visibility === 'Group only' && !x.visibleGroups.length) p.basics = 'Pick the groups who can see it';
    if (draft.end < draft.start) p.dates = 'The end date is before the start';
    else if (!isEdit && draft.start < SVC_TODAY) p.dates = 'Pick a start date from today';
    else if (draft.start === draft.end && toMin(draft.endTime) <= toMin(draft.startTime)) p.dates = 'The end time must be after the start';
    else if (x.online !== undefined ? !x.online.trim() : !x.address.trim()) p.dates = x.online !== undefined ? 'Add the online link' : 'Add the venue address';
    if (!x.programme.length) p.programme = 'Add at least one session';
    else if (x.programme.some((s) => !s.name.trim())) p.programme = 'Each session needs a name';
    else if (x.programme.some((s) => toMin(s.end) <= toMin(s.start))) p.programme = 'Each session must end after it starts';
    else if (x.programme.some((s) => s.day < draft.start || s.day > draft.end)) p.programme = 'A session falls outside the event dates';
    if (x.reg.required) {
      if (x.reg.closes < x.reg.opens) p.registration = 'Registration closes before it opens';
      else if (x.reg.closes > draft.start) p.registration = 'Registration must close by the start date';
      else if (x.reg.capacity < 1) p.registration = 'Set a capacity';
      else if (x.reg.who === 'Specific groups' && !x.reg.groups.length) p.registration = 'Pick the groups who can register';
      else if (x.reg.who === 'Age range' && x.reg.ageMin > x.reg.ageMax) p.registration = 'The minimum age is above the maximum';
    }
    if (x.reg.required && x.paid) {
      if (!x.tickets.length) p.fees = 'Add at least one ticket';
      else if (x.tickets.some((t) => !t.name.trim() || t.price <= 0)) p.fees = 'Each ticket needs a name and a price';
      else if (!x.methods.length) p.fees = 'Pick at least one payment method';
    }
    const l = x.logistics;
    if (l.accommodation.on && (!l.accommodation.rooms.length || l.accommodation.rooms.some((r) => !r.name.trim() || r.capacity < 1))) p.logistics = 'Each room needs a name and capacity';
    else if (l.teams.on && l.teams.names.filter(Boolean).length < 2) p.logistics = 'Add at least two teams';
    if (x.reg.required && !x.comms.confirmation.trim()) p.comms = 'Write the confirmation SMS';
    return p;
  }, [draft, x, nameTaken, isEdit]);

  if (!EVENT_ROLES.includes(roleId) || (isEdit && !existing)) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title={isEdit && !existing ? 'Event not found' : 'Events'} subtitle={isEdit && !existing ? 'It may have been removed or the link is wrong' : 'Only admins, pastors, the Head of Administration and the General Overseer create events'} />
      </div>
    );
  }

  const index = STEPS.indexOf(step);
  const firstProblem = STEPS.slice(0, index + 1).find((s) => problems[s]);
  const plan = plans.find((p) => p.refId === draft.id);
  const hq = draft.scope === 'Church wide' && roleId !== 'leadership' && plan?.approval.status !== 'Approved';
  const persist = () => {
    const eid = draft.id || uniqueId(slug(draft.name), events.map((e) => e.id));
    const saved: ChurchEvent = { ...draft, id: eid, name: draft.name.trim(), setup: { ...x, form: syncForm(x) } };
    saveEvent(saved, role.personaName);
    return saved;
  };
  const saveDraft = () => {
    const saved = persist();
    setDone({ message: isEdit ? 'Changes saved.' : 'Saved as a draft. Publish it when the details are final.', published: false, id: saved.id });
  };
  const publish = () => {
    const saved = persist();
    setDone({ ...publishEvent(saved.id, roleId, role.personaName, saved), id: saved.id });
  };
  const openForm = () => navigate(`/services/events/${persist().id}/form`);

  if (done) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title={done.published ? 'Event published' : 'Event saved'} subtitle={draft.name} />
        <section className="mx-auto max-w-xl rounded-[16px] border border-[#DDE0E6] bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#A6CE39]" />
          <h3 className="mt-3 text-[18px] font-bold text-[#1B2A4E]">{draft.name}</h3>
          <p className="mt-1 text-[13px] text-[#5C636B]">{done.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => navigate('/services/events')} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-bold text-[#1B2A4E]">Back to events</button>
            {x.reg.required && (
              <button type="button" onClick={() => navigate(`/services/events/${done.id}/form`)} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]">
                <FileText className="h-4 w-4" />
                Registration form
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title={isEdit ? `Edit ${existing!.name}` : 'New event'}
        subtitle={`Step ${index + 1} of ${STEPS.length} · ${STEP_LABEL[step]}`}
        actions={
          <>
            {draft.name.trim() && !problems.basics && (
              <button type="button" onClick={saveDraft} className={heroGhostButtonClass}><Save className="h-4 w-4" />Save draft</button>
            )}
            <button type="button" onClick={() => navigate('/services/events')} className={heroGhostButtonClass}><X className="h-4 w-4" />Cancel</button>
          </>
        }
      />
      <StepRail steps={STEPS} labels={STEP_LABEL} step={step} problems={problems} onStep={setStep} />

      <div className="grid grid-cols-12 gap-6">
        <section className="col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-6 xl:col-span-8">
          {step === 'basics' && <BasicsStep e={draft} setE={setE} setX={setX} />}
          {step === 'dates' && <DatesStep e={draft} setE={setE} setX={setX} />}
          {step === 'programme' && <ProgrammeStep e={draft} setX={setX} />}
          {step === 'registration' && <RegistrationStep e={draft} setX={setX} onForm={problems.basics ? undefined : openForm} />}
          {step === 'fees' && <FeesStep x={x} setX={setX} />}
          {step === 'logistics' && <LogisticsStep x={x} setX={setX} />}
          {step === 'comms' && <CommsStep x={x} setX={setX} />}
          {step === 'review' && <ReviewStep e={draft} onEdit={setStep} hq={hq} />}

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
              <>
                <button type="button" disabled={STEPS.some((s) => problems[s])} onClick={saveDraft} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-bold text-[#1B2A4E] disabled:opacity-40">
                  <Save className="h-4 w-4" />
                  {isEdit && draft.status !== 'Draft' ? 'Save changes' : 'Save draft'}
                </button>
                {draft.status === 'Draft' && (
                  <button type="button" disabled={STEPS.some((s) => problems[s]) || plan?.approval.status === 'In review'} onClick={publish} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40">
                    <Send className="h-4 w-4" />
                    {plan?.approval.status === 'In review' ? 'Awaiting approval' : hq ? 'Submit for approval' : 'Publish'}
                  </button>
                )}
              </>
            ) : (
              <button type="button" disabled={!!problems[step]} onClick={() => setStep(STEPS[index + 1])} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B2A4E] px-6 text-[13.5px] font-bold text-white hover:bg-[#2B4373] disabled:opacity-40">
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>

        <aside className="col-span-12 space-y-3 xl:col-span-4">
          <p className="px-1 text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">Card preview</p>
          <EventCard e={{ ...draft, name: draft.name || 'Event name', venue: x.online !== undefined ? 'Online' : x.address || 'Venue', registration: x.reg.required ? { capacity: x.reg.capacity, registered: draft.registration?.registered ?? 0, waitlist: 0, opens: x.reg.opens, closes: x.reg.closes, fee: feeLabel(x) } : undefined }} onView={() => setStep('review')} />
          <div className="rounded-[16px] border border-[#DDE0E6] bg-white p-5 text-[12.5px] text-[#5C636B]">
            <p className="font-bold text-[#1B2A4E]">{draft.scope === 'Church wide' ? 'HQ event' : `${draft.scope} event`}</p>
            <p>{draft.scope === 'Church wide' ? 'Needs the Head of Administration and General Overseer to approve before it is published.' : 'Publishes straight away; the branch pastor is told.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function uniqueId(base: string, ids: string[]) {
  const root = `ev-${base || 'event'}`;
  let id = root;
  for (let n = 2; ids.includes(id); n++) id = `${root}-${n}`;
  return id;
}

function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

/** Add and remove short text items (rooms, pickup points, teams). */
function ListEditor({ items, onChange, placeholder, label }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; label: string }) {
  const [v, setV] = useState('');
  const add = () => {
    const t = v.trim();
    if (t && !items.includes(t)) onChange([...items, t]);
    setV('');
  };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((it) => (
          <span key={it} className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] py-1 pr-1 pl-3 text-[12.5px] font-semibold text-[#363F48]">
            {it}
            <button type="button" aria-label={`Remove ${it}`} onClick={() => onChange(items.filter((x) => x !== it))} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white"><X className="h-3 w-3" /></button>
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input aria-label={label} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} placeholder={placeholder} className={smallInput} />
        <button type="button" onClick={add} className="h-10 shrink-0 rounded-full border border-[#DDE0E6] px-4 text-[12.5px] font-bold text-[#2B4373]">Add</button>
      </div>
    </div>
  );
}

function BasicsStep({ e, setE, setX }: { e: ChurchEvent; setE: SetE; setX: SetX }) {
  const x = e.setup!;
  const { people } = usePeople();
  const { groups } = useGroups();
  const [coord, setCoord] = useState('');
  const [bannerError, setBannerError] = useState('');
  const upload = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setBannerError('Choose an image file');
    if (f.size > 2_000_000) return setBannerError('Keep the banner under 2 MB');
    setBannerError('');
    const r = new FileReader();
    r.onload = () => setE('banner', String(r.result));
    r.readAsDataURL(f);
  };
  const addCoord = () => {
    const n = coord.trim();
    if (n && !x.coordinators.includes(n)) setX('coordinators', [...x.coordinators, n]);
    setCoord('');
  };
  return (
    <div className="space-y-5">
      <StepTitle title="Basics" hint="What the event is, who runs it and who can see it." />
      <div>
        <label htmlFor="ev-name" className={labelClass}>Event name</label>
        <input id="ev-name" value={e.name} onChange={(ev) => setE('name', ev.target.value)} placeholder="e.g. Youth Camp 2027" className={inputClass} />
      </div>
      <div>
        <p className={labelClass}>Type</p>
        <div className="flex flex-wrap gap-2">{EVENT_TYPES.map((t) => <Chip key={t} on={e.type === t} onClick={() => setE('type', t)}>{t}</Chip>)}</div>
      </div>
      <div>
        <label htmlFor="ev-desc" className={labelClass}>Short description <span className="font-medium text-[#8A919A]">({x.description.length}/240)</span></label>
        <textarea id="ev-desc" rows={3} value={x.description} onChange={(ev) => setX('description', ev.target.value)} className={`${inputClass} h-auto py-2.5`} />
      </div>
      <div>
        <p className={labelClass}>Banner</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
            <ImagePlus className="h-4 w-4" />
            {e.banner ? 'Replace image' : 'Upload image'}
            <input type="file" accept="image/*" className="sr-only" onChange={(ev) => upload(ev.target.files?.[0])} />
          </label>
          {e.banner && <button type="button" onClick={() => setE('banner', undefined)} className="text-[12.5px] font-bold text-[#A42E27]">Remove image</button>}
          <span className="text-[12px] text-[#8A919A]">or a colour:</span>
          <div className="flex gap-1.5">
            {EVENT_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={e.color === c} onClick={() => setE('color', c)} className={`h-8 w-8 rounded-full ${e.color === c ? 'ring-2 ring-[#1B2A4E] ring-offset-2' : ''}`} style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
        {bannerError && <p role="alert" className="mt-1 text-[12.5px] font-semibold text-[#B03A33]">{bannerError}</p>}
      </div>
      <Row>
        <div>
          <label htmlFor="ev-scope" className={labelClass}>Where it belongs</label>
          <select id="ev-scope" value={e.scope} onChange={(ev) => setE('scope', ev.target.value as Scope)} className={inputClass}>
            <option value="Church wide">Church wide (HQ)</option>
            {BRANCHES.map((b) => <option key={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="ev-coord" className={labelClass}>Coordinators</label>
          <div className="flex gap-2">
            <input id="ev-coord" list="ev-people" value={coord} onChange={(ev) => setCoord(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && (ev.preventDefault(), addCoord())} placeholder="Search people" className={inputClass} />
            <button type="button" onClick={addCoord} className="h-11 shrink-0 rounded-full border border-[#DDE0E6] px-4 text-[12.5px] font-bold text-[#2B4373]">Add</button>
          </div>
          <datalist id="ev-people">{people.slice(0, 400).map((p) => <option key={p.id} value={p.fullName} />)}</datalist>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {x.coordinators.map((c) => (
              <span key={c} className="inline-flex items-center gap-1 rounded-full bg-[#E8ECF5] py-1 pr-1 pl-3 text-[12.5px] font-semibold text-[#1B2A4E]">
                {c}
                <button type="button" aria-label={`Remove ${c}`} onClick={() => setX('coordinators', x.coordinators.filter((n) => n !== c))} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white"><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        </div>
      </Row>
      <div>
        <p className={labelClass}>Who can see it</p>
        <div className="flex flex-wrap gap-2">{VISIBILITY.map((v) => <Chip key={v} on={x.visibility === v} onClick={() => setX('visibility', v)}>{v}</Chip>)}</div>
        {x.visibility === 'Group only' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {groups.slice(0, 16).map((g) => <Chip key={g.id} on={x.visibleGroups.includes(g.name)} onClick={() => setX('visibleGroups', x.visibleGroups.includes(g.name) ? x.visibleGroups.filter((n) => n !== g.name) : [...x.visibleGroups, g.name])}>{g.name}</Chip>)}
          </div>
        )}
        {x.visibility === 'Invite only' && <p className="mt-2 text-[12.5px] text-[#5C636B]">Only people sent the link can see and register.</p>}
      </div>
    </div>
  );
}

function DatesStep({ e, setE, setX }: { e: ChurchEvent; setE: SetE; setX: SetX }) {
  const x = e.setup!;
  const online = x.online !== undefined;
  /** Moving the start carries the end, the sessions and the registration close date along with it. */
  const moveStart = (to: string) => {
    if (!to) return;
    const shift = daysBetween(e.start, to);
    setE('start', to);
    setE('end', x.multiDay ? addDays(e.end, shift) : to);
    setX('programme', x.programme.map((p) => ({ ...p, day: addDays(p.day, shift) })));
    const closes = addDays(x.reg.closes, shift);
    setX('reg', { ...x.reg, closes: closes > to ? addDays(to, -1) : closes });
  };
  return (
    <div className="space-y-5">
      <StepTitle title="Dates and venue" hint="When and where. Sessions in the next step sit inside these dates." />
      <Toggle on={x.multiDay} onChange={(v) => { setX('multiDay', v); if (!v) setE('end', e.start); else if (e.end === e.start) setE('end', addDays(e.start, 2)); }} label="Runs over several days" hint="Camps, conventions and conferences usually do." />
      <Row>
        <div>
          <label htmlFor="ev-start" className={labelClass}>Start date</label>
          <input id="ev-start" type="date" value={e.start} onChange={(ev) => moveStart(ev.target.value)} className={inputClass} />
        </div>
        {x.multiDay && (
          <div>
            <label htmlFor="ev-end" className={labelClass}>End date</label>
            <input id="ev-end" type="date" min={e.start} value={e.end} onChange={(ev) => setE('end', ev.target.value)} className={inputClass} />
          </div>
        )}
        <div>
          <label htmlFor="ev-st" className={labelClass}>{x.multiDay ? 'Starts at (first day)' : 'Starts at'}</label>
          <input id="ev-st" type="time" value={e.startTime} onChange={(ev) => setE('startTime', ev.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="ev-et" className={labelClass}>{x.multiDay ? 'Ends at (last day)' : 'Ends at'}</label>
          <input id="ev-et" type="time" value={e.endTime} onChange={(ev) => setE('endTime', ev.target.value)} className={inputClass} />
        </div>
      </Row>
      <div>
        <p className={labelClass}>Venue</p>
        <div className="mb-3 flex gap-2">
          <Chip on={!online} onClick={() => setX('online', undefined)}>In person</Chip>
          <Chip on={online} onClick={() => setX('online', '')}>Online</Chip>
        </div>
        {online ? (
          <input aria-label="Online link" value={x.online} onChange={(ev) => setX('online', ev.target.value)} placeholder="Zoom or YouTube link" className={inputClass} />
        ) : (
          <>
            <input aria-label="Venue address" value={x.address} onChange={(ev) => setX('address', ev.target.value)} placeholder="Venue name and address" className={inputClass} />
            {x.address.trim() && (
              <div className="mt-3 flex items-center gap-3 rounded-[14px] border border-[#DDE0E6] bg-[#F7F8FB] p-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#E5534B]/10 text-[#E5534B]"><MapPin className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-[#1B2A4E]">{x.address}</p>
                  <p className="text-[12px] text-[#5C636B]">Map pin shown on the registration page</p>
                </div>
                <a href={`https://www.google.com/maps/search/${encodeURIComponent(x.address)}`} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline">Check on map<ExternalLink className="h-3.5 w-3.5" /></a>
              </div>
            )}
          </>
        )}
      </div>
      <div>
        <p className={labelClass}>Rooms and halls</p>
        <ListEditor items={x.rooms} onChange={(v) => setX('rooms', v)} placeholder="e.g. Chapel" label="Add a room" />
      </div>
    </div>
  );
}

function ProgrammeStep({ e, setX }: { e: ChurchEvent; setX: SetX }) {
  const x = e.setup!;
  const days = Array.from({ length: daysBetween(e.start, e.end) + 1 }, (_, i) => addDays(e.start, i));
  const stray = x.programme.filter((s) => !days.includes(s.day));
  const update = (id: string, patch: Partial<EventSetup['programme'][number]>) => setX('programme', x.programme.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = (day: string) => {
    const last = x.programme.filter((s) => s.day === day).sort((a, b) => a.start.localeCompare(b.start)).pop();
    const start = last ? last.end : day === e.start ? e.startTime : '09:00';
    const end = `${String(Math.min(23, Number(start.slice(0, 2)) + 2)).padStart(2, '0')}${start.slice(2)}`;
    setX('programme', [...x.programme, { id: uid('p'), day, name: '', start, end, room: x.rooms[0] ?? 'Main hall', speaker: '', method: 'Self check in' }]);
  };
  return (
    <div className="space-y-5">
      <StepTitle title="Programme" hint="Days and sessions. Each session keeps its own attendance, like the sessions on a service." />
      {stray.length > 0 && (
        <p className="rounded-[12px] bg-[#FBE9E8] px-4 py-3 text-[12.5px] font-semibold text-[#A42E27]">
          {stray.length} session{stray.length === 1 ? ' is' : 's are'} outside the event dates.{' '}
          <button type="button" onClick={() => setX('programme', x.programme.filter((s) => days.includes(s.day)))} className="underline">Remove {stray.length === 1 ? 'it' : 'them'}</button>
        </p>
      )}
      {days.map((d, i) => {
        const list = x.programme.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start));
        return (
          <div key={d} className="rounded-[14px] border border-[#DDE0E6]">
            <div className="flex items-center justify-between border-b border-[#EEF1F6] px-4 py-3">
              <p className="text-[13.5px] font-bold text-[#1B2A4E]">Day {i + 1} · {fmtDay(d, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
              <button type="button" onClick={() => add(d)} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline"><Plus className="h-3.5 w-3.5" />Add session</button>
            </div>
            <ul className="divide-y divide-[#EEF1F6]">
              {list.map((s) => (
                <li key={s.id} className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-12">
                  <input aria-label="Session name" value={s.name} onChange={(ev) => update(s.id, { name: ev.target.value })} placeholder="Session name" className={`${smallInput} col-span-2 sm:col-span-6`} />
                  <input aria-label="Session start" type="time" value={s.start} onChange={(ev) => update(s.id, { start: ev.target.value })} className={`${smallInput} sm:order-1 sm:col-span-3`} />
                  <input aria-label="Session end" type="time" value={s.end} onChange={(ev) => update(s.id, { end: ev.target.value })} className={`${smallInput} sm:order-1 sm:col-span-3`} />
                  <select aria-label="Room" value={s.room} onChange={(ev) => update(s.id, { room: ev.target.value })} className={`${smallInput} sm:col-span-3`}>
                    {[...new Set([...x.rooms, s.room])].map((r) => <option key={r}>{r}</option>)}
                  </select>
                  <select aria-label="Attendance" value={s.method} onChange={(ev) => update(s.id, { method: ev.target.value as AttendanceMethod })} className={`${smallInput} sm:col-span-3`}>
                    {METHODS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                  <input aria-label="Speaker or facilitator" value={s.speaker} onChange={(ev) => update(s.id, { speaker: ev.target.value })} placeholder="Speaker or facilitator" className={`${smallInput} col-span-2 sm:order-1 sm:col-span-5`} />
                  <button type="button" aria-label={`Remove ${s.name || 'session'}`} onClick={() => setX('programme', x.programme.filter((p) => p.id !== s.id))} className="col-span-2 flex h-10 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8] sm:order-1 sm:col-span-1"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
              {list.length === 0 && <li className="px-4 py-4 text-[12.5px] text-[#5C636B]">No sessions this day.</li>}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function RegistrationStep({ e, setX, onForm }: { e: ChurchEvent; setX: SetX; onForm?: () => void }) {
  const x = e.setup!;
  const r = x.reg;
  const { groups } = useGroups();
  const setR = (patch: Partial<EventSetup['reg']>) => setX('reg', { ...r, ...patch });
  return (
    <div className="space-y-5">
      <StepTitle title="Registration" hint="Whether people sign up, when, how many and who." />
      <Toggle on={r.required} onChange={(v) => setR({ required: v })} label="Registration required" hint="Off for open events like Watch Night: people just turn up." />
      {r.required && (
        <>
          <Row>
            <div>
              <label htmlFor="rg-open" className={labelClass}>Opens</label>
              <input id="rg-open" type="date" value={r.opens} onChange={(ev) => setR({ opens: ev.target.value })} className={inputClass} />
            </div>
            <div>
              <label htmlFor="rg-close" className={labelClass}>Closes</label>
              <input id="rg-close" type="date" max={e.start} value={r.closes} onChange={(ev) => setR({ closes: ev.target.value })} className={inputClass} />
            </div>
          </Row>
          <div>
            <p className={labelClass}>Capacity</p>
            <Stepper label="places" value={r.capacity} step={10} min={1} onChange={(n) => setR({ capacity: n })} />
          </div>
          <Toggle on={r.waitlist} onChange={(v) => setR({ waitlist: v })} label="Waitlist when full" hint="People join a waitlist and are promoted in order when a place opens." />
          <Toggle on={r.approval} onChange={(v) => setR({ approval: v })} label="Coordinator approves each registration" hint="Registrations wait as Pending approval until a coordinator accepts them." />
          <div>
            <p className={labelClass}>Who can register</p>
            <div className="flex flex-wrap gap-2">{WHO.map((w) => <Chip key={w} on={r.who === w} onClick={() => setR({ who: w })}>{w}</Chip>)}</div>
            {r.who === 'Specific groups' && (
              <div className="mt-3 flex flex-wrap gap-2">
                {groups.slice(0, 16).map((g) => <Chip key={g.id} on={r.groups.includes(g.name)} onClick={() => setR({ groups: r.groups.includes(g.name) ? r.groups.filter((n) => n !== g.name) : [...r.groups, g.name] })}>{g.name}</Chip>)}
              </div>
            )}
            {r.who === 'Age range' && (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px] text-[#363F48]">
                From <Stepper label="minimum age" value={r.ageMin} step={1} onChange={(n) => setR({ ageMin: n })} /> to <Stepper label="maximum age" value={r.ageMax} step={1} onChange={(n) => setR({ ageMax: n })} /> years
              </div>
            )}
          </div>
          <Toggle on={r.others} onChange={(v) => setR({ others: v })} label="Allow registering others" hint="Register family from the household, or a group at once." />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F7F8FB] p-4">
            <div>
              <p className="text-[13px] font-bold text-[#1B2A4E]">Registration form · {x.form.length} fields</p>
              <p className="text-[12.5px] text-[#5C636B]">{x.form.map((f) => f.label).slice(0, 6).join(', ')}{x.form.length > 6 ? '…' : ''}</p>
            </div>
            <button type="button" disabled={!onForm} onClick={onForm} title={onForm ? 'Saves this draft and opens the form builder' : 'Finish the basics first'} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] disabled:opacity-40"><FileText className="h-4 w-4" />Open form builder</button>
          </div>
        </>
      )}
    </div>
  );
}

function FeesStep({ x, setX }: { x: EventSetup; setX: SetX }) {
  if (!x.reg.required) {
    return (
      <div>
        <StepTitle title="Fees and payment" hint="Fees are charged at registration." />
        <p className="rounded-[12px] bg-[#F7F8FB] px-4 py-3 text-[13px] text-[#5C636B]">Registration is off, so there is nothing to charge. Offerings on the day go through the usual collection sheets.</p>
      </div>
    );
  }
  const setT = (id: string, patch: Partial<EventSetup['tickets'][number]>) => setX('tickets', x.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  return (
    <div className="space-y-5">
      <StepTitle title="Fees and payment" hint="Tickets, how people pay and where the money is recorded in Finance." />
      <div className="flex gap-2">
        <Chip on={!x.paid} onClick={() => setX('paid', false)}>Free</Chip>
        <Chip on={x.paid} onClick={() => { setX('paid', true); if (!x.tickets.length) setX('tickets', [{ id: uid('t'), name: 'Adult', price: 150 }]); }}>Paid</Chip>
      </div>
      {x.paid && (
        <>
          <div>
            <p className={labelClass}>Tickets</p>
            <ul className="space-y-2">
              {x.tickets.map((t) => (
                <li key={t.id} className="grid grid-cols-2 items-center gap-2 rounded-[14px] border border-[#DDE0E6] p-3 sm:grid-cols-12">
                  <input aria-label="Ticket name" value={t.name} onChange={(ev) => setT(t.id, { name: ev.target.value })} className={`${smallInput} col-span-2 sm:col-span-4`} />
                  <label className="relative sm:col-span-3">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[12px] font-bold text-[#8A919A]">GHS</span>
                    <input aria-label={`${t.name} price`} inputMode="numeric" value={t.price || ''} onChange={(ev) => setT(t.id, { price: Number(ev.target.value.replace(/\D/g, '')) })} className={`${smallInput} pl-11`} />
                  </label>
                  <label className="col-span-2 flex items-center gap-2 text-[12px] text-[#5C636B] sm:col-span-4">
                    <span className="shrink-0">Early bird until</span>
                    <input aria-label={`${t.name} early bird until`} type="date" value={t.until ?? ''} onChange={(ev) => setT(t.id, { until: ev.target.value || undefined })} className={smallInput} />
                  </label>
                  <button type="button" aria-label={`Remove ${t.name}`} onClick={() => setX('tickets', x.tickets.filter((y) => y.id !== t.id))} className="col-span-2 flex h-10 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8] sm:col-span-1"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap gap-2">
              {TICKET_PRESETS.filter(([n]) => !x.tickets.some((t) => t.name === n)).map(([n, p]) => (
                <button key={n} type="button" onClick={() => setX('tickets', [...x.tickets, { id: uid('t'), name: n, price: p }])} className="inline-flex h-9 items-center gap-1 rounded-full bg-[#F2F4F8] px-3 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#E8ECF5]"><Plus className="h-3.5 w-3.5" />{n} GHS {p}</button>
              ))}
              <button type="button" onClick={() => setX('tickets', [...x.tickets, { id: uid('t'), name: '', price: 0 }])} className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-[#C3CCD9] px-3 text-[12.5px] font-bold text-[#2B4373]"><Plus className="h-3.5 w-3.5" />Custom ticket</button>
            </div>
          </div>
          <div>
            <p className={labelClass}>Payment methods</p>
            <div className="flex flex-wrap gap-2">
              {PAY.map((m) =>
                m === 'Payment link' ? (
                  <span key={m} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[13px] font-bold text-[#8A919A] ring-1 ring-[#E6EAF2]">Payment link <span className="rounded-full bg-[#F2F4F8] px-2 py-0.5 text-[10.5px]">Phase 3</span></span>
                ) : (
                  <Chip key={m} on={x.methods.includes(m)} onClick={() => setX('methods', x.methods.includes(m) ? x.methods.filter((y) => y !== m) : [...x.methods, m])}>{m}</Chip>
                ),
              )}
            </div>
          </div>
          <Toggle on={x.partial} onChange={(v) => setX('partial', v)} label="Allow part payments" hint="Registrants can pay in instalments; they show as Part paid until settled." />
          <Toggle on={x.waivers} onChange={(v) => setX('waivers', v)} label="Fee waivers and sponsorship" hint="Coordinators can waive a fee or record a sponsor who pays for someone." />
          <div>
            <label htmlFor="fe-cat" className={labelClass}>Income category in Finance</label>
            <select id="fe-cat" value={x.incomeCategory} onChange={(ev) => setX('incomeCategory', ev.target.value)} className={inputClass}>{INCOME_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            <p className="mt-1 text-[12px] text-[#945B12]">To confirm with Treasury. Payments post to the {x.incomeCategory.toLowerCase()} line, tagged with this event.</p>
          </div>
        </>
      )}
    </div>
  );
}

function LogisticsStep({ x, setX }: { x: EventSetup; setX: SetX }) {
  const l = x.logistics;
  const setL = <K extends keyof EventSetup['logistics']>(k: K, v: EventSetup['logistics'][K]) => setX('logistics', { ...l, [k]: v });
  const rooms = l.accommodation.rooms;
  return (
    <div className="space-y-4">
      <StepTitle title="Logistics" hint="Turn on what this event needs. Matching questions are added to the registration form." />
      <Toggle on={l.accommodation.on} onChange={(v) => setL('accommodation', { on: v, rooms: v && !rooms.length ? [{ name: 'Dorm A', capacity: 30, gender: 'Male' }, { name: 'Dorm B', capacity: 30, gender: 'Female' }] : rooms })} label="Accommodation" hint="Rooms or dorms with capacity and gender, for allocation later." />
      {l.accommodation.on && (
        <ul className="space-y-2 pl-2">
          {rooms.map((r, i) => (
            <li key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-12">
              <input aria-label="Room name" value={r.name} onChange={(ev) => setL('accommodation', { on: true, rooms: rooms.map((y, j) => (j === i ? { ...y, name: ev.target.value } : y)) })} className={`${smallInput} col-span-2 sm:col-span-5`} />
              <input aria-label={`${r.name} capacity`} inputMode="numeric" value={r.capacity || ''} onChange={(ev) => setL('accommodation', { on: true, rooms: rooms.map((y, j) => (j === i ? { ...y, capacity: Number(ev.target.value.replace(/\D/g, '')) } : y)) })} placeholder="Beds" className={`${smallInput} sm:col-span-3`} />
              <select aria-label={`${r.name} gender`} value={r.gender} onChange={(ev) => setL('accommodation', { on: true, rooms: rooms.map((y, j) => (j === i ? { ...y, gender: ev.target.value as typeof r.gender } : y)) })} className={`${smallInput} sm:col-span-3`}>
                {['Male', 'Female', 'Mixed'].map((g) => <option key={g}>{g}</option>)}
              </select>
              <button type="button" aria-label={`Remove ${r.name}`} onClick={() => setL('accommodation', { on: true, rooms: rooms.filter((_, j) => j !== i) })} className="col-span-2 flex h-10 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8] sm:col-span-1"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => setL('accommodation', { on: true, rooms: [...rooms, { name: `Room ${rooms.length + 1}`, capacity: 20, gender: 'Mixed' }] })} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline"><Plus className="h-3.5 w-3.5" />Add room</button>
            <span className="ml-3 text-[12px] text-[#5C636B]">{rooms.reduce((n, r) => n + r.capacity, 0)} beds</span>
          </li>
        </ul>
      )}
      <Toggle on={l.teams.on} onChange={(v) => setL('teams', { on: v, names: v && !l.teams.names.length ? ['Red', 'Blue', 'Green', 'Gold'] : l.teams.names })} label="Teams or groups" hint="Camp teams or colours for activities." />
      {l.teams.on && <div className="pl-2"><ListEditor items={l.teams.names} onChange={(names) => setL('teams', { on: true, names })} placeholder="Team name" label="Add a team" /></div>}
      <Toggle on={l.transport.on} onChange={(v) => setL('transport', { ...l.transport, on: v })} label="Transport" hint="Pickup points people choose when they register." />
      {l.transport.on && <div className="pl-2"><ListEditor items={l.transport.points} onChange={(points) => setL('transport', { on: true, points })} placeholder="e.g. Kejetia" label="Add a pickup point" /></div>}
      <Toggle on={l.meals.on} onChange={(v) => setL('meals', { ...l.meals, on: v })} label="Meals" hint="Meal sessions, for catering numbers." />
      {l.meals.on && <div className="pl-2"><ListEditor items={l.meals.sessions} onChange={(sessions) => setL('meals', { on: true, sessions })} placeholder="e.g. Sat lunch" label="Add a meal" /></div>}
      <Toggle on={l.tshirt} onChange={(v) => setL('tshirt', v)} label="T shirt sizes" hint="Adds a T shirt size question." />
      <Toggle on={l.medical} onChange={(v) => setL('medical', v)} label="Medical and dietary information" hint="Adds a medical or dietary needs question; coordinators only see it." />
      <Toggle on={l.guardian} onChange={(v) => setL('guardian', v)} label="Guardian consent for minors" hint="Adds guardian details, asked only when the registrant is under 18." />
      <div className="rounded-[14px] border border-[#DDE0E6] p-4">
        <p className="text-[13px] font-bold text-[#1B2A4E]">Volunteers needed</p>
        <ul className="mt-2 space-y-2">
          {l.volunteers.map(([r, n], i) => (
            <li key={i} className="flex items-center gap-2">
              <input aria-label="Volunteer role" value={r} onChange={(ev) => setL('volunteers', l.volunteers.map((v, j) => (j === i ? [ev.target.value, v[1]] : v)))} className={smallInput} />
              <Stepper label={`${r} needed`} value={n} step={1} min={1} onChange={(k) => setL('volunteers', l.volunteers.map((v, j) => (j === i ? [v[0], k] : v)))} />
              <button type="button" aria-label={`Remove ${r}`} onClick={() => setL('volunteers', l.volunteers.filter((_, j) => j !== i))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setL('volunteers', [...l.volunteers, ['', 2]])} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline"><Plus className="h-3.5 w-3.5" />Add role</button>
      </div>
    </div>
  );
}

function SmsBox({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const parts = Math.max(1, Math.ceil(value.length / 160));
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <textarea id={id} rows={3} value={value} onChange={(ev) => onChange(ev.target.value)} className={`${inputClass} h-auto py-2.5`} />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {MERGE.map((m) => <button key={m} type="button" onClick={() => onChange(`${value}${value.endsWith(' ') || !value ? '' : ' '}${m}`)} className="rounded-full bg-[#F2F4F8] px-2 py-0.5 text-[11px] font-bold text-[#2B4373] hover:bg-[#E8ECF5]">{m}</button>)}
        </div>
        <span className="text-[11.5px] tabular-nums text-[#8A919A]">{value.length} chars · {parts} SMS</span>
      </div>
    </div>
  );
}

function CommsStep({ x, setX }: { x: EventSetup; setX: SetX }) {
  const reminderDays = useSettingValue<number>('events.reminderDays');
  const reminderOptions = [...new Set([reminderLabel(reminderDays), ...REMINDERS, ...x.comms.reminders])];
  const c = x.comms;
  const setC = (patch: Partial<EventSetup['comms']>) => setX('comms', { ...c, ...patch });
  return (
    <div className="space-y-5">
      <StepTitle title="Communication" hint="SMS sent automatically. Merge fields fill in for each person." />
      {!x.reg.required && <p className="rounded-[12px] bg-[#F7F8FB] px-4 py-3 text-[13px] text-[#5C636B]">Registration is off, so only reminders go out, to the whole branch.</p>}
      {x.reg.required && <SmsBox id="cm-confirm" label="Confirmation SMS" value={c.confirmation} onChange={(v) => setC({ confirmation: v })} />}
      <div>
        <p className={labelClass}>Reminders</p>
        <div className="flex flex-wrap gap-2">{reminderOptions.map((r) => <Chip key={r} on={c.reminders.includes(r)} onClick={() => setC({ reminders: c.reminders.includes(r) ? c.reminders.filter((y) => y !== r) : [...c.reminders, r] })}>{r}</Chip>)}</div>
      </div>
      {x.reg.required && x.paid && <SmsBox id="cm-pay" label="Payment reminder" value={c.payment} onChange={(v) => setC({ payment: v })} />}
      {x.reg.required && x.reg.waitlist && <SmsBox id="cm-wait" label="Waitlist promotion" value={c.waitlist} onChange={(v) => setC({ waitlist: v })} />}
      <button type="button" onClick={() => setX('comms', DEFAULT_COMMS)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Reset to the default wording</button>
    </div>
  );
}

function ReviewStep({ e, onEdit, hq }: { e: ChurchEvent; onEdit: (s: StepId) => void; hq: boolean }) {
  const x = e.setup!;
  const l = x.logistics;
  const on = [l.accommodation.on && `${l.accommodation.rooms.length} rooms`, l.teams.on && `${l.teams.names.length} teams`, l.transport.on && 'transport', l.meals.on && `${l.meals.sessions.length} meals`, l.tshirt && 'T shirts', l.medical && 'medical', l.guardian && 'guardian consent'].filter(Boolean);
  const rows: [StepId, string, string][] = [
    ['basics', 'Basics', `${e.name} · ${e.type} · ${e.scope} · ${x.visibility} · ${x.coordinators.join(', ')}`],
    ['dates', 'Dates and venue', `${fmtDay(e.start)}${e.end !== e.start ? ` to ${fmtDay(e.end)}` : ''} · ${x.online !== undefined ? 'Online' : x.address} · ${x.rooms.length} rooms`],
    ['programme', 'Programme', `${x.programme.length} sessions over ${new Set(x.programme.map((p) => p.day)).size} days`],
    ['registration', 'Registration', x.reg.required ? `${fmtDay(x.reg.opens)} to ${fmtDay(x.reg.closes)} · ${x.reg.capacity} places · ${x.reg.who}${x.reg.waitlist ? ' · waitlist' : ''}${x.reg.approval ? ' · approval' : ''} · ${syncForm(x).length} form fields` : 'Not required'],
    ['fees', 'Fees and payment', x.reg.required && x.paid ? `${x.tickets.map((t) => `${t.name} GHS ${t.price}`).join(', ')} · ${x.methods.join(', ')}${x.partial ? ' · part payments' : ''} · ${x.incomeCategory}` : 'Free'],
    ['logistics', 'Logistics', on.length ? on.join(', ') : 'None'],
    ['comms', 'Communication', `${x.reg.required ? 'Confirmation SMS · ' : ''}reminders ${x.comms.reminders.join(', ') || 'off'}`],
  ];
  return (
    <div className="space-y-5">
      <StepTitle title="Review and publish" hint="Check everything. The event stays a draft until it is published." />
      <dl className="divide-y divide-[#EEF1F6] rounded-[14px] border border-[#DDE0E6]">
        {rows.map(([s, label, value]) => (
          <div key={s} className="flex min-h-[56px] items-center gap-4 px-4 py-2">
            <dt className="w-32 shrink-0 text-[12.5px] font-bold text-[#5C636B]">{label}</dt>
            <dd className="min-w-0 flex-1 text-[13px] text-[#1B2A4E]">{value}</dd>
            <button type="button" onClick={() => onEdit(s)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Edit</button>
          </div>
        ))}
      </dl>
      {e.status === 'Draft' && (
        <p className="rounded-[12px] bg-[#F7F8FB] px-4 py-3 text-[12.5px] text-[#5C636B]">
          {hq ? 'This is an HQ event: submitting sends it to the Head of Administration, then the General Overseer. It is published when they approve.' : 'Publishing makes it visible now.'}
          {x.reg.required && ` Registration opens on ${fmtDay(x.reg.opens, { day: 'numeric', month: 'long' })}.`}
        </p>
      )}
    </div>
  );
}
