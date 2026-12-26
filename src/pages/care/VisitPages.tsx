import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, ShieldCheck } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { DEMO_USERS, USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx } from '../../care/access';
import { addressFor, arrive, finish, logVisit, needsSecondPerson, overdue, planVisit, safetyCheck, VISIT_KINDS, VISIT_RESULTS, visitsFor } from '../../care/visits';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { Visit, VisitKind, VisitResult } from '../../care/types';
import { CCard } from './careUi';
import { btnGhost, btnMain, chip, fmtWhen, input, label } from './careStyles';

const nameOf = (id: string) => USER_BY_ID[id]?.name ?? 'Someone';
const carers = DEMO_USERS.filter((u) => u.status === 'Active' && u.assignments.some((a) => ['resident-pastor', 'associate-pastor', 'minister', 'deacon', 'general-overseer'].includes(a.roleId)));

function useView() {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx: CareCtx = useMemo(() => ({ ...careCtx(), grants: store.grants }), [store.grants]);
  return { user, store, ctx };
}

/** Checks for visits not finished in time, and alerts the lead once. SERVER: a scheduled job does this. */
function useSafetyCheck() {
  useEffect(() => {
    const tick = () => {
      const s = readCare();
      const next = safetyCheck(s, new Date().toISOString());
      if (next !== s) writeCare(next);
    };
    tick();
    const t = window.setInterval(tick, 60000);
    return () => window.clearInterval(t);
  }, []);
}

/* ---------------- one visit ---------------- */

