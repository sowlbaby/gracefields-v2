import { useEffect, useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { useVisitors } from '../context/VisitorsContext';
import { useSettings } from '../context/SettingsContext';
import { closeCheck, processesOf } from '../settings/processes';
import { useFollowUpRules } from '../settings/useProcessRules';
import { FollowUpMethod, FollowUpTask } from '../data/followUpData';
import { BottomSheet, Button, ChoiceCard, EmptyState, HeroCard, PersonRow, StatusPill } from '../components/pwa';
import { card, field, label, segBox, segBtn } from '../components/member/memberUi';

const digits = (s: string) => s.replace(/\D/g, '');
const wa = (phone: string) => `https://wa.me/${digits(phone).replace(/^0/, '233')}`;
const open = (t: FollowUpTask) => !t.closedOutcome && t.column !== 'closed';
/** Late ones first, then the fewest tries. */
const byNeed = (a: FollowUpTask, b: FollowUpTask) => Number(b.isOverdue) - Number(a.isOverdue) || a.attempts.length - b.attempts.length;

/** Call and WhatsApp, 48px each, for one person. */
function Reach({ t }: { t: FollowUpTask }) {
  return (
    <span className="flex shrink-0 gap-1.5">
      <a href={`tel:${digits(t.phone)}`} aria-label={`Call ${t.name}`} className="p-press flex h-12 w-12 items-center justify-center rounded-full bg-p-navy text-p-lemon" data-call={t.id}><Phone className="h-5 w-5" aria-hidden="true" /></a>
      <a href={wa(t.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${t.name}`} className="p-press flex h-12 w-12 items-center justify-center rounded-full bg-p-soft-lemon text-p-navy" data-whatsapp={t.id}><MessageCircle className="h-5 w-5" aria-hidden="true" /></a>
    </span>
  );
}

/** Log result (bottom sheet): how, what happened, a short note. The Settings follow up rules decide when it closes. */
function LogSheet({ t, onClose, onDone }: { t: FollowUpTask; onClose: () => void; onDone: (msg: string, close: boolean) => void }) {
  const { logAttempt } = useVisitors();
  const { state, user } = useSettings();
  const rules = useFollowUpRules(t.branch);
  const outcomes = processesOf(state).outcomes.filter((o) => !o.archived);
  const [method, setMethod] = useState<FollowUpMethod>('Call');
  const [outcome, setOutcome] = useState('');
  const [note, setNote] = useState('');
  const used = t.attempts.length >= rules.attempts;
  const save = () => {
    logAttempt(t.id, { method, outcome, note: note.trim() }, user.name);
    const next = { ...t, attempts: [...t.attempts, { slot: t.attempts.length + 1, date: '', method, outcome, note }] };
    const close = closeCheck(next, rules);
    onDone(close.allowed ? `${t.name}: ${outcome}. Closed (${close.reason.toLowerCase()}).` : `${t.name}: ${outcome}. Saved, try ${next.attempts.length} of ${rules.attempts}.`, close.allowed);
  };
  return (
    <BottomSheet open title={`Log result: ${t.name}`} onClose={onClose}>
      {used ? (
        <div className="space-y-4" data-log-sheet="used">
          <p className="rounded-p-card bg-p-wait-soft p-4 text-p-body font-semibold text-p-navy">All {rules.attempts} tries are used. The team lead decides the next step.</p>
          <Button tone="white" onClick={onClose}>Close</Button>
        </div>
      ) : (
        <div className="space-y-4" data-log-sheet>
          <div className={segBox.replace("grid-cols-2", "grid-cols-3")} role="radiogroup" aria-label="How">
            {(['Call', 'WhatsApp', 'Home visit'] as FollowUpMethod[]).map((m) => <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)} className={segBtn(method === m)} data-log-method={m}>{m}</button>)}
          </div>
          <div className="space-y-2">
            {outcomes.map((o) => <ChoiceCard key={o.name} name="outcome" value={o.name} icon={o.closes ? MessageCircle : Phone} title={o.name} detail={o.closes ? 'Closes this follow up' : undefined} checked={outcome === o.name} onChange={() => setOutcome(o.name)} data-log-outcome={o.name} />)}
          </div>
          <div><label htmlFor="log-note" className={label}>Note (optional)</label><textarea id="log-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={`${field} py-3`} /></div>
          <p className="text-p-label font-medium text-p-quiet">Try {t.attempts.length + 1} of {rules.attempts}</p>
          <Button onClick={save} disabled={!outcome} data-log-save>Save</Button>
        </div>
      )}
    </BottomSheet>
  );
}

/** Outreach home (T1): "3 people to call today" and the list, each with Call, WhatsApp and Log. */
export function OutreachHome() {
  const { tasks, closeTask } = useVisitors();
  const { user } = useSettings();
  const [logging, setLogging] = useState<FollowUpTask | null>(null);
  const [done, setDone] = useState('');
  const [closing, setClosing] = useState<string | null>(null);
  // Close once the logged attempt is in the record, so the close rule sees it.
  useEffect(() => {
    if (closing && tasks.find((t) => t.id === closing && open(t))) closeTask(closing, user.name);
    setClosing(null);
  }, [tasks]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = tasks.filter((t) => open(t) && t.assignedTo === user.name).sort(byNeed);
  const n = mine.length;
  return (
    <div className="space-y-6" data-outreach-home>
      <HeroCard eyebrow="Outreach" title={n ? `${n} ${n === 1 ? 'person' : 'people'} to call today` : 'All caught up'} detail={n ? `${mine.filter((t) => t.isOverdue).length} late. Start at the top.` : 'New visitors you are given show here.'} art="chat" />
      {done && <p role="status" className="rounded-p-card bg-p-soft-teal px-4 py-3 text-p-body font-semibold text-p-navy" data-log-done>{done}</p>}
      {n ? (
        <ul className="space-y-3">
          {mine.map((t) => (
            <li key={t.id} className={`${card} p-4`} data-outreach-task={t.id}>
              <PersonRow name={t.name} detail={t.attempts.length ? `Last: ${t.attempts[t.attempts.length - 1].outcome}` : `${t.locality} · not called yet`} action={<Reach t={t} />} />
              <div className="mt-2 flex items-center justify-between gap-3">
                {t.isOverdue ? <StatusPill tone="stop">Late · {t.dueLabel}</StatusPill> : <StatusPill tone="info">{t.dueLabel}</StatusPill>}
                <button type="button" onClick={() => { setLogging(t); setDone(''); }} className="p-press min-h-11 rounded-full bg-p-lemon px-5 text-p-body font-bold text-p-navy" data-log-open={t.id}>Log result</button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState art="chat" title="Nobody to call" detail="Well done. Check the team board to help others." />
      )}
      {logging && <LogSheet t={logging} onClose={() => setLogging(null)} onDone={(m, close) => { setDone(m); if (close) setClosing(logging.id); setLogging(null); }} />}
    </div>
  );
}

/** Team (T3): open follow ups by person, late ones flagged. Reassigning stays on the full system. */
export function OutreachBoard() {
  const { tasks } = useVisitors();
  const openTasks = tasks.filter(open);
  const people = [...new Set(openTasks.map((t) => t.assignedTo))].sort();
  return (
    <div className="space-y-4" data-outreach-board>
      <p className="text-p-body text-p-quiet">{openTasks.length} open · {openTasks.filter((t) => t.isOverdue).length} late</p>
      {people.length ? (
        <div className={`${card} divide-y divide-p-line px-4`}>
          {people.map((p) => {
            const theirs = openTasks.filter((t) => t.assignedTo === p);
            const late = theirs.filter((t) => t.isOverdue).length;
            return <div key={p} data-board-person={p}><PersonRow name={p} detail={`${theirs.length} open`} action={late ? <StatusPill tone="stop">{late} late</StatusPill> : <StatusPill tone="ok">On time</StatusPill>} /></div>;
          })}
        </div>
      ) : (
        <EmptyState art="chat" title="No open follow ups" />
      )}
    </div>
  );
}
