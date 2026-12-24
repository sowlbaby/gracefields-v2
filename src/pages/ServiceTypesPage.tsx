import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownUp, Bookmark, Church, LayoutGrid, Layers, List, Pause, Pencil, Play, Plus, Search, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react';
import { Modal } from '../components/ui';
import {
  CategoryPill,
  MethodIcons,
  ServicesHeroCard,
  ServicesToast,
  TypeIcon,
  heroPrimaryButtonClass,
  useServicesToast,
} from '../components/services/servicesUi';
import { primaryButton } from '../components/finance/financeForm';
import { useAuthRole } from '../context/AuthRoleContext';
import { TYPE_ROLES, useServices } from '../context/ServicesContext';
import { SVC_TODAY, ServiceType, SubType, recurrenceLabel } from '../data/servicesData';

type Tab = 'all' | 'worship' | 'small' | 'paused';
const TAB_LABEL: Record<Tab, string> = { all: 'All', worship: 'Worship', small: 'Small groups', paused: 'Paused' };
const SAVED_KEY = 'gf-service-types-view';
const SUB_TYPES: SubType[] = ['Sunday', 'Midweek', 'Special', 'Prayer', 'Bible study', 'Homecell', 'Department', 'Camp/Convention'];

function readSaved(): { layout: 'table' | 'cards'; sort: 'name' | 'category' } {
  try {
    return { layout: 'table', sort: 'category', ...JSON.parse(localStorage.getItem(SAVED_KEY) ?? '{}') };
  } catch {
    return { layout: 'table', sort: 'category' };
  }
}

