import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EventActions } from '../components/services/eventsUi';
import { ArrowDownUp, Bookmark, CalendarDays, ChevronLeft, ChevronRight, Link2, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { PhaseChip } from '../components/finance/financeUi';
import {
  ApprovalPill,
  AssignDutyModal,
  EventPreview,
  EventStatusPill,
  NewServiceDrawer,
  ReviewModal,
  ServicePreview,
  ServicesHeroCard,
  ServicesToast,
  SessionChips,
  heroGhostButtonClass,
  heroPrimaryButtonClass,
  inScope,
  useDefaultScope,
  useServicesToast,
} from '../components/services/servicesUi';
import { useServices } from '../context/ServicesContext';
import {
  BRANCHES,
  ChurchEvent,
  SVC_TODAY,
  Scope,
  ServiceOccurrence,
  addDays,
  daysBetween,
  fmtDay,
  fmtTime,
  fromMin,
  rosterStats,
  toMin,
  typeById,
  weekStart,
  weekday,
} from '../data/servicesData';

type View = 'month' | 'week' | 'day' | 'list' | 'almanac';
type Category = 'all' | 'worship' | 'small' | 'events';
const VIEWS: { id: View; label: string }[] = [
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
  { id: 'day', label: 'Day' },
  { id: 'list', label: 'List' },
  { id: 'almanac', label: 'Almanac' },
];
const CATEGORY_LABEL: Record<Category, string> = { all: 'All', worship: 'Worship', small: 'Small groups', events: 'Events' };
const STATUSES = ['Draft', 'In review', 'Returned', 'Approved', 'Not needed'] as const;
const SAVED_KEY = 'gf-services-calendar-view';
/** Weekly types are left off the almanac so the year stays readable. */
const isWeekly = (typeId: string) => typeById(typeId).recurrence.kind === 'weekly';

const DAY_START = 4 * 60;
const DAY_END = 24 * 60;
const PX_PER_MIN = 46 / 60;

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;
const addMonths = (iso: string, n: number) => {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7)) - 1 + n;
  return `${y + Math.floor(m / 12)}-${String((((m % 12) + 12) % 12) + 1).padStart(2, '0')}-01`;
};
/** The almanac plans next year once December arrives. */
const almanacAnchor = (iso: string) => (iso.slice(5, 7) === '12' ? `${Number(iso.slice(0, 4)) + 1}-01-01` : iso);
const monthEnd = (iso: string) => addDays(addMonths(iso, 1), -1);
const overlaps = (e: ChurchEvent, from: string, to: string) => e.start <= to && e.end >= from;

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null') as { scope: Scope | 'all'; category: Category; typeId: string; status: string } | null;
  } catch {
    return null;
  }
}

/** A tile in Month/Week view: one service, or the same service across several branches. */
interface Block {
  key: string;
  items: ServiceOccurrence[];
  lead: ServiceOccurrence;
}
function groupBlocks(list: ServiceOccurrence[], merge: boolean): Block[] {
  if (!merge) return list.map((s) => ({ key: s.id, items: [s], lead: s }));
  const map = new Map<string, ServiceOccurrence[]>();
  list.forEach((s) => {
    const k = `${s.typeId}|${s.date}|${s.start}`;
    map.set(k, [...(map.get(k) ?? []), s]);
  });
  return [...map.entries()].map(([key, items]) => ({ key, items, lead: items.find((s) => s.branch === 'Ahodwo (Main)') ?? items[0] }));
}

/** Side-by-side lanes for overlapping blocks in a time grid. */
function layoutLanes(blocks: Block[]) {
  const sorted = [...blocks].sort((a, b) => a.lead.start.localeCompare(b.lead.start));
  const out: { b: Block; lane: number; lanes: number }[] = [];
  let cluster: { b: Block; lane: number; lanes: number }[] = [];
  let clusterEnd = -1;
  const endOf = (b: Block) => (b.lead.endDate !== b.lead.date ? DAY_END : toMin(b.lead.end));
  const flush = () => {
    const n = Math.max(0, ...cluster.map((c) => c.lane)) + 1;
    cluster.forEach((c) => out.push({ ...c, lanes: n }));
    cluster = [];
  };
  sorted.forEach((b) => {
    const start = toMin(b.lead.start);
    if (start >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => endOf(c.b) > start).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ b, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, endOf(b));
  });
  if (cluster.length) flush();
  return out;
}

