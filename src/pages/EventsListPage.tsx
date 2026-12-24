import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownUp, Bookmark, CalendarRange, LayoutGrid, List, PartyPopper, Plus, Search, Ticket, Users } from 'lucide-react';
import { EventPreview, EventStatusPill, RegistrationBar, ServicesHeroCard, ServicesToast, heroPrimaryButtonClass, useServicesToast } from '../components/services/servicesUi';
import { EVENT_TYPES, EventActions, EventApprovalNote, EventCard, EventTypePill, FeeChip, eventDates } from '../components/services/eventsUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { EVENT_ROLES, useServices } from '../context/ServicesContext';
import { ChurchEvent, EventType, SVC_TODAY, eventSetup } from '../data/servicesData';

type Tab = 'upcoming' | 'open' | 'ongoing' | 'past' | 'drafts';
type Sort = 'date' | 'name' | 'registrations';
const TAB_LABEL: Record<Tab, string> = { upcoming: 'Upcoming', open: 'Registration open', ongoing: 'Ongoing', past: 'Past', drafts: 'Drafts' };
const SAVED_KEY = 'gf-events-view';
const inTab = (e: ChurchEvent, t: Tab) =>
  t === 'drafts' ? e.status === 'Draft'
  : e.status === 'Draft' ? false
  : t === 'open' ? e.status === 'Registration open'
  : t === 'ongoing' ? e.start <= SVC_TODAY && e.end >= SVC_TODAY
  : t === 'past' ? e.end < SVC_TODAY
  : e.start > SVC_TODAY;

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? '{}') as { layout?: 'cards' | 'table'; sort?: Sort; type?: EventType | 'all' };
  } catch {
    return {};
  }
}

