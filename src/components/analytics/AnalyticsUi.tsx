import { FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Bookmark, Clock, Minus, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Viewer } from '../../analytics/access';
import { AGE_OPTIONS, COMPARE_OPTIONS, DEFAULT_FILTERS, Filters, filtersToSearch, PERIOD_OPTIONS } from '../../analytics/filters';
import { Completeness, STATE_TEXT } from '../../analytics/rules';
import { MetricResult } from '../../analytics/service';
import { addDays, DATA_START, fmtStamp, NOW, TODAY } from '../../analytics/time';
import { SERVICE_TYPE_LABEL } from '../../analytics/types';
import { TAB_MAP } from '../../analytics/menu';
import { Accent, accentAt } from './palette';
import { scopeName } from '../../settings/branches';
import { btnGhost, controlBase, SCard } from '../settings/settingsUi';

/* ---------------- labels ---------------- */

export function UpdatedAt() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5C636B]">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      Updated at {fmtStamp(NOW)}
    </span>
  );
}

/** "Attendance recorded for 32 of 36 services." Below 80% it warns and says no conclusions are drawn. */
export function CompletenessLabel({ c }: { c: Completeness }) {
  if (!c.warn) return <span className="text-[12.5px] font-semibold text-[#5C636B]">{c.label}</span>;
  return (
    <span role="status" className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-[#FFF8EC] px-3 py-1 text-[12.5px] font-semibold text-[#6B4410] ring-1 ring-[#F0A23B]/50">
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      {c.label}. Under 80%: no conclusions are drawn from these figures.
    </span>
  );
}

/* ---------------- metric tile ---------------- */

const definitionsLink = (r: MetricResult, search: string) => `/analytics/${r.def.tab}/definitions${search}${search ? '&' : '?'}focus=${r.key}`;

export function MetricValue({ r }: { r: MetricResult }) {
  if (r.state === 'ok') return <>{r.display}</>;
  if (r.state === 'too-few') return <>{r.display}</>;
  return <span className="text-[#5C636B]">{STATE_TEXT[r.state]}</span>;
}

export function CompareLine({ r }: { r: MetricResult }) {
  const c = r.compare;
  if (!c) return null;
  if (c.state !== 'ok' || !c.change) return <p className="text-[12.5px] text-[#5C636B]">{c.state === 'no-data' ? 'Not enough history to compare' : `Compared with ${c.label}: ${c.display}`}</p>;
  const dir = c.change.abs > 0 ? 'up' : c.change.abs < 0 ? 'down' : 'same';
  const Icon = dir === 'up' ? ArrowUpRight : dir === 'down' ? ArrowDownRight : Minus;
  const good = dir === 'same' || r.def.good === 'neutral' ? null : (dir === 'up') === (r.def.good === 'up');
  return (
    <p className="flex flex-wrap items-center gap-1 text-[12.5px] text-[#5C636B]">
      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold ${good === null ? 'bg-[#ECEEF2] text-[#363F48]' : good ? 'bg-[#E6F4EA] text-[#2F7D4F]' : 'bg-[#FDECEA] text-[#A23B2C]'}`}>
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {dir === 'same' ? 'No change' : `${dir === 'up' ? 'Up' : 'Down'} ${c.changeDisplay.replace(/^[+−]/, '')}`}
      </span>
      <span>compared with {c.label}</span>
    </p>
  );
}

/** The headline number without its unit word or breakdown: "1,865 people" → "1,865", "94% (303 of 324)" → "94%". */
export function shortValue(r: MetricResult): string {
  if (r.state !== 'ok' && r.state !== 'too-few') return STATE_TEXT[r.state];
  const main = r.display.replace(/\s*\(.*\)\s*$/, '');
  return main.replace(/^([−+]?[\d.,]+%?)\s+(people|person|visits|stalled|services|attendances|members|visitors)$/, '$1');
}

/** Simple KPI card, as on the other modules: icon, number, label, one change chip. Opens the definition. */
export function MetricTile({ r, search, accent = accentAt(0) }: { r: MetricResult; search: string; accent?: Accent }) {
  const Icon = TAB_MAP[r.def.tab]?.icon;
  const value = shortValue(r);
  const ok = r.state === 'ok' || r.state === 'too-few';
  const c = r.compare;
  const dir = c?.state === 'ok' && c.change ? (c.change.abs > 0 ? 'up' : c.change.abs < 0 ? 'down' : 'same') : null;
  const good = !dir || dir === 'same' || r.def.good === 'neutral' ? null : (dir === 'up') === (r.def.good === 'up');
  const Arrow = dir === 'up' ? ArrowUpRight : dir === 'down' ? ArrowDownRight : Minus;
  const detail = [r.def.name, r.display, c?.state === 'ok' && c.change ? `${c.changeDisplay} compared with ${c.label}` : '', r.target ? `Target ${r.target.display}` : ''].filter(Boolean).join('. ');
  return (
    <Link
      to={definitionsLink(r, search)}
      title={`${detail}. How is this calculated?`}
      aria-label={`${detail}. How is this calculated?`}
      className="gf-card gf-card-float gf-card-hover flex h-full min-w-0 items-center gap-3.5 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] sm:p-5"
    >
      {Icon && (
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex" style={{ backgroundColor: accent.tint, color: accent.color }} aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className={`font-extrabold leading-none tabular-nums ${ok ? `whitespace-nowrap ${value.length > 10 ? 'text-[21px]' : value.length > 8 ? 'text-[24px]' : 'text-[28px]'} text-[#1B2A4E]` : 'text-[16px] text-[#5C636B]'}`}>{value}</span>
          {dir && (
            <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11.5px] font-bold tabular-nums ${good === null ? 'bg-[#ECEEF2] text-[#363F48]' : good ? 'bg-[#E6F4EA] text-[#2F7D4F]' : 'bg-[#FDECEA] text-[#A23B2C]'}`}>
              <Arrow className="h-3 w-3" aria-hidden="true" />
              {dir === 'same' ? '0' : c!.changeDisplay.replace(/^[+−]/, '')}
            </span>
          )}
        </span>
        <span className="mt-1.5 block text-[12px] font-semibold leading-tight text-[#8A919A]">{r.def.name}</span>
      </span>
    </Link>
  );
}

