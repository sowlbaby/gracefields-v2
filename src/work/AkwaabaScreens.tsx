import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, Heart, MessageCircle, Phone, Search, Share2, UserPlus, Users } from 'lucide-react';
import { useVisitors, VisitorRegistrationResult } from '../context/VisitorsContext';
import { useSettings } from '../context/SettingsContext';
import { useSettingValue } from '../settings/useProcessRules';
import { currentConsent } from '../settings/system';
import { SERVICE_INSTANCES } from '../data/attendanceData';
import { SERVICE_QR_OPTIONS } from '../data/akwaabaData';
import { QrCode } from '../components/services/registrationUi';
import { Button, ChoiceCard, EmptyState, FeatureTile, HeroCard, PersonRow, StatusPill, SuccessScreen } from '../components/pwa';
import { CheckCard, ErrorText, Note, card, field, label } from '../components/member/memberUi';
import { workLink } from './WorkPage';

const digits = (s: string) => s.replace(/\D/g, '');
/** Same format the visitor records use for visit dates. */
const todayShort = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const wa = (phone: string) => `https://wa.me/${digits(phone).replace(/^0/, '233')}`;
const BRANCH = 'Ahodwo (Main)';

/** Today's visitors, newest first, from the shared visitor records. */
function useToday() {
  const { tasks, metaByTaskId } = useVisitors();
  const today = todayShort();
  return useMemo(() => tasks.filter((t) => metaByTaskId[t.id]?.lastVisitDate === today).map((t) => ({ t, m: metaByTaskId[t.id] })), [tasks, metaByTaskId, today]);
}

/** Akwaaba home (T1): Welcome a visitor, a live count, four tiles. */
export function AkwaabaHome() {
  const navigate = useNavigate();
  const today = useToday();
  const n = today.length;
  return (
    <div className="space-y-6" data-akwaaba-home>
      <HeroCard tone="lemon" eyebrow="Akwaaba" title="Welcome a visitor" detail={`${n} ${n === 1 ? 'visitor' : 'visitors'} today`} art="welcome" action={<Button tone="navy" block={false} icon={UserPlus} onClick={() => navigate(workLink('akwaaba', 'register'))} data-akwaaba-register>Register</Button>} />
      <div className="grid grid-cols-2 gap-3">
        <FeatureTile label="Returning visitor" art="visit" soft="amber" onClick={() => navigate(workLink('akwaaba', 'visitors', '&find=1'))} data-tile="returning" />
        <FeatureTile label="Show QR" art="checkin" soft="blue" onClick={() => navigate(workLink('akwaaba', 'qr'))} data-tile="qr" />
        <FeatureTile label="Usher desk" art="usher" soft="teal" onClick={() => navigate(workLink('akwaaba', 'desk'))} data-tile="desk" />
        <FeatureTile label="Today's visitors" art="family" soft="purple" count={n} onClick={() => navigate(workLink('akwaaba', 'visitors'))} data-tile="today" />
      </div>
      {n > 0 && (
        <section className="space-y-2" aria-label="Just arrived">
          <h2 className="text-p-title font-bold text-p-navy">Just arrived</h2>
          <div className={`${card} divide-y divide-p-line px-4`}>
            {today.slice(0, 3).map(({ t, m }) => <PersonRow key={t.id} name={t.name} detail={`${m.visitCount > 1 ? `Visit ${m.visitCount}` : 'First visit'} · ${t.assignedTo} follows up`} />)}
          </div>
        </section>
      )}
    </div>
  );
}

type Page = 1 | 2 | 3;

