import { FormEvent, useState } from 'react';
import { ScanLine, Search } from 'lucide-react';
import { useServices } from '../context/ServicesContext';
import { useEventRegs } from '../context/EventRegContext';
import { useSettings } from '../context/SettingsContext';
import { SVC_TODAY } from '../data/servicesData';
import { Registration, balanceOf, holdsPlace } from '../data/eventRegData';
import { EmptyState, PersonRow, StatusPill } from '../components/pwa';
import { card, field } from '../components/member/memberUi';
import { ResultCard } from './UsherDesk';
import { CodeScan } from './CodeScan';

type Result = { tone: 'ok' | 'wait' | 'stop'; title: string; detail: string };
const at = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

/** Events with registration that are on now or coming up. */
function useDeskEvents() {
  const { events } = useServices();
  return events.filter((e) => e.registration && e.status !== 'Draft' && e.end >= SVC_TODAY).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 4);
}

function EventPicker({ id, onPick }: { id: string; onPick: (id: string) => void }) {
  const list = useDeskEvents();
  if (list.length < 2) return null;
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="radiogroup" aria-label="Event">
      {list.map((e) => <button key={e.id} type="button" role="radio" aria-checked={e.id === id} onClick={() => onPick(e.id)} className={`p-press min-h-11 shrink-0 rounded-full px-4 text-p-label font-bold ${e.id === id ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`} data-desk-event={e.id}>{e.name}</button>)}
    </div>
  );
}

/** What the desk should do with this registration. Money owed is shown, not blocked: the desk can take it. */
function verdict(r: Registration): Result | 'go' {
  if (r.status === 'Cancelled') return { tone: 'stop', title: `${r.name}: cancelled`, detail: 'This registration was cancelled.' };
  if (r.status === 'Waitlist') return { tone: 'stop', title: `${r.name} is on the waitlist`, detail: 'Ask the coordinator before letting them in.' };
  if (r.approval === 'Pending') return { tone: 'stop', title: `${r.name} is waiting for approval`, detail: 'Ask the coordinator.' };
  if (r.checkedIn) return { tone: 'wait', title: `${r.name} is already in`, detail: `Checked in at ${at(r.checkedIn)}` };
  return 'go';
}

