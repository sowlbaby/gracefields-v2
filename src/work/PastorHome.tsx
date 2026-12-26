import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronRight, HandHeart, MessageCircle, Phone } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { careCtx, useCare } from '../care/store';
import { careFor } from '../care/access';
import { myCareCounts } from '../care/counts';
import { INITIAL_ABSENTEES, INITIAL_PASTOR_FOLLOWUPS } from '../data/pastorData';
import { Button, EmptyState, HeroCard, StatusPill } from '../components/pwa';
import { card } from '../components/member/memberUi';

const digits = (s: string) => s.replace(/\D/g, '');
type Need = { id: string; name: string; why: string; urgent: boolean; phone?: string; open?: string; done?: () => void };

/**
 * Pastor home (T9): the people who need this pastor today, most urgent first.
 * Care items show only what this pastor may open (the same rule as the desktop dashboard); no request text on the card.
 */
export function PastorHome() {
  const navigate = useNavigate();
  const { user } = useSettings();
  const { store } = useCare();
  const ctx = careCtx();
  const day = ctx.now.slice(0, 10);
  const mine = careFor(user, store, ctx);
  const counts = myCareCounts(user, store, ctx);
  const [done, setDone] = useState<string[]>([]);
  const [all, setAll] = useState(false);

  const needs: Need[] = ([
    ...mine.requests
      .filter((r) => r.status !== 'Closed' && r.status !== 'Answered' && r.personId !== user.personId && (r.urgent || !r.nextDate || r.nextDate <= day))
      .map((r) => ({ id: r.id, name: r.personName ?? 'Anonymous request', why: `Prayer · ${r.category}${r.nextStep ? ` · ${r.nextStep}` : ''}`, urgent: r.urgent, open: `/care/my-care/request/${r.ref}` })),
    ...mine.caseContent
      .filter((c) => c.status !== 'Closed' && (c.urgent || !c.nextDate || c.nextDate <= day))
      .map((c) => ({ id: c.id, name: c.personName, why: `${c.type} · ${c.nextStep}`, urgent: c.urgent, open: `/care/cases/case/${c.ref}` })),
    ...INITIAL_PASTOR_FOLLOWUPS.filter((f) => f.bucket !== 'done').map((f) => ({ id: f.id, name: f.name, why: `${f.reason} · ${f.dueLabel}`, urgent: f.bucket === 'overdue', done: () => setDone((d) => [...d, f.name]) })),
    ...INITIAL_ABSENTEES.filter((a) => a.followUpStatus === 'Overdue' || a.followUpStatus === 'Unassigned').slice(0, 3).map((a) => ({ id: a.id, name: a.name, why: `Missed ${a.missedCount} ${a.serviceType === 'Sunday' ? 'Sundays' : 'meetings'} · ${a.homecell}`, urgent: false, phone: a.phone, done: () => setDone((d) => [...d, a.name]) })),
  ] as Need[])
    .filter((n) => !done.includes(n.name))
    .sort((a, b) => Number(b.urgent) - Number(a.urgent))
    // One card per person: the first (most urgent) reason wins; a phone number from a later one is kept.
    .reduce<Need[]>((out, x) => {
      const same = out.find((o) => o.name === x.name);
      if (!same) out.push(x);
      else if (!same.phone && x.phone) same.phone = x.phone;
      return out;
    }, []);
  const n = needs.length;

  return (
    <div className="space-y-6" data-pastor-home>
      <HeroCard eyebrow="Today" title={n ? `${n} ${n === 1 ? 'person needs' : 'people need'} you today` : 'Nobody is waiting on you'} detail={`${counts.requests} prayer requests · ${counts.cases} care cases`} art="praying" />
      {n ? (
        <ul className="space-y-3">
          {(all ? needs : needs.slice(0, 3)).map((x) => (
            <li key={x.id} className={`${card} p-4`} data-pastor-need={x.id}>
              <div className="flex items-start gap-3">
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${x.urgent ? 'bg-p-stop-soft text-p-stop' : 'bg-p-soft-purple text-p-navy'}`}><HandHeart className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-p-lead font-semibold text-p-navy">{x.name}</p>
                  <p className="line-clamp-2 text-p-label font-medium text-p-quiet">{x.why}</p>
                </div>
                {x.urgent && <StatusPill tone="stop">Urgent</StatusPill>}
              </div>
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                {x.phone && <a href={`tel:${digits(x.phone)}`} aria-label={`Call ${x.name}`} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-navy text-p-lemon"><Phone className="h-5 w-5" aria-hidden="true" /></a>}
                {x.phone && <a href={`https://wa.me/${digits(x.phone).replace(/^0/, '233')}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${x.name}`} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-soft-lemon text-p-navy"><MessageCircle className="h-5 w-5" aria-hidden="true" /></a>}
                {x.done && <button type="button" onClick={x.done} className="p-press flex min-h-11 items-center gap-1.5 rounded-full bg-p-lemon px-4 text-p-body font-bold text-p-navy" data-pastor-done={x.id}><Check className="h-4 w-4" aria-hidden="true" />Done</button>}
                {x.open && <button type="button" onClick={() => navigate(x.open!)} className="p-press flex min-h-11 items-center gap-1 rounded-full border border-p-line bg-p-card px-4 text-p-body font-bold text-p-navy" data-pastor-open={x.id}>Open<ChevronRight className="h-4 w-4" aria-hidden="true" /></button>}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {n > 3 && <Button tone="white" onClick={() => setAll(!all)} data-pastor-more>{all ? 'Show the top 3' : `Show ${n - 3} more`}</Button>}
      {n ? null : (
        <EmptyState art="praying" title="All caught up" detail="New requests and cases given to you show here." />
      )}
    </div>
  );
}