export default function ServicesCalendarPage() {
  const [params, setParams] = useSearchParams();
  const { instances, events, plans, types } = useServices();
  const defaultScope = useDefaultScope();
  const saved = useMemo(readSaved, []);
  const [toast, showToast] = useServicesToast();

  const view = (VIEWS.some((v) => v.id === params.get('view')) ? params.get('view') : typeof window !== 'undefined' && window.innerWidth < 640 ? 'list' : 'month') as View;
  const [cursor, setCursor] = useState(() => (params.get('view') === 'almanac' ? almanacAnchor(params.get('date') ?? SVC_TODAY) : params.get('date') ?? SVC_TODAY));
  const [scope, setScope] = useState<Scope | 'all'>(saved?.scope ?? defaultScope);
  const [category, setCategory] = useState<Category>(saved?.category ?? 'all');
  const [typeId, setTypeId] = useState(saved?.typeId ?? 'all');
  const [status, setStatus] = useState(saved?.status ?? 'all');
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [sortDesc, setSortDesc] = useState(false);

  const [preview, setPreview] = useState<string | null>(null);
  const [eventPreview, setEventPreview] = useState<ChurchEvent | null>(null);
  const [review, setReview] = useState<{ id: string; title: string } | null>(null);
  const [assign, setAssign] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ date?: string; start?: string } | null>(null);

  const setView = (v: View) => {
    const next = new URLSearchParams(params);
    next.set('view', v);
    setParams(next, { replace: true });
    if (v === 'almanac') setCursor(almanacAnchor(cursor));
  };
  const openDay = (iso: string) => {
    setCursor(iso);
    const next = new URLSearchParams(params);
    next.set('view', 'day');
    setParams(next, { replace: true });
  };

  // Visible range per view.
  const range = useMemo(() => {
    if (view === 'month') {
      const from = weekStart(monthStart(cursor));
      return { from, to: addDays(from, 41) };
    }
    if (view === 'week') return { from: weekStart(cursor), to: addDays(weekStart(cursor), 6) };
    if (view === 'day') return { from: cursor, to: cursor };
    if (view === 'list') return { from: monthStart(cursor), to: monthEnd(cursor) };
    return { from: `${cursor.slice(0, 4)}-01-01`, to: `${cursor.slice(0, 4)}-12-31` };
  }, [view, cursor]);

  const q = query.trim().toLowerCase();
  const baseServices = instances.filter(
    (s) =>
      inScope(scope, s.branch) &&
      (typeId === 'all' || s.typeId === typeId) &&
      (status === 'all' || s.approval.status === status) &&
      (!q || s.name.toLowerCase().includes(q) || s.branch.toLowerCase().includes(q)) &&
      s.date >= range.from &&
      s.date <= range.to,
  );
  const baseEvents = events.filter((e) => inScope(scope, e.scope) && typeId === 'all' && status === 'all' && (!q || e.name.toLowerCase().includes(q)) && overlaps(e, range.from, range.to));
  const counts: Record<Category, number> = {
    all: baseServices.length + baseEvents.length,
    worship: baseServices.filter((s) => typeById(s.typeId).category === 'Worship service').length,
    small: baseServices.filter((s) => typeById(s.typeId).category === 'Small group meeting').length,
    events: baseEvents.length,
  };
  const services = category === 'events' ? [] : baseServices.filter((s) => category === 'all' || (category === 'worship') === (typeById(s.typeId).category === 'Worship service'));
  const shownEvents = category === 'all' || category === 'events' ? baseEvents : [];
  const merge = scope === 'all' && view !== 'day';
  const filtersOn = scope !== defaultScope || typeId !== 'all' || status !== 'all';

  const step = (dir: number) => {
    if (view === 'month' || view === 'list') setCursor(addMonths(cursor, dir));
    else if (view === 'week') setCursor(addDays(cursor, 7 * dir));
    else if (view === 'day') setCursor(addDays(cursor, dir));
    else setCursor(`${Number(cursor.slice(0, 4)) + dir}-01-01`);
  };
  const title =
    view === 'month' || view === 'list'
      ? fmtDay(cursor, { month: 'long', year: 'numeric' })
      : view === 'week'
        ? `${fmtDay(range.from, { day: 'numeric', month: 'short' })} to ${fmtDay(range.to, { day: 'numeric', month: 'short', year: 'numeric' })}`
        : view === 'day'
          ? fmtDay(cursor, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
          : cursor.slice(0, 4);

  const saveView = () => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify({ scope, category, typeId, status }));
      showToast('View saved. It opens like this next time.');
    } catch {
      showToast('Could not save the view on this device');
    }
  };

  const clickBlock = (b: Block) => (b.items.length > 1 ? openDay(b.lead.date) : setPreview(b.lead.id));
  const previewService = preview ? instances.find((s) => s.id === preview) ?? null : null;
  const assignService = assign ? instances.find((s) => s.id === assign) ?? null : null;
  const almanacPlan = plans.find((p) => p.id === `plan-almanac-${cursor.slice(0, 4)}`);
  const selectClass = 'h-11 min-w-0 rounded-[14px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Calendar"
        chip={`${counts.all} items`}
        subtitle={`${scope === 'all' ? 'All 9 locations' : scope} · coloured by service type`}
        tooltip="Click an empty slot to create a service. Click an item for a quick preview."
        actions={
          <>
            <button type="button" disabled className={heroGhostButtonClass} title="Subscribe in Google or Apple Calendar">
              <Link2 className="h-4 w-4" />
              iCal
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold">Phase 2</span>
            </button>
            <button type="button" onClick={() => setCreating({ date: view === 'day' ? cursor : undefined })} className={heroPrimaryButtonClass}>
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              New service
            </button>
          </>
        }
      />

      {/* Category chips */}
      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Category">
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => {
          const on = category === c;
          return (
            <button key={c} type="button" role="tab" aria-selected={on} onClick={() => setCategory(c)} className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition-colors ${on ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2] hover:ring-[#C3CCD9]'}`}>
              {CATEGORY_LABEL[c]}
              <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${on ? 'bg-white/20' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{counts[c]}</span>
            </button>
          );
        })}
      </div>

      {/* Search, filters, save, sort, view toggle */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] lg:flex-row lg:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search the calendar</span>
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search services, events, branches" className="h-11 w-full rounded-full bg-[#F2F4F8] pr-4 pl-11 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-bold ${filtersOn ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white' : 'border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]'}`}>
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </button>
            <button type="button" onClick={saveView} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
              <Bookmark className="h-4 w-4" />
              Save view
            </button>
            {view === 'list' && (
              <button type="button" onClick={() => setSortDesc((v) => !v)} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
                <ArrowDownUp className="h-4 w-4" />
                {sortDesc ? 'Latest first' : 'Earliest first'}
              </button>
            )}
            <div className="gf-no-scrollbar flex max-w-full overflow-x-auto rounded-full bg-[#F2F4F8] p-1" role="group" aria-label="Calendar view">
              {VIEWS.map((v) => (
                <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)} className={`h-9 shrink-0 rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${view === v.id ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B] hover:text-[#1B2A4E]'}`}>
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {showFilters && (
          <div className="grid gap-3 rounded-[16px] border border-[#DDE0E6] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-[12px] font-bold text-[#5C636B]">
              Branch
              <select value={scope} onChange={(e) => setScope(e.target.value as Scope | 'all')} className={selectClass}>
                <option value="all">Church wide (all 9)</option>
                {BRANCHES.map((b) => <option key={b}>{b}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-bold text-[#5C636B]">
              Type
              <select value={typeId} onChange={(e) => setTypeId(e.target.value)} className={selectClass}>
                <option value="all">All types</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-bold text-[#5C636B]">
              Approval
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
                <option value="all">Any status</option>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <div className="flex items-end">
              <button type="button" onClick={() => { setScope(defaultScope); setTypeId('all'); setStatus('all'); }} className="h-11 rounded-full px-4 text-[13px] font-bold text-[#2B4373] hover:underline">Clear filters</button>
            </div>
          </div>
        )}
      </div>

      <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-4 sm:p-6" aria-label="Calendar">
        <div className="-mx-4 mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F6] px-4 pb-4 sm:-mx-6 sm:px-6">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => step(-1)} aria-label="Previous" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE0E6] hover:bg-[#F7F8FB]"><ChevronLeft className="h-4 w-4" /></button>
            <button type="button" onClick={() => step(1)} aria-label="Next" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE0E6] hover:bg-[#F7F8FB]"><ChevronRight className="h-4 w-4" /></button>
            <h3 className="ml-1 text-[18px] font-bold text-[#1B2A4E]">{title}</h3>
          </div>
          <div className="flex items-center gap-2">
            {view === 'almanac' && almanacPlan && <ApprovalPill approval={almanacPlan.approval} steps={almanacPlan.steps} />}
            <button type="button" onClick={() => setCursor(view === 'almanac' ? almanacAnchor(SVC_TODAY) : SVC_TODAY)} className="h-10 rounded-full border border-[#DDE0E6] px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">Today</button>
          </div>
        </div>

        {view === 'month' && <MonthView from={range.from} month={cursor.slice(0, 7)} blocks={groupBlocks(services, merge)} events={shownEvents} onBlock={clickBlock} onEvent={setEventPreview} onDay={(d) => setCreating({ date: d })} onMore={openDay} />}
        {(view === 'week' || view === 'day') && (
          <TimeGrid days={view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(range.from, i)) : [cursor]} blocks={groupBlocks(services, merge)} events={shownEvents} onBlock={clickBlock} onEvent={setEventPreview} onSlot={(date, start) => setCreating({ date, start })} onDayTitle={openDay} />
        )}
        {view === 'list' && <ListView services={services} events={shownEvents} desc={sortDesc} onService={(s) => setPreview(s.id)} onEvent={setEventPreview} />}
        {view === 'almanac' && <AlmanacView year={cursor.slice(0, 4)} services={services.filter((s) => !isWeekly(s.typeId))} events={shownEvents} onDay={openDay} onEvent={setEventPreview} />}

        <Legend services={services} />
      </section>

      <ServicePreview service={previewService} onClose={() => setPreview(null)} onReview={(s) => setReview({ id: s.id, title: `${s.name} · ${fmtDay(s.date)}` })} onAssign={(s) => setAssign(s.id)} />
      <EventPreview event={eventPreview} onClose={() => setEventPreview(null)} footer={eventPreview && <EventActions e={eventPreview} />} />
      <ReviewModal target={review ? { kind: 'service', id: review.id } : null} title={review?.title ?? ''} onClose={() => setReview(null)} onDone={showToast} />
      <AssignDutyModal service={assignService} onClose={() => setAssign(null)} onDone={showToast} />
      <NewServiceDrawer open={!!creating} preset={{ ...creating, branch: scope === 'all' ? undefined : scope }} onClose={() => setCreating(null)} onCreated={(s) => { showToast(`${s.name} created as a draft for ${fmtDay(s.date)}`); setPreview(s.id); }} />
      <ServicesToast message={toast} />
    </div>
  );
}

/* ---------------- month ---------------- */

function ServiceChip({ b, onClick, compact = false }: { b: Block; onClick: () => void; compact?: boolean }) {
  const t = typeById(b.lead.typeId);
  const returned = b.items.some((s) => s.approval.status === 'Returned');
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      title={`${b.lead.name} · ${fmtTime(b.lead.start)}${b.items.length > 1 ? ` · ${b.items.length} branches` : ` · ${b.lead.branch}`}`}
      className="pointer-events-auto flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11px] font-semibold text-[#1B2A4E] hover:brightness-95"
      style={{ backgroundColor: `${t.color}1A` }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: t.color }} />
      {!compact && <span className="shrink-0 tabular-nums text-[#5C636B]">{fmtTime(b.lead.start).replace(':00', '').replace(' ', '').toLowerCase()}</span>}
      <span className="truncate">{b.lead.name}</span>
      {b.items.length > 1 && <span className="shrink-0 rounded bg-white/70 px-1 text-[10px] tabular-nums">×{b.items.length}</span>}
      {returned && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5534B]" aria-label="Returned" />}
    </button>
  );
}