/** Register visitor (T5): Name and phone > How did you hear > Prayer and consent. Under a minute. */
export function RegisterVisitor() {
  const navigate = useNavigate();
  const { registerVisitor } = useVisitors();
  const { state, user } = useSettings();
  const localities = useSettingValue<string[]>('lists.localities') ?? [];
  const referrals = useSettingValue<string[]>('lists.referral') ?? [];
  const consent = currentConsent(state);
  const [page, setPage] = useState<Page>(1);
  const [v, setV] = useState({ first: '', last: '', phone: '', locality: '', heard: '', invitedBy: '', prayer: '', agree: false });
  const [error, setError] = useState('');
  const [done, setDone] = useState<VisitorRegistrationResult | null>(null);
  const set = (patch: Partial<typeof v>) => { setV({ ...v, ...patch }); setError(''); };
  const service = SERVICE_INSTANCES.find((s) => s.status === 'Open')?.name ?? SERVICE_QR_OPTIONS[1].label;

  if (done)
    return (
      <SuccessScreen fill={false} tone="lemon" title={done.mode === 'returning' ? `Welcome back, ${v.first}` : `Welcome, ${v.first}`} detail={`${done.assignedTo} will follow up${done.mode === 'returning' ? ` · visit ${done.visitCount}` : ''}.${done.prayerCreated ? ' The prayer request went to the pastors.' : ''}`}
        action={
          <div className="space-y-2" data-visitor-done>
            <Button tone="navy" icon={UserPlus} onClick={() => { setDone(null); setPage(1); setV({ first: '', last: '', phone: '', locality: '', heard: '', invitedBy: '', prayer: '', agree: false }); }} data-visitor-again>Register another</Button>
            <Button tone="white" onClick={() => navigate(workLink('akwaaba', 'home'))}>Akwaaba home</Button>
          </div>
        } />
    );

  const next = () => {
    if (page === 1) {
      if (!v.first.trim() || !v.last.trim()) return setError('Add their first and last name.');
      if (digits(v.phone).length < 9) return setError('Add a phone number.');
      return setPage(2);
    }
    if (page === 2) {
      if (!v.heard) return setError('Choose one.');
      return setPage(3);
    }
    if (!v.agree) return setError('They need to agree before we keep their details.');
    const r = registerVisitor({ firstName: v.first.trim(), lastName: v.last.trim(), phone: v.phone, whatsappSameAsPhone: true, locality: v.locality || 'Ahodwo', branchName: BRANCH, serviceAttended: service, howHeard: v.heard, invitedBy: v.invitedBy.trim() || undefined, prayerRequest: v.prayer.trim() || undefined, consent: true, consentVersion: consent.n, source: 'Registration' }, user.name);
    setDone(r);
  };

  return (
    <div className="-mx-4 -my-4 flex min-h-[calc(100dvh-56px-72px-var(--p-safe-top)-var(--p-safe-bottom))] flex-col" data-register-visitor data-visitor-page={page}>
      <div className="flex-1 space-y-5 px-4 pt-5">
        <div className="flex gap-1.5" role="img" aria-label={`Page ${page} of 3`}>
          {[1, 2, 3].map((i) => <span key={i} className={`h-2 flex-1 rounded-full ${i <= page ? 'bg-p-navy' : 'bg-p-line'}`} data-progress={i <= page ? 'on' : 'off'} />)}
        </div>
        <h2 className="text-p-title font-bold text-p-navy">{page === 1 ? 'Name and phone' : page === 2 ? 'How did you hear about us?' : 'Prayer and consent'}</h2>

        {page === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div><label htmlFor="v-first" className={label}>First name</label><input id="v-first" value={v.first} onChange={(e) => set({ first: e.target.value })} className={field} autoComplete="off" autoCapitalize="words" /></div>
              <div><label htmlFor="v-last" className={label}>Last name</label><input id="v-last" value={v.last} onChange={(e) => set({ last: e.target.value })} className={field} autoComplete="off" autoCapitalize="words" /></div>
            </div>
            <div><label htmlFor="v-phone" className={label}>Phone</label><input id="v-phone" value={v.phone} inputMode="tel" onChange={(e) => set({ phone: e.target.value })} className={field} placeholder="024 000 0000" /></div>
            <div>
              <label htmlFor="v-area" className={label}>Area (optional)</label>
              <select id="v-area" value={v.locality} onChange={(e) => set({ locality: e.target.value })} className={field}>
                <option value="">Choose</option>
                {localities.map((l) => <option key={l}>{l}</option>)}
              </select>
            </div>
            <p className="text-p-label font-medium text-p-quiet">Been before? The phone number finds them, and the visit is added.</p>
          </div>
        )}

        {page === 2 && (
          <div className="space-y-3">
            {referrals.map((r) => <ChoiceCard key={r} name="heard" value={r} icon={r === 'Invited' ? Users : r === 'Outreach' ? Heart : Share2} title={r === 'Invited' ? 'Someone invited them' : r} checked={v.heard === r} onChange={() => set({ heard: r })} data-heard={r} />)}
            {v.heard === 'Invited' && <div><label htmlFor="v-inv" className={label}>Who invited them?</label><input id="v-inv" value={v.invitedBy} onChange={(e) => set({ invitedBy: e.target.value })} className={field} /></div>}
          </div>
        )}

        {page === 3 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="v-prayer" className={label}>Anything we can pray about? (optional)</label>
              <textarea id="v-prayer" rows={3} maxLength={400} value={v.prayer} onChange={(e) => set({ prayer: e.target.value })} className={`${field} py-3`} />
              <p className="mt-1.5 text-p-label font-medium text-p-quiet">Only the pastors see this.</p>
            </div>
            <CheckCard checked={v.agree} onChange={(on) => set({ agree: on })} detail={`${consent.text} Consent version ${consent.n}.`} data-visitor-consent="">They agree we keep their details</CheckCard>
          </div>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="sticky bottom-0 mt-auto border-t border-p-line bg-p-card px-4 py-3">
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button tone="white" block={false} onClick={() => (page > 1 ? setPage((page - 1) as Page) : navigate(workLink('akwaaba', 'home')))} data-visitor-back>Back</Button>
          <Button onClick={next} data-visitor-next>{page < 3 ? 'Next' : 'Save'}</Button>
        </div>
      </div>
    </div>
  );
}

type Filter = 'today' | 'new' | 'returning' | 'all';
const FILTERS: { id: Filter; label: string }[] = [{ id: 'today', label: 'Today' }, { id: 'new', label: 'New' }, { id: 'returning', label: 'Returning' }, { id: 'all', label: 'All' }];

