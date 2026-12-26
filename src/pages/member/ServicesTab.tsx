import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, Clock, ExternalLink, MapPin, Share2, Video } from 'lucide-react';
import { useServices } from '../../context/ServicesContext';
import { fmtDay } from '../../data/servicesData';
import { PublicService, ServiceFilter, mapLink, memberServices, toPublic } from '../../member/services';
import { useMemberAccount } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { Note, Primary, Secondary, card } from '../../components/member/memberUi';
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
    <div className="space-y-4">
      <div role="tablist" aria-label="Services" className="grid grid-cols-2 gap-1 rounded-full border border-[#DDE0E6] bg-white p-1">
        {(
          [
            ['services', 'Services'],
            ['duties', 'My duties'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => navigate(`/mobile/member?tab=${id}`)} className={`min-h-[44px] rounded-full text-[16px] font-bold ${view === id ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E]'}`} data-services-view={id}>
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

  return (
    <>
      <div role="radiogroup" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} onClick={() => setFilter(f.id)} className={`min-h-[44px] rounded-full border px-4 text-[16px] font-bold ${filter === f.id ? 'border-[#2B4373] bg-[#E8ECF5] text-[#1B2A4E]' : 'border-[#DDE0E6] bg-white text-[#363F48]'}`} data-service-filter={f.id}>
            {f.label}
          </button>
        ))}
      </div>
      {!list.length && <p className={`${card} p-5 text-[16px] text-[#5C636B]`} data-empty>No services in the next four weeks.</p>}
      {Object.entries(byDate).map(([date, items]) => (
        <section key={date} aria-label={fmtDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}>
          <h2 className="mb-2 text-[16px] font-bold text-[#5C636B]">{fmtDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <ul className="space-y-2">
            {items.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => navigate(`/mobile/member?tab=service&id=${encodeURIComponent(s.id)}`)} className={`${card} flex min-h-[72px] w-full items-center gap-3 p-4 text-left`} data-service-row={s.id}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-bold text-[#1B2A4E]">{s.name}</span>
                    <span className="block text-[15px] text-[#5C636B]">{time12(s.start)} · {s.online && s.venue === 'Online' ? 'Online' : `${s.venue}, ${s.branch}`}</span>
                  </span>
                  {s.online && <Video className="h-5 w-5 shrink-0 text-[#2B4373]" aria-label="Online" />}
                </button>
              </li>
            ))}
          </ul>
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
  if (!raw) return <p className={`${card} p-5 text-[16px] text-[#5C636B]`} data-empty>This service is no longer listed.</p>;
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

  return (
    <div className="space-y-4" data-service-detail={s.id}>
      <section className={`${card} space-y-2 p-5`}>
        <h2 className="text-[22px] font-bold text-[#1B2A4E]">{s.name}</h2>
        <p className="flex items-center gap-2 text-[16px] text-[#363F48]"><Clock className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />{fmtDay(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · {time12(s.start)} to {time12(s.end)}</p>
        <p className="flex items-center gap-2 text-[16px] text-[#363F48]"><MapPin className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />{place}</p>
        {place !== 'Online' && (
          <a href={mapLink(s)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 text-[16px] font-bold text-[#2B4373] underline-offset-4 hover:underline" data-service-map>
            Open map <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </section>
      {s.sessions.length > 1 && (
        <section className={`${card} p-4`} aria-label="Sessions">
          <h3 className="text-[18px] font-bold text-[#1B2A4E]">Sessions</h3>
          <ul className="mt-2 divide-y divide-[#E3E7EE]" data-service-sessions>
            {s.sessions.map((x) => (
              <li key={x.id} className="py-2.5">
                <p className="text-[16px] font-bold text-[#1B2A4E]">{x.name}</p>
                <p className="text-[15px] text-[#5C636B]">{time12(x.start)} to {time12(x.end)} · {x.venue}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="space-y-2">
        {s.online && (
          <Primary onClick={() => (/^https?:\/\//.test(s.online!) ? window.open(s.online, '_blank', 'noopener') : setNote(`Join online: ${s.online}`))} data-service-join>
            <Video className="h-5 w-5" aria-hidden="true" />
            Join online
          </Primary>
        )}
        <Secondary onClick={() => calendarFile(s.name, s.date, s.start, s.end, place)} data-service-calendar>
          <CalendarPlus className="h-5 w-5" aria-hidden="true" />
          Add to calendar
        </Secondary>
        <Secondary onClick={() => void share()} data-service-share>
          <Share2 className="h-5 w-5" aria-hidden="true" />
          Share
        </Secondary>
      </div>
      {note && <Note>{note}</Note>}
    </div>
  );
}