export default function EventsListPage() {
  const navigate = useNavigate();
  const { roleId } = useAuthRole();
  const { events, plans } = useServices();
  const [toast, showToast] = useServicesToast();
  const saved = useMemo(readSaved, []);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [query, setQuery] = useState('');
  const [type, setType] = useState<EventType | 'all'>(saved.type ?? 'all');
  const [sort, setSort] = useState<Sort>(saved.sort ?? 'date');
  const [layout, setLayout] = useState<'cards' | 'table'>(saved.layout ?? 'cards');
  const [preview, setPreview] = useState<string | null>(null);
  const manages = EVENT_ROLES.includes(roleId);
  const tabs = (Object.keys(TAB_LABEL) as Tab[]).filter((t) => t !== 'drafts' || manages);

  const q = query.trim().toLowerCase();
  const filtered = events.filter((e) => (type === 'all' || e.type === type) && (!q || e.name.toLowerCase().includes(q) || e.venue.toLowerCase().includes(q) || e.coordinator.toLowerCase().includes(q)));
  const counts = Object.fromEntries(tabs.map((t) => [t, filtered.filter((e) => inTab(e, t)).length])) as Record<Tab, number>;
  const list = filtered
    .filter((e) => inTab(e, tab))
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'registrations' ? (b.registration?.registered ?? -1) - (a.registration?.registered ?? -1) : tab === 'past' ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));
  const live = events.filter((e) => e.status !== 'Draft' && e.end >= SVC_TODAY);
  const kpis = [
    { label: 'Upcoming events', value: live.length, icon: CalendarRange, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Registration open', value: events.filter((e) => e.status === 'Registration open').length, icon: Ticket, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Registered for upcoming', value: live.reduce((n, e) => n + (e.registration?.registered ?? 0), 0).toLocaleString(), icon: Users, tint: 'bg-[#E3EAF7] text-[#2B4373]' },
    { label: 'Drafts and approvals', value: events.filter((e) => e.status === 'Draft').length, icon: PartyPopper, tint: 'bg-[#FDF1E1] text-[#945B12]' },
  ];
  const saveView = () => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify({ layout, sort, type }));
      showToast('View saved');
    } catch {
      showToast('Could not save the view on this device');
    }
  };
  const current = preview ? events.find((e) => e.id === preview) ?? null : null;

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Events"
        chip={`${events.length} events`}
        subtitle="Camps, conventions, conferences and outreaches, each with its own programme and registration"
        tooltip="HQ (church wide) events need approval from the Head of Administration and General Overseer before they are published."
        overlapBelow
        actions={manages && (
          <button type="button" onClick={() => navigate('/services/events/new')} className={heroPrimaryButtonClass}>
            <Plus className="h-4 w-4" strokeWidth={2.6} />
            New event
          </button>
        )}
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}><k.icon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Event status">
        {tabs.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold ${tab === t ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2]'}`}>
            {TAB_LABEL[t]}
            <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${tab === t ? 'bg-white/20' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{counts[t]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] xl:flex-row xl:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search events</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, venue or coordinator" className="h-11 w-full rounded-full bg-[#F2F4F8] pr-4 pl-11 text-[13px] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as EventType | 'all')} className="h-11 rounded-[14px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">
            <option value="all">All types</option>
            {EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <label className="relative">
            <span className="sr-only">Sort</span>
            <ArrowDownUp className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5C636B]" />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-11 rounded-[14px] border border-[#DDE0E6] bg-white pr-3 pl-9 text-[13px] font-semibold text-[#1B2A4E]">
              <option value="date">By date</option>
              <option value="name">By name</option>
              <option value="registrations">Most registered</option>
            </select>
          </label>
          <button type="button" onClick={saveView} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><Bookmark className="h-4 w-4" />Save view</button>
          <div className="flex rounded-full bg-[#F2F4F8] p-1" role="group" aria-label="Layout">
            <button type="button" aria-pressed={layout === 'cards'} onClick={() => setLayout('cards')} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold ${layout === 'cards' ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}><LayoutGrid className="h-4 w-4" />Cards</button>
            <button type="button" aria-pressed={layout === 'table'} onClick={() => setLayout('table')} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold ${layout === 'table' ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}><List className="h-4 w-4" />Table</button>
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <section className="flex flex-col items-center gap-2 rounded-[16px] border border-[#DDE0E6] bg-white py-14 text-center">
          <PartyPopper className="h-9 w-9 text-[#C3CCD9]" />
          <p className="text-[14px] font-bold text-[#1B2A4E]">{q || type !== 'all' ? 'No events match' : `No ${TAB_LABEL[tab].toLowerCase()} events`}</p>
          {manages && tab !== 'past' && <button type="button" onClick={() => navigate('/services/events/new')} className="mt-2 h-10 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]">New event</button>}
        </section>
      ) : layout === 'cards' ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => <EventCard key={e.id} e={e} onView={() => setPreview(e.id)} />)}
        </div>
      ) : (
        <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead className="border-b border-[#EEF1F6] text-[11.5px] font-bold uppercase text-[#8A919A]">
                <tr><th className="py-3">Event</th><th>Dates</th><th>Type</th><th>Fee</th><th className="w-52">Registrations</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {list.map((e) => (
                  <tr key={e.id} className="h-14">
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="h-9 w-9 shrink-0 rounded-[10px]" style={{ backgroundColor: e.color }} />
                        <span className="min-w-0"><span className="block font-bold text-[#1B2A4E]">{e.name}</span><span className="block truncate text-[12px] text-[#5C636B]">{e.venue}</span></span>
                      </span>
                    </td>
                    <td className="text-[#363F48]">{eventDates(e)}</td>
                    <td><EventTypePill type={e.type} /></td>
                    <td><FeeChip e={e} /></td>
                    <td className="pr-6"><RegistrationBar e={e} /></td>
                    <td><EventStatusPill status={e.status} /></td>
                    <td className="text-right"><button type="button" onClick={() => setPreview(e.id)} aria-label={`View ${e.name}`} className="h-9 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E]">View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <EventPreview event={current} onClose={() => setPreview(null)} footer={current && <EventActions e={current} onPublished={showToast} />}>
        {current && (
          <>
            <EventApprovalNote e={current} />
            <EventSetupSummary e={current} hasPlan={plans.some((p) => p.refId === current.id)} />
          </>
        )}
      </EventPreview>
      <ServicesToast message={toast} />
    </div>
  );
}

function EventSetupSummary({ e, hasPlan }: { e: ChurchEvent; hasPlan: boolean }) {
  const x = eventSetup(e);
  const rows: [string, string][] = [
    ['Visibility', x.visibility],
    ['Programme', `${x.programme.length} sessions over ${new Set(x.programme.map((p) => p.day)).size} days`],
    ['Registration', x.reg.required ? `${x.reg.who}${x.reg.waitlist ? ' · waitlist' : ''}${x.reg.approval ? ' · needs approval' : ''}` : 'Not required'],
    ['Tickets', x.paid ? x.tickets.map((t) => `${t.name} GHS ${t.price}`).join(', ') : 'Free'],
    ['Form', `${x.form.length} fields`],
    ['Approval', e.scope === 'Church wide' ? (hasPlan ? 'HQ event, in the approval chain' : 'HQ event, needs approval to publish') : 'Branch event'],
  ];
  return (
    <dl className="divide-y divide-[#EEF1F6] rounded-[14px] border border-[#DDE0E6] text-[12.5px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-3 px-3 py-2">
          <dt className="w-24 shrink-0 font-bold text-[#5C636B]">{k}</dt>
          <dd className="min-w-0 text-[#1B2A4E]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
