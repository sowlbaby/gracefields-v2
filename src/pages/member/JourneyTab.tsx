import { CalendarClock, Check, MessageCircle, Phone, RotateCcw } from 'lucide-react';
import { JOURNEY_STEPS } from '../../member/accounts';
import { showPhone } from '../../member/signin';
import { useMemberAccount } from '../../member/useMemberApp';
import { EmptyState, FieldPattern, Illustration } from '../../components/pwa';
import { card } from '../../components/member/memberUi';

const intl = (phone: string) => `233${phone.replace(/\D/g, '').replace(/^0/, '')}`;

/** M5, T4: the step line, the current class (lessons done, next lesson, make up) and the teacher. No staff notes or delay reasons. */
export function JourneyTab() {
  const a = useMemberAccount();
  const j = a.journey;
  if (!j) return <div data-empty><EmptyState art="bible" title="No class right now" detail="When you join a class, your journey shows here." /></div>;
  const pct = Math.round((j.done / j.total) * 100);

  return (
    <div className="-mx-4 -mt-4" data-member-journey>
      <section className="relative isolate overflow-hidden bg-p-navy px-4 pb-12 pt-5 text-p-on-navy p-sm:px-5">
        <FieldPattern crop="hero" className="-z-10" />
        <div className="mx-auto flex max-w-xl items-end gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-p-label font-bold text-p-lemon">Now</p>
            <h2 className="text-p-hero font-bold text-p-on-navy">{j.className}</h2>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-p-blue" role="progressbar" aria-valuemin={0} aria-valuemax={j.total} aria-valuenow={j.done} aria-label={`Lesson ${j.done} of ${j.total}`}>
              <div className="h-full rounded-full bg-p-lemon" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-p-body text-p-on-navy-quiet" data-journey-lessons>Lesson {j.done} of {j.total} done</p>
          </div>
          <Illustration name="bible" large className="h-[96px] w-auto max-w-[36%] shrink-0" />
        </div>
      </section>

      <div className="relative -mt-7 rounded-t-p-sheet bg-p-page px-4 pb-6 pt-5 p-sm:px-5">
        <div className="mx-auto max-w-xl space-y-7">
          <section className="space-y-3" aria-label="Next lesson">
            <div className="flex items-center gap-3 rounded-p-card bg-p-soft-teal p-4" data-journey-next>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-p-ctl bg-p-card text-p-navy"><CalendarClock className="h-6 w-6" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="text-p-label font-bold text-p-navy">Next lesson · {j.nextWhen}</p>
                <p className="text-p-lead font-semibold text-p-navy">{j.next}</p>
              </div>
            </div>
            {j.makeUp && (
              <p className="flex items-start gap-3 rounded-p-card border border-p-line bg-p-card p-4 text-p-body text-p-navy" data-journey-makeup>
                <RotateCcw className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                {j.makeUp}
              </p>
            )}
          </section>

          <section className="space-y-3" aria-label="My steps">
            <h3 className="text-p-title font-bold text-p-navy">My steps</h3>
            <ol className={`${card} p-4`} data-journey-steps>
              {JOURNEY_STEPS.map((s, i) => {
                const done = i < j.step;
                const now = i === j.step;
                return (
                  <li key={s} className="relative flex gap-3 pb-5 last:pb-0" aria-current={now ? 'step' : undefined} data-journey-step={done ? 'done' : now ? 'now' : 'later'}>
                    {i < JOURNEY_STEPS.length - 1 && <span className={`absolute left-[15px] top-8 h-[calc(100%-24px)] w-0.5 ${done ? 'bg-p-navy' : 'bg-p-line'}`} aria-hidden="true" />}
                    <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-p-label font-bold ${done ? 'border-p-navy bg-p-navy text-p-lemon' : now ? 'border-p-navy bg-p-lemon text-p-navy' : 'border-p-line bg-p-card text-p-quiet'}`}>
                      {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
                    </span>
                    <span className="min-w-0 pt-1">
                      <span className={`block text-p-body ${now ? 'font-bold text-p-navy' : done ? 'font-semibold text-p-navy' : 'text-p-quiet'}`}>{s}</span>
                      {now && <span className="block text-p-label font-medium text-p-quiet">You are here</span>}
                      <span className="sr-only">{done ? ', done' : now ? ', now' : ', later'}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          {j.teacher && (
            <section className="space-y-3" aria-label="My teacher">
              <h3 className="text-p-title font-bold text-p-navy">My teacher</h3>
              <div className={`${card} p-4`} data-journey-teacher>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-p-soft-teal text-p-body font-bold text-p-navy" aria-hidden="true">{j.teacher.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                  <div className="min-w-0">
                    <p className="text-p-lead font-semibold text-p-navy">{j.teacher.name}</p>
                    <p className="text-p-label font-medium text-p-quiet">{showPhone(j.teacher.phone)}</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a href={`tel:${j.teacher.phone}`} className="p-press flex min-h-13 items-center justify-center gap-2 rounded-p-ctl border border-p-line bg-p-card text-p-body font-bold text-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-journey-call>
                    <Phone className="h-5 w-5" aria-hidden="true" />Call
                  </a>
                  <a href={`https://wa.me/${intl(j.teacher.phone)}`} target="_blank" rel="noopener noreferrer" className="p-press flex min-h-13 items-center justify-center gap-2 rounded-p-ctl border border-p-line bg-p-card text-p-body font-bold text-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy">
                    <MessageCircle className="h-5 w-5" aria-hidden="true" />WhatsApp
                  </a>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
