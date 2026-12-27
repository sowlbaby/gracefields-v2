import { ReactNode, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, BellOff, BookMarked, BookOpen, BookOpenText, Bookmark, BookmarkCheck, CalendarCheck, CalendarDays, Check, CheckCircle2, Clock, Eye, Footprints, GraduationCap, HandHeart, Headphones, Image as ImageIcon, Layers, Link2, LucideIcon, MessageCircleQuestion, Mic, NotebookPen, PenLine, Quote, RotateCcw, Share2, Shuffle, Sparkles, Type, Users, Volume2 } from 'lucide-react';
import { BottomSheet, Button, EmptyState, Section, StatusPill } from '../../components/pwa';
import { card } from '../../components/member/memberUi';
import { useMemberAccount, useTabOn } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { useSettingValue } from '../../settings/useProcessRules';
import { formatRef } from '../../word/canon';
import { getLicence } from '../../word/licences';
import { addDaysIso, useWordMgmt } from '../../word/management';
import { finishStep, toggleIn, useWordMe, WordStep } from '../../word/me';
import { isDayDone, planReadingToday, tickDay } from '../../word/plans';
import { answerTimeQuestion, dueReviews, knowIt, needsTimeQuestion, recordOpened, SUGGESTED_TIMES } from '../../word/practice';
import { recordChapterVisit } from '../../word/store';
import { CardTitle, LinkList, LinkRow, Meta, StepSwitch, WORD_SOFT, WordHero } from './wordUi';
import { publicDayUrl, SHARE_SIZES, ShareSize, shareOrSave, verseImage } from '../../word/share';
import {
  amenShown,
  blankWords,
  canOpenDay,
  devotionalFor,
  firstLetters,
  memoryVerseFor,
  phrasesOf,
  PRACTICE_LABEL,
  PracticeWay,
  practiceWayFor,
  readingFor,
  readMinutes,
  sampleAmenTotal,
  shuffledFor,
  wordToday,
} from '../../word/today';

/** The day in the address, or today. Future days open today instead. */
export function useWordDate(): string {
  const [params] = useSearchParams();
  const today = wordToday();
  const asked = params.get('date') ?? '';
  return canOpenDay(asked, today) ? asked : today;
}

const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const go = (tab: string, date: string, today: string) => `/mobile/member?tab=${tab}${date === today ? '' : `&date=${date}`}`;

const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

const PRACTICE_ICON: Record<PracticeWay, LucideIcon> = { review: Eye, read: BookOpen, listen: Headphones, fill: PenLine, letters: Type, arrange: Shuffle, say: Mic };
function PracticeIcon({ way }: { way: PracticeWay }) {
  const Icon = PRACTICE_ICON[way];
  return <Icon className="h-4 w-4 shrink-0 text-p-quiet" aria-hidden="true" />;
}

function DoneTick({ done, label }: { done: boolean; label: string }) {
  return done ? <StatusPill tone="ok">{label}</StatusPill> : null;
}

/* ---------------- W2 Today page ---------------- */

