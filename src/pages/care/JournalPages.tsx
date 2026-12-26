import { FormEvent, useMemo, useState } from 'react';
import { BookLock, Search } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { isBranchPastor } from '../../care/access';
import { FLAG_KINDS, FlagKind, canFlag, flagForCare } from '../../care/flag';
import { addEntry, deleteEntry, dueReminders, entryToRequest, journalOf, searchJournal, updateEntry } from '../../care/journal';
import { homeBranch } from '../../care/requests';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { JournalEntry, PRAYER_CATEGORIES, PrayerCategory } from '../../care/types';
import { CCard } from './careUi';

const input = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const btnMain = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]';
const btnGhost = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]';
const fmtDay = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The line the spec asks for at the top of every journal page. */
function OnlyYou() {
  return (
    <CCard>
      <div className="flex items-start gap-3">
        <BookLock className="mt-0.5 h-5 w-5 shrink-0 text-[#2B4373]" aria-hidden="true" />
        <p className="text-[14px] font-bold text-[#1B2A4E]" data-journal-line>
          Only you can see this. Safety concerns must be reported in Safeguarding.
        </p>
      </div>
    </CCard>
  );
}

/** Turn an entry into a request or a case. The pastor chooses the text to copy; it starts empty. */
function TurnInto({ entry, onDone }: { entry: JournalEntry; onDone: (msg: string) => void }) {
  const { user } = useSettings();
  const cases = canFlag(user);
  const [kind, setKind] = useState<FlagKind>('Prayer');
  const [name, setName] = useState(entry.personName ?? '');
  const [text, setText] = useState('');
  const [category, setCategory] = useState<PrayerCategory>('Other');
  const [priv, setPriv] = useState<'pastors' | 'private'>('pastors');
  const [why, setWhy] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    if (kind === 'Prayer') {
      const res = entryToRequest(user, entry.id, { personName: name, anonymous: false, category, text, privacy: priv, sentTo: priv === 'private' ? user.id : undefined, wantsContact: true, contactBy: 'Call', source: 'Pastor', branchId: homeBranch(user) }, readCare(), now);
      if (!res.ok) return setWhy(res.why);
      const r = { ...res.value, ownerId: user.id, acceptedAt: now };
      writeCare({ ...res.store, requests: res.store.requests.map((x) => (x.id === r.id ? r : x)) });
      return onDone(`Request ${r.ref} created. The journal entry stays here.`);
    }
    const res = flagForCare(user, { personId: '', personName: name, kind, reason: text, urgent: false, privacy: priv }, readCare(), now);
    if (!res.ok) return setWhy(res.why);
    writeCare(res.store);
    onDone(`Case ${res.value.ref} created. The journal entry stays here.`);
  };
  return (
    <form onSubmit={submit} className="mt-4 space-y-3 rounded-[14px] border border-[#DDE0E6] p-4" data-turn-into>
      {cases && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Turn into">
          {FLAG_KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`h-11 rounded-full px-4 text-[13px] font-bold ${kind === k ? 'bg-[#1B2A4E] text-white' : 'bg-[#F4F6FA] text-[#363F48]'}`} data-turn-kind={k}>
              {k === 'Prayer' ? 'Prayer request' : `${k} case`}
            </button>
          ))}
        </div>
      )}
      <label className="block text-[12px] font-bold text-[#5C636B]">
        Person
        <input value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} required data-turn-name />
      </label>
      {kind === 'Prayer' && (
        <label className="block text-[12px] font-bold text-[#5C636B]">
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value as PrayerCategory)} className={`${input} mt-1`}>
            {PRAYER_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      <label className="block text-[12px] font-bold text-[#5C636B]">
        Text to copy. Only what you write here is copied.
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} className="mt-1 w-full rounded-[12px] border border-[#DDE0E6] p-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" required data-turn-text />
      </label>
      <label className="block text-[12px] font-bold text-[#5C636B]">
        Who may see it
        <select value={priv} onChange={(e) => setPriv(e.target.value as 'pastors' | 'private')} className={`${input} mt-1`}>
          <option value="pastors">Pastors only</option>
          {isBranchPastor(user) && <option value="private">Private (you only)</option>}
        </select>
      </label>
      {why && <p className="text-[13px] font-bold text-[#1B2A4E]">{why}</p>}
      <button type="submit" className={btnMain} data-turn-save>
        Create
      </button>
    </form>
  );
}

