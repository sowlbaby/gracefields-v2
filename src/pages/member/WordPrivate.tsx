import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, BellOff, CalendarClock, Check, Clock, Database, Download, Eye, Lock, LifeBuoy, Moon, NotebookPen, Pencil, RotateCcw, Search, Smartphone, Sparkles, Sun, Sunrise, Trash2 } from 'lucide-react';
import { BottomSheet, Button, ChoiceCard, EmptyState, Section, StatusPill } from '../../components/pwa';
import { card, field } from '../../components/member/memberUi';
import { getMember } from '../../member/session';
import { useMemberAccount } from '../../member/useMemberApp';
import { formatRef } from '../../word/canon';
import { clearWordMe, useWordMe } from '../../word/me';
import { chooseReminder, dueReviews, JournalEntry, journalText, reviewVerse, searchJournal, SUGGESTED_TIMES, VerseReview } from '../../word/practice';
import { wordToday } from '../../word/today';
import { CardTitle, IconSquare, LinkList, LinkRow, Meta, WORD_SOFT, WordHero } from './wordUi';
import { useNavigate } from 'react-router-dom';

const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const shortDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Always on the journal: pastors and emergency contacts. */
function TalkLink() {
  const navigate = useNavigate();
  return (
    <LinkList label="Help">
      <LinkRow icon={LifeBuoy} soft="rose" label="Need to talk to someone?" detail="Pastors and emergency contacts" onClick={() => navigate('/help-now')} data-word-talk="" />
    </LinkList>
  );
}

/* ---------------- W7 My journal ---------------- */

