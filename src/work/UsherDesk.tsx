import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, CircleAlert, ScanLine, Search, UserPlus, XCircle } from 'lucide-react';
import { CheckInPerson, useServiceSession } from '../context/AttendanceContext';
import { usePeople } from '../context/PeopleContext';
import { useSettings } from '../context/SettingsContext';
import { SERVICE_INSTANCES } from '../data/attendanceData';
import { MEMBER_ACCOUNTS } from '../member/accounts';
import { cardCode, cardSlot } from '../member/checkin';
import { Button, EmptyState, PersonRow } from '../components/pwa';
import { card, field } from '../components/member/memberUi';
import { CodeScan } from './CodeScan';
import { workLink } from './WorkPage';

/** "16:12" to "4:12 PM"; anything else is left as it is. */
export const at12 = (hm: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!m) return hm;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};

type Result = { tone: 'ok' | 'wait' | 'stop'; title: string; detail: string };
const TONE = {
  ok: { cls: 'bg-p-ok text-white', icon: CheckCircle2 },
  wait: { cls: 'bg-p-wait text-white', icon: CircleAlert },
  stop: { cls: 'bg-p-stop text-white', icon: XCircle },
} as const;

/** The member card code changes every minute: accept this minute's and the last one. */
export function personFromCard(code: string) {
  const c = code.trim().toUpperCase();
  const now = cardSlot();
  return MEMBER_ACCOUNTS.find((a) => [now, now - 1].some((s) => cardCode(a.userId, s) === c));
}

/** A big state card: green, amber or red with words, readable in bright light. */
export function ResultCard({ r }: { r: Result }) {
  const { cls, icon: Icon } = TONE[r.tone];
  return (
    <section role="status" aria-live="polite" className={`flex items-center gap-4 rounded-p-hero p-5 ${cls}`} data-desk-result={r.tone}>
      <Icon className="h-12 w-12 shrink-0" strokeWidth={2.25} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-p-title font-bold [overflow-wrap:anywhere]">{r.title}</p>
        <p className="text-p-body font-semibold opacity-90">{r.detail}</p>
      </div>
    </section>
  );
}

/** Usher desk (T6): search, Scan, one large result. Usable with one hand. */
export function UsherDesk() {
  const navigate = useNavigate();
  const { people } = usePeople();
  const { user } = useSettings();
  const svc = SERVICE_INSTANCES.find((s) => s.status === 'Open');
  const session = useServiceSession(svc);
  const [q, setQ] = useState('');
  const [scan, setScan] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const pool = useMemo<CheckInPerson[]>(() => {
    const seen = new Set<string>();
    const out: CheckInPerson[] = [];
    const add = (p: CheckInPerson) => { if (!seen.has(p.name.toLowerCase())) { seen.add(p.name.toLowerCase()); out.push(p); } };
    session.notCheckedIn.forEach((m) => add({ name: m.name, initials: m.initials, group: m.group, phone: m.phone }));
    people.filter((p) => p.membershipStatus !== 'Deceased' && p.ageBand !== 'Child').forEach((p) => add({ name: p.fullName, initials: p.initials, group: p.homecell || p.department || p.membershipStatus, phone: p.phone }));
    MEMBER_ACCOUNTS.forEach((a) => add({ name: a.fullName, initials: a.initials, group: a.kind === 'visitor' ? 'Visitor' : 'Member', phone: a.phone }));
    return out;
  }, [session.notCheckedIn, people]);

  if (!svc) return <EmptyState art="usher" title="No service is open" detail="The desk opens with the next check in window." />;

  const matches = q.trim().length >= 2 ? pool.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()) || (q.replace(/\D/g, '').length >= 3 && (p.phone ?? '').replace(/\D/g, '').includes(q.replace(/\D/g, '')))).slice(0, 6) : [];
  const checkIn = (p: CheckInPerson) => {
    const r = session.checkIn(p, 'Usher desk', user.name);
    if (r.ok) setResult({ tone: 'ok', title: `${p.name} is in`, detail: `${svc.name} · ${session.present} here now` });
    else if (r.reason === 'duplicate') setResult({ tone: 'wait', title: `${p.name} is already in`, detail: `Checked in at ${at12(r.existing.time)}` });
    else setResult({ tone: 'stop', title: 'Check in is closed', detail: 'Ask the attendance lead to reopen it.' });
    setQ('');
  };
  const fromCode = (code: string) => {
    setScan(false);
    const a = personFromCard(code);
    if (!a) return setResult({ tone: 'stop', title: 'Code not recognised', detail: 'Ask them to open My card again, or search by name.' });
    checkIn({ name: a.fullName, initials: a.initials, group: a.kind === 'visitor' ? 'Visitor' : 'Member', phone: a.phone });
  };
  const search = (e: FormEvent) => {
    e.preventDefault();
    if (matches.length === 1) checkIn(matches[0]);
  };

  return (
    <div className="space-y-4" data-usher-desk>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-p-lead font-semibold text-p-navy">{svc.name}</p>
          <p className="text-p-label font-medium text-p-quiet">{at12(svc.startTime)} · {svc.branch}</p>
        </div>
        <p className="shrink-0 text-right" data-desk-count><span className="block text-p-hero font-bold leading-none text-p-navy">{session.present}</span><span className="text-p-label font-medium text-p-quiet">here now</span></p>
      </div>
      <button type="button" onClick={() => setScan(true)} className="p-press flex min-h-16 w-full items-center justify-center gap-3 rounded-p-card bg-p-navy text-p-title font-bold text-p-on-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-desk-scan>
        <ScanLine className="h-7 w-7 text-p-lemon" aria-hidden="true" />Scan card
      </button>
      <form onSubmit={search} className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
        <label htmlFor="desk-q" className="sr-only">Name or phone</label>
        <input id="desk-q" value={q} onChange={(e) => { setQ(e.target.value); setResult(null); }} className={`${field} min-h-14 pl-12 text-p-lead`} placeholder="Name or phone" autoComplete="off" />
      </form>
      {result && <ResultCard r={result} />}
      {matches.length > 0 && (
        <div className={`${card} divide-y divide-p-line px-4`}>
          {matches.map((p) => (
            <div key={p.name} data-desk-person={p.name}>
              <PersonRow name={p.name} detail={p.group} action={<button type="button" onClick={() => checkIn(p)} className="p-press min-h-12 shrink-0 rounded-full bg-p-lemon px-5 text-p-body font-bold text-p-navy" data-desk-checkin={p.name}>Check in</button>} />
            </div>
          ))}
        </div>
      )}
      {q.trim().length >= 2 && !matches.length && (
        <div className="space-y-3 text-center" data-desk-none>
          <p className="text-p-body text-p-quiet">Nobody matches.</p>
          <Button tone="white" icon={UserPlus} onClick={() => navigate(workLink('akwaaba', 'register'))} data-desk-register>Register a visitor</Button>
        </div>
      )}
      <CodeScan open={scan} title="Scan My card" onClose={() => setScan(false)} onCode={fromCode} />
    </div>
  );
}
