import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, BookOpenText, CalendarCheck, CalendarDays, Check, CheckCircle2, Clock, CloudOff, Flag, HandHeart, Library, LucideIcon, Music, Pause, Play, Plus, RotateCcw, ScrollText, Square, Sun, Users } from 'lucide-react';
import { BottomSheet, Button, ChoiceCard, Section, StatusPill } from '../../components/pwa';
import { card } from '../../components/member/memberUi';
import { useMemberAccount } from '../../member/useMemberApp';
import { formatRef } from '../../word/canon';
import { useWordMgmt } from '../../word/management';
import { useWordMe } from '../../word/me';
import {
  activePlans,
  chaptersAhead,
  chooseWelcome,
  FORM_LABEL,
  firstUnfinished,
  isDayDone,
  isPlanLive,
  MAX_ACTIVE_PLANS,
  needsWelcomeBack,
  pausePlan,
  PlanForm,
  plansOf,
  progressOf,
  ReadingPlan,
  restartPlan,
  resumePlan,
  startPlan,
  tickChapter,
  todayIndex,
  UserPlan,
  WELCOME_CHOICES,
} from '../../word/plans';
import { getChapter, getReaderPrefs, recordChapterVisit } from '../../word/store';
import { wordToday } from '../../word/today';
import { CardTitle, IconSquare, Meta, StepSwitch, WORD_SOFT, WordHero } from './wordUi';

const PLAN_ICON: Record<string, LucideIcon> = { year: Library, 'two-years': Library, nt: BookOpen, gospels: ScrollText, 'psalms-proverbs': Music };
const planIcon = (builtin?: string) => (builtin && PLAN_ICON[builtin]) || Flag;

const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** W5: choose a plan, read today's passages, and come back gently after time away. */
export function WordPlans() {
  const a = useMemberAccount();
  const today = wordToday();
  const { state } = useWordMgmt();
  const { me, update } = useWordMe(a.userId);
  const [choosing, setChoosing] = useState<ReadingPlan | null>(null);
  // The reading open on each plan card, when the member moved away from today's.
  const [viewing, setViewing] = useState<Record<string, number>>({});
  const all = plansOf(state);
  const live = all.filter(isPlanLive);
  const mine = activePlans(me.plans);
  const now = () => new Date().toISOString();
  const save = (p: UserPlan) => update((m) => ({ ...m, plans: m.plans.map((x) => (x.id === p.id ? p : x)) }));
  const welcome = mine.find((p) => needsWelcomeBack(p, today));
  const canStart = mine.length < MAX_ACTIVE_PLANS;

  return (
    <div className="mx-auto max-w-xl space-y-6" data-word-plans>
      <WordHero
        title="Read the Bible your way"
        detail={mine.length ? `You are following ${mine.length} plan${mine.length > 1 ? 's' : ''}.` : 'Read through the Bible at your own pace.'}
        soft={WORD_SOFT.plans}
        art="calendar"
      />

      {welcome && (
        <section className="rounded-p-card bg-p-soft-teal p-4" data-word-welcome={welcome.id}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-card text-p-navy" aria-hidden="true"><HandHeart className="h-5 w-5" /></span>
            <h2 className="text-p-title font-bold text-p-navy">Welcome back.</h2>
          </div>
          <p className="mt-2 text-p-body text-p-navy">Where would you like to continue in {welcome.name}?</p>
          <div className="mt-4 space-y-2">
            {WELCOME_CHOICES.map((c) => (
              <Button key={c.id} tone={c.id === 'today' ? 'lemon' : 'white'} icon={c.id === 'today' ? Sun : c.id === 'stopped' ? BookOpenText : CalendarCheck} onClick={() => {
                const r = chooseWelcome(welcome, c.id, today, now());
                save(r.plan);
                setViewing((v) => ({ ...v, [welcome.id]: r.open }));
              }} data-welcome-choice={c.id}>{c.label}</Button>
            ))}
          </div>
        </section>
      )}

      {mine.length > 0 && (
        <Section title="My plans">
          <div className="space-y-4">
            {mine.map((p) => (
              <PlanCard key={p.id} plan={p} icon={planIcon(all.find((x) => x.id === p.planId)?.builtin)} today={today} open={viewing[p.id]} onOpen={(i) => setViewing((v) => ({ ...v, [p.id]: i }))} onChange={save} />
            ))}
          </div>
        </Section>
      )}

      <Section title={mine.length ? 'Another plan' : 'Choose a reading plan'}>
        {!canStart && <p className="mb-3 text-p-body text-p-quiet">You can follow {MAX_ACTIVE_PLANS} plans at a time. Stop one to start another.</p>}
        <ul className="space-y-3">
          {live.filter((pl) => !mine.some((m) => m.planId === pl.id)).map((pl) => (
            <li key={pl.id} className={`${card} p-4`} data-plan={pl.id}>
              <div className="flex items-start gap-3">
                <IconSquare icon={planIcon(pl.builtin)} soft={WORD_SOFT.plans} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-p-lead font-semibold text-p-navy">{pl.name}</h3>
                  <div className="mt-1 flex flex-col gap-1">
                    <Meta icon={Clock}>{pl.readingTime}</Meta>
                    <Meta icon={CalendarDays}>{pl.forms.map((f) => FORM_LABEL[f]).join(' or ')}</Meta>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-p-body text-p-text">{pl.intro}</p>
              <Button tone="white" icon={Plus} className="mt-3" disabled={!canStart} onClick={() => setChoosing(pl)} data-plan-start={pl.id}>Start this plan</Button>
            </li>
          ))}
        </ul>
      </Section>

      <StartSheet plan={choosing} today={today} onClose={() => setChoosing(null)} onStart={(form, mode) => {
        if (!choosing) return;
        const p = startPlan(choosing, form, mode, today, now());
        update((m) => ({ ...m, plans: [...m.plans, p] }));
        setChoosing(null);
      }} />
    </div>
  );
}