export function WordToday() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const date = useWordDate();
  const today = wordToday();
  const { state } = useWordMgmt();
  const { me, update } = useWordMe(a.userId);
  const dev = devotionalFor(state, date, a.branchId);
  const verse = memoryVerseFor(state, date);
  // The member's own plan comes first; otherwise the church's reading for the day.
  const fromPlan = date === today ? planReadingToday(me.plans, today) : null;
  const church = readingFor(state, date);
  const reading = fromPlan ? { label: fromPlan.passages.map(formatRef).join(', '), chapterId: fromPlan.passages[0] ?? null } : church;
  // Ticking the day's chapters in the plan counts as the Bible step too.
  const done = { ...me.days[date], ...(fromPlan && isDayDone(fromPlan.plan, fromPlan.index) ? { bible: true as const } : {}) };
  const devMin = dev ? readMinutes(dev.item.message) : 0;
  const total = devMin + (verse ? 1 : 0) + (reading ? 4 : 0);
  const steps: WordStep[] = [...(dev ? ['read' as const] : []), ...(verse ? ['remember' as const] : []), ...(reading ? ['bible' as const] : [])];
  const allDone = steps.length > 0 && steps.every((s) => done[s]);
  // Opening Today's Word counts for the reminder: an opened day is never an ignored one.
  useEffect(() => {
    if (date === today) update((m) => ({ ...m, reminder: recordOpened(m.reminder, today) }));
  }, [date, today]);
  const askTime = needsTimeQuestion(me.reminder, today);
  const tabOn = useTabOn();
  const reviews = dueReviews(me.myVerses, today).length;
  const openReading = () => {
    if (reading?.chapterId) recordChapterVisit(reading.chapterId);
    navigate('/mobile/member?tab=bible');
  };

  const reminderOn = !!me.reminder.time && !me.reminder.stopped;
  const doneCount = steps.filter((s) => done[s]).length;

  return (
    <div className="mx-auto max-w-xl space-y-5" data-word-today={date}>
      <WordHero
        eyebrow={`${greeting()}, ${a.firstName}`}
        title={date === today ? 'Time with God today' : 'Time with God'}
        detail={
          <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <Meta icon={CalendarDays}>{longDate(date)}</Meta>
            {total > 0 && <Meta icon={Clock}>{total} min</Meta>}
          </span>
        }
      />

      <StepSwitch
        label={<span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" aria-hidden="true" />{date === today ? 'Today' : shortDay(date)}</span>}
        onPrev={() => navigate(go('word', addDaysIso(date, -1), today))}
        onNext={date < today ? () => navigate(go('word', addDaysIso(date, 1), today)) : undefined}
        prevLabel="Earlier day"
        nextLabel="Later day"
        data-word-day={date}
      />

      {steps.length > 0 && (
        <Section title="For today" action={<span className="text-p-label font-semibold text-p-quiet" data-word-count>{doneCount} of {steps.length}</span>}>
          <div className="space-y-3">
            {dev && (
              <section className={`${card} p-4`} data-word-card="devotional">
                <CardTitle icon={BookOpen} soft={WORD_SOFT.devotional} title={dev.item.title} detail={<span className="flex flex-wrap gap-x-3"><span>Devotional</span><Meta icon={Clock}>{devMin} min</Meta></span>} right={<DoneTick done={!!done.read} label="Read" />} />
                <p className="mt-3 flex items-center gap-2 text-p-body font-medium text-p-text"><BookMarked className="h-4 w-4 shrink-0 text-p-quiet" aria-hidden="true" />{formatRef(dev.item.scriptureRef)}</p>
                <Button className="mt-4" icon={done.read ? RotateCcw : BookOpen} tone={done.read ? 'white' : 'lemon'} onClick={() => navigate(go('devotional', date, today))} data-word-open="devotional">{done.read ? 'Read again' : 'Read'}</Button>
              </section>
            )}

            {verse && (
              <section className={`${card} p-4`} data-word-card="verse">
                <CardTitle icon={Sparkles} soft={WORD_SOFT.verse} title={formatRef(verse.ref)} detail={<span className="flex flex-wrap gap-x-3"><span>Memory verse</span><Meta icon={Clock}>1 min</Meta></span>} right={<DoneTick done={!!done.remember} label="Done" />} />
                <p className="mt-3 flex items-center gap-2 text-p-body font-medium text-p-text"><PracticeIcon way={practiceWayFor(date)} />Today: {PRACTICE_LABEL[practiceWayFor(date)].toLowerCase()}</p>
                <Button className="mt-4" icon={Sparkles} tone="white" onClick={() => navigate(go('verse', date, today))} data-word-open="verse">Remember</Button>
              </section>
            )}

            {reading && (
              <section className={`${card} p-4`} data-word-card="bible">
                <CardTitle icon={BookOpenText} soft={WORD_SOFT.bible} title={reading.label} detail={<span className="flex flex-wrap gap-x-3"><span>{fromPlan ? `${fromPlan.plan.name} · reading ${fromPlan.index + 1}` : 'Bible reading'}</span>{!fromPlan && <Meta icon={Clock}>4 min</Meta>}</span>} right={<DoneTick done={!!done.bible} label="Read" />} />
                <Button className="mt-4" icon={BookOpenText} tone="white" onClick={openReading} data-word-open="bible">Open the Bible</Button>
                {!done.bible && (
                  <Button tone="ghost" icon={Check} className="mt-1" onClick={() => update((m) => {
                    const marked = finishStep(m, date, 'bible');
                    return fromPlan ? { ...marked, plans: marked.plans.map((p) => (p.id === fromPlan.plan.id ? tickDay(p, fromPlan.index, new Date().toISOString()) : p)) } : marked;
                  })} data-word-mark="bible">I have read it</Button>
                )}
              </section>
            )}
          </div>
        </Section>
      )}

      {steps.length === 0 && <EmptyState art="bible" title="Nothing for this day" detail="Go back a day, or come back tomorrow." />}

      {allDone && (
        <p className="flex items-center justify-center gap-2 rounded-p-card bg-p-soft-teal p-4 text-center text-p-lead font-semibold text-p-navy" data-word-finished>
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          That is today's Word. Have a blessed day.
        </p>
      )}

      {askTime && (
        <section className={`${card} p-4`} data-word-time-question>
          <CardTitle icon={Bell} soft={WORD_SOFT.reminder} title="Would you like a different time?" detail="We will only ask this once." />
          <div className="mt-4 grid grid-cols-3 gap-2">
            {SUGGESTED_TIMES.map((t) => (
              <Button key={t} tone="white" onClick={() => update((m) => ({ ...m, reminder: answerTimeQuestion(m.reminder, t, today) }))} data-time-answer={t}>{time12(t)}</Button>
            ))}
          </div>
          <Button tone="ghost" icon={BellOff} className="mt-1" onClick={() => update((m) => ({ ...m, reminder: answerTimeQuestion(m.reminder, null, today) }))} data-time-answer="stop">No, stop the reminders</Button>
        </section>
      )}

      <Section title="My Daily Word">
        <LinkList label="My Daily Word">
          <LinkRow icon={CalendarCheck} soft={WORD_SOFT.plans} label="Reading plans" detail={fromPlan ? fromPlan.plan.name : 'Choose a plan'} onClick={() => navigate('/mobile/member?tab=plans')} data-word-link="plans" data-word-plans-link="" />
          <LinkRow icon={NotebookPen} soft={WORD_SOFT.journal} label="My journal" detail="Only you can see it" onClick={() => navigate('/mobile/member?tab=journal')} data-word-link="journal" />
          <LinkRow icon={Sparkles} soft={WORD_SOFT.myverses} label="My verses" detail={reviews ? `${reviews} to review today` : 'Verses you know'} onClick={() => navigate('/mobile/member?tab=myverses')} data-word-link="myverses" />
          {tabOn('together') && <LinkRow icon={Users} soft="lemon" label="Read together" detail={me.together.groups.length ? `With ${me.together.groups.length} group${me.together.groups.length > 1 ? 's' : ''}` : 'With your Homecell or family'} onClick={() => navigate('/mobile/member?tab=together')} data-word-link="together" />}
          {tabOn('ask') && <LinkRow icon={MessageCircleQuestion} soft="teal" label="Ask a pastor" detail="A private question to the pastoral team" onClick={() => navigate('/mobile/member?tab=ask')} data-word-link="ask" />}
          <LinkRow icon={Bell} soft={WORD_SOFT.reminder} label="Daily reminder" detail={reminderOn ? time12(me.reminder.time!) : 'Off'} onClick={() => navigate('/mobile/member?tab=reminder')} data-word-link="reminder" />
        </LinkList>
      </Section>
    </div>
  );
}

