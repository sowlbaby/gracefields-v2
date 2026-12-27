import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, ShieldAlert, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useSettingValue, useSensitiveViewLog } from '../../settings/useProcessRules';
import { DEMO_USERS, USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx, visibleCare } from '../../care/access';
import { viewLine } from '../../care/log';
import { closeConcern, defaultRecipient, parseContacts, PRIVATE_UNLESS_RISK, recipientOptions, recordDecision, recordReport, reportConcern, telHref } from '../../care/safeguarding';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { SafeguardingRecord } from '../../care/types';
import { CCard, NotFound } from './careUi';

const input = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const area = 'w-full rounded-[12px] border border-[#DDE0E6] bg-white p-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const btnMain = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]';
const btnGhost = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]';
const label = 'block text-[13px] font-bold text-[#1B2A4E]';
const nameOf = (id: string) => USER_BY_ID[id]?.name ?? 'Someone';
const fmtDay = (d?: string) => (d ? new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function useView() {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx: CareCtx = useMemo(() => ({ ...careCtx(), grants: store.grants }), [store.grants]);
  return { user, store, ctx };
}

/** The button on every request, case and journal page. */
export function WorriedLink({ onHero = false }: { onHero?: boolean }) {
  return (
    <Link
      to="/care/worried"
      className={`inline-flex h-11 items-center gap-2 rounded-full px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${onHero ? 'bg-white/14 text-[13px] font-semibold text-white hover:bg-white/22' : 'border border-[#DDE0E6] bg-white text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]'}`}
      data-worried-link
    >
      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
      I am worried about someone’s safety
    </Link>
  );
}

/** "Get help now": contacts from Settings, never written into the code. Shown first when there is danger. */
export function GetHelpNow() {
  const lines = useSettingValue<string[]>('care.emergencyContacts');
  const checked = useSettingValue<string>('care.emergencyChecked');
  const contacts = parseContacts(lines ?? []);
  return (
    <section className="rounded-2xl border-2 border-[#B42318] bg-white p-6" data-get-help>
      <h2 className="text-[20px] font-bold text-[#B42318]">Get help now</h2>
      <p className="mt-1 text-[14px] text-[#363F48]">If someone is in danger right now, call for help first. You can fill in the form after.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {contacts.map((c) => (
          <li key={c.name + c.phone}>
            <a href={telHref(c.phone)} className="flex min-h-[56px] items-center gap-3 rounded-[14px] bg-[#B42318] px-4 text-white hover:bg-[#912018] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]" data-help-contact>
              <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                <span className="block text-[14px] font-bold">{c.name}</span>
                <span className="block text-[13px]">{c.phone}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {!contacts.length && <p className="mt-3 text-[14px] font-bold text-[#B42318]">No contacts are set. Ask an administrator to add them in Settings.</p>}
      <p className="mt-3 text-[12.5px] text-[#5C636B]" data-help-checked>
        Contacts last checked {fmtDay(checked) || 'never'}
      </p>
    </section>
  );
}

/* ---------------- Report a concern ---------------- */

export function WorriedPage() {
  const { user, ctx } = useView();
  const [danger, setDanger] = useState<boolean | null>(null);
  const [account, setAccount] = useState('');
  const [when, setWhen] = useState('');
  const [who, setWho] = useState('');
  const [done, setDone] = useState('');
  const [named, setNamed] = useState<string[]>([]);
  const [recipient, setRecipient] = useState('');
  const [why, setWhy] = useState('');
  const [sent, setSent] = useState<SafeguardingRecord | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const help = useRef<HTMLDivElement>(null);
  // Danger: bring Get help now into view at once, before the form.
  useEffect(() => {
    if (danger) help.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [danger]);
  const def = defaultRecipient(ctx, named);
  const options = recipientOptions(user, ctx, named, DEMO_USERS);
  const people = DEMO_USERS.filter((u) => u.status === 'Active' && u.id !== user.id && !named.includes(u.id));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = reportConcern(user, { account, happenedAt: when, whoAtRisk: who, immediateDanger: !!danger, doneSoFar: done, namedUserIds: named, recipientId: def.mustChoose ? recipient || undefined : undefined }, readCare(), careCtx());
    if (!res.ok) return setWhy(res.why);
    writeCare(res.store);
    setSent(res.value);
    top.current?.scrollIntoView({ block: 'start' });
  };

  if (sent)
    return (
      <div ref={top} className="mx-auto w-full max-w-[760px] space-y-6 pt-2" data-worried-sent>
        <CCard>
          <h1 className="text-[20px] font-bold text-[#1B2A4E]">Thank you. It has been sent.</h1>
          <p className="mt-2 text-[14px] text-[#363F48]">{nameOf(sent.recipientId)} has it now and will decide what happens next. You will not see the record after this; that keeps it safe.</p>
          {sent.immediateDanger && <p className="mt-2 text-[14px] font-bold text-[#B42318]">If anyone is still in danger, call for help now.</p>}
          <Link to="/" className={`${btnGhost} mt-5`}>
            Done
          </Link>
        </CCard>
        {sent.immediateDanger && <GetHelpNow />}
      </div>
    );

  return (
    <div ref={top} className="mx-auto w-full max-w-[760px] space-y-6 pt-2" data-worried>
      <CCard>
        <h1 className="text-[20px] font-bold text-[#1B2A4E]">I am worried about someone’s safety</h1>
        <p className="mt-2 text-[14px] text-[#363F48]">Use this when a child may be at risk, someone is being abused, someone may harm themselves or others, or you are worried about a church worker.</p>
        <p className="mt-3 rounded-[12px] bg-[#F4F6FA] px-4 py-3 text-[14px] font-bold text-[#1B2A4E]" data-private-unless>
          {PRIVATE_UNLESS_RISK}
        </p>
      </CCard>

      <CCard title="Is anyone in danger right now?">
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Is anyone in danger right now?">
          {([true, false] as const).map((v) => (
            <button key={String(v)} type="button" role="radio" aria-checked={danger === v} onClick={() => setDanger(v)} className={`min-h-[56px] rounded-[14px] border text-[15px] font-bold ${danger === v ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white' : 'border-[#DDE0E6] text-[#1B2A4E]'}`} data-danger={v ? 'yes' : 'no'}>
              {v ? 'Yes' : 'No'}
            </button>
          ))}
        </div>
      </CCard>

      {danger && (
        <div ref={help} className="scroll-mt-4">
          <GetHelpNow />
        </div>
      )}

      {danger !== null && (
        <form onSubmit={submit} className="space-y-6" data-concern-form>
          <CCard title="What happened">
            <div className="space-y-4">
              <label className={label}>
                What was seen or said. Use the person’s own words if you can.
                <textarea value={account} onChange={(e) => setAccount(e.target.value)} rows={4} maxLength={2000} className={`${area} mt-1.5 font-normal`} required data-concern-account />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={label}>
                  When
                  <input type="date" value={when} onChange={(e) => setWhen(e.target.value)} className={`${input} mt-1.5 font-normal`} data-concern-when />
                </label>
                <label className={label}>
                  Who is at risk
                  <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="For example: a girl aged 12" className={`${input} mt-1.5 font-normal`} required data-concern-who />
                </label>
              </div>
              <label className={label}>
                What has been done so far
                <textarea value={done} onChange={(e) => setDone(e.target.value)} rows={2} className={`${area} mt-1.5 font-normal`} data-concern-done />
              </label>
            </div>
          </CCard>

          <CCard title="Is it about someone who serves in the church?">
            <p className="text-[13.5px] text-[#5C636B]">Add them here. They will not be able to see this or be told about it.</p>
            {named.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {named.map((id) => (
                  <li key={id} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#F4F6FA] pl-4 pr-1 text-[13px] font-bold text-[#1B2A4E]" data-named={id}>
                    {nameOf(id)}
                    <button type="button" onClick={() => setNamed(named.filter((x) => x !== id))} aria-label={`Remove ${nameOf(id)}`} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white">
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <select className={`${input} mt-3`} value="" onChange={(e) => e.target.value && setNamed([...named, e.target.value])} aria-label="Add a person the concern is about" data-concern-name>
              <option value="">Add a person (optional)</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.title}
                </option>
              ))}
            </select>
          </CCard>

          <CCard title="Who receives it">
            {def.mustChoose ? (
              <label className={label}>
                The concern names the safeguarding lead, so choose someone else
                <select value={recipient} onChange={(e) => setRecipient(e.target.value)} className={`${input} mt-1.5 font-normal`} required data-concern-recipient>
                  <option value="">Choose who receives it</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} · {o.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-[14px] text-[#363F48]" data-concern-to>
                It goes straight to {nameOf(def.id!)}, the safeguarding lead.
              </p>
            )}
          </CCard>

          {why && (
            <p className="text-[13.5px] font-bold text-[#1B2A4E]" role="alert">
              {why}
            </p>
          )}
          <button type="submit" className={`${btnMain} w-full sm:w-auto`} data-concern-send>
            Send to safeguarding
          </button>
        </form>
      )}
    </div>
  );
}

/* ---------------- The lead's list and record ---------------- */

export function ConcernListPage() {
  const { user, store, ctx } = useView();
  const list = useMemo(() => visibleCare(user, store.safeguarding, ctx).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [user, store.safeguarding, ctx]);
  return (
    <div className="space-y-6" data-concern-list>
      <CCard title="Concerns" action={<WorriedLink />}>
        <p className="text-[13.5px] text-[#5C636B]">Record decisions and reports. The system does not score risk or give advice; people decide.</p>
        {list.length ? (
          <ul className="mt-4 divide-y divide-[#EEF0F4]">
            {list.map((r) => (
              <li key={r.id}>
                <Link to={`/care/safeguarding/concern/${r.ref}`} className="flex flex-wrap items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]" data-concern-row={r.ref}>
                  <ShieldAlert className="h-5 w-5 shrink-0 text-[#2B4373]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-[#1B2A4E]">{r.ref}</span>
                    <span className="block text-[12.5px] text-[#5C636B]">
                      Received {fmtDay(r.createdAt)} · from {nameOf(r.reportedBy)}
                    </span>
                  </span>
                  {r.immediateDanger && r.status === 'Open' && <span className="rounded-full bg-[#B42318] px-2.5 py-1 text-[11.5px] font-bold text-white">Danger reported</span>}
                  <span className="rounded-full bg-[#F4F6FA] px-2.5 py-1 text-[11.5px] font-bold text-[#5C636B]">{r.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-[14px] text-[#5C636B]">No concerns.</p>
        )}
      </CCard>
    </div>
  );
}

export function ConcernDetailPage({ refId }: { refId: string }) {
  const { user, store, ctx } = useView();
  const r = store.safeguarding.find((x) => x.ref === refId);
  const allowed = canViewCare(user, r, ctx);
  const logView = useSensitiveViewLog();
  const logged = useRef('');
  const [decision, setDecision] = useState('');
  const [agency, setAgency] = useState('');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (r && allowed && logged.current !== r.id) {
      logged.current = r.id;
      const line = viewLine(r);
      logView(line.what, line.record);
    }
  }, [r, allowed, logView]);

  // Someone named in it, or anyone else, gets the normal "Page not found".
  if (!r || !allowed) return <NotFound />;
  const open = r.status === 'Open';
  const cur = () => readCare().safeguarding.find((x) => x.id === r.id)!;
  const run = (res: ReturnType<typeof recordDecision>, done: string, reset: () => void) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
    reset();
  };
  const rows: [string, string | undefined][] = [
    ['What was seen or said', r.account],
    ['When', fmtDay(r.happenedAt)],
    ['Who is at risk', r.whoAtRisk],
    ['Danger right now', r.immediateDanger === undefined ? undefined : r.immediateDanger ? 'Yes' : 'No'],
    ['Done so far', r.doneSoFar],
    ['About', r.namedUserIds.map(nameOf).join(', ') || undefined],
  ];

  return (
    <div className="space-y-6" data-concern-detail={r.ref}>
      <CCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[18px] font-bold text-[#1B2A4E]">{r.ref}</h1>
            <p className="text-[12.5px] text-[#5C636B]">
              {r.status} · received {fmtDay(r.createdAt)} from {nameOf(r.reportedBy)} · sent to {nameOf(r.recipientId)}
            </p>
          </div>
          {r.immediateDanger && open && <span className="rounded-full bg-[#B42318] px-3 py-1.5 text-[12px] font-bold text-white">Danger reported</span>}
        </div>
        {message && (
          <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status">
            {message}
          </p>
        )}
      </CCard>

      <CCard title="The concern">
        {rows.some(([, v]) => v) ? (
          <dl className="space-y-3" data-concern-text>
            {rows
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[12px] font-bold text-[#8A919A]">{k}</dt>
                  <dd className="whitespace-pre-wrap text-[14.5px] text-[#363F48]">{v}</dd>
                </div>
              ))}
          </dl>
        ) : (
          <p className="text-[14px] text-[#5C636B]">Sample record. No detail is kept in the sample.</p>
        )}
      </CCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <CCard title="Decisions">
          {r.decisions.length ? (
            <ol className="space-y-3" data-decisions>
              {r.decisions.map((d, i) => (
                <li key={i} className="text-[14px] text-[#363F48]">
                  {d.text} <span className="text-[12px] text-[#8A919A]">· {nameOf(d.by)}, {fmtDay(d.at)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[14px] text-[#5C636B]">None recorded.</p>
          )}
          {open && (
            <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); run(recordDecision(user, cur(), decision, readCare(), ctx), 'Decision recorded.', () => setDecision('')); }}>
              <textarea value={decision} onChange={(e) => setDecision(e.target.value)} rows={2} className={area} aria-label="Decision" placeholder="What was decided, and by whom" data-decision-text />
              <button type="submit" className={btnGhost} data-decision-save>
                Record decision
              </button>
            </form>
          )}
        </CCard>

        <CCard title="Reports to the authorities">
          {r.reports.length ? (
            <ul className="space-y-3" data-reports>
              {r.reports.map((x, i) => (
                <li key={i} className="text-[14px] text-[#363F48]">
                  <b className="text-[#1B2A4E]">{x.agency}</b>
                  {x.reference ? ` · ref ${x.reference}` : ''} · {fmtDay(x.date)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-[#5C636B]">None recorded.</p>
          )}
          {open && (
            <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); run(recordReport(user, cur(), { agency, reference, date }, readCare(), ctx), 'Report recorded.', () => { setAgency(''); setReference(''); setDate(''); }); }}>
              <input value={agency} onChange={(e) => setAgency(e.target.value)} className={input} placeholder="Agency" aria-label="Agency" data-report-agency />
              <input value={reference} onChange={(e) => setReference(e.target.value)} className={input} placeholder="Reference" aria-label="Reference" data-report-ref />
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} aria-label="Date reported" data-report-date />
              <button type="submit" className={`${btnGhost} sm:col-span-3 sm:justify-self-start`} data-report-save>
                Record report
              </button>
            </form>
          )}
        </CCard>
      </div>

      {open ? (
        <CCard title="Close">
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); run(closeConcern(user, cur(), reason, readCare(), ctx), 'Closed.', () => setReason('')); }}>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={input} placeholder="Reason for closing" aria-label="Reason for closing" data-close-reason />
            <button type="submit" className={btnGhost} disabled={!reason.trim()}>
              Close concern
            </button>
          </form>
        </CCard>
      ) : (
        <CCard>
          <p className="text-[14px] text-[#5C636B]">This concern is closed and read only.</p>
        </CCard>
      )}
    </div>
  );
}