/** Visitors (T3): search, 4 chips, rows. Akwaaba marks a returning visit; outreach calls. */
export function VisitorsList({ outreach = false }: { outreach?: boolean }) {
  const [params] = useSearchParams();
  const { tasks, metaByTaskId, registerVisitor } = useVisitors();
  const { user } = useSettings();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>(params.get('find') || outreach ? 'all' : 'today');
  const [note, setNote] = useState('');
  const today = todayShort();
  const rows = tasks
    .filter((t) => !t.closedOutcome)
    .filter((t) => {
      const m = metaByTaskId[t.id];
      if (filter === 'today') return m?.lastVisitDate === today;
      if (filter === 'new') return (m?.visitCount ?? 1) <= 1;
      if (filter === 'returning') return (m?.visitCount ?? 1) > 1;
      return true;
    })
    .filter((t) => !q.trim() || t.name.toLowerCase().includes(q.trim().toLowerCase()) || (digits(q).length >= 3 && digits(t.phone).includes(digits(q))))
    .slice(0, 40);
  const mark = (id: string) => {
    const t = tasks.find((x) => x.id === id)!;
    const m = metaByTaskId[id];
    const [first, ...rest] = t.name.split(' ');
    const r = registerVisitor({ firstName: first, lastName: rest.join(' '), phone: t.phone, locality: t.locality, branchName: t.branch, serviceAttended: SERVICE_INSTANCES.find((s) => s.status === 'Open')?.name ?? SERVICE_QR_OPTIONS[1].label, howHeard: m?.howHeard ?? 'Walk-in', consent: true, source: 'Registration' }, user.name);
    setNote(`Welcome back, ${first}. Visit ${r.visitCount} recorded.`);
  };

  return (
    <div className="space-y-4" data-visitors-list>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
        <label htmlFor="v-search" className="sr-only">Search by name or phone</label>
        <input id="v-search" value={q} onChange={(e) => setQ(e.target.value)} className={`${field} pl-12`} placeholder="Name or phone" autoFocus={!!params.get('find')} />
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Show">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)} className={`p-press min-h-11 rounded-full px-4 text-p-body font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${filter === f.id ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`} data-visitor-filter={f.id}>{f.label}</button>
        ))}
      </div>
      {note && <Note>{note}</Note>}
      {rows.length ? (
        <div className={`${card} divide-y divide-p-line px-4`}>
          {rows.map((t) => {
            const m = metaByTaskId[t.id];
            return (
              <div key={t.id} data-visitor-row={t.id}>
                <PersonRow name={t.name} detail={`${(m?.visitCount ?? 1) > 1 ? `Visit ${m!.visitCount}` : 'First visit'} · ${t.locality} · ${t.assignedTo}`}
                  action={outreach ? (
                    <span className="flex gap-1.5">
                      <a href={`tel:${digits(t.phone)}`} aria-label={`Call ${t.name}`} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-soft-blue text-p-navy"><Phone className="h-5 w-5" aria-hidden="true" /></a>
                      <a href={wa(t.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${t.name}`} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-soft-lemon text-p-navy"><MessageCircle className="h-5 w-5" aria-hidden="true" /></a>
                    </span>
                  ) : m?.lastVisitDate === today ? <StatusPill tone="ok">Here today</StatusPill> : (
                    <button type="button" onClick={() => mark(t.id)} className="p-press min-h-11 shrink-0 rounded-full bg-p-navy px-4 text-p-label font-bold text-p-on-navy" data-visitor-mark={t.id}>Here today</button>
                  )} />
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState art="welcome" title={filter === 'today' && !q ? 'No visitors yet today' : 'Nobody matches'} detail={filter === 'today' && !q ? 'Each visitor you register shows here.' : 'Try another name or the phone number.'} />
      )}
    </div>
  );
}

/** Show QR (T6): visitors scan and fill the card on their own phone. */
export function ShowQr() {
  const [svc, setSvc] = useState(SERVICE_QR_OPTIONS[1]);
  const [note, setNote] = useState('');
  const link = `gfc.ch/ahod-${svc.shortCode}`;
  return (
    <div className="space-y-5 text-center" data-show-qr>
      <div className="flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Service">
        {SERVICE_QR_OPTIONS.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={svc.id === s.id} onClick={() => setSvc(s)} className={`p-press min-h-11 rounded-full px-4 text-p-label font-bold ${svc.id === s.id ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`}>{s.label.split(' · ')[0]}</button>
        ))}
      </div>
      <div className="mx-auto w-fit rounded-p-hero bg-white p-4 shadow-sm"><QrCode seed={`${BRANCH}:${svc.id}`} size={260} label={`Visitor card for ${svc.label}`} /></div>
      <div>
        <p className="text-p-title font-bold text-p-navy">Scan to say hello</p>
        <p className="text-p-body text-p-quiet">{svc.label} · {svc.scansToday} scans today</p>
      </div>
      <Button tone="white" icon={Copy} onClick={() => { void navigator.clipboard?.writeText(`https://${link}`).catch(() => {}); setNote(`Copied ${link}`); }}>Copy the link</Button>
      {note && <Note>{note}</Note>}
    </div>
  );
}
