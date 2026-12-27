import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button, Section } from '../../components/pwa';
import { useMemberAccount } from '../../member/useMemberApp';
import { formatRef } from '../../word/canon';
import { useWordMgmt } from '../../word/management';
import { useWordMe, WordStep } from '../../word/me';
import { isDayDone, planReadingToday } from '../../word/plans';
import { devotionalFor, memoryVerseFor, readingFor, wordToday } from '../../word/today';

const STEP_LABEL: Record<WordStep, string> = { read: 'Read', remember: 'Remember', bible: 'Bible' };

/** W1: under the Home hero. Finished steps get a tick; nothing done shows no warning. */
export function TodayWordCard() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const { state } = useWordMgmt();
  const { me } = useWordMe(a.userId);
  const date = wordToday();
  const dev = devotionalFor(state, date, a.branchId);
  const verse = memoryVerseFor(state, date);
  const fromPlan = planReadingToday(me.plans, date);
  const reading = fromPlan ?? readingFor(state, date);
  if (!dev && !verse && !reading) return null;
  const done = { ...me.days[date], ...(fromPlan && isDayDone(fromPlan.plan, fromPlan.index) ? { bible: true as const } : {}) };
  const steps: WordStep[] = [...(dev ? ['read' as const] : []), ...(verse ? ['remember' as const] : []), ...(reading ? ['bible' as const] : [])];

  return (
    <Section title="Today's Word">
      <div className="rounded-p-card border border-p-line bg-p-card p-4" data-today-word>
        <div className="-m-4 mb-4 rounded-t-p-card bg-p-soft-teal p-4">
          {dev && <h3 className="text-p-lead font-semibold text-p-navy [overflow-wrap:anywhere]">{dev.item.title}</h3>}
          {verse && <p className="mt-0.5 text-p-label font-bold text-p-navy">Verse: {formatRef(verse.ref)}</p>}
        </div>
        <ol className="flex flex-wrap gap-2" aria-label="Today's steps">
          {steps.map((s) => (
            <li key={s} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-p-label font-bold ${done[s] ? 'bg-p-navy text-p-on-navy' : 'bg-p-page text-p-navy'}`} data-word-step={s} data-done={done[s] ? '' : undefined}>
              {done[s] && <Check className="h-4 w-4" aria-hidden="true" />}
              {STEP_LABEL[s]}
              {done[s] && <span className="sr-only">, done</span>}
            </li>
          ))}
        </ol>
        <Button tone="white" className="mt-4" onClick={() => navigate('/mobile/member?tab=word')} data-today-word-open>Open</Button>
      </div>
    </Section>
  );
}