export default function ServiceTypesPage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { types, instances, setTypeStatus } = useServices();
  const [toast, showToast] = useServicesToast();
  const saved = readSaved();
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [sub, setSub] = useState<SubType | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [layout, setLayout] = useState(saved.layout);
  const [sort, setSort] = useState(saved.sort);
  const [pausing, setPausing] = useState<ServiceType | null>(null);
  const canManage = TYPE_ROLES.includes(roleId);

  const upcoming = (id: string) => instances.filter((s) => s.typeId === id && s.date >= SVC_TODAY).length;
  const q = query.trim().toLowerCase();
  const base = types.filter((t) => (sub === 'all' || t.subType === sub) && (!q || t.name.toLowerCase().includes(q) || t.subType.toLowerCase().includes(q)));
  const counts: Record<Tab, number> = {
    all: base.length,
    worship: base.filter((t) => t.category === 'Worship service').length,
    small: base.filter((t) => t.category === 'Small group meeting').length,
    paused: base.filter((t) => t.status === 'Paused').length,
  };
  const list = base
    .filter((t) => tab === 'all' || (tab === 'paused' ? t.status === 'Paused' : (tab === 'worship') === (t.category === 'Worship service')))
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : a.category.localeCompare(b.category) || a.name.localeCompare(b.name)));

  const kpis = [
    { label: 'Active types', value: types.filter((t) => t.status === 'Active').length, icon: Layers, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Worship services', value: types.filter((t) => t.category === 'Worship service').length, icon: Church, tint: 'bg-[#E3EAF7] text-[#2B4373]' },
    { label: 'Small group meetings', value: types.filter((t) => t.category === 'Small group meeting').length, icon: Users, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Need weekly approval', value: types.filter((t) => t.approval).length, icon: ShieldCheck, tint: 'bg-[#FDF1E1] text-[#945B12]' },
  ];

  const saveView = () => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify({ layout, sort }));
      showToast('View saved');
    } catch {
      showToast('Could not save the view on this device');
    }
  };

  const toggle = (t: ServiceType) => {
    if (t.status === 'Active') return setPausing(t);
    setTypeStatus(t.id, 'Active', role.personaName);
    showToast(`${t.name} resumed`);
  };

  const actions = (t: ServiceType) =>
    canManage ? (
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => navigate(`/services/types/${t.id}/edit`)} aria-label={`Edit ${t.name}`} title="Edit" className="flex h-9 w-9 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F2F4F8]">
          <Pencil className="h-4 w-4" />
        </button>
        <button type="button" onClick={() => toggle(t)} aria-label={`${t.status === 'Active' ? 'Pause' : 'Resume'} ${t.name}`} title={t.status === 'Active' ? 'Pause' : 'Resume'} className="flex h-9 w-9 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F2F4F8]">
          {t.status === 'Active' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      </div>
    ) : null;

  const statusPill = (t: ServiceType) => (
    <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${t.status === 'Active' ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{t.status}</span>
  );
  const sessionChips = (t: ServiceType) => (
    <span className="flex flex-wrap gap-1">
      {t.sessions.map((x) => (
        <span key={x.name} className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[11px] font-bold text-[#2B4373]">{x.name}{x.classes ? ` · ${x.classes.length} classes` : ''}</span>
      ))}
    </span>
  );

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Service types"
        chip={`${types.length} types`}
        subtitle="Templates every service is generated from: schedule, sessions, order of service, roster roles and attendance"
        tooltip="Editing a type changes services generated from now on. Services already planned keep their own order of service and roster."
        overlapBelow
        actions={
          canManage && (
            <button type="button" onClick={() => navigate('/services/types/new')} className={heroPrimaryButtonClass}>
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              New type
            </button>
          )
        }
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}>
              <k.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Category">
        {(Object.keys(TAB_LABEL) as Tab[]).map((t) => {
          const on = tab === t;
          return (
            <button key={t} type="button" role="tab" aria-selected={on} onClick={() => setTab(t)} className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition-colors ${on ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2] hover:ring-[#C3CCD9]'}`}>
              {TAB_LABEL[t]}
              <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${on ? 'bg-white/20' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{counts[t]}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] lg:flex-row lg:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search service types</span>
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search types" className="h-11 w-full rounded-full bg-[#F2F4F8] pr-4 pl-11 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-bold ${sub !== 'all' ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white' : 'border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]'}`}>
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </button>
            <button type="button" onClick={saveView} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
              <Bookmark className="h-4 w-4" />
              Save view
            </button>
            <button type="button" onClick={() => setSort(sort === 'name' ? 'category' : 'name')} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
              <ArrowDownUp className="h-4 w-4" />
              {sort === 'name' ? 'By name' : 'By category'}
            </button>
            <div className="flex rounded-full bg-[#F2F4F8] p-1" role="group" aria-label="Layout">
              <button type="button" aria-pressed={layout === 'table'} onClick={() => setLayout('table')} aria-label="Table" className={`flex h-9 w-10 items-center justify-center rounded-full ${layout === 'table' ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}><List className="h-4 w-4" /></button>
              <button type="button" aria-pressed={layout === 'cards'} onClick={() => setLayout('cards')} aria-label="Cards" className={`flex h-9 w-10 items-center justify-center rounded-full ${layout === 'cards' ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}><LayoutGrid className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
        {showFilters && (
          <div className="flex flex-wrap items-end gap-3 rounded-[16px] border border-[#DDE0E6] bg-white p-4">
            <label className="flex flex-col gap-1 text-[12px] font-bold text-[#5C636B]">
              Sub type
              <select value={sub} onChange={(e) => setSub(e.target.value as SubType | 'all')} className="h-11 rounded-[14px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">
                <option value="all">All sub types</option>
                {SUB_TYPES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setSub('all')} className="h-11 px-2 text-[13px] font-bold text-[#2B4373] hover:underline">Clear</button>
          </div>
        )}
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[16px] border border-[#DDE0E6] bg-white py-14 text-center">
          <Layers className="h-9 w-9 text-[#C3CCD9]" />
          <p className="text-[14px] font-bold text-[#1B2A4E]">No types match</p>
          <p className="text-[12.5px] text-[#5C636B]">Clear the search or filters.</p>
        </div>
      ) : layout === 'table' ? (
        <section className="overflow-hidden rounded-[16px] border border-[#DDE0E6] bg-white">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-[13px]">
              <thead className="border-b border-[#EEF1F6] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                <tr>
                  <th className="px-6 py-3">Type</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Schedule</th>
                  <th className="px-3 py-3">Sessions</th>
                  <th className="px-3 py-3">Attendance</th>
                  <th className="px-3 py-3">Runs at</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {list.map((t) => (
                  <tr key={t.id} className={`h-14 ${t.status === 'Paused' ? 'opacity-60' : ''}`}>
                    <td className="px-6 py-2">
                      <div className="flex items-center gap-3">
                        <TypeIcon t={t} size={36} />
                        <div className="min-w-0">
                          <p className="font-bold text-[#1B2A4E]">{t.name}</p>
                          <p className="text-[12px] text-[#5C636B]">{t.subType} · {upcoming(t.id)} upcoming</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3"><CategoryPill category={t.category} /></td>
                    <td className="px-3 text-[#363F48]">{recurrenceLabel(t)}</td>
                    <td className="px-3">{sessionChips(t)}</td>
                    <td className="px-3"><MethodIcons methods={t.methods} /></td>
                    <td className="px-3 text-[#363F48]">{t.branches.includes('Church wide') ? 'Church wide' : t.branches.length === 9 ? 'All 9 locations' : t.branches.join(', ')}</td>
                    <td className="px-3">{statusPill(t)}</td>
                    <td className="px-3">{actions(t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-12 gap-6">
          {list.map((t) => (
            <article key={t.id} className={`col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-6 sm:col-span-6 xl:col-span-4 ${t.status === 'Paused' ? 'opacity-60' : ''}`}>
              <div className="flex items-start gap-3">
                <TypeIcon t={t} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#1B2A4E]">{t.name}</p>
                  <p className="text-[12.5px] text-[#5C636B]">{recurrenceLabel(t)}</p>
                </div>
                {actions(t)}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2"><CategoryPill category={t.category} />{statusPill(t)}</div>
              <div className="mt-3">{sessionChips(t)}</div>
              <div className="mt-4 flex items-center justify-between border-t border-[#EEF1F6] pt-3">
                <MethodIcons methods={t.methods} />
                <span className="text-[12px] font-semibold text-[#5C636B]">{upcoming(t.id)} upcoming</span>
              </div>
            </article>
          ))}
        </section>
      )}

      <Modal
        open={!!pausing}
        onClose={() => setPausing(null)}
        title={`Pause ${pausing?.name ?? ''}?`}
        description="No new services are generated while it is paused. Services already planned stay on the calendar."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPausing(null)} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]">Cancel</button>
            <button type="button" onClick={() => { setTypeStatus(pausing!.id, 'Paused', role.personaName); showToast(`${pausing!.name} paused`); setPausing(null); }} className={primaryButton}>Pause</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">{pausing ? `${upcoming(pausing.id)} upcoming services are already planned.` : ''}</p>
      </Modal>
      <ServicesToast message={toast} />
    </div>
  );
}
