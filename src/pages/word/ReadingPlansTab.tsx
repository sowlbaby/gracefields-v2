import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { CANON } from '../../word/canon';
import { useWordMgmt } from '../../word/management';
import { approvePlan, checkPlan, coversWholeBible, FORM_LABEL, planDays, PlanForm, plansOf, ReadingPlan, sequentialDays } from '../../word/plans';

const input = 'h-10 rounded-lg border border-[#DDE0E6] px-3 text-[13px]';

/** M6: church reading plans with automatic checks. Publishing needs a second person and locks the version. */
export function ReadingPlansTab() {
  const { state, update } = useWordMgmt();
  const { user } = useSettings();
  const plans = plansOf(state);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [intro, setIntro] = useState('');
  const [from, setFrom] = useState('JHN');
  const [to, setTo] = useState('JHN');
  const [perDay, setPerDay] = useState(1);
  const [form, setForm] = useState<PlanForm>('everyday');
  const [start, setStart] = useState('2027-01-04');
  const draft = sequentialDays(from, to, perDay);
  const draftCheck = checkPlan(draft, false);
  const save = (next: ReadingPlan[]) => update((cur) => ({ ...cur, plans: next }));

  const create = () => {
    if (!name.trim()) return setNotice('Give the plan a name.');
    if (!draft.length || !draftCheck.ok) return setNotice('The chosen books do not make a valid plan.');
    const plan: ReadingPlan = {
      id: `plan-${Date.now()}`,
      name: name.trim(),
      purpose: purpose.trim(),
      intro: intro.trim(),
      readingTime: `${perDay} chapter${perDay > 1 ? 's' : ''} a day, ${draft.length} readings`,
      forms: [form],
      days: draft,
      churchStart: start,
      createdBy: user.id,
      status: 'Needs approval',
      approvals: [],
      version: 1,
    };
    save([...plans, plan]);
    setName('');
    setPurpose('');
    setIntro('');
    setNotice(`${plan.name} is waiting for approval.`);
  };

  return (
    <div className="space-y-6" data-word-plans-admin>
      <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
        <h2 className="text-[17px] font-bold text-[#1B2A4E]">Reading plans</h2>
        <p className="mt-1 text-[13px] text-[#5C636B]">
          Members choose from published plans. Each plan is checked for missing, repeated and wrong chapters and for days that are too long. Publishing locks the version: changes apply to new readers, and members already reading keep their days.
        </p>
      </section>

      {notice && <div className="rounded-xl border border-[#DDE0E6] bg-white px-4 py-3 text-[13px] font-medium text-[#1B2A4E]" role="status">{notice}</div>}

      <section className="divide-y divide-[#ECEEF2] overflow-hidden rounded-2xl border border-[#DDE0E6] bg-white">
        {plans.map((p) => {
          const days = planDays(p, p.forms[0]);
          const c = checkPlan(days, coversWholeBible(p));
          const problems = [
            c.missing.length && `${c.missing.length} chapters missing`,
            c.repeated.length && `${c.repeated.length} repeated`,
            c.wrongRefs.length && `${c.wrongRefs.length} wrong references`,
            c.emptyDays.length && `${c.emptyDays.length} empty days`,
            c.longDays.length && `${c.longDays.length} days too long`,
          ].filter(Boolean);
          return (
            <div key={p.id} className="flex flex-wrap items-start justify-between gap-4 p-5" data-plan-row={p.id}>
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-bold text-[#1B2A4E]">{p.name}</span>
                  <span className="rounded-full bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-semibold text-[#5C636B]">{p.status} · version {p.version}</span>
                  <span className="rounded-full bg-[#E1F3F1] px-2 py-0.5 text-[11px] font-semibold text-[#1B2A4E]">{p.forms.map((f) => FORM_LABEL[f]).join(' or ')}</span>
                </div>
                <p className="mt-1 text-[13px] text-[#2F3640]">{p.readingTime} · {days.length} readings · church dates from {p.churchStart}</p>
                <p className={`mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold ${problems.length ? 'text-[#B42318]' : 'text-[#1E7B4F]'}`} data-plan-check={problems.length ? 'fail' : 'pass'}>
                  {problems.length ? <AlertTriangle className="h-4 w-4" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  {problems.length ? problems.join(', ') : coversWholeBible(p) ? 'All 1,189 chapters, each once' : 'Checks passed'}
                </p>
              </div>
              {p.status === 'Needs approval' && p.createdBy !== user.id && (
                <button
                  type="button"
                  onClick={() => {
                    const r = approvePlan(p, user.id, user.name, new Date().toISOString());
                    if (!r.ok) return setNotice(r.error);
                    save(plans.map((x) => (x.id === p.id ? r.plan : x)));
                    setNotice(`${p.name} is approved and published.`);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1B2A4E] px-3 text-[12px] font-semibold text-white"
                  data-plan-approve={p.id}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Approve and publish
                </button>
              )}
              {p.status === 'Needs approval' && p.createdBy === user.id && <span className="text-[12px] font-semibold text-[#5C636B]">Waiting for another approver</span>}
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
        <h3 className="text-[15px] font-bold text-[#1B2A4E]">Create a church plan</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-[13px]"><span className="block font-semibold text-[#1B2A4E]">Name</span><input value={name} onChange={(e) => setName(e.target.value)} className={`${input} w-full`} /></label>
          <label className="space-y-1 text-[13px]"><span className="block font-semibold text-[#1B2A4E]">Purpose</span><input value={purpose} onChange={(e) => setPurpose(e.target.value)} className={`${input} w-full`} /></label>
          <label className="space-y-1 text-[13px] md:col-span-2"><span className="block font-semibold text-[#1B2A4E]">Introduction</span><input value={intro} onChange={(e) => setIntro(e.target.value)} className={`${input} w-full`} /></label>
          <label className="space-y-1 text-[13px]"><span className="block font-semibold text-[#1B2A4E]">From book</span>
            <select value={from} onChange={(e) => setFrom(e.target.value)} className={`${input} w-full`}>{CANON.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select>
          </label>
          <label className="space-y-1 text-[13px]"><span className="block font-semibold text-[#1B2A4E]">To book</span>
            <select value={to} onChange={(e) => setTo(e.target.value)} className={`${input} w-full`}>{CANON.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select>
          </label>
          <label className="space-y-1 text-[13px]"><span className="block font-semibold text-[#1B2A4E]">Chapters a day</span><input type="number" min={1} max={6} value={perDay} onChange={(e) => setPerDay(Math.max(1, Math.min(6, Number(e.target.value) || 1)))} className={`${input} w-full`} /></label>
          <label className="space-y-1 text-[13px]"><span className="block font-semibold text-[#1B2A4E]">Days</span>
            <select value={form} onChange={(e) => setForm(e.target.value as PlanForm)} className={`${input} w-full`}>
              {(['everyday', 'rest', 'weekdays'] as PlanForm[]).map((f) => <option key={f} value={f}>{FORM_LABEL[f]}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-[13px]"><span className="block font-semibold text-[#1B2A4E]">Church start date</span><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={`${input} w-full`} /></label>
        </div>
        <p className="mt-3 text-[13px] text-[#5C636B]" data-plan-draft-check>{draft.length ? `${draft.length} readings. ${draftCheck.ok ? 'Checks passed.' : 'The checks found a problem.'}` : 'Choose a From book that comes before the To book.'}</p>
        <button type="button" onClick={create} className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1B2A4E] px-4 text-[13px] font-semibold text-white" data-plan-create>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Send for approval
        </button>
      </section>
    </div>
  );
}
