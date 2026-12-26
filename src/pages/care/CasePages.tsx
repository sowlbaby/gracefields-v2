import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Plus } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { usePeople } from '../../context/PeopleContext';
import { useSensitiveViewLog } from '../../settings/useProcessRules';
import { DEMO_USERS, USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx } from '../../care/access';
import { viewLine } from '../../care/log';
import {
  acceptHandover,
  addAction,
  addNote,
  addReferral,
  addSession,
  cancelHandover,
  canWorkCase,
  casesFor,
  closeCase,
  editNote,
  inviteCarer,
  isLead,
  markReminder,
  memberRecordUpdated,
  NEW_CASE_TYPES,
  newCase,
  NewCase,
  NOTE_TIPS,
  NOTE_TYPES,
  noteLocked,
  notesFor,
  pauseCelebrations,
  peopleWithAccess,
  removeAccess,
  reopenCase,
  setNextStep,
  startHandover,
  stopJointSessions,
  toggleAction,
  updateDetails,
} from '../../care/cases';
import { canFlag } from '../../care/flag';
import { initials } from '../../care/requests';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { CareCase, CaseDetails, CaseType, NoteType } from '../../care/types';
import { visitsFor } from '../../care/visits';
import { CCard, NotFound, PrivacyBadge } from './careUi';
import { area, btnGhost, btnMain, chip, fmtDay, fmtWhen, input, label } from './careStyles';
import { WorriedLink } from './SafeguardingPages';
import { PlanVisitForm, VisitCard } from './VisitPages';

const nameOf = (id?: string) => (id ? USER_BY_ID[id]?.name ?? 'Someone' : 'Nobody');
const carers = DEMO_USERS.filter((u) => u.status === 'Active' && u.assignments.some((a) => ['resident-pastor', 'associate-pastor', 'minister', 'deacon', 'general-overseer'].includes(a.roleId)));

function useView() {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx: CareCtx = useMemo(() => ({ ...careCtx(), grants: store.grants }), [store.grants]);
  return { user, store, ctx };
}

type R<T> = { ok: true; store: ReturnType<typeof readCare>; value: T } | { ok: false; why: string };
function useRun() {
  const [message, setMessage] = useState('');
  const run = <T,>(res: R<T>, done: string, after?: () => void) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
    after?.();
  };
  return { message, setMessage, run };
}

const Msg = ({ m }: { m: string }) =>
  m ? (
    <p className="text-[13px] font-bold text-[#1B2A4E]" role="status" data-case-message>
      {m}
    </p>
  ) : null;

/* ---------------- lists ---------------- */

function CaseRow({ c, href }: { c: CareCase; href?: string }) {
  const body = (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8ECF5] text-[13px] font-bold text-[#2B4373]" aria-hidden="true">
        {initials(c.personName)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold text-[#1B2A4E]">{c.personName}</span>
        <span className="block truncate text-[12.5px] text-[#5C636B]">
          {c.type} · {nameOf(c.leadId)} · {c.status === 'Closed' ? `Closed${c.closedReason ? `: ${c.closedReason}` : ''}` : `${c.nextStep}${c.nextDate ? ` · ${fmtDay(c.nextDate)}` : ''}`}
        </span>
      </span>
      <span className="flex items-center gap-2">
        {c.urgent && c.status !== 'Closed' && <span className="rounded-full bg-[#1B2A4E] px-2.5 py-1 text-[11.5px] font-bold text-white">Urgent</span>}
        <PrivacyBadge level={c.privacy} />
        <span className="rounded-full bg-[#F4F6FA] px-2.5 py-1 text-[11.5px] font-bold text-[#5C636B]">{c.status}</span>
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link to={href} className="flex flex-wrap items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]" data-case-row={c.ref}>
          {body}
        </Link>
      ) : (
        <div className="flex flex-wrap items-center gap-3 py-3" data-case-overview={c.ref}>
          {body}
        </div>
      )}
    </li>
  );
}

