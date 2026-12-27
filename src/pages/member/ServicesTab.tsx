import { ReactNode, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, Clock, ExternalLink, MapPin, Share2, Video } from 'lucide-react';
import { useServices } from '../../context/ServicesContext';
import { SVC_TODAY, addDays, fmtDay } from '../../data/servicesData';
import { Button, DayStrip, EmptyState, FieldPattern, HeroCard, Illustration, TimelineRow } from '../../components/pwa';
import { PublicService, ServiceFilter, mapLink, memberServices, toPublic } from '../../member/services';
import { useMemberAccount } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { Note, Primary, Secondary, card, segBox, segBtn } from '../../components/member/memberUi';
import { DutiesTab } from './DutiesTab';

export const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

export function calendarFile(title: string, isoDate: string, start: string, end: string, place: string) {
  const stamp = (t: string) => `${isoDate.replace(/-/g, '')}T${t.replace(':', '')}00`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gracefields Chapel//Member//EN', 'BEGIN:VEVENT', `UID:${title}-${isoDate}@gracefields`, `DTSTART;TZID=Africa/Accra:${stamp(start)}`, `DTEND;TZID=Africa/Accra:${stamp(end)}`, `SUMMARY:${title}`, `LOCATION:${place}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${isoDate}-${title.toLowerCase().replace(/\W+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

const FILTERS: { id: ServiceFilter; label: string }[] = [
  { id: 'mine', label: 'My branch' },
  { id: 'all', label: 'All' },
  { id: 'online', label: 'Online' },
];

/** The Services tab: coming services, and My duties beside them. */
export function ServicesTab({ view }: { view: 'services' | 'duties' }) {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div role="tablist" aria-label="Services" className={segBox}>
        {(
          [
            ['services', 'Services'],
            ['duties', 'My duties'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => navigate(`/mobile/member?tab=${id}`)} className={segBtn(view === id)} data-services-view={id}>
            {label}
          </button>
        ))}
      </div>
      {view === 'services' ? <ServiceList /> : <DutiesTab />}
    </div>
  );
}

