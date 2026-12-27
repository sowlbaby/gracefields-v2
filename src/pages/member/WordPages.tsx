import { ReactNode, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, HandHeart, Heart, Image as ImageIcon, Link2, Volume2 } from 'lucide-react';
import { BottomSheet, Button, FieldPattern, StatusPill } from '../../components/pwa';
import { card } from '../../components/member/memberUi';
import { useMemberAccount } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { useSettingValue } from '../../settings/useProcessRules';
import { formatRef } from '../../word/canon';
import { getLicence } from '../../word/licences';
import { addDaysIso, useWordMgmt } from '../../word/management';
import { finishStep, toggleIn, useWordMe, WordStep } from '../../word/me';
import { isDayDone, planReadingToday, tickDay } from '../../word/plans';
import { recordChapterVisit } from '../../word/store';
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
const go = (tab: string, date: string, today: string) => `/mobile/member?tab=${tab}${date === today ? '' : `&date=${date}`}`;

function TealIcon({ children }: { children: ReactNode }) {
  return <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-teal text-p-navy">{children}</span>;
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
  const openReading = () => {
    if (reading?.chapterId) recordChapterVisit(reading.chapterId);
    navigate('/mobile/member?tab=bible');
  };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-word-today={date}>
      <div className="relative isolate overflow-hidden rounded-p-hero bg-p-navy p-5 text-p-on-navy">
        <FieldPattern crop="hero" className="-z-10" />
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => navigate(go('word', addDaysIso(date, -1), today))} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-blue text-p-on-navy focus-visible:outline-2 focus-visible:outline-p-lemon" aria-label="Earlier day" data-word-prev>
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
          <p className="min-w-0 text-center text-p-label font-bold text-p-on-navy-quiet">{date === today ? 'Today' : longDate(date)}</p>
          {date < today ? (
            <button type="button" onClick={() => navigate(go('word', addDaysIso(date, 1), today))} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-blue text-p-on-navy focus-visible:outline-2 focus-visible:outline-p-lemon" aria-label="Later day" data-word-next>
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          ) : (
            <span className="h-11 w-11" aria-hidden="true" />
          )}
        </div>
        <h2 className="mt-3 text-p-hero font-bold text-p-on-navy">{greeting()}, {a.firstName}</h2>
        <p className="mt-1 text-p-body text-p-on-navy-quiet">{longDate(date)}{total ? ` · ${total} min read` : ''}</p>
      </div>

      {dev && (
        <section className={`${card} p-4`} data-word-card="devotional">
          <div className="flex items-start gap-3">
            <TealIcon><BookOpen className="h-6 w-6" aria-hidden="true" /></TealIcon>
            <div className="min-w-0 flex-1">
              <p className="text-p-label font-bold text-p-quiet">Devotional · {devMin} min</p>
              <h3 className="text-p-lead font-semibold text-p-navy [overflow-wrap:anywhere]">{dev.item.title}</h3>
              <p className="text-p-label font-medium text-p-quiet">{formatRef(dev.item.scriptureRef)}</p>
            </div>
            <DoneTick done={!!done.read} label="Read" />
          </div>
          <Button className="mt-4" tone={done.read ? 'white' : 'lemon'} onClick={() => navigate(go('devotional', date, today))} data-word-open="devotional">{done.read ? 'Read again' : 'Read'}</Button>
        </section>
      )}

      {verse && (
        <section className={`${card} p-4`} data-word-card="verse">
          <div className="flex items-start gap-3">
            <TealIcon><Heart className="h-6 w-6" aria-hidden="true" /></TealIcon>
            <div className="min-w-0 flex-1">
              <p className="text-p-label font-bold text-p-quiet">Memory verse · 1 min</p>
              <h3 className="text-p-lead font-semibold text-p-navy">{formatRef(verse.ref)}</h3>
              <p className="text-p-label font-medium text-p-quiet">Today: {PRACTICE_LABEL[practiceWayFor(date)].toLowerCase()}</p>
            </div>
            <DoneTick done={!!done.remember} label="Done" />
          </div>
          <Button className="mt-4" tone="white" onClick={() => navigate(go('verse', date, today))} data-word-open="verse">Remember</Button>
        </section>
      )}

      {reading && (
        <section className={`${card} p-4`} data-word-card="bible">
          <div className="flex items-start gap-3">
            <TealIcon><BookOpen className="h-6 w-6" aria-hidden="true" /></TealIcon>
            <div className="min-w-0 flex-1">
              <p className="text-p-label font-bold text-p-quiet">{fromPlan ? `${fromPlan.plan.name} · reading ${fromPlan.index + 1}` : 'Bible reading · 4 min'}</p>
              <h3 className="text-p-lead font-semibold text-p-navy">{reading.label}</h3>
            </div>
            <DoneTick done={!!done.bible} label="Read" />
          </div>
          <Button className="mt-4" tone="white" onClick={openReading} data-word-open="bible">Open the Bible</Button>
          {!done.bible && (
            <Button tone="ghost" className="mt-1" onClick={() => update((m) => {
              const marked = finishStep(m, date, 'bible');
              return fromPlan ? { ...marked, plans: marked.plans.map((p) => (p.id === fromPlan.plan.id ? tickDay(p, fromPlan.index, new Date().toISOString()) : p)) } : marked;
            })} data-word-mark="bible">I have read it</Button>
          )}
          <Button tone="ghost" className="mt-1" onClick={() => navigate('/mobile/member?tab=plans')} data-word-plans-link>{fromPlan ? 'My reading plans' : 'Choose a reading plan'}</Button>
        </section>
      )}

      {!dev && !verse && !reading && <p className={`${card} p-4 text-p-body text-p-quiet`}>There is nothing for this day.</p>}

      {allDone && (
        <p className="rounded-p-card bg-p-soft-teal p-4 text-center text-p-lead font-semibold text-p-navy" data-word-finished>That is today's Word. Have a blessed day.</p>
      )}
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
  const [shared, setShared] = useState('');
  const dev = devotionalFor(state, date, a.branchId);
  if (!dev) return <p className={`${card} mx-auto max-w-xl p-4 text-p-body text-p-quiet`}>There is no devotional for this day.</p>;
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
        <p className="text-p-label font-bold text-p-quiet">{longDate(date)} · {d.series}</p>
        <h2 className="text-p-hero font-bold text-p-navy [overflow-wrap:anywhere]">{d.title}</h2>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-p-soft-teal text-p-body font-bold text-p-navy" aria-hidden="true">{initials}</span>
          <span className="text-p-body font-semibold text-p-navy">{d.writer}</span>
        </div>
      </header>

      <section className="rounded-p-card bg-p-soft-teal p-4" data-word-scripture>
        <p className="text-p-lead text-p-navy">{d.scriptureText}</p>
        <p className="mt-2 text-p-label font-bold text-p-navy">{ref} · {getLicence(d.scriptureVersion).shortName}</p>
        <Button tone="ghost" block={false} className="-ml-2 mt-1 min-h-11 px-2" onClick={() => { recordChapterVisit(chapterId); navigate('/mobile/member?tab=bible'); }} data-word-chapter>Read the chapter</Button>
      </section>

      <div className="space-y-4 text-p-body text-p-text" data-word-message>
        {d.message.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
      </div>

      {d.questions.length > 0 && (
        <section className={`${card} p-4`}>
          <h3 className="text-p-lead font-semibold text-p-navy">Think about it</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-p-body text-p-text">{d.questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </section>
      )}
      {d.action && (
        <section className={`${card} p-4`}>
          <h3 className="text-p-lead font-semibold text-p-navy">Do it today</h3>
          <p className="mt-2 text-p-body text-p-text">{d.action}</p>
        </section>
      )}
      {d.prayer && (
        <section className={`${card} p-4`}>
          <h3 className="text-p-lead font-semibold text-p-navy">Prayer</h3>
          <p className="mt-2 text-p-body italic text-p-text">{d.prayer}</p>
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

      {allowPrayer && (
        <Button tone="ghost" onClick={() => navigate('/mobile/member?tab=prayer')} data-word-ask-prayer>Ask for prayer</Button>
      )}

      {read ? (
        <p className="flex items-center justify-center gap-2 text-p-body font-semibold text-p-navy" data-word-read-done><Check className="h-5 w-5" aria-hidden="true" />Read</p>
      ) : (
        <Button onClick={() => { update((m) => finishStep(m, date, 'read')); navigate(go('word', date, today)); }} data-word-mark="read">I have read it</Button>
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
      <p className="text-p-label font-bold text-p-quiet">{PRACTICE_LABEL[way]}</p>
      {body}
      {way === 'listen' && <Button tone="white" icon={Volume2} onClick={speak} data-practice-listen>Listen</Button>}
      {(way === 'letters' || way === 'say') && !reveal && <Button tone="white" onClick={() => setReveal(true)}>Show me</Button>}
      <div className="grid grid-cols-2 gap-2">
        <Button tone="white" onClick={again} data-practice-again>Show me again</Button>
        <Button onClick={onDone} data-practice-done>Got it</Button>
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
  if (!verse) return <p className={`${card} mx-auto max-w-xl p-4 text-p-body text-p-quiet`}>There is no memory verse for this day.</p>;
  const ref = formatRef(verse.ref);
  const version = getLicence(verse.version).shortName;
  const done = !!me.days[date]?.remember;
  const makeImage = async (size: ShareSize) => {
    const blob = await verseImage(verse.text, `${ref} · ${version}`, size);
    if (!blob) return setNote('This phone cannot make the picture.');
    const how = await shareOrSave(blob, `${verse.ref.toLowerCase()}-${size}.png`, ref);
    setNote(how === 'saved' ? 'Picture saved.' : '');
    setSharing(false);
  };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-word-verse={verse.id}>
      <section className="relative isolate overflow-hidden rounded-p-hero bg-p-navy p-6 text-p-on-navy" data-word-verse-card>
        <FieldPattern crop="hero" className="-z-10" />
        <p className="text-p-label font-bold text-p-on-navy-quiet">Memory verse{verse.cadence === 'weekly' ? ' for this week' : ''}</p>
        <p className="mt-3 text-p-title font-bold text-p-on-navy">{verse.text}</p>
        <p className="mt-3 text-p-body font-semibold text-p-lemon">{ref} · {version}</p>
      </section>

      {learning ? (
        <section className={`${card} p-4`}>
          <Practice text={verse.text} date={date} onDone={() => { update((m) => finishStep(m, date, 'remember')); setLearning(false); }} />
        </section>
      ) : (
        <div className="space-y-2">
          {done && <p className="flex items-center justify-center gap-2 text-p-body font-semibold text-p-navy" data-word-verse-done><Check className="h-5 w-5" aria-hidden="true" />Done for today</p>}
          <Button tone={done ? 'white' : 'lemon'} onClick={() => setLearning(true)} data-word-learn>Learn it</Button>
          <Button tone="white" icon={ImageIcon} onClick={() => setSharing(true)} data-word-verse-share>Share</Button>
        </div>
      )}
      {note && <p className="text-p-label font-medium text-p-quiet" role="status">{note}</p>}

      <BottomSheet open={sharing} title="Share this verse" onClose={() => setSharing(false)}>
        <div className="space-y-2" data-word-share-sizes>
          {(Object.keys(SHARE_SIZES) as ShareSize[]).map((s) => (
            <Button key={s} tone="white" onClick={() => void makeImage(s)} data-share-size={s}>{SHARE_SIZES[s].label}</Button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