export function CaseListPage({ variant }: { variant: 'open' | 'closed' | 'mine' }) {
  const { user, store, ctx } = useView();
  const { mine, overview } = useMemo(() => casesFor(user, store, ctx), [user, store, ctx]);
  const pick = (list: CareCase[]) => (variant === 'closed' ? list.filter((c) => c.status === 'Closed') : list.filter((c) => c.status !== 'Closed'));
  const tab = variant === 'mine' ? 'my-care' : 'cases';
  const own = pick(variant === 'mine' ? mine.filter((c) => c.leadId === user.id || c.supportIds.includes(user.id) || canViewCare(user, c, ctx)) : mine);
  const others = variant === 'mine' ? [] : pick(overview);
  return (
    <div className="space-y-6" data-case-list={variant}>
      <CCard
        title={variant === 'closed' ? 'Closed cases' : variant === 'mine' ? 'My cases' : 'Open cases'}
        action={
          canFlag(user) && variant !== 'closed' ? (
            <Link to="/care/cases/new" className={btnMain} data-new-case>
              <Plus className="h-4 w-4" aria-hidden="true" /> New case
            </Link>
          ) : undefined
        }
      >
        {own.length ? (
          <ul className="divide-y divide-[#EEF0F4]">
            {own.map((c) => (
              <CaseRow key={c.id} c={c} href={`/care/${tab}/case/${c.ref}`} />
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-[#5C636B]">{variant === 'closed' ? 'No closed cases.' : 'No one is waiting.'}</p>
        )}
      </CCard>
      {others.length > 0 && (
        <CCard title="Branch overview" data-overview>
          <p className="mb-2 text-[13px] text-[#5C636B]">Cases in your branch led by others. Notes stay with the people on each case.</p>
          <ul className="divide-y divide-[#EEF0F4]">
            {others.map((c) => (
              <CaseRow key={c.id} c={c} />
            ))}
          </ul>
        </CCard>
      )}
    </div>
  );
}

/* ---------------- PC11: new case, by type ---------------- */

const Check = ({ on, set, children, ...rest }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode } & Record<`data-${string}`, string>) => (
  <label className="flex min-h-[44px] items-center gap-3 text-[13.5px] font-bold text-[#1B2A4E]">
    <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#A6CE39]" {...rest} />
    <span>{children}</span>
  </label>
);

export function NewCasePage() {
  const { user } = useView();
  const navigate = useNavigate();
  const { people } = usePeople();
  const [form, setForm] = useState<NewCase>({ personName: '', type: 'Counselling', privacy: 'pastors', urgent: false, nextStep: '', details: {}, people: ['', ''], consentFrom: [] });
  const [why, setWhy] = useState('');
  if (!canFlag(user)) return <NotFound />;
  const d = form.details;
  const set = (patch: Partial<NewCase>) => setForm((f) => ({ ...f, ...patch }));
  const det = (patch: CaseDetails) => setForm((f) => ({ ...f, details: { ...f.details, ...patch } }));
  const match = people.find((p) => p.fullName.toLowerCase() === form.personName.trim().toLowerCase());

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = newCase(user, { ...form, personId: match?.id }, readCare(), careCtx());
    if (!res.ok) return setWhy(res.why);
    writeCare(res.store);
    navigate(`/care/cases/case/${res.value.ref}`);
  };
  const people2 = form.people ?? [];

  return (
    <form onSubmit={submit} className="space-y-6" data-new-case-form>
      <CCard title="New case">
        <div className="space-y-4">
          <div>
            <p className={label}>Type</p>
            <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Case type">
              {NEW_CASE_TYPES.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={form.type === t} onClick={() => set({ type: t as CaseType, details: {} })} className={chip(form.type === t)} data-case-type={t}>
                  {t}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12.5px] text-[#5C636B]">Welfare help has its own form under Welfare.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              {form.type === 'Marriage and family' ? 'Family or household name' : 'Person'}
              <input list="case-people" value={form.personName} onChange={(e) => set({ personName: e.target.value })} className={`${input} mt-1`} required data-case-person />
              <datalist id="case-people">
                {people.slice(0, 200).map((p) => (
                  <option key={p.id} value={p.fullName} />
                ))}
              </datalist>
            </label>
            <label className={label}>
              Who may see it
              <select value={form.privacy} onChange={(e) => set({ privacy: e.target.value as 'pastors' | 'private' })} className={`${input} mt-1`} data-case-privacy>
                <option value="pastors">Pastors only: the carers named on it</option>
                <option value="private">Private: only you and people you add</option>
              </select>
            </label>
          </div>
          <Check on={form.urgent} set={(v) => set({ urgent: v })}>
            Urgent
          </Check>
        </div>
      </CCard>

      {form.type === 'Counselling' && (
        <CCard title="Counselling">
          <Check on={!!d.consentToNotes} set={(v) => det({ consentToNotes: v })} data-consent-notes="1">
            The person agreed that notes may be kept (required)
          </Check>
          <Check on={!!d.limitsExplained} set={(v) => det({ limitsExplained: v })} data-limits="1">
            I explained the limits of confidentiality: I will keep this private unless someone is at risk of harm (required)
          </Check>
          <label className={`${label} mt-3 max-w-[240px]`}>
            Sessions planned
            <input type="number" min={1} max={20} value={d.sessionsPlanned ?? ''} onChange={(e) => det({ sessionsPlanned: Number(e.target.value) || undefined })} className={`${input} mt-1`} />
          </label>
        </CCard>
      )}

      {form.type === 'Hospital visit' && (
        <CCard title="Hospital visit">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className={label}>
              Hospital
              <input value={d.hospital ?? ''} onChange={(e) => det({ hospital: e.target.value })} className={`${input} mt-1`} required data-hospital />
            </label>
            <label className={label}>
              Ward
              <input value={d.ward ?? ''} onChange={(e) => det({ ward: e.target.value })} className={`${input} mt-1`} />
            </label>
            <label className={label}>
              Visiting hours
              <input value={d.visitingHours ?? ''} onChange={(e) => det({ visitingHours: e.target.value })} className={`${input} mt-1`} placeholder="3 PM to 5 PM" />
            </label>
          </div>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            <Check on={!!d.permissionToVisit} set={(v) => det({ permissionToVisit: v })}>
              The person or family agreed to visits
            </Check>
            <Check on={!!d.permissionToShare} set={(v) => det({ permissionToShare: v })}>
              They agreed the church may be told
            </Check>
          </div>
          <label className={`${label} mt-3`}>
            Health details, only if the person wants them recorded
            <input value={d.healthNoteWanted ?? ''} onChange={(e) => det({ healthNoteWanted: e.target.value })} className={`${input} mt-1`} placeholder="Leave empty unless they asked" />
          </label>
        </CCard>
      )}

      {form.type === 'Bereavement' && (
        <CCard title="Bereavement">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Who died
              <input value={d.deceasedName ?? ''} onChange={(e) => det({ deceasedName: e.target.value })} className={`${input} mt-1`} required data-deceased />
            </label>
            <label className={label}>
              Relationship
              <input value={d.relationship ?? ''} onChange={(e) => det({ relationship: e.target.value })} className={`${input} mt-1`} placeholder="Mother, husband, child" />
            </label>
            <label className={label}>
              Family contact
              <input value={d.familyContact ?? ''} onChange={(e) => det({ familyContact: e.target.value })} className={`${input} mt-1`} />
            </label>
            <label className={label}>
              Date of death
              <input type="date" value={d.dateOfDeath ?? ''} onChange={(e) => det({ dateOfDeath: e.target.value })} className={`${input} mt-1`} />
            </label>
            <label className={label}>
              Funeral date
              <input type="date" value={d.funeralDate ?? ''} onChange={(e) => det({ funeralDate: e.target.value })} className={`${input} mt-1`} />
            </label>
            <label className={label}>
              Burial date
              <input type="date" value={d.burialDate ?? ''} onChange={(e) => det({ burialDate: e.target.value })} className={`${input} mt-1`} />
            </label>
          </div>
          <label className={`${label} mt-3`}>
            Church support
            <input value={d.churchSupport ?? ''} onChange={(e) => det({ churchSupport: e.target.value })} className={`${input} mt-1`} placeholder="Choir, ushers, meals" />
          </label>
          <p className="mt-3 text-[12.5px] text-[#5C636B]">Reminders are set for 1 week, 1 month, 3 months and 1 year. If the person who died was a member, you can update their record from the case once you have confirmed with the family.</p>
        </CCard>
      )}

      {form.type === 'Marriage and family' && (
        <CCard title="People involved">
          <p className="text-[13px] text-[#5C636B]">Each person gives their own consent. Their notes are kept apart, and one person’s notes are never shown to another.</p>
          <div className="mt-3 space-y-3">
            {people2.map((p, i) => (
              <div key={i} className="flex flex-wrap items-center gap-3">
                <input value={p} onChange={(e) => set({ people: people2.map((x, j) => (j === i ? e.target.value : x)), consentFrom: (form.consentFrom ?? []).filter((x) => x !== p) })} className={`${input} max-w-[280px]`} placeholder={`Person ${i + 1}`} aria-label={`Person ${i + 1}`} data-family-person={i} />
                <Check on={!!p && (form.consentFrom ?? []).includes(p)} set={(v) => set({ consentFrom: v ? [...(form.consentFrom ?? []), p] : (form.consentFrom ?? []).filter((x) => x !== p) })} data-family-consent={String(i)}>
                  Gave consent
                </Check>
              </div>
            ))}
            <button type="button" className={btnGhost} onClick={() => set({ people: [...people2, ''] })}>
              Add a person
            </button>
          </div>
        </CCard>
      )}

      <CCard title="First step">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Next step
            <input value={form.nextStep} onChange={(e) => set({ nextStep: e.target.value })} className={`${input} mt-1`} placeholder="Make first contact" />
          </label>
          <label className={label}>
            When
            <input type="date" value={form.nextDate ?? ''} onChange={(e) => set({ nextDate: e.target.value })} className={`${input} mt-1`} />
          </label>
        </div>
      </CCard>
      {why && (
        <p className="text-[13.5px] font-bold text-[#1B2A4E]" role="alert">
          {why}
        </p>
      )}
      <button type="submit" className={btnMain} data-case-save>
        Open case
      </button>
    </form>
  );
}

/* ---------------- PC10: the case workspace ---------------- */

const SECTIONS = ['Summary', 'Notes', 'Visits and sessions', 'Actions', 'Referrals', 'People with access', 'History'] as const;
type Section = (typeof SECTIONS)[number];

export function CaseWorkspace({ refId }: { refId: string }) {
  const { user, store, ctx } = useView();
  const c = store.cases.find((x) => x.ref === refId);
  const allowed = canViewCare(user, c, ctx);
  const logView = useSensitiveViewLog();
  const logged = useRef('');
  const hadAccess = useRef(false);
  const [section, setSection] = useState<Section>('Summary');
  const { message, run } = useRun();

  useEffect(() => {
    if (c && allowed && logged.current !== c.id) {
      logged.current = c.id;
      const line = viewLine(c);
      logView(line.what, line.record);
    }
  }, [c, allowed, logView]);
  if (allowed) hadAccess.current = true;

  if (!c || !allowed)
    return hadAccess.current ? (
      <CCard data-access-ended>
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 text-[#2B4373]" aria-hidden="true" />
          <div>
            <h1 className="text-[18px] font-bold text-[#1B2A4E]">Your access to this case has ended</h1>
            <p className="mt-1 text-[14px] text-[#5C636B]">The lead carer changed who is on the case. Nothing from it stays on this screen.</p>
            <Link to="/care" className={`${btnGhost} mt-4`}>
              Back to my care
            </Link>
          </div>
        </div>
      </CCard>
    ) : (
      <NotFound />
    );

  const cur = () => readCare().cases.find((x) => x.id === c.id)!;
  const s = () => readCare();
  const lead = isLead(user, c);
  const work = canWorkCase(user, c, ctx);
  const closed = c.status === 'Closed';

  return (
    <div className="space-y-6" data-case={c.ref}>
      <CCard>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[20px] font-bold text-[#1B2A4E]">{c.personName}</h1>
              <PrivacyBadge level={c.privacy} />
              <span className="rounded-full bg-[#F4F6FA] px-2.5 py-1 text-[11.5px] font-bold text-[#5C636B]" data-case-status>
                {c.status}
              </span>
            </div>
            <p className="mt-1 text-[13px] text-[#5C636B]">
              {c.ref} · {c.type} · Lead carer {nameOf(c.leadId)}
            </p>
            <p className="mt-1 text-[14px] font-bold text-[#1B2A4E]" data-case-next>
              {closed ? `Closed${c.closedReason ? `: ${c.closedReason}` : ''}` : `Next: ${c.nextStep}${c.nextDate ? ` · ${fmtDay(c.nextDate)}` : ''}`}
            </p>
          </div>
          {c.handover?.toId === user.id ? (
            <button type="button" className={btnMain} onClick={() => run(acceptHandover(user, cur(), s(), ctx), 'You now lead this case.')} data-accept-handover>
              Accept handover
            </button>
          ) : (
            work && !closed && (
              <button type="button" className={btnMain} onClick={() => setSection('Notes')} data-case-main>
                Add a note
              </button>
            )
          )}
        </div>
        {c.handover && (
          <div className="mt-4 rounded-[12px] bg-[#F4F6FA] p-4 text-[13.5px] text-[#363F48]" data-handover>
            <p className="font-bold text-[#1B2A4E]">Handover to {nameOf(c.handover.toId)}, waiting to accept</p>
            <p className="mt-1">{c.handover.summary}</p>
            {lead && (
              <button type="button" className={`${btnGhost} mt-3`} onClick={() => run(cancelHandover(user, cur(), s(), ctx), 'Handover cancelled.')}>
                Cancel handover
              </button>
            )}
          </div>
        )}
        <div className="mt-3">
          <Msg m={message} />
        </div>
      </CCard>

      <nav aria-label="Case sections" className="gf-no-scrollbar -mx-1 overflow-x-auto px-1">
        <div className="inline-flex gap-2" role="tablist">
          {SECTIONS.map((x) => (
            <button key={x} type="button" role="tab" aria-selected={section === x} onClick={() => setSection(x)} className={`${chip(section === x)} whitespace-nowrap`} data-case-section={x}>
              {x}
            </button>
          ))}
        </div>
      </nav>

      {section === 'Summary' && <Summary c={c} run={run} />}
      {section === 'Notes' && <Notes c={c} run={run} />}
      {section === 'Visits and sessions' && <Sessions c={c} run={run} />}
      {section === 'Actions' && <Actions c={c} run={run} />}
      {section === 'Referrals' && <Referrals c={c} run={run} />}
      {section === 'People with access' && <Access c={c} run={run} />}
      {section === 'History' && (
        <CCard title="History">
          <ol className="space-y-2" data-case-history>
            {[...(c.history ?? [{ at: c.createdAt, by: c.leadId, action: 'Case opened' }])].reverse().map((h, i) => (
              <li key={i} className="flex flex-wrap gap-x-3 text-[13.5px]">
                <span className="w-[150px] shrink-0 text-[12.5px] text-[#8A919A]">{fmtWhen(h.at)}</span>
                <span className="text-[#363F48]">
                  {h.action} <span className="text-[#8A919A]">· {nameOf(h.by)}</span>
                </span>
              </li>
            ))}
          </ol>
        </CCard>
      )}
    </div>
  );
}

type Run = ReturnType<typeof useRun>['run'];

function Summary({ c, run }: { c: CareCase; run: Run }) {
  const { user, ctx } = useView();
  const { people, updatePerson } = usePeople();
  const work = canWorkCase(user, c, ctx);
  const lead = isLead(user, c);
  const closed = c.status === 'Closed';
  const [step, setStep] = useState(c.nextStep);
  const [date, setDate] = useState(c.nextDate ?? '');
  const [reason, setReason] = useState('');
  const [toId, setToId] = useState('');
  const [summary, setSummary] = useState('');
  const [pauseNames, setPauseNames] = useState(c.messagePause?.names.join(', ') ?? c.details?.familyContact ?? '');
  const [pauseUntil, setPauseUntil] = useState(c.messagePause?.until ?? '');
  const [memberId, setMemberId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [discharge, setDischarge] = useState(c.details?.dischargeDate ?? '');
  const [follow, setFollow] = useState(c.details?.homeFollowUp ?? '');
  const cur = () => readCare().cases.find((x) => x.id === c.id)!;
  const s = () => readCare();
  const d = c.details ?? {};
  const facts: [string, string | undefined][] =
    c.type === 'Counselling'
      ? [
          ['Consent to keep notes', d.consentToNotes ? 'Yes' : 'No'],
          ['Limits of confidentiality explained', d.limitsExplained ? 'Yes' : 'No'],
          ['Sessions planned', d.sessionsPlanned ? String(d.sessionsPlanned) : undefined],
        ]
      : c.type === 'Hospital visit'
        ? [
            ['Hospital', d.hospital],
            ['Ward', d.ward],
            ['Visiting hours', d.visitingHours],
            ['Permission to visit', d.permissionToVisit ? 'Yes' : 'No'],
            ['Permission to share', d.permissionToShare ? 'Yes' : 'No'],
            ['Health details (the person asked for these to be kept)', d.healthNoteWanted],
            ['Discharge date', fmtDay(d.dischargeDate) || undefined],
            ['Home follow up', d.homeFollowUp],
          ]
        : c.type === 'Bereavement'
          ? [
              ['Who died', d.deceasedName],
              ['Relationship', d.relationship],
              ['Family contact', d.familyContact],
              ['Date of death', fmtDay(d.dateOfDeath) || undefined],
              ['Funeral', fmtDay(d.funeralDate) || undefined],
              ['Burial', fmtDay(d.burialDate) || undefined],
              ['Church support', d.churchSupport],
            ]
          : c.type === 'Marriage and family'
            ? [
                ['People involved', c.people?.join(', ')],
                ['Consent from', c.consentFrom?.join(', ')],
                ['Joint sessions', c.jointStopped ? 'Stopped' : 'Allowed'],
              ]
            : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <CCard title={c.type}>
          {facts.filter(([, v]) => v).length ? (
            <dl className="grid gap-3 sm:grid-cols-2" data-case-facts>
              {facts
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[12px] font-bold text-[#8A919A]">{k}</dt>
                    <dd className="text-[14px] text-[#363F48]">{v}</dd>
                  </div>
                ))}
            </dl>
          ) : (
            <p className="text-[14px] text-[#5C636B]">No details recorded.</p>
          )}
          {c.type === 'Hospital visit' && work && !closed && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className={label}>
                Discharge date
                <input type="date" value={discharge} onChange={(e) => setDischarge(e.target.value)} className={`${input} mt-1`} />
              </label>
              <label className={label}>
                Home follow up
                <input value={follow} onChange={(e) => setFollow(e.target.value)} className={`${input} mt-1`} />
              </label>
              <button type="button" className={`${btnGhost} sm:col-span-2 sm:justify-self-start`} onClick={() => run(updateDetails(user, cur(), { dischargeDate: discharge || undefined, homeFollowUp: follow || undefined }, s(), ctx), 'Saved.')}>
                Save
              </button>
            </div>
          )}
        </CCard>

        {c.type === 'Bereavement' && (
          <>
            {c.reminders && (
              <CCard title="Reminders">
                <ul className="divide-y divide-[#EEF0F4]" data-reminders>
                  {c.reminders.map((r) => (
                    <li key={r.label} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-[14px] text-[#363F48]">
                        <b className="text-[#1B2A4E]">{r.label}</b> · {fmtDay(r.date)}
                      </span>
                      {work && !closed && (
                        <label className="inline-flex h-11 items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
                          <input type="checkbox" checked={!!r.done} onChange={() => run(markReminder(user, cur(), r.label, s(), ctx), 'Saved.')} className="h-5 w-5 accent-[#A6CE39]" />
                          Done
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
              </CCard>
            )}
            {work && !closed && (
              <CCard title="Pause celebration messages">
                <p className="text-[13px] text-[#5C636B]">Birthday and anniversary messages stop for these family members until the date you choose. Communication is told only that they are not receiving messages.</p>
                {c.messagePause && (
                  <p className="mt-2 text-[13.5px] font-bold text-[#1B2A4E]" data-pause-line>
                    Paused for {c.messagePause.names.join(', ')} until {fmtDay(c.messagePause.until)}
                  </p>
                )}
                <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_200px]">
                  <input value={pauseNames} onChange={(e) => setPauseNames(e.target.value)} className={input} placeholder="Names, separated by commas" aria-label="Family members" data-pause-names />
                  <input type="date" value={pauseUntil} onChange={(e) => setPauseUntil(e.target.value)} className={input} aria-label="Pause until" data-pause-until />
                </div>
                <button type="button" className={`${btnGhost} mt-3`} onClick={() => run(pauseCelebrations(user, cur(), pauseNames.split(','), pauseUntil, s(), ctx), 'Celebration messages paused.')} data-pause-save>
                  Pause messages
                </button>
              </CCard>
            )}
            {work && !closed && !d.memberRecordUpdated && (
              <CCard title="Was the person who died a member?">
                <p className="text-[13px] text-[#5C636B]">Update their member record only after you have confirmed with the family. Messages to them stop.</p>
                <select value={memberId} onChange={(e) => setMemberId(e.target.value)} className={`${input} mt-3`} aria-label="Member record" data-member-pick>
                  <option value="">Choose the member</option>
                  {people
                    .filter((p) => p.membershipStatus !== 'Deceased')
                    .slice(0, 300)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}
                      </option>
                    ))}
                </select>
                <label className="mt-2 flex min-h-[44px] items-center gap-3 text-[13.5px] font-bold text-[#1B2A4E]">
                  <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="h-5 w-5 accent-[#A6CE39]" data-member-confirm />I have confirmed this with the family
                </label>
                <button
                  type="button"
                  className={btnGhost}
                  disabled={!memberId || !confirmed}
                  onClick={() => {
                    updatePerson(memberId, { membershipStatus: 'Deceased' }, user.name, 'Recorded as deceased from a bereavement case');
                    run(memberRecordUpdated(user, cur(), memberId, s(), ctx), 'Member record updated. Messages to them stop.');
                  }}
                  data-member-update
                >
                  Update member record
                </button>
              </CCard>
            )}
            {d.memberRecordUpdated && (
              <CCard>
                <p className="text-[14px] text-[#363F48]" data-member-done>
                  The member record was updated after confirming with the family.
                </p>
              </CCard>
            )}
          </>
        )}

        {c.type === 'Marriage and family' && work && !closed && (
          <CCard title="Fear or violence">
            {c.jointStopped ? (
              <p className="text-[14px] font-bold text-[#1B2A4E]" data-joint-stopped>
                Joint sessions are stopped. Meet each person on their own.
              </p>
            ) : (
              <>
                <p className="text-[13.5px] text-[#5C636B]">If anyone is afraid or there is violence, stop joint sessions now and tell Safeguarding.</p>
                <button type="button" className={`${btnGhost} mt-3`} onClick={() => run(stopJointSessions(user, cur(), s(), ctx), 'Joint sessions stopped. Please tell Safeguarding.')} data-stop-joint>
                  There is fear or violence
                </button>
              </>
            )}
            <div className="mt-3">
              <WorriedLink />
            </div>
          </CCard>
        )}
      </div>

      <div className="space-y-6">
        {work && !closed && (
          <CCard title="Next step">
            <input value={step} onChange={(e) => setStep(e.target.value)} className={input} aria-label="Next step" data-next-step />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-2`} aria-label="Next step date" />
            <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={() => run(setNextStep(user, cur(), step, date, s(), ctx), 'Next step saved.')} data-next-save>
              Save next step
            </button>
          </CCard>
        )}
        {lead && !closed && !c.handover && (
          <CCard title="Hand over">
            <select value={toId} onChange={(e) => setToId(e.target.value)} className={input} aria-label="New carer" data-handover-to>
              <option value="">Choose the new carer</option>
              {carers
                .filter((u) => u.id !== user.id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
            </select>
            <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} className={`${area} mt-2`} placeholder="A short summary for the new carer" aria-label="Summary" data-handover-summary />
            <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={() => run(startHandover(user, cur(), { toId, summary }, s(), ctx), 'Handover sent. Your access ends when they accept.')} data-handover-send>
              Offer handover
            </button>
          </CCard>
        )}
        {lead && (
          <CCard title={closed ? 'Reopen' : 'Close case'}>
            {closed ? (
              <button type="button" className={btnGhost} onClick={() => run(reopenCase(user, cur(), s(), ctx), 'Reopened.')}>
                Reopen case
              </button>
            ) : (
              <>
                <input value={reason} onChange={(e) => setReason(e.target.value)} className={input} placeholder="Reason for closing" aria-label="Reason for closing" data-close-reason />
                <button type="button" className={`${btnGhost} mt-3 w-full`} disabled={!reason.trim()} onClick={() => run(closeCase(user, cur(), reason, s(), ctx), 'Closed.')} data-close-case>
                  Close case
                </button>
              </>
            )}
          </CCard>
        )}
      </div>
    </div>
  );
}

function Notes({ c, run }: { c: CareCase; run: Run }) {
  const { user, store, ctx } = useView();
  const marriage = c.type === 'Marriage and family';
  const [who, setWho] = useState<string>(marriage ? (c.people?.[0] ?? '') : '');
  const [type, setType] = useState<NoteType>('Fact');
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [correcting, setCorrecting] = useState<string | null>(null);
  const notes = notesFor(user, c, store, ctx, who || undefined);
  const work = canWorkCase(user, c, ctx);
  const cur = () => readCare().cases.find((x) => x.id === c.id)!;

  return (
    <div className="space-y-6">
      {marriage && (
        <CCard title="Whose notes">
          <p className="text-[13px] text-[#5C636B]">Each person’s notes are kept apart. Only one person’s notes show at a time.</p>
          <div className="mt-3 flex flex-wrap gap-2" role="tablist">
            {(c.people ?? []).map((p) => (
              <button key={p} type="button" role="tab" aria-selected={who === p} onClick={() => setWho(p)} className={chip(who === p)} data-notes-person={p}>
                {p}
              </button>
            ))}
          </div>
        </CCard>
      )}
      {work && (
        <CCard title={correcting ? 'Add a correction' : 'Add a note'}>
          <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-bold text-[#5C636B]" data-note-tips>
            {NOTE_TIPS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(addNote(user, cur(), { type, text, aboutPerson: marriage ? who : undefined, correctionOf: correcting ?? undefined }, readCare(), ctx), correcting ? 'Correction added.' : 'Note added.', () => {
                setText('');
                setCorrecting(null);
              });
            }}
          >
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Note type">
              {NOTE_TYPES.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)} className={chip(type === t)}>
                  {t}
                </button>
              ))}
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} className={`${area} mt-3`} aria-label="Note" data-note-text />
            <div className="mt-3 flex gap-2">
              <button type="submit" className={btnMain} data-note-save>
                Save note
              </button>
              {correcting && (
                <button type="button" className={btnGhost} onClick={() => setCorrecting(null)}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </CCard>
      )}
      <CCard title="Notes">
        {notes.length ? (
          <ol className="space-y-4" data-notes>
            {[...notes].reverse().map((n) => {
              const locked = noteLocked(n, ctx.now);
              return (
                <li key={n.id} className="rounded-[12px] border border-[#EEF0F4] p-4" data-note={n.id}>
                  <p className="text-[12px] font-bold text-[#8A919A]">
                    {n.type} · {nameOf(n.authorId)} · {fmtWhen(n.at)}
                    {n.correctionOf ? ' · Correction' : ''}
                    {locked ? ' · Locked' : ''}
                  </p>
                  {editing?.id === n.id ? (
                    <div className="mt-2">
                      <textarea value={editing.text} onChange={(e) => setEditing({ id: n.id, text: e.target.value })} rows={3} className={area} aria-label="Edit note" />
                      <div className="mt-2 flex gap-2">
                        <button type="button" className={btnGhost} onClick={() => run(editNote(user, cur(), n.id, editing.text, readCare(), ctx), 'Note changed.', () => setEditing(null))}>
                          Save
                        </button>
                        <button type="button" className={btnGhost} onClick={() => setEditing(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 whitespace-pre-wrap text-[14px] text-[#363F48]">{n.text}</p>
                  )}
                  {work && n.authorId === user.id && editing?.id !== n.id && (
                    <button type="button" className={`${btnGhost} mt-2`} onClick={() => (locked ? setCorrecting(n.id) : setEditing({ id: n.id, text: n.text }))} data-note-change>
                      {locked ? 'Add a correction' : 'Change'}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-[14px] text-[#5C636B]">No notes yet.</p>
        )}
      </CCard>
    </div>
  );
}

function Sessions({ c, run }: { c: CareCase; run: Run }) {
  const { user, store, ctx } = useView();
  const work = canWorkCase(user, c, ctx);
  const sessions = store.sessions.filter((x) => x.caseId === c.id);
  const visits = visitsFor(user, store, ctx).filter((v) => v.caseId === c.id);
  const [f, setF] = useState({ date: '', place: '', present: '', nextDate: '' });
  const [planning, setPlanning] = useState(false);
  const cur = () => readCare().cases.find((x) => x.id === c.id)!;
  return (
    <div className="space-y-6">
      <CCard
        title="Visits"
        action={
          work && c.status !== 'Closed' ? (
            <button type="button" className={btnGhost} onClick={() => setPlanning((v) => !v)} aria-expanded={planning} data-plan-open>
              Plan a visit
            </button>
          ) : undefined
        }
      >
        {planning && <PlanVisitForm caseRef={c.ref} onDone={() => setPlanning(false)} />}
        {visits.length ? (
          <ul className="space-y-3">
            {visits.map((v) => (
              <VisitCard key={v.id} v={v} />
            ))}
          </ul>
        ) : (
          !planning && <p className="text-[14px] text-[#5C636B]">No visits yet.</p>
        )}
      </CCard>
      <CCard title="Sessions">
        {c.jointStopped && <p className="mb-3 text-[13.5px] font-bold text-[#1B2A4E]">Joint sessions are stopped. Record each person’s session on its own.</p>}
        {sessions.length ? (
          <ul className="divide-y divide-[#EEF0F4]" data-sessions>
            {sessions.map((x) => (
              <li key={x.id} className="py-3 text-[14px] text-[#363F48]">
                <b className="text-[#1B2A4E]">{fmtDay(x.date)}</b> · {x.place} · {x.present}
                {x.nextDate ? ` · next ${fmtDay(x.nextDate)}` : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-[#5C636B]">No sessions yet.</p>
        )}
        {work && c.status !== 'Closed' && (
          <form
            className="mt-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(addSession(user, cur(), { date: f.date, place: f.place, present: f.present, nextDate: f.nextDate || undefined }, readCare(), ctx), 'Session recorded.', () => setF({ date: '', place: '', present: '', nextDate: '' }));
            }}
          >
            <label className={label}>
              Session date
              <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={`${input} mt-1`} required data-session-date />
            </label>
            <label className={label}>
              Place
              <input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} className={`${input} mt-1`} data-session-place />
            </label>
            <label className={label}>
              Who was present
              <input value={f.present} onChange={(e) => setF({ ...f, present: e.target.value })} className={`${input} mt-1`} data-session-present />
            </label>
            <label className={label}>
              Next session
              <input type="date" value={f.nextDate} onChange={(e) => setF({ ...f, nextDate: e.target.value })} className={`${input} mt-1`} />
            </label>
            <button type="submit" className={`${btnGhost} sm:col-span-2 sm:justify-self-start`} data-session-save>
              Record session
            </button>
          </form>
        )}
      </CCard>
    </div>
  );
}

function Actions({ c, run }: { c: CareCase; run: Run }) {
  const { user, store, ctx } = useView();
  const work = canWorkCase(user, c, ctx);
  const actions = store.actions.filter((a) => a.caseId === c.id);
  const team = Array.from(new Set([c.leadId, ...c.supportIds, ...c.seniorIds]));
  const [f, setF] = useState({ text: '', ownerId: user.id, due: '' });
  const cur = () => readCare().cases.find((x) => x.id === c.id)!;
  return (
    <CCard title="Actions">
      {actions.length ? (
        <ul className="divide-y divide-[#EEF0F4]" data-actions>
          {actions.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2">
              <input type="checkbox" checked={a.done} disabled={!work} onChange={() => run(toggleAction(user, cur(), a.id, readCare(), ctx), 'Saved.')} className="h-5 w-5 shrink-0 accent-[#A6CE39]" aria-label={`Done: ${a.text}`} />
              <span className={`flex-1 text-[14px] ${a.done ? 'text-[#8A919A] line-through' : 'text-[#363F48]'}`}>
                {a.text} <span className="text-[12.5px] text-[#8A919A] no-underline">· {nameOf(a.ownerId)}{a.due ? ` · ${fmtDay(a.due)}` : ''}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-[#5C636B]">No actions yet.</p>
      )}
      {work && c.status !== 'Closed' && (
        <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_200px_170px]" onSubmit={(e) => { e.preventDefault(); run(addAction(user, cur(), f, readCare(), ctx), 'Action added.', () => setF({ ...f, text: '', due: '' })); }}>
          <input value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} className={input} placeholder="What needs doing" aria-label="Action" data-action-text />
          <select value={f.ownerId} onChange={(e) => setF({ ...f, ownerId: e.target.value })} className={input} aria-label="Who">
            {team.map((id) => (
              <option key={id} value={id}>
                {nameOf(id)}
              </option>
            ))}
          </select>
          <input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} className={input} aria-label="Due" />
          <button type="submit" className={`${btnGhost} sm:col-span-3 sm:justify-self-start`} data-action-save>
            Add action
          </button>
        </form>
      )}
    </CCard>
  );
}

function Referrals({ c, run }: { c: CareCase; run: Run }) {
  const { user, store, ctx } = useView();
  const work = canWorkCase(user, c, ctx);
  const list = store.referrals.filter((r) => r.caseId === c.id);
  const [f, setF] = useState({ to: '', reason: '', date: '', consent: false });
  const cur = () => readCare().cases.find((x) => x.id === c.id)!;
  return (
    <CCard title="Referrals">
      {list.length ? (
        <ul className="divide-y divide-[#EEF0F4]" data-referrals>
          {list.map((r) => (
            <li key={r.id} className="py-2 text-[14px] text-[#363F48]">
              <b className="text-[#1B2A4E]">{r.to}</b> · {fmtDay(r.date)} · {r.status}
              {r.reason ? <span className="block text-[13px] text-[#5C636B]">{r.reason}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-[#5C636B]">No referrals.</p>
      )}
      {work && c.status !== 'Closed' && (
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(addReferral(user, cur(), f, readCare(), ctx), 'Referral recorded.', () => setF({ to: '', reason: '', date: '', consent: false })); }}>
          <input value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} className={input} placeholder="Referred to (for example: a counsellor, a clinic)" aria-label="Referred to" data-referral-to />
          <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={input} aria-label="Date" />
          <input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} className={`${input} sm:col-span-2`} placeholder="Why, in a few words" aria-label="Why" />
          <label className="flex min-h-[44px] items-center gap-3 text-[13.5px] font-bold text-[#1B2A4E] sm:col-span-2">
            <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="h-5 w-5 accent-[#A6CE39]" data-referral-consent />
            The person agreed to this referral
          </label>
          <button type="submit" className={`${btnGhost} sm:justify-self-start`} data-referral-save>
            Record referral
          </button>
        </form>
      )}
    </CCard>
  );
}

function Access({ c, run }: { c: CareCase; run: Run }) {
  const { user, store, ctx } = useView();
  const rows = peopleWithAccess(user, c, store, ctx);
  const lead = isLead(user, c) && c.status !== 'Closed';
  const [f, setF] = useState({ userId: '', why: '', until: '' });
  const cur = () => readCare().cases.find((x) => x.id === c.id)!;
  return (
    <CCard title="People with access">
      <ul className="divide-y divide-[#EEF0F4]" data-access-rows>
        {rows.map((r, i) => (
          <li key={r.userId + i} className="flex flex-wrap items-center gap-3 py-3" data-access-row={r.userId}>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-bold text-[#1B2A4E]">{nameOf(r.userId)}</span>
              <span className="block text-[12.5px] text-[#5C636B]">
                {r.why}
                {r.until ? ` · until ${fmtDay(r.until)}` : ''}
              </span>
            </span>
            {r.removable && (
              <button type="button" className={btnGhost} onClick={() => run(removeAccess(user, cur(), r, readCare(), ctx), `Access ended for ${nameOf(r.userId)}.`)} data-access-remove={r.userId}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {lead && (
        <form className="mt-4 grid gap-3 sm:grid-cols-[220px_1fr_170px]" onSubmit={(e) => { e.preventDefault(); run(inviteCarer(user, cur(), f, readCare(), ctx), `${nameOf(f.userId)} invited.`, () => setF({ userId: '', why: '', until: '' })); }}>
          <select value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value })} className={input} aria-label="Carer to invite" data-invite-who>
            <option value="">Invite a carer</option>
            {carers
              .filter((u) => !rows.some((r) => r.userId === u.id))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
          <input value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} className={input} placeholder="Why they need access" aria-label="Why" data-invite-why />
          <input type="date" value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} className={input} aria-label="Until" data-invite-until />
          <button type="submit" className={`${btnGhost} sm:col-span-3 sm:justify-self-start`} data-invite-save>
            Invite
          </button>
        </form>
      )}
    </CCard>
  );
}