export function WordJournal() {
  const a = useMemberAccount();
  const [params] = useSearchParams();
  const { me, update } = useWordMe(a.userId);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [text, setText] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  // Opened from a devotional or verse: the new entry is linked to it.
  const linkKind = params.get('kind') as 'devotional' | 'verse' | null;
  const linkRef = params.get('ref') ?? '';
  const linkLabel = params.get('label') ?? '';
  const link = linkKind && linkRef ? { kind: linkKind, ref: linkRef, label: linkLabel || formatRef(linkRef) } : { kind: 'date' as const, ref: wordToday(), label: shortDate(wordToday()) };
  const shared = !getMember().session?.trusted;
  const list = searchJournal(me.journal, q);

  const save = () => {
    const body = text.trim();
    if (!body) return;
    const now = new Date().toISOString();
    update((m) => ({
      ...m,
      journal: editing
        ? m.journal.map((e) => (e.id === editing.id ? { ...e, text: body, updatedAt: now } : e))
        : [...m.journal, { id: `j-${Date.now()}`, at: now, updatedAt: now, text: body, link }],
    }));
    setText('');
    setEditing(null);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([journalText(me.journal)], { type: 'text/plain' }));
    const el = document.createElement('a');
    el.href = url;
    el.download = `my-journal-${wordToday()}.txt`;
    el.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-word-journal>
      <WordHero
        title="What is God showing you?"
        soft={WORD_SOFT.journal}
        art="praying"
        detail={<span className="mt-1 inline-flex items-center gap-1.5 font-semibold" data-word-private><Lock className="h-4 w-4 shrink-0" aria-hidden="true" />Only you can see this.</span>}
      />
      {shared && (
        <p className="flex items-start gap-2 text-p-label font-medium text-p-quiet" data-word-shared-phone>
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          This phone is not marked as yours. Entries stay on it until you sign out, so sign out when you finish.
        </p>
      )}

      <section className={`${card} space-y-3 p-4`}>
        <CardTitle icon={editing ? Pencil : NotebookPen} soft={WORD_SOFT.journal} title={editing ? 'Edit entry' : link.kind === 'date' ? 'Write for today' : `About ${link.label}`} detail={link.kind === 'date' || editing ? undefined : 'Linked to this devotional'} />
        <label className="block">
          <span className="sr-only">Entry</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className={`${field} min-h-32 py-3`} data-journal-text />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {editing ? <Button tone="white" onClick={() => { setEditing(null); setText(''); }}>Cancel</Button> : <span />}
          <Button icon={Check} onClick={save} disabled={!text.trim()} data-journal-save>Save</Button>
        </div>
      </section>

      <Section title="My entries">
        {me.journal.length > 0 && (
          <label className="relative mb-3 block">
            <span className="sr-only">Search my entries</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className={`${field} pl-10`} data-journal-search />
          </label>
        )}
        {list.length ? (
          <ul className="space-y-3">
            {list.map((e) => (
              <li key={e.id} className={`${card} p-4`} data-journal-entry={e.id}>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  <Meta icon={CalendarClock}>{shortDate(e.at)}</Meta>
                  {e.link && e.link.kind !== 'date' && <Meta icon={NotebookPen}>{e.link.label}</Meta>}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-p-body text-p-text [overflow-wrap:anywhere]">{e.text}</p>
                <div className="mt-2 flex gap-2">
                  <Button tone="ghost" block={false} icon={Pencil} className="min-h-11 px-2" onClick={() => { setEditing(e); setText(e.text); window.scrollTo({ top: 0 }); }}>Edit</Button>
                  <Button tone="ghost" block={false} icon={Trash2} className="min-h-11 px-2" onClick={() => update((m) => ({ ...m, journal: m.journal.filter((x) => x.id !== e.id) }))} data-journal-delete={e.id}>Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState art="praying" title={me.journal.length ? 'Nothing matches' : 'No entries yet'} detail={me.journal.length ? undefined : 'Write a thought, a prayer, or what God is showing you.'} />
        )}
      </Section>

      {me.journal.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <Button tone="white" icon={Download} onClick={download} data-journal-download>Download</Button>
          <Button tone="white" icon={Trash2} onClick={() => setConfirmClear(true)} data-journal-clear>Delete all</Button>
        </div>
      )}
      <TalkLink />

      <BottomSheet open={confirmClear} title="Delete all my entries?" onClose={() => setConfirmClear(false)}>
        <p className="text-p-body text-p-text">They are deleted from this phone and cannot be brought back. Download them first if you want to keep them.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button tone="white" onClick={() => setConfirmClear(false)}>Keep them</Button>
          <Button tone="navy" onClick={() => { clearWordMe(a.userId, 'journal'); setConfirmClear(false); }} data-journal-clear-confirm>Delete all</Button>
        </div>
      </BottomSheet>
    </div>
  );
}

/* ---------------- W4 My verses ---------------- */

function ReviewCard({ r, onDone }: { r: VerseReview; onDone: (gotIt: boolean) => void }) {
  const [shown, setShown] = useState(false);
  return (
    <div className={`${card} space-y-3 p-4`} data-review={r.ref}>
      <CardTitle icon={Sparkles} soft={WORD_SOFT.myverses} title={formatRef(r.ref)} detail={r.version} />
      {shown ? <p className="text-p-lead text-p-navy">{r.text}</p> : <p className="text-p-body text-p-quiet">Say it from memory, then check.</p>}
      {!shown ? (
        <Button tone="white" icon={Eye} onClick={() => setShown(true)} data-review-show>Show me</Button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button tone="white" icon={RotateCcw} onClick={() => onDone(false)} data-review-again>Show me again</Button>
          <Button icon={Check} onClick={() => onDone(true)} data-review-got>Got it</Button>
        </div>
      )}
    </div>
  );
}

export function WordMyVerses() {
  const a = useMemberAccount();
  const { me, update } = useWordMe(a.userId);
  const today = wordToday();
  const due = dueReviews(me.myVerses, today);
  const later = me.myVerses.filter((r) => r.due > today).sort((x, y) => x.due.localeCompare(y.due));
  const review = (r: VerseReview, gotIt: boolean) => update((m) => ({ ...m, myVerses: m.myVerses.map((x) => (x.ref === r.ref ? reviewVerse(x, gotIt, today) : x)) }));

  return (
    <div className="mx-auto max-w-xl space-y-5" data-word-my-verses>
      <WordHero
        title="Keep His Word close"
        soft={WORD_SOFT.myverses}
        art="certificate"
        detail={due.length ? `${due.length} to review today.` : me.myVerses.length ? 'Nothing to review today.' : 'Verses you know come back to you over the weeks.'}
      />
      {due.length > 0 && (
        <Section title="To review today">
          <div className="space-y-3">{due.map((r) => <ReviewCard key={r.ref} r={r} onDone={(g) => review(r, g)} />)}</div>
        </Section>
      )}
      <Section title="My verses">
        {me.myVerses.length ? (
          <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
            {[...due, ...later].map((r) => (
              <li key={r.ref} className="flex items-center gap-3 py-3">
                <IconSquare icon={Sparkles} soft={WORD_SOFT.myverses} size="sm" />
                <div className="min-w-0">
                  <p className="text-p-lead font-semibold text-p-navy">{formatRef(r.ref)}</p>
                  <Meta icon={r.due <= today ? Eye : CalendarClock}>{r.due <= today ? 'Ready to review' : `Comes back ${shortDate(r.due)}`}</Meta>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState art="bible" title="No verses yet" detail={'Tap "I know it" on a memory verse and it comes back to you over the weeks.'} />
        )}
      </Section>
    </div>
  );
}

/* ---------------- W10 Daily reminder ---------------- */

export function WordReminder() {
  const a = useMemberAccount();
  const { me, update } = useWordMe(a.userId);
  const today = wordToday();
  const r = me.reminder;
  const [custom, setCustom] = useState(r.time && !SUGGESTED_TIMES.includes(r.time) ? r.time : '06:00');
  const [confirmClear, setConfirmClear] = useState(false);
  const set = (time: string | undefined, channel = r.channel) => update((m) => ({ ...m, reminder: chooseReminder(m.reminder, time, channel, today) }));
  const on = !!r.time && !r.stopped;

  return (
    <div className="mx-auto max-w-xl space-y-6" data-word-reminder={on ? r.time : 'off'}>
      <WordHero title="A gentle daily reminder" soft={WORD_SOFT.reminder} art="calendar" detail={<span className="mt-1 block"><StatusPill tone={on ? 'ok' : 'info'}>{on ? time12(r.time!) : 'Off'}</StatusPill></span>} />
      <p className="text-p-body text-p-quiet">One gentle reminder a day at most, by app notification. Never by SMS. If you have not opened Today's Word for a week, we ask once whether another time suits you better.</p>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-p-body font-bold text-p-navy">When</legend>
        {SUGGESTED_TIMES.map((t) => (
          <ChoiceCard key={t} icon={t < '12:00' ? Sunrise : t < '17:00' ? Sun : Moon} name="word-time" value={t} checked={on && r.time === t} onChange={() => set(t)} title={time12(t)} detail={t < '12:00' ? 'Early morning' : t < '17:00' ? 'Midday' : 'Evening'} data-reminder-time={t} />
        ))}
        <div className={`${card} flex items-end gap-3 p-4`}>
          <IconSquare icon={Clock} soft={WORD_SOFT.reminder} />
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-p-body font-bold text-p-navy">Another time</span>
            <input type="time" value={custom} onChange={(e) => setCustom(e.target.value)} className={field} data-reminder-custom />
          </label>
          <Button tone="white" block={false} onClick={() => set(custom)} data-reminder-custom-set>Use</Button>
        </div>
        <p className="text-p-label font-medium text-p-quiet">A time you choose still arrives inside your quiet hours.</p>
      </fieldset>

      {on && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-p-body font-bold text-p-navy">How</legend>
          <ChoiceCard icon={Smartphone} name="word-channel" value="push" checked={r.channel === 'push'} onChange={() => set(r.time, 'push')} title="Phone notification" />
          <ChoiceCard icon={Bell} name="word-channel" value="inapp" checked={r.channel === 'inapp'} onChange={() => set(r.time, 'inapp')} title="In the app only" />
        </fieldset>
      )}
      {on && <Button tone="white" icon={BellOff} onClick={() => set(undefined)} data-reminder-off>Turn off</Button>}

      <Section title="My reading data">
        <div className={`${card} p-4`}>
          <CardTitle icon={Database} soft="blue" title="Yours alone" detail="Nobody at church can see it by name" />
          <p className="mt-3 text-p-body text-p-quiet">What you read, highlight and practise stays with you.</p>
        </div>
        <Button tone="white" icon={Trash2} className="mt-3" onClick={() => setConfirmClear(true)} data-word-clear-reading>Delete my reading history</Button>
      </Section>

      <BottomSheet open={confirmClear} title="Delete my reading history?" onClose={() => setConfirmClear(false)}>
        <p className="text-p-body text-p-text">This deletes your ticks, plans, highlights, notes and verses from this phone. Your journal stays; delete it from My journal.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button tone="white" onClick={() => setConfirmClear(false)}>Keep it</Button>
          <Button tone="navy" onClick={() => { clearWordMe(a.userId, 'reading'); setConfirmClear(false); }} data-word-clear-confirm>Delete</Button>
        </div>
      </BottomSheet>
    </div>
  );
}