function eventSegments(events: ChurchEvent[], from: string, to: string) {
  // One bar per event per week row, stacked into lanes.
  const segs = events
    .filter((e) => overlaps(e, from, to))
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((e) => {
      const s = e.start < from ? from : e.start;
      const en = e.end > to ? to : e.end;
      return { e, col: daysBetween(from, s), span: daysBetween(s, en) + 1, cont: e.start < from };
    });
  const lanes: number[] = [];
  return segs.map((sg) => {
    let lane = lanes.findIndex((end) => end < sg.col);
    if (lane === -1) lane = lanes.length;
    lanes[lane] = sg.col + sg.span - 1;
    return { ...sg, lane };
  });
}

function MonthView({ from, month, blocks, events, onBlock, onEvent, onDay, onMore }: { from: string; month: string; blocks: Block[]; events: ChurchEvent[]; onBlock: (b: Block) => void; onEvent: (e: ChurchEvent) => void; onDay: (iso: string) => void; onMore: (iso: string) => void }) {
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(from, i * 7));
  const MAX = 3;
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="min-w-[700px]">
        <div className="grid grid-cols-7 pb-2 text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="px-2">{d}</span>)}
        </div>
        <div className="overflow-hidden rounded-[12px] border border-[#DDE0E6]">
          {weeks.map((w) => {
            const days = Array.from({ length: 7 }, (_, i) => addDays(w, i));
            const segs = eventSegments(events, w, days[6]);
            const laneCount = segs.length ? Math.max(...segs.map((s) => s.lane)) + 1 : 0;
            return (
              <div key={w} className="relative border-b border-[#EEF1F6] last:border-b-0">
                {/* Clickable day cells sit underneath; empty space creates a service. */}
                <div className="absolute inset-0 grid grid-cols-7">
                  {days.map((d) => (
                    <button key={d} type="button" onClick={() => onDay(d)} aria-label={`New service on ${fmtDay(d)}`} className={`border-l border-[#EEF1F6] first:border-l-0 hover:bg-[#F7F8FB] ${d.slice(0, 7) !== month ? 'bg-[#FAFBFC]' : ''}`} />
                  ))}
                </div>
                <div className="pointer-events-none relative min-h-[118px] pb-2">
                  <div className="grid grid-cols-7">
                    {days.map((d) => (
                      <span key={d} className={`px-2 pt-1.5 text-[12px] font-bold tabular-nums ${d === SVC_TODAY ? '' : d.slice(0, 7) !== month ? 'text-[#B5BAC1]' : 'text-[#363F48]'}`}>
                        <span className={d === SVC_TODAY ? 'inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E]' : ''}>{Number(d.slice(8))}</span>
                      </span>
                    ))}
                  </div>
                  {laneCount > 0 && (
                    <div className="mt-1 grid grid-cols-7 gap-y-1 px-1" style={{ gridTemplateRows: `repeat(${laneCount}, 20px)` }}>
                      {segs.map((sg) => (
                        <button
                          key={sg.e.id}
                          type="button"
                          onClick={() => onEvent(sg.e)}
                          className="pointer-events-auto mx-0.5 truncate rounded-md px-2 text-left text-[11px] font-bold leading-5 text-white hover:brightness-110"
                          style={{ gridColumn: `${sg.col + 1} / span ${sg.span}`, gridRow: sg.lane + 1, backgroundColor: sg.e.color }}
                        >
                          {sg.cont ? '… ' : ''}{sg.e.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-1 grid grid-cols-7">
                    {days.map((d) => {
                      const list = blocks.filter((b) => b.lead.date === d).sort((a, b) => a.lead.start.localeCompare(b.lead.start));
                      return (
                        <div key={d} className="min-w-0 space-y-0.5 px-1">
                          {list.slice(0, MAX).map((b) => <ServiceChip key={b.key} b={b} onClick={() => onBlock(b)} />)}
                          {list.length > MAX && (
                            <button type="button" onClick={() => onMore(d)} className="pointer-events-auto px-1.5 text-[11px] font-bold text-[#2B4373] hover:underline">+{list.length - MAX} more</button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- week and day ---------------- */

function TimeGrid({ days, blocks, events, onBlock, onEvent, onSlot, onDayTitle }: { days: string[]; blocks: Block[]; events: ChurchEvent[]; onBlock: (b: Block) => void; onEvent: (e: ChurchEvent) => void; onSlot: (date: string, start: string) => void; onDayTitle: (iso: string) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Open at the earliest item in view (GEM prayer starts 4:30 AM), else 7 AM.
    const shown = blocks.filter((b) => days.includes(b.lead.date)).map((b) => toMin(b.lead.start));
    const first = shown.length ? Math.max(DAY_START, Math.min(...shown) - 30) : 7 * 60;
    if (scroller.current) scroller.current.scrollTop = (first - DAY_START) * PX_PER_MIN;
  }, [days[0], days.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const single = days.length === 1;
  const segs = eventSegments(events, days[0], days[days.length - 1]);
  const laneCount = segs.length ? Math.max(...segs.map((s) => s.lane)) + 1 : 0;
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START + i * 60);
  const height = (DAY_END - DAY_START) * PX_PER_MIN;
  const cols = { gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className={single ? 'min-w-[320px]' : 'min-w-[760px]'}>
        <div className="grid border-b border-[#DDE0E6] pb-2" style={cols}>
          <span />
          {days.map((d) => (
            <button key={d} type="button" onClick={() => onDayTitle(d)} disabled={single} className="flex flex-col items-center gap-0.5 rounded-lg py-1 hover:bg-[#F7F8FB] disabled:hover:bg-transparent">
              <span className="text-[11px] font-bold uppercase text-[#8A919A]">{fmtDay(d, { weekday: 'short' })}</span>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[15px] font-extrabold tabular-nums ${d === SVC_TODAY ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'text-[#1B2A4E]'}`}>{Number(d.slice(8))}</span>
            </button>
          ))}
        </div>
        {laneCount > 0 && (
          <div className="grid gap-y-1 border-b border-[#DDE0E6] py-1.5" style={{ ...cols, gridTemplateRows: `repeat(${laneCount}, 22px)` }}>
            <span className="row-span-full self-center text-[10.5px] font-bold uppercase text-[#8A919A]">Events</span>
            {segs.map((sg) => (
              <button key={sg.e.id} type="button" onClick={() => onEvent(sg.e)} className="mx-0.5 truncate rounded-md px-2 text-left text-[11.5px] font-bold leading-[22px] text-white hover:brightness-110" style={{ gridColumn: `${sg.col + 2} / span ${sg.span}`, gridRow: sg.lane + 1, backgroundColor: sg.e.color }}>
                {sg.e.name}
              </button>
            ))}
          </div>
        )}
        <div ref={scroller} className="max-h-[620px] overflow-y-auto">
          <div className="relative grid" style={{ ...cols, height }}>
            <div className="relative">
              {hours.map((h) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-[10.5px] font-semibold tabular-nums text-[#8A919A]" style={{ top: (h - DAY_START) * PX_PER_MIN }}>
                  {h === DAY_START ? '' : fmtTime(fromMin(h)).replace(':00', '')}
                </span>
              ))}
            </div>
            {days.map((d) => {
              const placed = layoutLanes(blocks.filter((b) => b.lead.date === d));
              return (
                <div
                  key={d}
                  role="button"
                  tabIndex={-1}
                  aria-label={`New service on ${fmtDay(d)}`}
                  onClick={(e) => {
                    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                    const min = Math.min(DAY_END - 30, DAY_START + Math.floor(y / PX_PER_MIN / 30) * 30);
                    onSlot(d, fromMin(min));
                  }}
                  className={`relative cursor-cell border-l border-[#EEF1F6] ${d === SVC_TODAY ? 'bg-[#A6CE39]/5' : ''}`}
                >
                  {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-[#F1F3F6]" style={{ top: (h - DAY_START) * PX_PER_MIN }} />)}
                  {placed.map(({ b, lane, lanes }) => <TimeBlock key={b.key} b={b} lane={lane} lanes={lanes} detailed={single} onClick={() => onBlock(b)} />)}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function TimeBlock({ b, lane, lanes, detailed, onClick }: { b: Block; lane: number; lanes: number; detailed: boolean; onClick: () => void }) {
  const s = b.lead;
  const t = typeById(s.typeId);
  const start = Math.max(DAY_START, toMin(s.start));
  const end = s.endDate !== s.date ? DAY_END : toMin(s.end);
  const top = (start - DAY_START) * PX_PER_MIN;
  const height = Math.max(22, (end - start) * PX_PER_MIN);
  const nested = s.sessions.length > 1;
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="absolute overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-left shadow-sm transition-shadow hover:shadow-md"
      style={{ top, height, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`, backgroundColor: `color-mix(in srgb, ${t.color} 12%, white)`, borderColor: t.color }}
      title={`${s.name} · ${fmtTime(s.start)} to ${fmtTime(s.end)}${b.items.length > 1 ? ` · ${b.items.length} branches` : ` · ${s.branch}`}`}
    >
      {nested ? (
        s.sessions.map((x) => {
          const xs = toMin(x.start);
          return (
            <span
              key={x.id}
              className="absolute inset-x-1 overflow-hidden rounded-md px-1.5 py-0.5"
              style={{ top: (xs - start) * PX_PER_MIN + 2, height: Math.max(16, (toMin(x.end) - xs) * PX_PER_MIN - 3), backgroundColor: x.type === 'Main service' ? `color-mix(in srgb, ${t.color} 22%, white)` : 'rgba(255,255,255,0.75)' }}
            >
              <span className="block truncate text-[11px] font-bold leading-tight text-[#1B2A4E]">{x.type === 'Main service' ? s.name : x.name}</span>
              <span className="block truncate text-[10px] leading-tight text-[#5C636B]">
                {fmtTime(x.start)}
                {x.type === 'Main service' && b.items.length > 1 ? ` · ${b.items.length} branches` : ''}
                {detailed && x.classes ? ` · ${x.classes.length} classes` : ''}
                {detailed && x.type === 'Main service' && b.items.length === 1 ? ` · ${s.branch}` : ''}
              </span>
            </span>
          );
        })
      ) : (
        <>
          <span className="block truncate text-[11px] font-bold leading-tight text-[#1B2A4E]">{s.name}</span>
          <span className="block truncate text-[10px] leading-tight text-[#5C636B]">{fmtTime(s.start)}{b.items.length > 1 ? ` · ${b.items.length} branches` : detailed ? ` · ${s.branch}` : ''}</span>
        </>
      )}
    </button>
  );
}

/* ---------------- list ---------------- */

function ListView({ services, events, desc, onService, onEvent }: { services: ServiceOccurrence[]; events: ChurchEvent[]; desc: boolean; onService: (s: ServiceOccurrence) => void; onEvent: (e: ChurchEvent) => void }) {
  const dates = [...new Set([...services.map((s) => s.date), ...events.map((e) => e.start)])].sort();
  if (desc) dates.reverse();
  if (dates.length === 0)
    return (
      <div className="flex flex-col items-center gap-2 py-14 text-center">
        <CalendarDays className="h-9 w-9 text-[#C3CCD9]" />
        <p className="text-[14px] font-bold text-[#1B2A4E]">Nothing scheduled</p>
        <p className="text-[12.5px] text-[#5C636B]">Try another month or clear the filters.</p>
      </div>
    );
  return (
    <div className="space-y-6">
      {dates.map((d) => (
        <div key={d}>
          <h4 className={`mb-1 text-[13px] font-bold ${d === SVC_TODAY ? 'text-[#4A6114]' : 'text-[#1B2A4E]'}`}>{fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}{d === SVC_TODAY ? ' · Today' : ''}</h4>
          <ul className="divide-y divide-[#EEF1F6] rounded-[12px] border border-[#DDE0E6]">
            {events.filter((e) => e.start === d).map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => onEvent(e)} className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left hover:bg-[#F7F8FB]">
                  <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: e.color }} />
                  <span className="w-20 shrink-0 text-[12.5px] tabular-nums text-[#5C636B]">{fmtTime(e.startTime)}</span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-[#1B2A4E]">{e.name}<span className="ml-2 font-semibold text-[#5C636B]">{daysBetween(e.start, e.end) + 1} days · {e.venue}</span></span>
                  <EventStatusPill status={e.status} />
                </button>
              </li>
            ))}
            {services.filter((s) => s.date === d).map((s) => {
              const t = typeById(s.typeId);
              const st = rosterStats(s);
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => onService(s)} className="flex min-h-[56px] w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-left hover:bg-[#F7F8FB] sm:flex-nowrap">
                    <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: t.color }} />
                    <span className="w-20 shrink-0 text-[12.5px] tabular-nums text-[#5C636B]">{fmtTime(s.start)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{s.name}</span>
                      <span className="flex flex-wrap items-center gap-2 text-[12px] text-[#5C636B]">{s.branch}<SessionChips s={s} /></span>
                    </span>
                    {s.roster.length > 0 && <span className="hidden text-[12px] font-semibold tabular-nums text-[#5C636B] md:inline">Roster {st.pct}%</span>}
                    <ApprovalPill approval={s.approval} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ---------------- almanac ---------------- */

function AlmanacView({ year, services, events, onDay, onEvent }: { year: string; services: ServiceOccurrence[]; events: ChurchEvent[]; onDay: (iso: string) => void; onEvent: (e: ChurchEvent) => void }) {
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`);
  return (
    <div>
      <p className="mb-4 text-[12.5px] text-[#5C636B]">Monthly and special services plus events. Weekly services are left out to keep the year readable. Click a day to open it.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {months.map((m) => {
          const end = monthEnd(m);
          const lead = (weekday(m) + 6) % 7;
          const days = Array.from({ length: Number(end.slice(8)) }, (_, i) => addDays(m, i));
          const inMonth = services.filter((s) => s.date >= m && s.date <= end);
          const evs = events.filter((e) => overlaps(e, m, end));
          // One line per type: first date and how many in the month.
          const byType = new Map<string, ServiceOccurrence[]>();
          inMonth.forEach((s) => byType.set(s.typeId, [...(byType.get(s.typeId) ?? []), s]));
          return (
            <div key={m} className="rounded-[14px] border border-[#DDE0E6] p-3.5">
              <p className="mb-2 text-[14px] font-bold text-[#1B2A4E]">{fmtDay(m, { month: 'long' })}</p>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} className="text-[9.5px] font-bold text-[#B5BAC1]">{x}</span>)}
                {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
                {days.map((d) => {
                  const ev = evs.find((e) => d >= e.start && d <= e.end);
                  const dots = [...new Set(inMonth.filter((s) => s.date === d).map((s) => typeById(s.typeId).color))].slice(0, 3);
                  return (
                    <button key={d} type="button" onClick={() => onDay(d)} title={ev?.name} aria-label={fmtDay(d)} className={`flex h-7 flex-col items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ${ev ? 'text-white' : d === SVC_TODAY ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'text-[#363F48] hover:bg-[#F2F4F8]'}`} style={ev ? { backgroundColor: ev.color } : undefined}>
                      {Number(d.slice(8))}
                      <span className="flex h-1 gap-0.5">{dots.map((c) => <span key={c} className="h-1 w-1 rounded-full" style={{ backgroundColor: ev ? 'white' : c }} />)}</span>
                    </button>
                  );
                })}
              </div>
              <ul className="mt-3 space-y-1 border-t border-[#EEF1F6] pt-2.5">
                {evs.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => onEvent(e)} className="flex w-full items-center gap-1.5 text-left text-[11.5px] font-bold text-[#1B2A4E] hover:underline">
                      <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: e.color }} />
                      <span className="truncate">{e.name}</span>
                      <span className="ml-auto shrink-0 font-semibold tabular-nums text-[#8A919A]">{Number(e.start.slice(8))}{e.end !== e.start ? `–${Number(e.end.slice(8))}` : ''}</span>
                    </button>
                  </li>
                ))}
                {[...byType.entries()].map(([id, list]) => (
                  <li key={id} className="flex items-center gap-1.5 text-[11.5px] text-[#363F48]">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: typeById(id).color }} />
                    <span className="truncate">{typeById(id).name}</span>
                    <span className="ml-auto shrink-0 tabular-nums text-[#8A919A]">{[...new Set(list.map((s) => Number(s.date.slice(8))))].join(', ')}</span>
                  </li>
                ))}
                {evs.length === 0 && byType.size === 0 && <li className="text-[11.5px] text-[#8A919A]">Nothing planned</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- legend ---------------- */

function Legend({ services }: { services: ServiceOccurrence[] }) {
  const ids = [...new Set(services.map((s) => s.typeId))];
  if (!ids.length) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EEF1F6] pt-4">
      {ids.map((id) => (
        <span key={id} className="flex items-center gap-1.5 text-[12px] font-semibold text-[#5C636B]">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: typeById(id).color }} />
          {typeById(id).name}
        </span>
      ))}
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#5C636B]"><span className="h-1.5 w-1.5 rounded-full bg-[#E5534B]" />Returned</span>
      <span className="ml-auto flex items-center gap-1.5 text-[12px] font-semibold text-[#8A919A]">Export to iCal <PhaseChip phase={2} /></span>
    </div>
  );
}