export function VisitCard({ v }: { v: Visit }) {
  const { user, store, ctx } = useView();
  const [result, setResult] = useState<VisitResult | null>(null);
  const [next, setNext] = useState('');
  const [message, setMessage] = useState('');
  const onIt = v.carerIds.includes(user.id) && !v.result;
  const address = addressFor(user, v);
  const c = v.caseId ? store.cases.find((x) => x.id === v.caseId) : undefined;
  const late = overdue(v, ctx.now);
  const cur = () => readCare().visits.find((x) => x.id === v.id)!;
  const run = (res: ReturnType<typeof arrive>, done: string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
  };
  return (
    <li className="rounded-[14px] border border-[#DDE0E6] p-4" data-visit={v.id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[#1B2A4E]">
            {v.personName} <span className="font-semibold text-[#5C636B]">· {v.kind}</span>
          </p>
          <p className="text-[13px] text-[#363F48]">{fmtWhen(v.when)}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#5C636B]">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> {v.place}
          </p>
          {address && (
            <p className="mt-1 text-[13px] font-bold text-[#1B2A4E]" data-visit-address>
              Address: {address}
            </p>
          )}
          <p className="mt-1 text-[12.5px] text-[#8A919A]">
            {v.carerIds.map(nameOf).join(', ')}
            {v.purpose ? ` · ${v.purpose}` : ''}
            {c && canViewCare(user, c, ctx) ? ` · ${c.ref}` : ''}
          </p>
        </div>
        <span className="rounded-full bg-[#F4F6FA] px-2.5 py-1 text-[11.5px] font-bold text-[#5C636B]" data-visit-state>
          {v.result ?? (v.finishedAt ? 'Finished' : v.arrivedAt ? 'Arrived' : 'Planned')}
        </span>
      </div>
      {late && (
        <p className="mt-2 rounded-[10px] bg-[#1B2A4E] px-3 py-2 text-[13px] font-bold text-white" data-visit-late>
          Not finished yet. Check the carers are safe.
        </p>
      )}
      {v.result && v.nextDate && <p className="mt-2 text-[13px] text-[#363F48]">Next: {fmtWhen(v.nextDate + 'T09:00:00')}</p>}
      {onIt && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            {!v.arrivedAt && (
              <button type="button" className={btnMain} onClick={() => run(arrive(user, cur(), readCare(), careCtx()), 'Arrived. Tap Finished when you leave.')} data-visit-arrived>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Arrived
              </button>
            )}
            {v.arrivedAt && !v.finishedAt && (
              <button type="button" className={btnMain} onClick={() => run(finish(user, cur(), readCare(), careCtx()), 'Finished. Now log what happened.')} data-visit-finished>
                Finished
              </button>
            )}
          </div>
          {(v.finishedAt || !v.arrivedAt) && (
            <div>
              <p className={label}>Log result</p>
              <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Result">
                {VISIT_RESULTS.map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={result === r} onClick={() => setResult(r)} className={chip(result === r)} data-visit-result={r}>
                    {r}
                  </button>
                ))}
              </div>
              {result && (
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className={label}>
                    Next date
                    <input type="date" value={next} onChange={(e) => setNext(e.target.value)} className={`${input} mt-1 w-[180px]`} data-visit-next />
                  </label>
                  <button type="button" className={btnGhost} onClick={() => run(logVisit(user, cur(), result, next, readCare(), careCtx()), 'Visit logged.')} data-visit-log>
                    Save
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {message && (
        <p className="mt-2 text-[13px] font-bold text-[#1B2A4E]" role="status">
          {message}
        </p>
      )}
    </li>
  );
}

/* ---------------- plan a visit ---------------- */

export function PlanVisitForm({ caseRef, onDone }: { caseRef?: string; onDone?: () => void }) {
  const { user, store, ctx } = useView();
  const linked = caseRef ? store.cases.find((c) => c.ref === caseRef) : undefined;
  const kindOf = (t?: string): VisitKind => (t === 'Hospital visit' ? 'Hospital' : t === 'Bereavement' ? 'Bereavement' : 'Home');
  const [f, setF] = useState({ personName: linked?.personName ?? '', kind: kindOf(linked?.type), place: linked?.details?.hospital ? `${linked.details.hospital}${linked.details.ward ? `, ${linked.details.ward}` : ''}` : '', address: '', when: '', purpose: '', vulnerable: false, carerIds: [] as string[] });
  const [why, setWhy] = useState('');
  const second = needsSecondPerson(f.kind, f.vulnerable) && f.carerIds.filter((x) => x !== user.id).length === 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = planVisit(user, { ...f, caseId: linked?.id }, readCare(), ctx);
    if (!res.ok) return setWhy(res.why);
    writeCare(res.store);
    setWhy('');
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="mb-4 space-y-4 rounded-[14px] border border-[#DDE0E6] p-4" data-plan-visit>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Person
          <input value={f.personName} onChange={(e) => setF({ ...f, personName: e.target.value })} className={`${input} mt-1`} required data-visit-person />
        </label>
        <label className={label}>
          When
          <input type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} className={`${input} mt-1`} required data-visit-when />
        </label>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind of visit">
        {VISIT_KINDS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={f.kind === k} onClick={() => setF({ ...f, kind: k })} className={chip(f.kind === k)} data-visit-kind={k}>
            {k}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Place
          <input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} className={`${input} mt-1`} placeholder="Hospital and ward, or area" required data-visit-place />
        </label>
        <label className={label}>
          Address (only the carers on this visit see it, until it is logged)
          <input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} className={`${input} mt-1`} data-visit-addr />
        </label>
        <label className={label}>
          Purpose
          <input value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} className={`${input} mt-1`} placeholder="Pray and encourage" />
        </label>
        <label className={label}>
          Other carers
          <select value="" onChange={(e) => e.target.value && setF({ ...f, carerIds: [...f.carerIds, e.target.value] })} className={`${input} mt-1`} data-visit-carer>
            <option value="">Add a carer</option>
            {carers
              .filter((u) => u.id !== user.id && !f.carerIds.includes(u.id))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      {f.carerIds.length > 0 && <p className="text-[13px] text-[#363F48]">With {f.carerIds.map(nameOf).join(', ')}</p>}
      <label className="flex min-h-[44px] items-center gap-3 text-[13.5px] font-bold text-[#1B2A4E]">
        <input type="checkbox" checked={f.vulnerable} onChange={(e) => setF({ ...f, vulnerable: e.target.checked })} className="h-5 w-5 accent-[#A6CE39]" data-visit-vulnerable />
        Visiting a child or a vulnerable adult
      </label>
      {second && (
        <p className="rounded-[12px] bg-[#F4F6FA] px-4 py-3 text-[13.5px] font-bold text-[#1B2A4E]" data-second-person>
          We suggest taking a second person on {f.vulnerable ? 'a visit to a child or vulnerable adult' : 'home visits'}. Add a carer above.
        </p>
      )}
      {why && (
        <p className="text-[13.5px] font-bold text-[#1B2A4E]" role="alert">
          {why}
        </p>
      )}
      <button type="submit" className={btnMain} data-visit-save>
        Plan visit
      </button>
    </form>
  );
}

/* ---------------- calendar and lists ---------------- */

const mondayOf = (iso: string) => {
  const d = new Date(iso.slice(0, 10) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
};

export function VisitsPage({ variant }: { variant: 'calendar' | 'mine' | VisitKind }) {
  const { user, store, ctx } = useView();
  useSafetyCheck();
  const [planning, setPlanning] = useState(false);
  const [week, setWeek] = useState(0);
  const all = useMemo(() => visitsFor(user, store, ctx), [user, store, ctx]);
  const list = variant === 'calendar' ? all : variant === 'mine' ? all.filter((v) => v.carerIds.includes(user.id)) : all.filter((v) => v.kind === variant);
  const start = mondayOf(ctx.now);
  start.setUTCDate(start.getUTCDate() + week * 7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  const upcoming = list.filter((v) => !v.result);
  const done = list.filter((v) => v.result);

  return (
    <div className="space-y-6" data-visits={variant}>
      <CCard
        title={variant === 'calendar' ? 'Visits' : variant === 'mine' ? 'My visits' : `${variant} visits`}
        action={
          <button type="button" className={btnMain} onClick={() => setPlanning((p) => !p)} aria-expanded={planning} data-plan-open>
            Plan a visit
          </button>
        }
      >
        {planning && <PlanVisitForm onDone={() => setPlanning(false)} />}
        {variant === 'calendar' && (
          <div data-calendar>
            <div className="mb-3 flex items-center justify-between gap-2">
              <button type="button" className={btnGhost} onClick={() => setWeek(week - 1)} aria-label="Previous week">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="text-[14px] font-bold text-[#1B2A4E]">
                Week of {new Date(days[0] + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
              </p>
              <button type="button" className={btnGhost} onClick={() => setWeek(week + 1)} aria-label="Next week">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <ol className="grid gap-2 sm:grid-cols-7">
              {days.map((d) => {
                const items = list.filter((v) => v.when.slice(0, 10) === d);
                return (
                  <li key={d} className={`min-h-[84px] rounded-[12px] border p-2 ${d === ctx.now.slice(0, 10) ? 'border-[#A6CE39] bg-[#F1F8E0]' : 'border-[#EEF0F4]'}`} data-day={d}>
                    <p className="text-[12px] font-bold text-[#5C636B]">{new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}</p>
                    {items.map((v) => (
                      <p key={v.id} className="mt-1 truncate rounded-[8px] bg-[#E8ECF5] px-2 py-1 text-[12px] font-bold text-[#1B2A4E]">
                        {new Date(v.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} {v.personName}
                      </p>
                    ))}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </CCard>
      <CCard title="Coming up">
        {upcoming.length ? (
          <ul className="space-y-3">
            {upcoming.map((v) => (
              <VisitCard key={v.id} v={v} />
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-[#5C636B]">No visits planned.</p>
        )}
      </CCard>
      {done.length > 0 && (
        <CCard title="Logged">
          <ul className="space-y-3">
            {done.map((v) => (
              <VisitCard key={v.id} v={v} />
            ))}
          </ul>
        </CCard>
      )}
    </div>
  );
}