/* ---------------- filter bar ---------------- */

interface SavedView {
  name: string;
  search: string;
}

const viewsKey = (userId: string) => `gf_analytics_views_${userId}`;
function readViews(userId: string): SavedView[] {
  try {
    return JSON.parse(window.localStorage.getItem(viewsKey(userId)) ?? '[]');
  } catch {
    return [];
  }
}
function writeViews(userId: string, views: SavedView[]) {
  try {
    window.localStorage.setItem(viewsKey(userId), JSON.stringify(views));
  } catch {
    // Saved views are a convenience; the address still holds the filters.
  }
}

const label = 'block text-[11.5px] font-bold uppercase tracking-wide text-[#2B4373]';
const select = `${controlBase} mt-1 w-full min-w-[150px]`;
/** A filter that differs from the default is outlined in green so it is easy to spot. */
const activeSelect = `${select} !border-[#A6CE39] !bg-[#F7FBEC] font-bold`;

function Field({ id, text, children }: { id: string; text: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 flex-1 basis-[150px] sm:max-w-[220px]">
      <label htmlFor={id} className={label}>{text}</label>
      {children}
    </div>
  );
}

export function FilterBar({ filters, setFilters, viewer }: { filters: Filters; setFilters: (p: Partial<Filters>) => void; viewer: Viewer }) {
  const navigate = useNavigate();
  const location = useLocation();
  const moreActive = filters.gender !== 'all' || filters.age !== 'all';
  const [more, setMore] = useState(moreActive);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [views, setViews] = useState<SavedView[]>(() => readViews(viewer.userId));
  const sel = (k: keyof Filters) => (filters[k] !== DEFAULT_FILTERS[k] ? activeSelect : select);
  const isDefault = useMemo(() => filtersToSearch(filters) === filtersToSearch(DEFAULT_FILTERS), [filters]);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const next = [...views.filter((v) => v.name !== n), { name: n, search: filtersToSearch(filters) }];
    setViews(next);
    writeViews(viewer.userId, next);
    setSaving(false);
    setName('');
  };

  return (
    <SCard className="!p-4 sm:!p-5">
      <div role="group" aria-label="Filters" className="flex flex-wrap items-end gap-3">
        <Field id="af-period" text="Period">
          <select id="af-period" value={filters.period} onChange={(e) => setFilters({ period: e.target.value as Filters['period'], ...(e.target.value === 'custom' ? { from: filters.from ?? addDays(TODAY, -27), to: filters.to ?? TODAY } : {}) })} className={sel('period')}>
            {PERIOD_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
        {filters.period === 'custom' && (
          <>
            <Field id="af-from" text="From">
              <input id="af-from" type="date" min={DATA_START} max={filters.to ?? TODAY} value={filters.from ?? ''} onChange={(e) => e.target.value && setFilters({ from: e.target.value })} className={select} />
            </Field>
            <Field id="af-to" text="To">
              <input id="af-to" type="date" min={filters.from ?? DATA_START} max={TODAY} value={filters.to ?? ''} onChange={(e) => e.target.value && setFilters({ to: e.target.value })} className={select} />
            </Field>
          </>
        )}
        <Field id="af-branch" text="Branch">
          <select id="af-branch" value={filters.branch} onChange={(e) => setFilters({ branch: e.target.value as Filters['branch'] })} disabled={viewer.branches.length <= 1} className={sel('branch')}>
            {viewer.branches.length > 1 && <option value="all">{viewer.churchWide ? 'All branches' : 'All my branches'}</option>}
            {viewer.branches.map((b) => <option key={b} value={b}>{scopeName(b)}</option>)}
          </select>
        </Field>
        <Field id="af-compare" text="Compare with">
          <select id="af-compare" value={filters.compare} onChange={(e) => setFilters({ compare: e.target.value as Filters['compare'] })} className={sel('compare')}>
            {COMPARE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
        <Field id="af-service" text="Service type">
          <select id="af-service" value={filters.service} onChange={(e) => setFilters({ service: e.target.value as Filters['service'] })} className={sel('service')}>
            <option value="all">All services</option>
            {Object.entries(SERVICE_TYPE_LABEL).map(([id, l]) => <option key={id} value={id}>{l}</option>)}
          </select>
        </Field>
        <Field id="af-group" text="Group">
          <select id="af-group" value={filters.group} onChange={(e) => setFilters({ group: e.target.value as Filters['group'] })} className={sel('group')}>
            <option value="all">All groups</option>
            <option value="Homecell">Homecells</option>
            <option value="Department">Departments</option>
            <option value="Prayer">Prayer groups</option>
          </select>
        </Field>
        <Field id="af-category" text="Category">
          <select id="af-category" value={filters.category} onChange={(e) => setFilters({ category: e.target.value as Filters['category'] })} className={sel('category')}>
            <option value="all">Everyone</option>
            <option value="member">Members</option>
            <option value="visitor">Visitors</option>
          </select>
        </Field>
        <Field id="af-status" text="Status">
          <select id="af-status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value as Filters['status'] })} className={sel('status')}>
            <option value="all">Any status</option>
            <option value="Active">Active</option>
            <option value="At risk">At risk</option>
            <option value="Inactive">Inactive</option>
          </select>
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="af-more" className={btnGhost}>
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            More filters{moreActive ? ' (on)' : ''}
          </button>
          <button type="button" onClick={() => setSaving((s) => !s)} aria-expanded={saving} className={btnGhost}>
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            Save view
          </button>
          {!isDefault && (
            <button type="button" onClick={() => navigate(location.pathname, { replace: true })} className={btnGhost}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {more && (
        <div id="af-more" className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#E6E9EF] pt-4">
          <Field id="af-gender" text="Gender">
            <select id="af-gender" value={filters.gender} onChange={(e) => setFilters({ gender: e.target.value as Filters['gender'] })} className={sel('gender')}>
              <option value="all">Any gender</option>
              <option value="F">Women</option>
              <option value="M">Men</option>
            </select>
          </Field>
          <Field id="af-age" text="Age">
            <select id="af-age" value={filters.age} onChange={(e) => setFilters({ age: e.target.value as Filters['age'] })} className={sel('age')}>
              <option value="all">Any age</option>
              {AGE_OPTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </Field>
        </div>
      )}

      {(saving || views.length > 0) && (
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#E6E9EF] pt-4">
          {saving && (
            <form onSubmit={save} className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="af-view-name" className={label}>Name this view</label>
                <input id="af-view-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Branch 3 last quarter" className={`${controlBase} mt-1 w-64`} autoFocus />
              </div>
              <button type="submit" disabled={!name.trim()} className="inline-flex h-11 items-center rounded-[12px] bg-[#1B2A4E] px-4 text-[13px] font-bold text-white hover:bg-[#2B4373] disabled:opacity-50">Save</button>
              <button type="button" onClick={() => setSaving(false)} className={btnGhost}>Cancel</button>
            </form>
          )}
          {views.length > 0 && (
            <Field id="af-views" text="Saved views">
              <select id="af-views" value="" onChange={(e) => e.target.value !== '' && navigate(`${location.pathname}${views[+e.target.value].search}`, { replace: true })} className={select}>
                <option value="">Open a saved view</option>
                {views.map((v, i) => <option key={v.name} value={i}>{v.name}</option>)}
              </select>
            </Field>
          )}
        </div>
      )}
    </SCard>
  );
}