/* ---------------- W3 Devotional ---------------- */

export function WordDevotional() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const date = useWordDate();
  const today = wordToday();
  const { state } = useWordMgmt();
  const { me, update } = useWordMe(a.userId);
  const allowPrayer = useSettingValue<boolean>('portal.prayer', scopeName(a.branchId));
  const tabOn = useTabOn();
  const [shared, setShared] = useState('');
  const dev = devotionalFor(state, date, a.branchId);
  if (!dev) return <div className="mx-auto max-w-xl"><EmptyState art="bible" title="No devotional for this day" detail="Go back to Today's Word for the reading and memory verse." /></div>;
  const d = dev.item;
  const said = me.amen.includes(d.id);
  const amen = amenShown(sampleAmenTotal(d.id) + (said ? 1 : 0));
  const saved = me.saved.includes(d.id);
  const read = !!me.days[date]?.read;
  const ref = formatRef(d.scriptureRef);
  const chapterId = d.scriptureRef.split('.').slice(0, 2).join('.');
  const initials = d.writer.replace(/^(Rev\.|Mrs\.|Mr\.|Pastor|Dr\.)\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('');
  const share = async () => {
    const url = publicDayUrl(date);
    try {
      if (navigator.share) await navigator.share({ title: d.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared('Link copied.');
      }
    } catch {
      // Cancelled.
    }
  };

  return (
    <article className="mx-auto max-w-xl space-y-5 pb-4" data-word-devotional={d.id}>
      <header className="space-y-3">
        {d.sample && <StatusPill tone="info">Sample, not church teaching</StatusPill>}
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Meta icon={CalendarDays}>{longDate(date)}</Meta>
          {d.series && <Meta icon={Layers}>{d.series}</Meta>}
          <Meta icon={Clock}>{readMinutes(d.message)} min</Meta>
        </div>
        <h2 className="text-p-hero font-bold text-p-navy [overflow-wrap:anywhere]">{d.title}</h2>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-p-soft-teal text-p-body font-bold text-p-navy" aria-hidden="true">{initials}</span>
          <span className="min-w-0">
            <span className="block text-p-body font-semibold text-p-navy">{d.writer}</span>
            <span className="block text-p-label font-medium text-p-quiet">Devotional</span>
          </span>
        </div>
      </header>

      <section className="rounded-p-card bg-p-soft-teal p-4" data-word-scripture>
        <p className="flex items-center gap-2 text-p-label font-bold text-p-navy"><Quote className="h-4 w-4" aria-hidden="true" />Today's scripture</p>
        <p className="mt-2 text-p-lead text-p-navy">{d.scriptureText}</p>
        <p className="mt-2 flex items-center gap-1.5 text-p-label font-bold text-p-navy"><BookMarked className="h-4 w-4" aria-hidden="true" />{ref} · {getLicence(d.scriptureVersion).shortName}</p>
        <Button tone="white" icon={BookOpenText} className="mt-3" onClick={() => { recordChapterVisit(chapterId); navigate('/mobile/member?tab=bible'); }} data-word-chapter>Read the chapter</Button>
      </section>

      <div className="space-y-4 text-p-body text-p-text" data-word-message>
        {d.message.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
      </div>

      {d.questions.length > 0 && (
        <section className={`${card} p-4`}>
          <CardTitle icon={MessageCircleQuestion} soft="purple" title="Think about it" />
          <ul className="mt-3 list-disc space-y-2 pl-5 text-p-body text-p-text">{d.questions.map((q) => <li key={q}>{q}</li>)}</ul>
          <Button tone="white" icon={NotebookPen} className="mt-3" onClick={() => navigate(`/mobile/member?tab=journal&kind=devotional&ref=${encodeURIComponent(d.id)}&label=${encodeURIComponent(d.title)}`)} data-word-write>Write privately</Button>
        </section>
      )}
      {d.action && (
        <section className={`${card} p-4`}>
          <CardTitle icon={Footprints} soft="amber" title="Do it today" />
          <p className="mt-3 text-p-body text-p-text">{d.action}</p>
        </section>
      )}
      {d.prayer && (
        <section className={`${card} p-4`}>
          <CardTitle icon={HandHeart} soft="rose" title="Prayer" />
          <p className="mt-3 text-p-body italic text-p-text">{d.prayer}</p>
        </section>
      )}

      <div className="grid grid-cols-3 gap-2" data-word-actions>
        <Button tone={said ? 'navy' : 'white'} icon={HandHeart} onClick={() => update((m) => ({ ...m, amen: toggleIn(m.amen, d.id) }))} aria-pressed={said} data-word-amen={amen ?? ''}>
          Amen{amen ? ` ${amen}` : ''}
        </Button>
        <Button tone="white" icon={saved ? BookmarkCheck : Bookmark} onClick={() => update((m) => ({ ...m, saved: toggleIn(m.saved, d.id) }))} aria-pressed={saved} data-word-save>{saved ? 'Saved' : 'Save'}</Button>
        <Button tone="white" icon={Link2} onClick={share} data-word-share>Share</Button>
      </div>
      {shared && <p className="text-p-label font-medium text-p-quiet" role="status">{shared}</p>}

      {(allowPrayer || tabOn('ask')) && (
        <LinkList label="More">
          {tabOn('ask') && <LinkRow icon={MessageCircleQuestion} soft="teal" label="Ask a pastor a question" detail="Private, or answered for everyone without your name" onClick={() => navigate('/mobile/member?tab=ask')} data-word-ask-link="" />}
          {allowPrayer && <LinkRow icon={HandHeart} soft="rose" label="Ask for prayer" detail="Your request goes to the prayer team" onClick={() => navigate('/mobile/member?tab=prayer')} data-word-ask-prayer="" />}
        </LinkList>
      )}

      {read ? (
        <p className="flex items-center justify-center gap-2 rounded-p-card bg-p-soft-teal p-4 text-p-body font-semibold text-p-navy" data-word-read-done><CheckCircle2 className="h-5 w-5" aria-hidden="true" />Read</p>
      ) : (
        <Button icon={Check} onClick={() => { update((m) => finishStep(m, date, 'read')); navigate(go('word', date, today)); }} data-word-mark="read">I have read it</Button>
      )}
    </article>
  );
}

/* ---------------- W4 Memory verse ---------------- */

function Practice({ text, date, onDone }: { text: string; date: string; onDone: () => void }) {
  const way = practiceWayFor(date);
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [reveal, setReveal] = useState(false);
  const phrases = phrasesOf(text);
  const [order, setOrder] = useState<string[]>([]);
  const left = shuffledFor(phrases, date).filter((p) => {
    const used = order.filter((o) => o === p).length;
    return used < phrases.filter((x) => x === p).length;
  });
  const again = () => { setShown(new Set()); setReveal(false); setOrder([]); };
  const speak = () => {
    if (!('speechSynthesis' in window)) return setReveal(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  let body: ReactNode;
  if (way === 'fill') {
    body = (
      <p className="text-p-lead leading-loose text-p-navy" data-practice="fill">
        {blankWords(text).map((w, i) =>
          w.hidden && !shown.has(i) && !reveal ? (
            <button key={i} type="button" onClick={() => setShown(new Set(shown).add(i))} className="mx-0.5 inline-block min-h-11 min-w-16 rounded-p-ctl border-b-2 border-p-navy bg-p-soft-teal px-2 align-middle text-p-label font-bold text-p-navy" aria-label="Show this word">tap</button>
          ) : (
            <span key={i}>{w.word} </span>
          ),
        )}
      </p>
    );
  } else if (way === 'letters') {
    body = <p className="text-p-title font-bold tracking-wide text-p-navy" data-practice="letters">{reveal ? text : firstLetters(text)}</p>;
  } else if (way === 'arrange') {
    const complete = order.length === phrases.length;
    body = (
      <div className="space-y-3" data-practice="arrange">
        <p className="min-h-12 rounded-p-card bg-p-soft-teal p-3 text-p-lead text-p-navy">{order.join(' ') || 'Tap the phrases in order.'}</p>
        {!complete && (
          <div className="flex flex-wrap gap-2">
            {left.map((p, i) => (
              <button key={`${p}-${i}`} type="button" onClick={() => { if (p === phrases[order.length]) setOrder([...order, p]); }} className="p-press min-h-11 rounded-p-ctl border border-p-line bg-p-card px-3 text-left text-p-body font-semibold text-p-navy">{p}</button>
            ))}
          </div>
        )}
      </div>
    );
  } else if (way === 'say') {
    body = reveal ? <p className="text-p-lead text-p-navy" data-practice="say">{text}</p> : <p className="text-p-body text-p-quiet" data-practice="say">Say the verse out loud, then check.</p>;
  } else {
    body = <p className="text-p-lead text-p-navy" data-practice={way}>{text}</p>;
  }

  return (
    <div className="space-y-4">
      <CardTitle icon={PRACTICE_ICON[way]} soft={WORD_SOFT.verse} title={PRACTICE_LABEL[way]} detail="Today's way to practise" />
      {body}
      {way === 'listen' && <Button tone="white" icon={Volume2} onClick={speak} data-practice-listen>Listen</Button>}
      {(way === 'letters' || way === 'say') && !reveal && <Button tone="white" icon={Eye} onClick={() => setReveal(true)}>Show me</Button>}
      <div className="grid grid-cols-2 gap-2">
        <Button tone="white" icon={RotateCcw} onClick={again} data-practice-again>Show me again</Button>
        <Button icon={Check} onClick={onDone} data-practice-done>Got it</Button>
      </div>
    </div>
  );
}

export function WordVerse() {
  const a = useMemberAccount();
  const date = useWordDate();
  const { state } = useWordMgmt();
  const { me, update } = useWordMe(a.userId);
  const [learning, setLearning] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [note, setNote] = useState('');
  const verse = memoryVerseFor(state, date);
  if (!verse) return <div className="mx-auto max-w-xl"><EmptyState art="bible" title="No memory verse for this day" detail="Your saved verses are in My verses." /></div>;
  const ref = formatRef(verse.ref);
  const version = getLicence(verse.version).shortName;
  const done = !!me.days[date]?.remember;
  const known = me.myVerses.some((r) => r.ref === verse.ref);
  const today = wordToday();
  const makeImage = async (size: ShareSize) => {
    const blob = await verseImage(verse.text, `${ref} · ${version}`, size);
    if (!blob) return setNote('This phone cannot make the picture.');
    const how = await shareOrSave(blob, `${verse.ref.toLowerCase()}-${size}.png`, ref);
    setNote(how === 'saved' ? 'Picture saved.' : '');
    setSharing(false);
  };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-word-verse={verse.id}>
      <section className="overflow-hidden rounded-p-hero bg-p-soft-lemon p-5" data-word-verse-card>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-card text-p-navy" aria-hidden="true"><Quote className="h-5 w-5" /></span>
          <p className="text-p-label font-bold text-p-navy">Memory verse{verse.cadence === 'weekly' ? ' for this week' : ''}</p>
        </div>
        <p className="mt-4 text-p-title font-bold text-p-navy">{verse.text}</p>
        <p className="mt-3 flex items-center gap-1.5 text-p-body font-semibold text-p-navy"><BookMarked className="h-4 w-4" aria-hidden="true" />{ref} · {version}</p>
      </section>

      {learning ? (
        <section className={`${card} p-4`}>
          <Practice text={verse.text} date={date} onDone={() => { update((m) => finishStep(m, date, 'remember')); setLearning(false); }} />
        </section>
      ) : (
        <div className="space-y-2">
          {done && <p className="flex items-center justify-center gap-2 rounded-p-card bg-p-soft-teal p-4 text-p-body font-semibold text-p-navy" data-word-verse-done><CheckCircle2 className="h-5 w-5" aria-hidden="true" />Done for today</p>}
          <Button tone={done ? 'white' : 'lemon'} icon={GraduationCap} onClick={() => setLearning(true)} data-word-learn>Learn it</Button>
          <Button tone="white" icon={Sparkles} disabled={known} onClick={() => update((m) => ({ ...m, myVerses: knowIt(m.myVerses, { ref: verse.ref, version, text: verse.text }, today) }))} data-word-know>{known ? 'In My verses' : 'I know it'}</Button>
          <Button tone="white" icon={ImageIcon} onClick={() => setSharing(true)} data-word-verse-share>Share</Button>
        </div>
      )}
      {note && <p className="text-p-label font-medium text-p-quiet" role="status">{note}</p>}

      <BottomSheet open={sharing} title="Share this verse" onClose={() => setSharing(false)}>
        <div className="space-y-2" data-word-share-sizes>
          {(Object.keys(SHARE_SIZES) as ShareSize[]).map((s) => (
            <Button key={s} tone="white" icon={s === 'link' ? Share2 : ImageIcon} onClick={() => void makeImage(s)} data-share-size={s}>{SHARE_SIZES[s].label}</Button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