function EntryRow({ e, onMessage }: { e: JournalEntry; onMessage: (m: string) => void }) {
  const { user } = useSettings();
  const [turning, setTurning] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const run = (res: ReturnType<typeof updateEntry> | ReturnType<typeof deleteEntry>) => res.ok && writeCare(res.store);
  return (
    <li className="py-4" data-journal-entry={e.id}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {e.personName && <p className="text-[14px] font-bold text-[#1B2A4E]">{e.personName}</p>}
          <p className="whitespace-pre-wrap text-[14px] text-[#363F48]">{e.note}</p>
          <p className="mt-1 text-[12px] text-[#8A919A]">
            {fmtDay(e.createdAt)}
            {e.remindOn ? ` · Reminder ${fmtDay(e.remindOn)}` : ''}
          </p>
        </div>
        <label className="inline-flex h-11 items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
          <input type="checkbox" checked={e.prayToday} onChange={(x) => run(updateEntry(user, e.id, { prayToday: x.target.checked }, readCare()))} className="h-5 w-5 accent-[#A6CE39]" data-pray-today-toggle />
          Pray today
        </label>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => setTurning((v) => !v)} className={btnGhost} aria-expanded={turning} data-turn-open>
          Turn into a request or case
        </button>
        {confirm ? (
          <>
            <button type="button" onClick={() => run(deleteEntry(user, e.id, readCare()))} className={btnGhost} data-delete-confirm>
              Yes, delete
            </button>
            <button type="button" onClick={() => setConfirm(false)} className={btnGhost}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className={btnGhost}>
            Delete
          </button>
        )}
      </div>
      {turning && (
        <TurnInto
          entry={e}
          onDone={(m) => {
            setTurning(false);
            onMessage(m);
          }}
        />
      )}
    </li>
  );
}

export function JournalPage({ prayToday = false }: { prayToday?: boolean }) {
  const { user } = useSettings();
  const { store } = useCare();
  const mine = useMemo(() => journalOf(user, store), [user, store]);
  const [q, setQ] = useState('');
  const [person, setPerson] = useState('');
  const [note, setNote] = useState('');
  const [remind, setRemind] = useState('');
  const [pray, setPray] = useState(false);
  const [message, setMessage] = useState('');
  const today = careCtx().now.slice(0, 10);
  const due = dueReminders(mine, today);
  const shown = searchJournal(prayToday ? mine.filter((e) => e.prayToday) : mine, q);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const res = addEntry(user, { personName: person, note, remindOn: remind, prayToday: pray }, readCare(), new Date().toISOString());
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setPerson('');
    setNote('');
    setRemind('');
    setPray(false);
    setMessage('Saved.');
  };

  return (
    <div className="space-y-6" data-journal={prayToday ? 'pray-today' : 'entries'}>
      <OnlyYou />
      {!prayToday && (
        <CCard title="Quick note">
          <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
            <label className="text-[12px] font-bold text-[#5C636B]">
              Person (optional)
              <input value={person} onChange={(e) => setPerson(e.target.value)} className={`${input} mt-1`} data-journal-person />
            </label>
            <label className="text-[12px] font-bold text-[#5C636B]">
              Remind me on (optional)
              <input type="date" value={remind} onChange={(e) => setRemind(e.target.value)} className={`${input} mt-1`} data-journal-remind />
            </label>
            <label className="text-[12px] font-bold text-[#5C636B] sm:col-span-2">
              Note
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="mt-1 w-full rounded-[12px] border border-[#DDE0E6] p-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" required data-journal-note />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
              <label className="inline-flex h-11 items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
                <input type="checkbox" checked={pray} onChange={(e) => setPray(e.target.checked)} className="h-5 w-5 accent-[#A6CE39]" />
                Add to Pray today
              </label>
              <button type="submit" className={btnMain} data-journal-save>
                Save note
              </button>
            </div>
          </form>
        </CCard>
      )}
      {message && (
        <p className="text-[13px] font-bold text-[#1B2A4E]" role="status" data-journal-message>
          {message}
        </p>
      )}
      {!prayToday && due.length > 0 && (
        <CCard title="Reminders due" data-reminders>
          <ul className="divide-y divide-[#EEF0F4]">
            {due.map((e) => (
              <li key={e.id} className="py-3 text-[14px] text-[#363F48]">
                {e.personName ? <b className="text-[#1B2A4E]">{e.personName}: </b> : null}
                {e.note}
              </li>
            ))}
          </ul>
        </CCard>
      )}
      <CCard
        title={prayToday ? 'Pray today' : 'My entries'}
        action={
          <label className="relative block w-full sm:w-[260px]">
            <span className="sr-only">Search my journal</span>
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#8A919A]" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className={`${input} pl-9`} data-journal-search />
          </label>
        }
      >
        {shown.length ? (
          <ul className="divide-y divide-[#EEF0F4]">
            {shown.map((e) => (
              <EntryRow key={e.id} e={e} onMessage={setMessage} />
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-[#5C636B]">{q ? 'Nothing matches.' : prayToday ? 'Nobody on your Pray today list. Tick Pray today on an entry.' : 'No entries yet. Moving old booklet notes in is your choice.'}</p>
        )}
      </CCard>
    </div>
  );
}
