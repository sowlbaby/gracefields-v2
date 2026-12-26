import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGrid, List, Plus, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useSensitiveViewLog } from '../../settings/useProcessRules';
import { DEMO_USERS, USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx, isResidentPastor, visibleCare } from '../../care/access';
import { viewLine } from '../../care/log';
import {
  accept,
  assign,
  assignOptions,
  canAssign,
  canWork,
  changePrivacy,
  CONTACT_HOW,
  CONTACT_NEXT,
  CONTACT_WHAT,
  ContactLog,
  displayName,
  filterRequests,
  initials,
  logCaseContact,
  logContact,
  passOn,
  RequestFilter,
  setStatus,
  todayFor,
  TodayRow,
} from '../../care/requests';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { PRAYER_CATEGORIES, PRIVACY_LABEL, PRIVACY_RANK, PrayerRequest, PrayerStatus, PrivacyLevel, RequestSource } from '../../care/types';
import { CCard, NotFound, PrivacyBadge } from './careUi';
import { canBeSpecial, setSpecial } from '../../care/special';
import { addToList, listsFor } from '../../care/lists';
import { TestimonyPrompt } from './TestimonyPrompt';

const STATUSES: PrayerStatus[] = ['Open', 'Praying', 'Followed up', 'Answered', 'Closed'];
const SOURCES: RequestSource[] = ['Member portal', 'Visitor form', 'Service', 'Pastor', 'Ministry head', 'Outreach', 'Homecell leader'];
const nameOf = (id?: string) => (id ? USER_BY_ID[id]?.name ?? 'Someone' : 'No owner yet');
const fmtDay = (d?: string) => (d ? new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
const fmtWhen = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const btnMain = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]';
const btnGhost = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]';
const select = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';

