import { ReactNode, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BedDouble, Bus, CalendarDays, ExternalLink, ListChecks, MapPin, Share2, Ticket, Users, Utensils } from 'lucide-react';
import { useServices } from '../../context/ServicesContext';
import { useEventRegs } from '../../context/EventRegContext';
import { SVC_TODAY, eventSetup, fmtDay } from '../../data/servicesData';
import { regGate } from '../../data/eventRegData';
import { eventDates } from '../../components/services/eventsUi';
import { canSee, myRegs, priceLine, whatToBring } from '../../member/events';
import { useMemberAccount } from '../../member/useMemberApp';
import { EmptyState, FieldPattern, Illustration, StatusPill, TimelineRow } from '../../components/pwa';
import { Note, Primary, Secondary, card } from '../../components/member/memberUi';
import { time12 } from './ServicesTab';

/** E2 detail (T4): solid top with a drawing, key facts, the programme, and Register kept at the bottom. */
export function EventDetail() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const a = useMemberAccount();
  const { events } = useServices();
  const { regs } = useEventRegs();
  const [note, setNote] = useState('');
  const e = events.find((x) => x.id === params.get('id'));
  if (!e || !canSee(e, a)) return <EmptyState art="calendar" title="Event not found" detail="It may have ended or the link is wrong." />;

  const x = eventSetup(e);
  const g = regGate(e, regs.filter((r) => r.eventId === e.id));
  const going = myRegs(regs, a).filter((r) => r.eventId === e.id && r.status !== 'Cancelled');
  const l = x.logistics;
  const fact = (Icon: typeof MapPin, k: string, v: ReactNode) => (
    <div className="flex items-start gap-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-amber text-p-navy"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="text-p-label font-medium text-p-quiet">{k}</p>
        <div className="text-p-body font-semibold text-p-navy">{v}</div>
      </div>
    </div>
  );
  const share = async () => {
    const text = `${e.name}, ${eventDates(e)} at ${e.venue}. Join me!`;
    try {
      if (navigator.share) await navigator.share({ title: e.name, text });
      else {
        await navigator.clipboard.writeText(text);
        setNote('Copied. Paste it in WhatsApp or SMS.');
      }
    } catch {
      /* closed the share sheet */
    }
  };
  const canRegister = g.state === 'open' || g.state === 'waitlist';
  const art = e.type === 'Camp' || e.type === 'Retreat' ? 'camp' : e.type === 'Outreach' ? 'visit' : 'church';

  return (
    <div className="-mx-4 -my-4 flex min-h-[calc(100dvh-56px-var(--p-bar)-var(--p-safe-top)-var(--p-safe-bottom))] flex-col lg:min-h-[calc(100dvh-56px)]" data-event-detail={e.id}>
      <section className="relative isolate overflow-hidden bg-p-navy px-4 pb-12 pt-5 text-p-on-navy p-sm:px-5">
        <FieldPattern crop="hero" className="-z-10" />
        <div className="mx-auto flex max-w-xl items-end gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-p-label font-bold text-p-lemon">{e.type}</p>
            <h2 className="text-p-hero font-bold text-p-on-navy">{e.name}</h2>
          </div>
          <Illustration name={art} large className="h-[88px] w-auto max-w-[38%] shrink-0" />
        </div>
      </section>
      <div className="relative -mt-7 flex flex-1 flex-col rounded-t-p-sheet bg-p-page px-4 pt-5 p-sm:px-5">
        <div className="mx-auto w-full max-w-xl space-y-5">
          <section className={`${card} divide-y divide-p-line px-4`}>
            {fact(CalendarDays, 'When', `${eventDates(e)} · from ${time12(e.startTime)}`)}
            {fact(MapPin, 'Where', (
              <>
                {e.venue}
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.address || e.venue)}`} target="_blank" rel="noopener noreferrer" className="mt-1 flex min-h-11 items-center gap-1.5 text-p-body font-bold text-p-navy underline underline-offset-4" data-event-map>
                  Open map <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </>
            ))}
            {fact(Ticket, 'Price', (
              <>
                {priceLine(e)}
                {x.paid && x.tickets.length > 1 && <span className="block text-p-label font-medium text-p-quiet">{x.tickets.filter((t) => !t.until || SVC_TODAY <= t.until).map((t) => `${t.name} GHS ${t.price}`).join(' · ')}</span>}
              </>
            ))}
          </section>
          <div className="flex flex-wrap gap-2" data-event-state>
            {going.length ? <StatusPill tone="ok">{going.length === 1 ? 'You are registered' : `${going.length} of your household registered`}</StatusPill> : <StatusPill tone={g.state === 'open' ? 'ok' : g.state === 'waitlist' || g.state === 'soon' || g.state === 'none' ? 'info' : 'stop'}>{g.text}</StatusPill>}
          </div>
          <p className="text-p-body text-p-text">{x.description}</p>
          {(l.accommodation.on || l.meals.on || l.transport.on || l.teams.on) && (
            <ul className="grid grid-cols-2 gap-2" aria-label="Included">
              {l.accommodation.on && <Inc icon={BedDouble}>Accommodation</Inc>}
              {l.meals.on && <Inc icon={Utensils}>{l.meals.sessions.length} meals</Inc>}
              {l.transport.on && <Inc icon={Bus}>Bus from {l.transport.points.length} points</Inc>}
              {l.teams.on && <Inc icon={Users}>{l.teams.names.length} teams</Inc>}
            </ul>
          )}
          {x.programme.length > 0 && (
            <section className="space-y-3" aria-label="Programme" data-event-programme>
              <h3 className="text-p-lead font-bold text-p-navy">Programme</h3>
              {x.programme.map((p) => (
                <TimelineRow key={p.id} time={`${fmtDay(p.day, { weekday: 'short' })} ${time12(p.start)}`} title={p.name} detail={p.speaker ? `With ${p.speaker}` : p.room} soft="amber" />
              ))}
            </section>
          )}
          <section className={`${card} p-4`} aria-label="What to bring">
            <p className="mb-1 flex items-center gap-2 text-p-body font-bold text-p-navy"><ListChecks className="h-5 w-5" aria-hidden="true" />What to bring</p>
            <ul className="list-disc space-y-0.5 pl-9 text-p-body text-p-text">
              {whatToBring(e).map((w) => <li key={w}>{w}</li>)}
            </ul>
          </section>
          <Secondary onClick={() => void share()} data-event-share><Share2 className="h-5 w-5" aria-hidden="true" />Share</Secondary>
          {note && <Note>{note}</Note>}
          <div className="h-5" aria-hidden="true" />
        </div>
        {(canRegister || going.length > 0) && (
          <div className="sticky bottom-0 -mx-4 mt-auto border-t border-p-line bg-p-card px-4 py-3 p-sm:-mx-5 p-sm:px-5">
            <div className="mx-auto grid max-w-xl gap-2">
              {going.length > 0 && (canRegister ? <Secondary onClick={() => navigate('/mobile/member?tab=events&view=mine')} data-event-mine>My registration</Secondary> : <Primary onClick={() => navigate('/mobile/member?tab=events&view=mine')} data-event-mine>My registration</Primary>)}
              {canRegister && (
                <Primary onClick={() => navigate(`/mobile/member?tab=register&id=${e.id}`)} data-event-register>
                  {g.state === 'waitlist' ? 'Join the waitlist' : going.length ? 'Register someone else' : 'Register'}
                </Primary>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Inc({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <li className="flex min-h-12 items-center gap-2 rounded-p-ctl bg-p-card px-3 text-p-label font-bold text-p-navy">
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />{children}
    </li>
  );
}