/** Event desk (T6): pick the event, scan the code or search, one large result. */
export function EventDesk() {
  const list = useDeskEvents();
  const { regs, checkIn } = useEventRegs();
  const { user } = useSettings();
  const [eventId, setEventId] = useState(list[0]?.id ?? '');
  const [q, setQ] = useState('');
  const [scan, setScan] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const e = list.find((x) => x.id === eventId);
  if (!e) return <EmptyState art="calendar" title="No event to check in" detail="Events with registration show here on the day." />;
  const mine = regs.filter((r) => r.eventId === e.id);
  const live = mine.filter(holdsPlace);
  const inNow = live.filter((r) => r.checkedIn).length;

  const handle = (r: Registration) => {
    const v = verdict(r);
    if (v !== 'go') return setResult(v);
    checkIn(r.id, user.name);
    const owe = balanceOf(r);
    setResult(owe > 0 ? { tone: 'wait', title: `${r.name} is in`, detail: `Still owes GHS ${owe}. Take it at the desk.` } : { tone: 'ok', title: `${r.name} is in`, detail: `${r.regNo}${r.room ? ` · ${r.room}` : ''}${r.team ? ` · ${r.team}` : ''}` });
    setQ('');
  };
  const fromCode = (code: string) => {
    setScan(false);
    const r = mine.find((x) => x.regNo.toUpperCase() === code.trim().toUpperCase());
    if (!r) return setResult({ tone: 'stop', title: 'Not registered for this event', detail: 'Check the event, or search by name.' });
    handle(r);
  };
  const term = q.trim().toLowerCase();
  const matches = term.length >= 2 ? mine.filter((r) => r.name.toLowerCase().includes(term) || r.regNo.toLowerCase().includes(term) || (term.replace(/\D/g, '').length >= 3 && r.phone.replace(/\D/g, '').includes(term.replace(/\D/g, '')))).slice(0, 6) : [];
  const submit = (ev: FormEvent) => { ev.preventDefault(); if (matches.length === 1) handle(matches[0]); };

  return (
    <div className="space-y-4" data-event-desk={e.id}>
      <EventPicker id={e.id} onPick={(id) => { setEventId(id); setResult(null); }} />
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0"><p className="truncate text-p-lead font-semibold text-p-navy">{e.name}</p><p className="text-p-label font-medium text-p-quiet">{e.venue}</p></div>
        <p className="shrink-0 text-right"><span className="block text-p-hero font-bold leading-none text-p-navy" data-event-in>{inNow}</span><span className="text-p-label font-medium text-p-quiet">of {live.length} in</span></p>
      </div>
      <button type="button" onClick={() => setScan(true)} className="p-press flex min-h-16 w-full items-center justify-center gap-3 rounded-p-card bg-p-navy text-p-title font-bold text-p-on-navy" data-event-scan>
        <ScanLine className="h-7 w-7 text-p-lemon" aria-hidden="true" />Scan ticket
      </button>
      <form onSubmit={submit} className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
        <label htmlFor="ed-q" className="sr-only">Name, phone or code</label>
        <input id="ed-q" value={q} onChange={(x) => { setQ(x.target.value); setResult(null); }} className={`${field} min-h-14 pl-12 text-p-lead`} placeholder="Name, phone or code" autoComplete="off" />
      </form>
      {result && <ResultCard r={result} />}
      {matches.length > 0 && (
        <div className={`${card} divide-y divide-p-line px-4`}>
          {matches.map((r) => <div key={r.id} data-event-person={r.id}><PersonRow name={r.name} detail={`${r.regNo} · ${r.status}`} action={r.checkedIn ? <StatusPill tone="ok">In</StatusPill> : <button type="button" onClick={() => handle(r)} className="p-press min-h-12 shrink-0 rounded-full bg-p-lemon px-5 text-p-body font-bold text-p-navy" data-event-checkin={r.id}>Check in</button>} /></div>)}
        </div>
      )}
      {term.length >= 2 && !matches.length && <p className="text-center text-p-body text-p-quiet">Nobody matches for this event.</p>}
      <CodeScan open={scan} title="Scan ticket" hint="Or type the registration code" onClose={() => setScan(false)} onCode={fromCode} />
    </div>
  );
}

type Show = 'all' | 'out' | 'owing';

/** Registrations (T3): who is in, who is not yet, who still owes. */
export function EventRegistrations() {
  const list = useDeskEvents();
  const { regs } = useEventRegs();
  const [eventId, setEventId] = useState(list[0]?.id ?? '');
  const [show, setShow] = useState<Show>('all');
  const [q, setQ] = useState('');
  const e = list.find((x) => x.id === eventId);
  if (!e) return <EmptyState art="calendar" title="No event yet" />;
  const live = regs.filter((r) => r.eventId === e.id && holdsPlace(r));
  const rows = live
    .filter((r) => (show === 'out' ? !r.checkedIn : show === 'owing' ? balanceOf(r) > 0 : true))
    .filter((r) => !q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase()))
    .slice(0, 60);
  return (
    <div className="space-y-4" data-event-regs={e.id}>
      <EventPicker id={e.id} onPick={setEventId} />
      <label htmlFor="er-q" className="sr-only">Find a name</label>
      <input id="er-q" value={q} onChange={(x) => setQ(x.target.value)} className={field} placeholder="Find a name" />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Show">
        {([['all', `All ${live.length}`], ['out', 'Not in yet'], ['owing', 'Owing']] as [Show, string][]).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={show === id} onClick={() => setShow(id)} className={`p-press min-h-11 rounded-full px-4 text-p-body font-bold ${show === id ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`} data-regs-filter={id}>{l}</button>)}
      </div>
      {rows.length ? (
        <div className={`${card} divide-y divide-p-line px-4`}>
          {rows.map((r) => <div key={r.id}><PersonRow name={r.name} detail={`${r.regNo}${balanceOf(r) ? ` · owes GHS ${balanceOf(r)}` : ''}`} action={r.checkedIn ? <StatusPill tone="ok">In</StatusPill> : r.approval === 'Pending' ? <StatusPill tone="wait">Approval</StatusPill> : <StatusPill tone="info">Not in</StatusPill>} /></div>)}
        </div>
      ) : (
        <EmptyState art="calendar" title="Nobody here" detail="Try another filter." />
      )}
    </div>
  );
}
