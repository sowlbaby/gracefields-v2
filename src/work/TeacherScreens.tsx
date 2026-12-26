import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ClipboardCheck, Phone, X } from 'lucide-react';
import { Button, EmptyState, HeroCard, PersonRow, StatusPill, SuccessScreen } from '../components/pwa';
import { card } from '../components/member/memberUi';
import { markLesson, useClasses } from './classes';
import { workLink } from './WorkPage';

const digits = (s: string) => s.replace(/\D/g, '');

/** My class (T1): the next lesson as the hero, the lesson strip, and who needs a make up. */
export function ClassHome() {
  const navigate = useNavigate();
  const c = useClasses()[0];
  const strip = useRef<HTMLOListElement>(null);
  // Start the strip at the next lesson, with the last one done just in view.
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('[data-lesson=next]');
    if (strip.current && el) strip.current.scrollLeft = el.offsetLeft - strip.current.offsetLeft - 64;
  }, [c?.next]);
  if (!c) return <EmptyState art="bible" title="No class yet" />;
  const finished = c.next >= c.lessons.length;
  const behind = c.students.filter((s) => s.missed.length > 0);
  return (
    <div className="space-y-6" data-class-home={c.id}>
      <HeroCard eyebrow={c.name} title={finished ? 'All lessons taught' : `Lesson ${c.next + 1}: ${c.lessons[c.next]}`} detail={`${c.when} · ${c.where}`} art="bible" action={finished ? undefined : <Button block={false} icon={ClipboardCheck} onClick={() => navigate(workLink('teacher', 'rollcall'))} data-class-rollcall>Take roll call</Button>} />
      <section className="space-y-2" aria-label="Lessons">
        <h2 className="text-p-title font-bold text-p-navy">Lessons</h2>
        <ol ref={strip} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-lesson-strip>
          {c.lessons.map((l, i) => (
            <li key={l} className={`w-36 shrink-0 rounded-p-card p-3 ${i < c.next ? 'bg-p-soft-teal' : i === c.next ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card'}`} data-lesson={i < c.next ? 'done' : i === c.next ? 'next' : 'later'}>
              <p className={`text-p-label font-bold ${i === c.next ? 'text-p-lemon' : 'text-p-quiet'}`}>{i < c.next ? 'Done' : i === c.next ? 'Next' : `Lesson ${i + 1}`}</p>
              <p className={`mt-1 line-clamp-2 text-p-body font-semibold ${i === c.next ? 'text-p-on-navy' : 'text-p-navy'}`}>{l}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="space-y-2" aria-label="Make ups">
        <h2 className="text-p-title font-bold text-p-navy">Need a make up</h2>
        {behind.length ? (
          <div className={`${card} divide-y divide-p-line px-4`}>
            {behind.map((s) => <div key={s.id} data-class-behind={s.id}><PersonRow name={s.name} detail={`Missed ${s.missed.map((m) => m + 1).join(', ')} · ${s.done}/${c.pass} done`} action={<a href={`tel:${digits(s.phone)}`} aria-label={`Call ${s.name}`} className="p-press flex h-12 w-12 items-center justify-center rounded-full bg-p-navy text-p-lemon"><Phone className="h-5 w-5" aria-hidden="true" /></a>} /></div>)}
          </div>
        ) : (
          <p className={`${card} p-4 text-p-body text-p-quiet`}>Everyone is up to date.</p>
        )}
      </section>
    </div>
  );
}

/** Class roll call (T6): tap each student present or absent; Save marks the lesson. */
export function ClassRollCall() {
  const navigate = useNavigate();
  const c = useClasses()[0];
  const [present, setPresent] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<number | null>(null);
  if (!c) return <EmptyState art="bible" title="No class yet" />;
  if (saved !== null)
    return <SuccessScreen fill={false} title={`Lesson ${saved + 1} marked`} detail={`${Object.values(present).filter(Boolean).length} present. Absent students get it as a make up.`} action={<Button tone="navy" onClick={() => navigate(workLink('teacher', 'home'))}>Back to my class</Button>} />;
  if (c.next >= c.lessons.length) return <EmptyState art="certificate" title="All lessons taught" detail="Students who finished move to the next step on the full system." />;
  const ins = c.students.filter((s) => present[s.id]).map((s) => s.id);
  return (
    <div className="space-y-4 pb-24" data-class-roll={c.id}>
      <div>
        <p className="text-p-label font-bold text-p-quiet">Lesson {c.next + 1}</p>
        <p className="text-p-title font-bold text-p-navy">{c.lessons[c.next]}</p>
      </div>
      <p className="text-p-body text-p-quiet" aria-live="polite"><strong className="text-p-navy" data-class-count>{ins.length}</strong> of {c.students.length} present</p>
      <ul className="space-y-2">
        {c.students.map((s) => {
          const on = !!present[s.id];
          return (
            <li key={s.id}>
              <button type="button" aria-pressed={on} onClick={() => setPresent({ ...present, [s.id]: !on })} className={`p-press flex min-h-16 w-full items-center gap-3 rounded-p-card border-2 px-4 text-left ${on ? 'border-p-ok bg-p-card' : 'border-p-line bg-p-card'}`} data-class-student={s.id}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${on ? 'bg-p-ok text-white' : 'bg-p-field text-p-quiet'}`}>{on ? <Check className="h-5 w-5" aria-hidden="true" /> : <X className="h-5 w-5" aria-hidden="true" />}</span>
                <span className="min-w-0 flex-1 text-p-lead font-semibold text-p-navy">{s.name}</span>
                {s.done + (on ? 1 : 0) >= c.pass ? <StatusPill tone="ok">Enough lessons</StatusPill> : <span className="text-p-label font-medium text-p-quiet">{s.done}/{c.pass}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="fixed inset-x-0 bottom-[calc(72px+var(--p-safe-bottom))] z-30 border-t border-p-line bg-p-card px-4 py-3">
        <div className="mx-auto max-w-xl"><Button onClick={() => { markLesson(c.id, ins); setSaved(c.next); }} data-class-save>Save · lesson {c.next + 1}</Button></div>
      </div>
    </div>
  );
}
