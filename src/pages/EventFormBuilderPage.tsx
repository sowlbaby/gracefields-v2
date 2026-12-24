import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, CalendarDays, Check, CheckCircle2, Eye, EyeOff, GitBranch, GripVertical, Info, Lock, MapPin, Paperclip, Plus, Save, Trash2, Undo2 } from 'lucide-react';
import { Modal } from '../components/ui';
import { ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { EventCover, ServicesHeroCard, ServicesToast, heroGhostButtonClass, heroPrimaryButtonClass, useServicesToast } from '../components/services/servicesUi';
import { eventDates } from '../components/services/eventsUi';
import { Chip, Toggle } from '../components/services/wizardUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { EVENT_ROLES, useServices } from '../context/ServicesContext';
import { BRANCHES, ChurchEvent, FIELD_KINDS, FieldKind, FormField, PREFILL_FROM, TSHIRT_SIZES, eventSetup, feeLabel } from '../data/servicesData';

const KIND_LABEL = Object.fromEntries(FIELD_KINDS.map((k) => [k.kind, k.label])) as Record<FieldKind, string>;
const DEFAULT_LABEL: Record<FieldKind, string> = { text: 'Your question', number: 'How many?', date: 'Date', dropdown: 'Choose one', multi: 'Choose any', yesno: 'Yes or no?', file: 'Upload a document', tshirt: 'T shirt size', emergency: 'Emergency contact', medical: 'Medical or dietary needs', guardian: 'Parent or guardian', consent: 'I agree to the terms' };
/** Fields whose answer can drive "show if". */
const CONDITIONAL: FieldKind[] = ['yesno', 'dropdown'];
const smallInput = 'h-10 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';
let seq = 0;

function problemsOf(form: FormField[]): string {
  for (const [i, f] of form.entries()) {
    if (!f.label.trim()) return `Field ${i + 1} needs a question`;
    if ((f.kind === 'dropdown' || f.kind === 'multi') && !f.prefill && (f.options?.filter(Boolean).length ?? 0) < 2) return `“${f.label}” needs at least two options`;
    if (f.kind === 'consent' && !f.help?.trim()) return `“${f.label}” needs the consent text`;
    if (f.showIf) {
      const src = form.findIndex((g) => g.id === f.showIf!.field);
      if (src === -1 || src > i) return `“${f.label}” depends on a question that comes after it`;
      if (!f.showIf.equals) return `Pick the answer that shows “${f.label}”`;
    }
  }
  return '';
}
const optionsOf = (f: FormField) => (f.kind === 'yesno' ? ['Yes', 'No'] : f.prefill === 'branch' ? [...BRANCHES] : f.options ?? []);

export default function EventFormBuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { events, saveForm } = useServices();
  const [toast, showToast] = useServicesToast();
  const event = events.find((e) => e.id === id);
  const saved = event ? eventSetup(event).form : [];
  const [form, setForm] = useState<FormField[]>(saved);
  const [selected, setSelected] = useState<string | null>(saved.find((f) => !f.prefill)?.id ?? null);
  const [leaving, setLeaving] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const problem = useMemo(() => problemsOf(form), [form]);

  if (!event || !EVENT_ROLES.includes(roleId)) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title={event ? 'Registration form' : 'Event not found'} subtitle={event ? 'Only event managers edit registration forms' : 'It may have been removed or the link is wrong'} />
      </div>
    );
  }

  const update = (fid: string, patch: Partial<FormField>) => setForm((all) => all.map((f) => (f.id === fid ? { ...f, ...patch } : f)));
  const add = (kind: FieldKind) => {
    const f: FormField = { id: `f-${Date.now().toString(36)}${(seq++).toString(36)}`, kind, label: DEFAULT_LABEL[kind], required: kind === 'consent' || kind === 'guardian', visibleTo: kind === 'medical' ? 'Coordinator only' : 'Registrant', options: kind === 'dropdown' || kind === 'multi' ? ['Option 1', 'Option 2'] : undefined, help: kind === 'consent' ? 'Write the terms people agree to.' : undefined };
    setForm((all) => [...all, f]);
    setSelected(f.id);
  };
  const remove = (fid: string) => {
    setForm((all) => all.filter((f) => f.id !== fid).map((f) => (f.showIf?.field === fid ? { ...f, showIf: undefined } : f)));
    setSelected(null);
  };
  const move = (fid: string, to: number) => setForm((all) => {
    const from = all.findIndex((f) => f.id === fid);
    const firstCustom = all.findIndex((f) => !f.prefill);
    if (to < firstCustom || to >= all.length) return all;
    const next = [...all];
    const [f] = next.splice(from, 1);
    next.splice(to, 0, f);
    return next;
  });
  const save = () => {
    saveForm(event.id, form, role.personaName);
    showToast(`Form saved · ${form.length} fields`);
  };
  const back = () => (dirty ? setLeaving(true) : navigate('/services/events'));
  const current = form.find((f) => f.id === selected);

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Registration form"
        chip={`${form.length} fields`}
        subtitle={`${event.name} · ${eventDates(event)}`}
        tooltip="Known members only confirm the prefilled details. Guests fill everything in."
        actions={
          <>
            <button type="button" onClick={back} className={heroGhostButtonClass}>Back to events</button>
            <button type="button" onClick={() => navigate(`/services/events/${event.id}/edit`)} className={heroGhostButtonClass}>Edit event</button>
            <button type="button" disabled={!dirty || !!problem} onClick={save} className={`${heroPrimaryButtonClass} disabled:opacity-50`}><Save className="h-4 w-4" />Save form</button>
          </>
        }
      />

      {(dirty || problem) && (
        <div className={`flex flex-wrap items-center gap-3 rounded-[14px] px-4 py-3 text-[13px] font-semibold ${problem ? 'bg-[#FBE9E8] text-[#A42E27]' : 'bg-[#FDF1E1] text-[#945B12]'}`} role={problem ? 'alert' : 'status'}>
          {problem || 'Unsaved changes'}
          {dirty && <button type="button" onClick={() => { setForm(saved); setSelected(null); }} className="ml-auto inline-flex items-center gap-1 font-bold underline"><Undo2 className="h-3.5 w-3.5" />Discard</button>}
        </div>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 space-y-6 xl:col-span-7">
          <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6" aria-labelledby="fields-title">
            <div className="-mx-6 mb-4 flex items-center justify-between border-b border-[#EEF1F6] px-6 pb-4">
              <h3 id="fields-title" className="text-[15px] font-bold text-[#1B2A4E]">Fields</h3>
              <span className="text-[12px] font-semibold text-[#8A919A]">Drag or use the arrows to reorder</span>
            </div>
            <ol className="space-y-2">
              {form.map((f, i) => {
                const locked = !!f.prefill;
                const src = f.showIf && form.find((g) => g.id === f.showIf!.field);
                return (
                  <li
                    key={f.id}
                    draggable={!locked}
                    onDragStart={() => setDragId(f.id)}
                    onDragOver={(e) => !locked && dragId && e.preventDefault()}
                    onDrop={() => { if (dragId) move(dragId, i); setDragId(null); }}
                    onDragEnd={() => setDragId(null)}
                    className={`flex min-h-[56px] items-center gap-3 rounded-[12px] border px-3 py-2 transition-colors ${selected === f.id ? 'border-[#A6CE39] bg-[#A6CE39]/8' : 'border-[#DDE0E6] bg-white'} ${dragId === f.id ? 'opacity-40' : ''}`}
                  >
                    {locked ? <Lock className="h-4 w-4 shrink-0 text-[#8A919A]" aria-label="Default field" /> : <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-[#8A919A]" aria-hidden="true" />}
                    <button type="button" disabled={locked} onClick={() => setSelected(f.id)} className="min-w-0 flex-1 text-left disabled:cursor-default">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[13px] font-bold text-[#1B2A4E]">{f.label || 'Untitled'}</span>
                        {f.required && <span className="text-[#A42E27]" aria-label="required">*</span>}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#5C636B]">
                        {KIND_LABEL[f.kind]}
                        {locked && <span className="font-semibold text-[#4A6114]">Prefilled for members</span>}
                        {f.visibleTo === 'Coordinator only' && <span className="inline-flex items-center gap-0.5 font-semibold text-[#945B12]"><EyeOff className="h-3 w-3" />Coordinator only</span>}
                        {f.kind === 'guardian' && <span className="font-semibold text-[#2B4373]">Under 18 only</span>}
                        {src && <span className="inline-flex items-center gap-0.5 font-semibold text-[#2B4373]"><GitBranch className="h-3 w-3" />If {src.label} is {f.showIf!.equals}</span>}
                      </span>
                    </button>
                    {!locked && (
                      <span className="flex shrink-0">
                        <button type="button" aria-label={`Move ${f.label} up`} disabled={form[i - 1]?.prefill !== undefined || i === 0} onClick={() => move(f.id, i - 1)} className="flex h-9 w-9 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F2F4F8] disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Move ${f.label} down`} disabled={i === form.length - 1} onClick={() => move(f.id, i + 1)} className="flex h-9 w-9 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F2F4F8] disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Remove ${f.label}`} onClick={() => remove(f.id)} className="flex h-9 w-9 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 mb-2 text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">Add a field</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {FIELD_KINDS.map((k) => (
                <button key={k.kind} type="button" onClick={() => add(k.kind)} className="flex min-h-[52px] items-start gap-2 rounded-[12px] border border-dashed border-[#C3CCD9] px-3 py-2 text-left hover:border-[#A6CE39] hover:bg-[#F7F8FB]">
                  <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2B4373]" />
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-bold text-[#1B2A4E]">{k.label}</span>
                    <span className="block text-[11px] text-[#8A919A]">{k.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6" aria-labelledby="opts-title">
            <h3 id="opts-title" className="-mx-6 mb-4 border-b border-[#EEF1F6] px-6 pb-4 text-[15px] font-bold text-[#1B2A4E]">{current ? `Field options · ${KIND_LABEL[current.kind]}` : 'Field options'}</h3>
            {!current ? (
              <p className="text-[13px] text-[#5C636B]">Select a field to set its question, whether it is required, who sees it and when it shows. Default fields come from the person record and cannot be changed.</p>
            ) : (
              <FieldOptions f={current} form={form} onChange={(patch) => update(current.id, patch)} />
            )}
          </section>
        </div>

        <aside className="col-span-12 xl:col-span-5">
          <div className="xl:sticky xl:top-6">
            <PhonePreview e={event} form={form} />
          </div>
        </aside>
      </div>

      <Modal
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Leave without saving?"
        description="Your changes to the form will be lost."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLeaving(false)} className={ghostButton}>Keep editing</button>
            <button type="button" onClick={() => navigate('/services/events')} className={primaryButton}>Leave</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">Save first if you want to keep them.</p>
      </Modal>
      <ServicesToast message={toast} />
    </div>
  );
}

function FieldOptions({ f, form, onChange }: { f: FormField; form: FormField[]; onChange: (patch: Partial<FormField>) => void }) {
  const index = form.findIndex((g) => g.id === f.id);
  const sources = form.slice(0, index).filter((g) => CONDITIONAL.includes(g.kind) || g.prefill === 'gender' || g.prefill === 'branch');
  const src = f.showIf && form.find((g) => g.id === f.showIf!.field);
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="fo-label" className={labelClass}>Question</label>
        <input id="fo-label" value={f.label} onChange={(e) => onChange({ label: e.target.value })} className={inputClass} />
      </div>
      {(f.kind === 'dropdown' || f.kind === 'multi') && (
        <div>
          <p className={labelClass}>Options</p>
          <ul className="space-y-2">
            {(f.options ?? []).map((o, i) => (
              <li key={i} className="flex gap-2">
                <input aria-label={`Option ${i + 1}`} value={o} onChange={(e) => onChange({ options: f.options!.map((x, j) => (j === i ? e.target.value : x)) })} className={smallInput} />
                <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => onChange({ options: f.options!.filter((_, j) => j !== i) })} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => onChange({ options: [...(f.options ?? []), `Option ${(f.options?.length ?? 0) + 1}`] })} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline"><Plus className="h-3.5 w-3.5" />Add option</button>
        </div>
      )}
      {f.kind === 'consent' && (
        <div>
          <label htmlFor="fo-help" className={labelClass}>Consent text <span className="font-medium text-[#8A919A]">(shown behind an info tip)</span></label>
          <textarea id="fo-help" rows={3} value={f.help ?? ''} onChange={(e) => onChange({ help: e.target.value })} className={`${inputClass} h-auto py-2.5`} />
        </div>
      )}
      {f.kind === 'guardian' && <p className="rounded-[12px] bg-[#E8ECF5] px-3 py-2 text-[12.5px] font-semibold text-[#2B4373]">Asked only when the registrant's age is under 18.</p>}
      <Toggle on={f.required} onChange={(v) => onChange({ required: v })} label="Required" hint="The registrant cannot continue without answering." />
      <div>
        <p className={labelClass}>Visible to</p>
        <div className="flex flex-wrap gap-2">
          <Chip on={f.visibleTo === 'Registrant'} onClick={() => onChange({ visibleTo: 'Registrant' })}><Eye className="h-4 w-4" />Registrant</Chip>
          <Chip on={f.visibleTo === 'Coordinator only'} onClick={() => onChange({ visibleTo: 'Coordinator only', required: false })}><EyeOff className="h-4 w-4" />Coordinator only</Chip>
        </div>
        {f.visibleTo === 'Coordinator only' && <p className="mt-1 text-[12px] text-[#5C636B]">Hidden from the form; coordinators fill it in on the registration.</p>}
      </div>
      <div>
        <p className={labelClass}>Conditional logic</p>
        {sources.length === 0 ? (
          <p className="text-[12.5px] text-[#5C636B]">Add a yes/no or dropdown question above this one to show it only for certain answers.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#363F48]">
            <span>Show</span>
            <select aria-label="Show if question" value={f.showIf?.field ?? ''} onChange={(e) => onChange({ showIf: e.target.value ? { field: e.target.value, equals: '' } : undefined })} className={`${smallInput} w-auto`}>
              <option value="">always</option>
              {sources.map((s) => <option key={s.id} value={s.id}>if {s.label}</option>)}
            </select>
            {src && (
              <>
                <span>is</span>
                <select aria-label="Show if answer" value={f.showIf!.equals} onChange={(e) => onChange({ showIf: { field: src.id, equals: e.target.value } })} className={`${smallInput} w-auto`}>
                  <option value="">choose</option>
                  {optionsOf(src).map((o) => <option key={o}>{o}</option>)}
                </select>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** What the registrant sees on a phone, with the logic live. */
function PhonePreview({ e, form }: { e: ChurchEvent; form: FormField[] }) {
  const x = eventSetup(e);
  const [member, setMember] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [tip, setTip] = useState<string | null>(null);
  const get = (f: FormField) => answers[f.id] ?? (member && f.prefill ? PREFILL_FROM[f.prefill] : '');
  const set = (fid: string, v: string) => setAnswers((a) => ({ ...a, [fid]: v }));
  const ageField = form.find((f) => f.prefill === 'age');
  const age = Number(ageField ? get(ageField) : 99) || 99;
  const shown = form.filter((f) => f.visibleTo === 'Registrant' && (f.kind !== 'guardian' || age < 18) && (!f.showIf || (() => {
    const s = form.find((g) => g.id === f.showIf!.field);
    return !!s && get(s) === f.showIf!.equals;
  })()));
  const prefilled = shown.filter((f) => f.prefill);
  const custom = shown.filter((f) => !f.prefill || !member);
  const box = 'h-10 w-full rounded-[10px] border border-[#DDE0E6] bg-white px-3 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';
  const input = (f: FormField) => {
    const v = get(f);
    switch (f.kind) {
      case 'yesno':
        return <div className="flex gap-2">{['Yes', 'No'].map((o) => <button key={o} type="button" aria-pressed={v === o} onClick={() => set(f.id, o)} className={`h-10 flex-1 rounded-[10px] text-[13px] font-bold ${v === o ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#363F48]'}`}>{o}</button>)}</div>;
      case 'dropdown':
        return <select aria-label={f.label} value={v} onChange={(ev) => set(f.id, ev.target.value)} className={box}><option value="">Choose</option>{optionsOf(f).map((o) => <option key={o}>{o}</option>)}</select>;
      case 'multi':
        return <div className="flex flex-wrap gap-1.5">{optionsOf(f).map((o) => { const on = v.split('|').includes(o); return <button key={o} type="button" aria-pressed={on} onClick={() => set(f.id, on ? v.split('|').filter((y) => y && y !== o).join('|') : [...v.split('|').filter(Boolean), o].join('|'))} className={`rounded-full px-3 py-1.5 text-[12px] font-bold ${on ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] text-[#363F48]'}`}>{o}</button>; })}</div>;
      case 'tshirt':
        return <div className="flex flex-wrap gap-1.5">{TSHIRT_SIZES.map((o) => <button key={o} type="button" aria-pressed={v === o} onClick={() => set(f.id, o)} className={`h-9 w-11 rounded-[8px] text-[12px] font-bold ${v === o ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] text-[#363F48]'}`}>{o}</button>)}</div>;
      case 'date':
        return <input aria-label={f.label} type="date" value={v} onChange={(ev) => set(f.id, ev.target.value)} className={box} />;
      case 'number':
        return <input aria-label={f.label} inputMode="numeric" value={v} onChange={(ev) => set(f.id, ev.target.value.replace(/\D/g, ''))} className={box} />;
      case 'file':
        return <span className="flex h-10 items-center gap-2 rounded-[10px] border border-dashed border-[#C3CCD9] px-3 text-[12.5px] font-semibold text-[#5C636B]"><Paperclip className="h-4 w-4" />Attach photo or PDF</span>;
      case 'emergency':
      case 'guardian':
        return <div className="space-y-1.5"><input aria-label={`${f.label} name`} placeholder="Full name" className={box} /><input aria-label={`${f.label} phone`} placeholder="Phone" className={box} />{f.kind === 'guardian' && <label className="flex items-center gap-2 text-[12px] text-[#363F48]"><input type="checkbox" className="h-4 w-4 accent-[#A6CE39]" />I give consent as parent or guardian</label>}</div>;
      case 'medical':
        return <textarea aria-label={f.label} rows={2} placeholder="Allergies, conditions, diet" className={`${box} h-auto py-2`} />;
      case 'consent':
        return null;
      default:
        return <input aria-label={f.label} value={v} onChange={(ev) => set(f.id, ev.target.value)} className={box} />;
    }
  };
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">Phone preview</p>
        <div className="flex rounded-full bg-white p-1 ring-1 ring-[#E6EAF2]" role="group" aria-label="Preview as">
          {[true, false].map((m) => <button key={String(m)} type="button" aria-pressed={member === m} onClick={() => { setMember(m); setAnswers({}); }} className={`h-8 rounded-full px-3 text-[12px] font-bold ${member === m ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'}`}>{m ? 'Known member' : 'Guest'}</button>)}
        </div>
      </div>
      <div className="mx-auto w-full max-w-[340px] rounded-[40px] border-[10px] border-[#1B2A4E] bg-[#1B2A4E] shadow-[0_20px_50px_rgba(15,27,53,0.25)]">
        <div className="h-[640px] overflow-y-auto rounded-[30px] bg-[#F4F6FA]" aria-label="Registration form preview">
          <EventCover e={e} className="h-28" />
          <div className="space-y-4 p-4">
            <div>
              <p className="text-[17px] font-extrabold leading-tight text-[#1B2A4E]">{e.name}</p>
              <p className="mt-1 flex items-center gap-1 text-[12px] text-[#5C636B]"><CalendarDays className="h-3.5 w-3.5" />{eventDates(e)}</p>
              <p className="flex items-center gap-1 text-[12px] text-[#5C636B]"><MapPin className="h-3.5 w-3.5" />{e.venue}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {x.paid ? x.tickets.map((t) => <span key={t.id} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E] ring-1 ring-[#DDE0E6]">{t.name} GHS {t.price}</span>) : <span className="rounded-full bg-[#F1F8E0] px-2.5 py-1 text-[11px] font-bold text-[#4A6114]">{feeLabel(x)}</span>}
              </div>
            </div>
            {member && prefilled.length > 0 && (
              <div className="rounded-[14px] bg-white p-3 ring-1 ring-[#DDE0E6]">
                <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold text-[#4A6114]"><CheckCircle2 className="h-4 w-4" />Your details from your profile</p>
                <dl className="space-y-1 text-[12.5px]">
                  {prefilled.map((f) => (
                    <div key={f.id} className="flex justify-between gap-2"><dt className="text-[#5C636B]">{f.label}</dt><dd className="font-semibold text-[#1B2A4E]">{get(f)}</dd></div>
                  ))}
                </dl>
                <p className="mt-2 text-[11px] text-[#8A919A]">Just confirm. Wrong? Update your profile.</p>
              </div>
            )}
            {custom.map((f) => (
              <div key={f.id}>
                {f.kind === 'consent' ? (
                  <div className="flex items-start gap-2 text-[12.5px] text-[#363F48]">
                    <input type="checkbox" aria-label={f.label} className="mt-0.5 h-4 w-4 accent-[#A6CE39]" />
                    <span className="flex-1">{f.label}{f.required && <span className="text-[#A42E27]"> *</span>}</span>
                    <button type="button" aria-label="Read the terms" onClick={() => setTip(tip === f.id ? null : f.id)} className="text-[#2B4373]"><Info className="h-4 w-4" /></button>
                  </div>
                ) : (
                  <>
                    <p className="mb-1 text-[12.5px] font-bold text-[#1B2A4E]">{f.label}{f.required && <span className="text-[#A42E27]"> *</span>}</p>
                    {input(f)}
                  </>
                )}
                {tip === f.id && <p className="mt-1.5 rounded-[10px] bg-[#1B2A4E] px-3 py-2 text-[11.5px] text-white">{f.help}</p>}
              </div>
            ))}
            {!member && ageField && <p className="text-[11px] text-[#8A919A]">Tip: enter an age under 18 to see the guardian question.</p>}
            <button type="button" className="flex h-12 w-full items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"><Check className="h-4 w-4" />Continue</button>
          </div>
        </div>
      </div>
    </div>
  );
}