function ServiceList() {
  const navigate = useNavigate();
  const { instances } = useServices();
  const a = useMemberAccount();
  const [filter, setFilter] = useState<ServiceFilter>('mine');
  const list = memberServices(instances, filter, scopeName(a.branchId));
  const byDate = list.reduce<Record<string, PublicService[]>>((m, s) => ({ ...m, [s.date]: [...(m[s.date] ?? []), s] }), {});
  const week = Array.from({ length: 7 }, (_, i) => addDays(SVC_TODAY, i));
  const [day, setDay] = useState(SVC_TODAY);
  const next = list[0];
  const open = (id: string) => navigate(`/mobile/member?tab=service&id=${encodeURIComponent(id)}`);

  return (
    <>
      {next && (
        // T2 banner: the next service with its drawing, day, time and place.
        <div data-service-next={next.id}>
          <HeroCard eyebrow={`Next · ${next.date === SVC_TODAY ? 'Today' : fmtDay(next.date, { weekday: 'long', day: 'numeric', month: 'short' })}`} title={next.name} detail={`${time12(next.start)} · ${next.online && next.venue === 'Online' ? 'Online' : next.branch}`} art="calendar" action={<Button block={false} onClick={() => open(next.id)}>View service</Button>} />
        </div>
      )}
      <div role="radiogroup" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} onClick={() => setFilter(f.id)} className={`p-press min-h-11 rounded-full border px-4 text-p-body font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${filter === f.id ? 'border-p-navy bg-p-navy text-p-on-navy' : 'border-p-line bg-p-card text-p-navy'}`} data-service-filter={f.id}>
            {f.label}
          </button>
        ))}
      </div>
      {!list.length && <div data-empty><EmptyState art="calendar" title="No services in the next four weeks" detail="Try All, or check again later." /></div>}
      {list.length > 0 && (
        // T2: the coming week as a strip; a day with something on has a dot. Tapping a day jumps to it.
        <DayStrip days={week.map((iso) => ({ iso, busy: !!byDate[iso] }))} active={day} onPick={(iso) => { setDay(iso); document.getElementById(`svc-day-${iso}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />
      )}
      {Object.entries(byDate).map(([date, items]) => (
        <section key={date} id={`svc-day-${date}`} className="scroll-mt-4 space-y-3" aria-label={fmtDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}>
          <h2 className="text-p-lead font-bold text-p-navy">{date === SVC_TODAY ? 'Today' : fmtDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          {items.map((s) => (
            <div key={s.id} data-service-row={s.id}>
              <TimelineRow time={time12(s.start)} title={s.name} detail={s.online && s.venue === 'Online' ? 'Online' : `${s.venue}, ${s.branch}`} soft={s.online && s.venue === 'Online' ? 'purple' : 'blue'} onClick={() => open(s.id)}
                right={s.online ? <Video className="h-5 w-5 shrink-0 text-p-navy" aria-label="Online" /> : undefined} />
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

/** E1 detail: time, place, map, sessions, join online, add to calendar, share. Public programme only. */
export function ServiceDetail() {
  const [params] = useSearchParams();
  const { instances } = useServices();
  const [note, setNote] = useState('');
  const raw = instances.find((s) => s.id === params.get('id'));
  if (!raw) return <div data-empty><EmptyState art="calendar" title="This service is no longer listed" /></div>;
  const s = toPublic(raw);
  const place = s.online && s.venue === 'Online' ? 'Online' : `${s.venue}, ${s.branch}`;

  const share = async () => {
    const url = `${window.location.origin}/#/mobile/member?tab=service&id=${encodeURIComponent(s.id)}`;
    const text = `${s.name} · ${fmtDay(s.date)} ${time12(s.start)} · ${place}`;
    try {
      if (navigator.share) await navigator.share({ title: s.name, text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setNote('Link copied. Paste it into a message.');
      }
    } catch {
      // Sharing was cancelled.
    }
  };

  const fact = (Icon: typeof Clock, k: string, v: ReactNode) => (
    <div className="flex items-start gap-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-navy"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="text-p-label font-medium text-p-quiet">{k}</p>
        <div className="text-p-body font-semibold text-p-navy">{v}</div>
      </div>
    </div>
  );
  const calendar = () => calendarFile(s.name, s.date, s.start, s.end, place);

  // T4: a solid top with a drawing, the key facts, then one main button kept at the bottom.
  return (
    <div className="-mx-4 -my-4 flex min-h-[calc(100dvh-56px-var(--p-bar)-var(--p-safe-top)-var(--p-safe-bottom))] flex-col lg:min-h-[calc(100dvh-56px)]" data-service-detail={s.id}>
      <section className="relative isolate overflow-hidden bg-p-navy px-4 pb-12 pt-5 text-p-on-navy p-sm:px-5">
        <FieldPattern crop="hero" className="-z-10" />
        <div className="mx-auto flex max-w-xl items-end gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-p-label font-bold text-p-lemon">{s.date === SVC_TODAY ? 'Today' : fmtDay(s.date, { weekday: 'long' })}</p>
            <h2 className="text-p-hero font-bold text-p-on-navy">{s.name}</h2>
          </div>
          <Illustration name={s.online && s.venue === 'Online' ? 'chat' : 'church'} large className="h-[88px] w-auto max-w-[38%] shrink-0" />
        </div>
      </section>
      <div className="relative -mt-7 flex flex-1 flex-col rounded-t-p-sheet bg-p-page px-4 pt-5 p-sm:px-5">
        <div className="mx-auto w-full max-w-xl space-y-5">
          <section className={`${card} divide-y divide-p-line px-4`}>
            {fact(Clock, 'When', `${fmtDay(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${time12(s.start)} to ${time12(s.end)}`)}
            {fact(MapPin, 'Where', (
              <>
                {place}
                {place !== 'Online' && (
                  <a href={mapLink(s)} target="_blank" rel="noopener noreferrer" className="mt-1 flex min-h-11 items-center gap-1.5 text-p-body font-bold text-p-navy underline underline-offset-4" data-service-map>
                    Open map <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </>
            ))}
          </section>
          {s.sessions.length > 1 && (
            <section className="space-y-3" aria-label="Sessions" data-service-sessions>
              <h3 className="text-p-lead font-bold text-p-navy">Sessions</h3>
              {s.sessions.map((x) => (
                <TimelineRow key={x.id} time={time12(x.start)} title={x.name} detail={`To ${time12(x.end)} · ${x.venue}`} soft="teal" />
              ))}
            </section>
          )}
          <div className="grid grid-cols-2 gap-3">
            {s.online && (
              <Secondary onClick={calendar} data-service-calendar>
                <CalendarPlus className="h-5 w-5" aria-hidden="true" />
                Calendar
              </Secondary>
            )}
            <Secondary className={s.online ? '' : 'col-span-2'} onClick={() => void share()} data-service-share>
              <Share2 className="h-5 w-5" aria-hidden="true" />
              Share
            </Secondary>
          </div>
          {note && <Note>{note}</Note>}
          <div className="h-5" aria-hidden="true" />
        </div>
        {/* The one main action, kept in reach at the bottom of the screen. */}
        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-p-line bg-p-card px-4 py-3 p-sm:-mx-5 p-sm:px-5">
          <div className="mx-auto max-w-xl">
            {s.online ? (
              <Primary onClick={() => (/^https?:\/\//.test(s.online!) ? window.open(s.online, '_blank', 'noopener') : setNote(`Join online: ${s.online}`))} data-service-join>
                <Video className="h-5 w-5" aria-hidden="true" />
                Join online
              </Primary>
            ) : (
              <Primary onClick={calendar} data-service-calendar>
                <CalendarPlus className="h-5 w-5" aria-hidden="true" />
                Add to calendar
              </Primary>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