/** The signed in person, the store and the access context, together. */
function useCareView() {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx: CareCtx = useMemo(() => ({ ...careCtx(), grants: store.grants }), [store.grants]);
  return { user, store, ctx };
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8ECF5] text-[13px] font-bold text-[#2B4373]" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/* ---------------- Log a contact: three taps ---------------- */

export function LogContactSheet({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (log: ContactLog) => void }) {
  const [what, setWhat] = useState<ContactLog['what'] | null>(null);
  const [how, setHow] = useState<ContactLog['how'] | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const stepTitle = !what ? 'What did you do?' : !how ? 'How did it go?' : 'When is the next step?';
  const options: string[] = !what ? [...CONTACT_WHAT] : !how ? [...CONTACT_HOW] : CONTACT_NEXT.map((n) => n.label);
  const tap = (o: string) => {
    if (!what) return setWhat(o as ContactLog['what']);
    if (!how) return setHow(o as ContactLog['how']);
    onSave({ what, how, nextDays: CONTACT_NEXT.find((n) => n.label === o)!.days });
  };
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-[#1B2A4E]/40 sm:items-center" role="dialog" aria-modal="true" aria-label={`Log contact: ${title}`} data-log-sheet>
      <div className="w-full max-w-[440px] rounded-t-2xl bg-white p-6 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-bold text-[#8A919A]">Log contact · {!what ? 1 : !how ? 2 : 3} of 3</p>
            <h2 className="mt-1 text-[17px] font-bold text-[#1B2A4E]">{stepTitle}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {options.map((o, i) => (
            <button key={o} ref={i === 0 ? first : undefined} type="button" onClick={() => tap(o)} className="min-h-[56px] rounded-[14px] border border-[#DDE0E6] px-3 text-[14px] font-bold text-[#1B2A4E] hover:bg-[#F1F8E0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]" data-log-option={o}>
              {o}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- PC1: Today ---------------- */

export function TodayPage() {
  const { user, store, ctx } = useCareView();
  const t = useMemo(() => todayFor(user, store, ctx), [user, store, ctx]);
  const [logging, setLogging] = useState<TodayRow | null>(null);
  const [done, setDone] = useState('');
  const first = user.name.replace(/^(Rev\.|Minister|Deacon|Sis\.|Bro\.|Mrs?\.|Ms\.)\s+/, '').split(' ')[0];
  const hour = new Date().getHours();

  const act = (row: TodayRow) => {
    if (row.action === 'Accept') {
      const r = readCare().requests.find((x) => x.id === row.id);
      const res = r ? accept(user, r, readCare(), ctx) : null;
      if (res?.ok) {
        writeCare(res.store);
        setDone(`Accepted: ${row.name}`);
      }
      return;
    }
    setLogging(row);
  };
  const save = (log: ContactLog) => {
    if (!logging) return;
    const s = readCare();
    const res = logging.kind === 'prayer' ? logContact(user, s.requests.find((x) => x.id === logging.id)!, log, s, ctx) : logCaseContact(user, s.cases.find((x) => x.id === logging.id)!, log, s, ctx);
    if (res.ok) {
      writeCare(res.store);
      setDone(`Logged: ${logging.name}`);
    }
    setLogging(null);
  };

  const card = (title: string, rows: TodayRow[], empty: string, id: string) => (
    <CCard title={title} data-today={id}>
      {rows.length ? (
        <ul className="divide-y divide-[#EEF0F4]">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3" data-today-row={r.ref}>
              <Avatar name={r.name} />
              <Link to={r.kind === 'prayer' ? `/care/my-care/request/${r.ref}` : '/care/my-care/cases'} className="min-w-0 flex-1 rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
                <span className="block truncate text-[14px] font-bold text-[#1B2A4E]">{r.name}</span>
                <span className="block truncate text-[12.5px] text-[#5C636B]">
                  {r.type} · {r.nextStep}
                  {r.nextDate && id !== 'today' ? ` · ${fmtDay(r.nextDate)}` : ''}
                </span>
              </Link>
              <button type="button" onClick={() => act(r)} className={r.action === 'Accept' ? btnMain : btnGhost} data-today-action={r.action}>
                {r.action}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-[#5C636B]">{empty}</p>
      )}
    </CCard>
  );

  return (
    <div className="space-y-6" data-today-page>
      <CCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-bold text-[#1B2A4E]">
              Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {first}
            </h1>
            <p className="mt-1 text-[14px] text-[#5C636B]" data-today-line>
              {t.people ? `${t.people} ${t.people === 1 ? 'person needs' : 'people need'} you today.` : 'No one is waiting on you today.'}
            </p>
          </div>
          <Link to="/care/new" className={btnMain} data-new-request>
            <Plus className="h-4 w-4" aria-hidden="true" /> New request
          </Link>
        </div>
        {done && (
          <p className="mt-3 text-[13px] font-bold text-[#3F5D0A]" role="status">
            {done}
          </p>
        )}
      </CCard>
      {card('Needs you now', t.needsNow, 'Nothing urgent or overdue.', 'now')}
      {card('Today', t.today, 'Nothing planned for today.', 'today')}
      {card('New to you', t.newToYou, 'Nothing new to accept.', 'new')}
      {card('Coming up', t.comingUp, 'Nothing in the next 7 days.', 'coming')}
      {logging && <LogContactSheet title={logging.name} onClose={() => setLogging(null)} onSave={save} />}
    </div>
  );
}

/* ---------------- PC3: request lists ---------------- */

function RequestRow({ r, href }: { r: PrayerRequest; href: string }) {
  const { user, ctx } = useCareView();
  const name = displayName(user, r, ctx);
  return (
    <li>
      <Link to={href} className="flex flex-wrap items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]" data-request-row={r.ref}>
        <Avatar name={name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold text-[#1B2A4E]">{name}</span>
          <span className="block truncate text-[12.5px] text-[#5C636B]">
            {r.category} · {nameOf(r.ownerId)} · {r.nextStep ?? (r.ownerId ? 'Set a next step' : 'Needs an owner')}
          </span>
        </span>
        <span className="flex items-center gap-2">
          {r.urgent && <span className="rounded-full bg-[#1B2A4E] px-2.5 py-1 text-[11.5px] font-bold text-white">Urgent</span>}
          <PrivacyBadge level={r.privacy} />
          <span className="rounded-full bg-[#F4F6FA] px-2.5 py-1 text-[11.5px] font-bold text-[#5C636B]">{r.status}</span>
        </span>
      </Link>
    </li>
  );
}

export function RequestListPage({ variant }: { variant: 'all' | 'unassigned' | 'answered' | 'mine' }) {
  const { user, store, ctx } = useCareView();
  const [view, setView] = useState<'list' | 'board'>('list');
  const [f, setF] = useState<RequestFilter>({});
  const visible = useMemo(() => visibleCare(user, store.requests, ctx), [user, store.requests, ctx]);
  const base = useMemo(
    () =>
      variant === 'unassigned' ? visible.filter((r) => !r.ownerId && r.status !== 'Closed') : variant === 'answered' ? visible.filter((r) => r.status === 'Answered') : variant === 'mine' ? visible.filter((r) => r.ownerId === user.id || r.helperIds.includes(user.id)) : visible,
    [visible, variant, user.id],
  );
  const list = useMemo(() => filterRequests(base, f, ctx.now).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [base, f, ctx.now]);
  const tab = variant === 'mine' ? 'my-care' : 'prayer';
  const owners = Array.from(new Set(base.map((r) => r.ownerId).filter(Boolean))) as string[];
  const branches = Array.from(new Set(base.map((r) => r.branchId)));
  const set = (k: keyof RequestFilter) => (e: React.ChangeEvent<HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const empty = variant === 'unassigned' ? 'No one is waiting.' : variant === 'answered' ? 'No answered requests yet.' : 'No requests match.';

  return (
    <div className="space-y-6" data-request-list={variant}>
      <CCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[18px] font-bold text-[#1B2A4E]">{variant === 'all' ? 'All requests' : variant === 'unassigned' ? 'Unassigned' : variant === 'answered' ? 'Answered' : 'My prayer requests'}</h1>
          <div className="flex flex-wrap gap-2">
            <div className="inline-flex rounded-[12px] border border-[#DDE0E6] p-1" role="group" aria-label="View">
              {(['list', 'board'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`inline-flex h-9 items-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-bold ${view === v ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'}`} data-view={v}>
                  {v === 'list' ? <List className="h-4 w-4" aria-hidden="true" /> : <LayoutGrid className="h-4 w-4" aria-hidden="true" />}
                  {v === 'list' ? 'List' : 'Board'}
                </button>
              ))}
            </div>
            <Link to="/care/new" className={btnMain}>
              <Plus className="h-4 w-4" aria-hidden="true" /> New request
            </Link>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-filters>
          {variant !== 'answered' && (
            <label className="text-[12px] font-bold text-[#5C636B]">
              Status
              <select className={`${select} mt-1`} value={f.status ?? ''} onChange={set('status')} data-filter="status">
                <option value="">Any</option>
                {STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          <label className="text-[12px] font-bold text-[#5C636B]">
            Category
            <select className={`${select} mt-1`} value={f.category ?? ''} onChange={set('category')} data-filter="category">
              <option value="">Any</option>
              {PRAYER_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-[12px] font-bold text-[#5C636B]">
            Privacy
            <select className={`${select} mt-1`} value={f.privacy ?? ''} onChange={set('privacy')} data-filter="privacy">
              <option value="">Any</option>
              {(Object.keys(PRIVACY_RANK) as PrivacyLevel[]).map((l) => (
                <option key={l} value={l}>
                  {PRIVACY_LABEL[l]}
                </option>
              ))}
            </select>
          </label>
          {variant !== 'unassigned' && variant !== 'mine' && (
            <label className="text-[12px] font-bold text-[#5C636B]">
              Assigned to
              <select className={`${select} mt-1`} value={f.owner ?? ''} onChange={set('owner')} data-filter="owner">
                <option value="">Anyone</option>
                <option value="none">No owner yet</option>
                {owners.map((o) => (
                  <option key={o} value={o}>
                    {nameOf(o)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-[12px] font-bold text-[#5C636B]">
            Age
            <select className={`${select} mt-1`} value={f.age ?? ''} onChange={set('age')} data-filter="age">
              <option value="">Any</option>
              <option value="week">This week</option>
              <option value="month">8 to 30 days</option>
              <option value="older">Older</option>
            </select>
          </label>
          <label className="text-[12px] font-bold text-[#5C636B]">
            Source
            <select className={`${select} mt-1`} value={f.source ?? ''} onChange={set('source')} data-filter="source">
              <option value="">Any</option>
              {SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {branches.length > 1 && (
            <label className="text-[12px] font-bold text-[#5C636B]">
              Branch
              <select className={`${select} mt-1`} value={f.branch ?? ''} onChange={set('branch')} data-filter="branch">
                <option value="">Any</option>
                {branches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'ahodwo' ? 'Ahodwo (Main)' : b.replace('branch-', 'Branch ')}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </CCard>

      {view === 'list' ? (
        <CCard title={`${list.length} ${list.length === 1 ? 'request' : 'requests'}`}>
          {list.length ? (
            <ul className="divide-y divide-[#EEF0F4]">
              {list.map((r) => (
                <RequestRow key={r.id} r={r} href={`/care/${tab}/request/${r.ref}`} />
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-[#5C636B]">{empty}</p>
          )}
        </CCard>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2" data-board>
          {(variant === 'answered' ? (['Answered'] as PrayerStatus[]) : STATUSES).map((s) => {
            const col = list.filter((r) => r.status === s);
            return (
              <section key={s} className="w-[260px] shrink-0 rounded-2xl border border-[#DDE0E6] bg-white p-4" aria-label={s} data-board-column={s}>
                <h2 className="mb-3 flex items-center justify-between text-[14px] font-bold text-[#1B2A4E]">
                  {s} <span className="text-[12px] text-[#8A919A]">{col.length}</span>
                </h2>
                <ul className="space-y-2">
                  {col.map((r) => (
                    <li key={r.id}>
                      <Link to={`/care/${tab}/request/${r.ref}`} className="block rounded-[12px] border border-[#DDE0E6] p-3 hover:bg-[#F7F8FB]" data-request-row={r.ref}>
                        <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{displayName(user, r, ctx)}</span>
                        <span className="mt-0.5 block truncate text-[12px] text-[#5C636B]">
                          {r.category} · {nameOf(r.ownerId)}
                        </span>
                        <span className="mt-2 block">
                          <PrivacyBadge level={r.privacy} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- PC5: request detail ---------------- */

export function RequestDetailPage({ refId }: { refId: string }) {
  const { user, store, ctx } = useCareView();
  const r = store.requests.find((x) => x.ref === refId);
  const allowed = canViewCare(user, r, ctx);
  const logView = useSensitiveViewLog();
  const logged = useRef('');
  const [logging, setLogging] = useState(false);
  const [closing, setClosing] = useState(false);
  const [reason, setReason] = useState('');
  const [privacy, setPrivacy] = useState<PrivacyLevel | ''>('');
  const [consent, setConsent] = useState('');
  const [message, setMessage] = useState('');

  // Every view of a request is logged: kind, reference and device. Never the content.
  useEffect(() => {
    if (r && allowed && logged.current !== r.id) {
      logged.current = r.id;
      const line = viewLine(r);
      logView(line.what, line.record);
    }
  }, [r, allowed, logView]);

  // Without access: the normal "Page not found". Nothing says the request exists.
  if (!r || !allowed) return <NotFound />;

  const run = (res: { ok: true; store: typeof store } | { ok: false; why: string }, done: string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
  };
  const s = () => readCare();
  const current = () => s().requests.find((x) => x.id === r.id)!;
  const working = canWork(user, r);
  const isNew = r.ownerId === user.id && !r.acceptedAt;
  const closed = r.status === 'Closed';
  const assignable = canAssign(user, r, ctx);
  const name = displayName(user, r, ctx);

  const main: { label: string; run: () => void } | null = isNew
    ? { label: 'Accept', run: () => run(accept(user, current(), s(), ctx), 'Accepted.') }
    : closed
      ? null
      : !working
        ? null
        : r.status === 'Open' || r.status === 'Praying'
          ? { label: 'Log contact', run: () => setLogging(true) }
          : r.status === 'Followed up'
            ? { label: 'Mark answered', run: () => run(setStatus(user, current(), 'Answered', s(), ctx), 'Marked answered.') }
            : { label: 'Close', run: () => setClosing(true) };

  const lessPrivate = privacy !== '' && PRIVACY_RANK[privacy] < PRIVACY_RANK[r.privacy];

  return (
    <div className="space-y-6" data-request-detail={r.ref}>
      <CCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={name} />
            <div className="min-w-0">
              <h1 className="truncate text-[18px] font-bold text-[#1B2A4E]">{name}</h1>
              <p className="text-[12.5px] text-[#5C636B]">
                {r.ref} · {r.status}
              </p>
            </div>
          </div>
          {main && (
            <button type="button" onClick={main.run} className={btnMain} data-main-action>
              {main.label}
            </button>
          )}
        </div>
        {message && (
          <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status">
            {message}
          </p>
        )}
        {closed && <p className="mt-3 text-[13px] text-[#5C636B]">This request is closed and read only.</p>}
      </CCard>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <CCard title="Request" action={<PrivacyBadge level={r.privacy} />}>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#363F48]" data-request-text>
              {r.text}
            </p>
            <p className="mt-4 text-[12.5px] text-[#8A919A]">
              {r.category} · {r.source} · {fmtWhen(r.createdAt)}
              {r.urgent ? ' · Urgent' : ''}
              {r.privacy !== 'anonymous' ? ` · ${r.wantsContact ? `Wants contact${r.contactBy ? ` by ${r.contactBy}` : ''}` : 'No contact wanted'}` : ''}
            </p>
          </CCard>
          {(r.updates ?? []).length > 0 && (
            <CCard title="Updates from the person">
              <ol className="space-y-3" data-request-updates>
                {[...(r.updates ?? [])].reverse().map((u) => (
                  <li key={u.at} className="text-[14px] text-[#363F48]">
                    <span className="block text-[12px] text-[#8A919A]">{fmtWhen(u.at)}</span>
                    {u.text}
                  </li>
                ))}
              </ol>
            </CCard>
          )}
          {r.status === 'Answered' && (
            <CCard title="Testimony">
              <TestimonyPrompt request={r} />
            </CCard>
          )}
          <CCard title="Activity">
            <ol className="space-y-3" data-activity>
              {[...r.activity].reverse().map((a, i) => (
                <li key={i} className="flex gap-3 text-[13.5px]">
                  <span className="w-[110px] shrink-0 text-[12.5px] text-[#8A919A]">{fmtWhen(a.at)}</span>
                  <span className="text-[#363F48]">
                    {a.action} <span className="text-[#8A919A]">· {a.by === 'anonymous' ? 'Sender' : nameOf(a.by)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </CCard>
        </div>

        <div className="space-y-6">
          <CCard title="Owner">
            <p className="text-[14px] font-bold text-[#1B2A4E]">{nameOf(r.ownerId)}</p>
            {r.ownerId && !r.acceptedAt && <p className="mt-1 text-[12.5px] text-[#5C636B]">Waiting to be accepted</p>}
            {assignable && (
              <label className="mt-3 block text-[12px] font-bold text-[#5C636B]">
                {r.ownerId ? 'Give to someone else' : 'Assign'}
                <select className={`${select} mt-1`} value="" onChange={(e) => e.target.value && run(assign(user, current(), e.target.value, s(), ctx), `Assigned to ${nameOf(e.target.value)}.`)} data-assign>
                  <option value="">Choose a carer</option>
                  {assignOptions(DEMO_USERS, r)
                    .filter((u) => u.id !== r.ownerId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {r.ownerId === user.id && r.privacy !== 'private' && !closed && (
              <button type="button" onClick={() => run(passOn(user, current(), s(), ctx), 'Passed back to the Resident Pastor.')} className={`${btnGhost} mt-3 w-full`}>
                Pass on
              </button>
            )}
          </CCard>
          <CCard title="Helpers">
            <p className="text-[14px] text-[#363F48]">{r.helperIds.length ? r.helperIds.map(nameOf).join(', ') : 'None'}</p>
          </CCard>
          <CCard title="Next step">
            <p className="text-[14px] font-bold text-[#1B2A4E]">{r.nextStep ?? 'None set'}</p>
            {r.nextDate && <p className="mt-1 text-[12.5px] text-[#5C636B]">{fmtDay(r.nextDate)}</p>}
            {working && !closed && (
              <div className="mt-3 flex flex-wrap gap-2">
                {main?.label !== 'Log contact' && (
                  <button type="button" onClick={() => setLogging(true)} className={btnGhost}>
                    Log contact
                  </button>
                )}
                {r.status === 'Open' && (
                  <button type="button" onClick={() => run(setStatus(user, current(), 'Praying', s(), ctx), 'Marked praying.')} className={btnGhost}>
                    Mark praying
                  </button>
                )}
                {r.status !== 'Answered' && main?.label !== 'Mark answered' && (
                  <button type="button" onClick={() => run(setStatus(user, current(), 'Answered', s(), ctx), 'Marked answered.')} className={btnGhost}>
                    Mark answered
                  </button>
                )}
                {main?.label !== 'Close' && (
                  <button type="button" onClick={() => setClosing(true)} className={btnGhost}>
                    Close
                  </button>
                )}
              </div>
            )}
            {closed && (r.ownerId === user.id || isResidentPastor(user, r.branchId)) && (
              <button type="button" onClick={() => run(setStatus(user, current(), 'Reopen', s(), ctx), 'Reopened.')} className={`${btnGhost} mt-3`}>
                Reopen
              </button>
            )}
          </CCard>
          {r.privacy !== 'anonymous' && (working || isResidentPastor(user, r.branchId)) && !closed && (
            <CCard title="Who may see it">
              <select className={select} value={privacy} onChange={(e) => setPrivacy(e.target.value as PrivacyLevel)} data-privacy-change aria-label="Change who may see it">
                <option value="">Keep {PRIVACY_LABEL[r.privacy]}</option>
                {(['team', 'pastors', 'private'] as PrivacyLevel[])
                  .filter((l) => l !== r.privacy)
                  .map((l) => (
                    <option key={l} value={l}>
                      {PRIVACY_LABEL[l]}
                      {PRIVACY_RANK[l] < PRIVACY_RANK[r.privacy] ? ' (needs consent)' : ''}
                    </option>
                  ))}
              </select>
              {lessPrivate && (
                <label className="mt-3 block text-[12px] font-bold text-[#5C636B]">
                  How the person agreed
                  <input value={consent} onChange={(e) => setConsent(e.target.value)} placeholder="For example: agreed on the phone today" className={`${select} mt-1`} data-consent />
                </label>
              )}
              {privacy && (
                <button
                  type="button"
                  onClick={() => {
                    run(changePrivacy(user, current(), privacy, s(), ctx, consent), 'Privacy changed.');
                    setPrivacy('');
                    setConsent('');
                  }}
                  className={`${btnGhost} mt-3 w-full`}
                  data-privacy-save
                >
                  Change
                </button>
              )}
            </CCard>
          )}
          <CCard title="Consent">
            {r.consent.length ? (
              <ul className="space-y-2 text-[13px] text-[#363F48]">
                {r.consent.map((c, i) => (
                  <li key={i}>
                    {c.what} <span className="text-[#8A919A]">· {fmtDay(c.at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-[#5C636B]">None recorded</p>
            )}
          </CCard>
          {(r.ownerId === user.id || isResidentPastor(user, r.branchId)) && (r.special || canBeSpecial(r)) && (
            <CCard title="Special Tuesday">
              <p className="text-[14px] text-[#363F48]">{r.special ? `On the list${r.specialPastorId ? ` · ${nameOf(r.specialPastorId)} prays` : ''}` : 'Not on the list'}</p>
              <button type="button" onClick={() => run(setSpecial(user, current(), !r.special, s(), ctx), r.special ? 'Removed from Special Tuesday.' : 'Added to Special Tuesday.')} className={`${btnGhost} mt-3 w-full`} data-special-toggle>
                {r.special ? 'Remove from Special Tuesday' : 'Add to Special Tuesday'}
              </button>
            </CCard>
          )}
          {r.privacy === 'team' && !closed && listsFor(user, store, ctx).length > 0 && (
            <CCard title="Prayer lists">
              {(() => {
                const lists = listsFor(user, store, ctx);
                const on = lists.filter((l) => l.items.includes(r.id));
                const off = lists.filter((l) => !l.items.includes(r.id));
                return (
                  <>
                    <p className="text-[14px] text-[#363F48]">{on.length ? on.map((l) => l.name).join(', ') : 'Not on a list'}</p>
                    {off.length > 0 && (
                      <select className={`${select} mt-3`} value="" aria-label="Add to prayer list" onChange={(e) => e.target.value && run(addToList(user, e.target.value, current(), s(), ctx), 'Added to the list.')} data-add-to-list>
                        <option value="">Add to prayer list</option>
                        {off.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </>
                );
              })()}
            </CCard>
          )}
          <CCard title="Linked case">
            <p className="text-[14px] text-[#5C636B]">None</p>
          </CCard>
        </div>
      </div>

      {logging && (
        <LogContactSheet
          title={name}
          onClose={() => setLogging(false)}
          onSave={(log) => {
            run(logContact(user, current(), log, s(), ctx), 'Contact logged.');
            setLogging(false);
          }}
        />
      )}
      {closing && (
        <div className="fixed inset-0 z-[200] flex items-end justify-center bg-[#1B2A4E]/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Close request">
          <form
            className="w-full max-w-[440px] rounded-t-2xl bg-white p-6 sm:rounded-2xl"
            onSubmit={(e) => {
              e.preventDefault();
              run(setStatus(user, current(), 'Closed', s(), ctx, reason), 'Closed.');
              setClosing(false);
              setReason('');
            }}
          >
            <h2 className="text-[17px] font-bold text-[#1B2A4E]">Close this request</h2>
            <label htmlFor="close-reason" className="mt-4 block text-[13px] font-bold text-[#1B2A4E]">Reason</label>
            <input id="close-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: answered, the person is well" className={`${select} mt-1.5`} autoFocus />
            <div className="mt-5 flex gap-3">
              <button type="submit" className={btnMain} disabled={!reason.trim()}>
                Close request
              </button>
              <button type="button" onClick={() => setClosing(false)} className={btnGhost}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