function StartSheet({ plan, today, onClose, onStart }: { plan: ReadingPlan | null; today: string; onClose: () => void; onStart: (form: PlanForm, mode: 'church' | 'own') => void }) {
  const [mode, setMode] = useState<'church' | 'own'>('own');
  const [form, setForm] = useState<PlanForm | null>(null);
  if (!plan) return null;
  const f = form && plan.forms.includes(form) ? form : plan.forms[0];
  const churchLater = plan.churchStart > today;
  return (
    <BottomSheet open title={plan.name} onClose={onClose}>
      <div className="space-y-5" data-plan-sheet={plan.id}>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-p-body font-bold text-p-navy">When to start</legend>
          <ChoiceCard icon={Users} name="plan-mode" value="church" checked={mode === 'church'} onChange={() => setMode('church')} title="With the church" detail={churchLater ? `Starts ${shortDate(plan.churchStart)}, the same dates as everyone` : `Started ${shortDate(plan.churchStart)}, the same dates as everyone`} />
          <ChoiceCard icon={Sun} name="plan-mode" value="own" checked={mode === 'own'} onChange={() => setMode('own')} title="Start today" detail="My own dates" />
        </fieldset>
        {plan.forms.length > 1 && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-p-body font-bold text-p-navy">How often</legend>
            {plan.forms.map((x) => (
              <ChoiceCard key={x} icon={CalendarDays} name="plan-form" value={x} checked={f === x} onChange={() => setForm(x)} title={FORM_LABEL[x]} detail={x === 'rest' ? '6 days a week and a catch up day' : '365 reading days'} />
            ))}
          </fieldset>
        )}
        <Button icon={Play} onClick={() => onStart(f, mode)} data-plan-confirm>Start</Button>
      </div>
    </BottomSheet>
  );
}

function PlanCard({ plan: p, icon, today, open, onOpen, onChange }: { plan: UserPlan; icon: LucideIcon; today: string; open?: number; onOpen: (i: number) => void; onChange: (p: UserPlan) => void }) {
  const navigate = useNavigate();
  const now = () => new Date().toISOString();
  const idx = todayIndex(p, today);
  const notYet = idx < 0;
  const day = Math.min(Math.max(0, open ?? (notYet ? 0 : idx)), p.days.length - 1);
  const { done, total } = progressOf(p);
  const passages = p.days[day] ?? [];
  const finished = done === total;
  const version = getReaderPrefs().version;
  const ahead = chaptersAhead(p, today);
  const saved = ahead.filter((c) => getChapter(version, c)).length;
  const read = (c: string) => {
    recordChapterVisit(c);
    navigate('/mobile/member?tab=bible');
  };

  return (
    <article className={`${card} p-4`} data-user-plan={p.planId}>
      <CardTitle
        icon={icon}
        soft={WORD_SOFT.plans}
        title={p.name}
        detail={<span data-plan-progress>{done} of {total} readings</span>}
      />
      {(p.pausedAt || notYet || finished) && (
        <div className="mt-2">{p.pausedAt ? <StatusPill tone="info">Paused</StatusPill> : notYet ? <StatusPill tone="info">Starts {shortDate(p.start)}</StatusPill> : <StatusPill tone="ok">Finished</StatusPill>}</div>
      )}
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-p-page" aria-hidden="true">
        <div className="h-full rounded-full bg-p-navy" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
      </div>

      <div className="mt-4">
        <StepSwitch
          label={<span className="inline-flex items-center gap-2"><BookOpenText className="h-4 w-4" aria-hidden="true" />Reading {day + 1}{day === idx ? ' · today' : ''}</span>}
          onPrev={day === 0 ? undefined : () => onOpen(day - 1)}
          onNext={day >= Math.max(idx, firstUnfinished(p)) ? undefined : () => onOpen(day + 1)}
          prevLabel="Earlier reading"
          nextLabel="Later reading"
          data-plan-day={String(day)}
        />
      </div>
      <ul className="mt-3 divide-y divide-p-line rounded-p-card border border-p-line">
        {passages.map((c) => {
          const ticked = !!p.done[day]?.includes(c);
          return (
            <li key={c} className="flex items-center gap-3 px-3 py-2">
              <button type="button" onClick={() => onChange(tickChapter(p, day, c, now()))} disabled={ticked} aria-pressed={ticked} aria-label={`${formatRef(c)}${ticked ? ', read' : ', mark as read'}`} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${ticked ? 'border-p-navy bg-p-navy text-p-on-navy' : 'border-p-field text-transparent'}`} data-tick={c}>
                <Check className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="min-w-0 flex-1 text-p-body font-semibold text-p-navy">{formatRef(c)}</span>
              <Button tone="ghost" icon={BookOpenText} block={false} className="min-h-11 px-2" onClick={() => read(c)}>Read</Button>
            </li>
          );
        })}
      </ul>
      {isDayDone(p, day) && <p className="mt-2 flex items-center gap-1.5 text-p-label font-semibold text-p-navy"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Reading {day + 1} done.</p>}

      <p className="mt-3 flex items-center gap-2 text-p-label font-medium text-p-quiet" data-plan-offline>
        <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        Next 7 days: {saved} of {ahead.length} chapters on this phone{saved < ahead.length ? '. Download the Bible in the Bible reader to read offline.' : ''}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {p.pausedAt ? (
          <Button tone="white" icon={Play} onClick={() => onChange(resumePlan(p, today, now()))} data-plan-resume>Resume</Button>
        ) : (
          <Button tone="white" icon={Pause} onClick={() => onChange(pausePlan(p, today, now()))} data-plan-pause>Pause</Button>
        )}
        <Button tone="white" icon={RotateCcw} onClick={() => onChange(restartPlan(p, today, now()))} data-plan-restart>Restart</Button>
        <Button tone="white" icon={Square} onClick={() => onChange({ ...p, stopped: true, updatedAt: now() })} data-plan-stop>Stop</Button>
      </div>
    </article>
  );
}
