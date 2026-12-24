import { ReactNode, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Building, CalendarDays, Hammer, Landmark, PiggyBank, Plus } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeRole } from '../components/finance/financeAccess';
import { AmountInput, FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { FinanceHeroCard, HeroPhaseChip, KpiRow, KpiTile, SectionTitle, heroPrimaryButtonClass, sectionAllowed, useToast } from '../components/finance/financeUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { DEMO_TODAY, LEDGERS, LedgerId, Project, ProjectStatus, fmtDate, fmtGhs, ledgerName, matchesProject, parseGhs } from '../data/financeData';

const STATUS_STYLE: Record<ProjectStatus, string> = {
  Planned: 'bg-[#ECEEF2] text-[#5C636B]',
  'In progress': 'bg-[#2B4373]/10 text-[#2B4373]',
  Completed: 'bg-[#3BA776]/12 text-[#23704C]',
};
const STATUSES: ProjectStatus[] = ['Planned', 'In progress', 'Completed'];

/** FN21: church projects and investments, for leadership and HQ Treasury. */
export function ProjectsPage() {
  const { roleId, role } = useAuthRole();
  const { projects, entries, saveProject } = useFinance();
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const [toast, showToast] = useToast();

  // Spending recorded from October that belongs to each project.
  const linked = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, entries.filter((e) => e.date >= '2026-10-01' && matchesProject(p, e)).reduce((a, e) => a + e.amount, 0)])), [projects, entries]);
  if (!sectionAllowed(roleId, 'projects')) return <Navigate to="/finance" replace />;

  const canEdit = financeRole(roleId).isChurchTreasurer;
  const list = projects.filter((p) => p.kind === 'Project');
  const investments = projects.filter((p) => p.kind === 'Investment');
  const spentOf = (p: Project) => p.spentBefore + (linked[p.id] ?? 0);
  const active = list.filter((p) => p.status === 'In progress');

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Projects and investments"
        status={<HeroPhaseChip phase={3} />}
        subtitle="Building projects and church investments at a glance. Leadership overview."
        tooltip="Project spending counts what was spent before October plus every posted expense from October that belongs to the project (for example the Building committee department)."
        actions={
          canEdit && (
            <button type="button" onClick={() => setEditing('new')} className={heroPrimaryButtonClass}>
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              Add item
            </button>
          )
        }
        overlapBelow
      />

      <KpiRow>
        <KpiTile float icon={<Hammer className="h-5 w-5" />} value={String(active.length)} label="Projects in progress" />
        <KpiTile float icon={<Building className="h-5 w-5" />} value={fmtGhs(active.reduce((a, p) => a + p.budget, 0))} label="Active project budgets" />
        <KpiTile float icon={<Landmark className="h-5 w-5" />} value={fmtGhs(active.reduce((a, p) => a + spentOf(p), 0))} label="Spent on active projects" />
        <KpiTile float icon={<PiggyBank className="h-5 w-5" />} value={fmtGhs(investments.reduce((a, p) => a + p.spentBefore, 0))} label="Investments value" />
      </KpiRow>

      <SectionTitle>Projects</SectionTitle>
      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => {
          const spent = spentOf(p);
          const pct = p.budget ? Math.round((spent / p.budget) * 100) : 0;
          return (
            <Card key={p.id} p={p} canEdit={canEdit} onEdit={() => setEditing(p)}>
              <p className="mt-4 text-[22px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(spent)}</p>
              <p className="text-[12.5px] text-[#5C636B]">spent of {fmtGhs(p.budget)}</p>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.name} spent`}>
                <div className={`h-full rounded-full ${pct > 100 ? 'bg-[#E5534B]' : pct >= 80 && p.status !== 'Completed' ? 'bg-[#F0A23B]' : 'bg-[#A6CE39]'}`} style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-[12.5px] font-semibold text-[#363F48]">
                <span>{pct}% of budget</span>
                {linked[p.id] > 0 && <span className="text-[#5C636B]">{fmtGhs(linked[p.id])} since Oct</span>}
              </div>
            </Card>
          );
        })}
      </div>

      <SectionTitle>Investments</SectionTitle>
      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {investments.map((p) => {
          const gain = p.spentBefore - p.budget;
          const span = p.end ? Date.parse(p.end) - Date.parse(p.start) : 0;
          const pct = span ? Math.max(0, Math.min(100, Math.round(((Date.parse(DEMO_TODAY) - Date.parse(p.start)) / span) * 100))) : 0;
          return (
            <Card key={p.id} p={p} canEdit={canEdit} onEdit={() => setEditing(p)}>
              <p className="mt-4 text-[22px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(p.spentBefore)}</p>
              <p className="text-[12.5px] text-[#5C636B]">
                value today · placed {fmtGhs(p.budget)} · <span className="font-bold text-[#246E4C]">+{fmtGhs(gain)}</span>
              </p>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.name} term elapsed`}>
                <div className="h-full rounded-full bg-[#2B4373]" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-2 text-[12.5px] font-semibold text-[#363F48]">{pct}% of term{p.end ? ` · matures ${fmtDate(p.end)}` : ''}</p>
            </Card>
          );
        })}
      </div>

      {canEdit && <ProjectDrawer item={editing} onClose={() => setEditing(null)} onSave={(p) => { saveProject(p, role.personaName); showToast(`${p.name} saved`); setEditing(null); }} />}
      <FinanceToast message={toast} />
    </div>
  );
}

function Card({ p, canEdit, onEdit, children }: { p: Project; canEdit: boolean; onEdit: () => void; children: ReactNode }) {
  return (
    <article className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[16px] font-bold text-[#1B2A4E]">{p.name}</h3>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_STYLE[p.status]}`}>{p.status}</span>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[#5C636B]">
        <CalendarDays className="h-3.5 w-3.5" />
        {ledgerName(p.ledgerId)} · from {fmtDate(p.start)}
        {p.end && p.kind === 'Project' ? ` to ${fmtDate(p.end)}` : ''}
      </p>
      {children}
      {p.note && <p className="mt-3 text-[12px] text-[#5C636B]">{p.note}</p>}
      {canEdit && (
        <button type="button" onClick={onEdit} className="mt-3 text-[12.5px] font-bold text-[#2B4373] hover:underline">Edit</button>
      )}
    </article>
  );
}

function ProjectDrawer({ item, onClose, onSave }: { item: Project | 'new' | null; onClose: () => void; onSave: (p: Project) => void }) {
  const p = item && item !== 'new' ? item : null;
  return item ? <ProjectForm key={p?.id ?? 'new'} p={p} onClose={onClose} onSave={onSave} /> : null;
}

function ProjectForm({ p, onClose, onSave }: { p: Project | null; onClose: () => void; onSave: (p: Project) => void }) {
  const [kind, setKind] = useState<Project['kind']>(p?.kind ?? 'Project');
  const [name, setName] = useState(p?.name ?? '');
  const [ledgerId, setLedgerId] = useState<LedgerId>(p?.ledgerId ?? 'hq');
  const [budget, setBudget] = useState(p ? (p.budget / 100).toFixed(2) : '');
  const [value, setValue] = useState(p ? (p.spentBefore / 100).toFixed(2) : '');
  const [status, setStatus] = useState<ProjectStatus>(p?.status ?? 'Planned');
  const [start, setStart] = useState(p?.start ?? DEMO_TODAY);
  const [end, setEnd] = useState(p?.end ?? '');
  const [tried, setTried] = useState(false);
  const b = parseGhs(budget);
  const errors = { name: name.trim() ? '' : 'Give it a name', budget: b ? '' : `Enter the ${kind === 'Project' ? 'budget' : 'amount placed'}`, end: !end || end > start ? '' : 'End must be after start' };
  const save = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean) || !b) return;
    onSave({ ...(p ?? { id: `prj-new-${Date.now()}` }), kind, name: name.trim(), ledgerId, budget: b, spentBefore: parseGhs(value) ?? (kind === 'Investment' ? b : 0), status, start, end: end || undefined });
  };
  return (
    <FinanceDrawer open onClose={onClose} title={p ? `Edit ${p.kind.toLowerCase()}` : 'Add project or investment'} footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton}>Save</button></>}>
      {!p && (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Kind">
          {(['Project', 'Investment'] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`h-11 rounded-full text-[13px] font-bold ${kind === k ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] text-[#1B2A4E]'}`}>{k}</button>
          ))}
        </div>
      )}
      <div>
        <label htmlFor="pj-name" className={labelClass}>Name</label>
        <input id="pj-name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        {errorText(tried && errors.name)}
      </div>
      <div>
        <label htmlFor="pj-ledger" className={labelClass}>Ledger</label>
        <select id="pj-ledger" value={ledgerId} onChange={(e) => setLedgerId(e.target.value as LedgerId)} className={inputClass}>
          {LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pj-budget" className={labelClass}>{kind === 'Project' ? 'Budget' : 'Amount placed'}</label>
          <AmountInput id="pj-budget" value={budget} onChange={setBudget} />
          {errorText(tried && errors.budget)}
        </div>
        <div>
          <label htmlFor="pj-value" className={labelClass}>{kind === 'Project' ? 'Spent before October' : 'Value today'}</label>
          <AmountInput id="pj-value" value={value} onChange={setValue} />
        </div>
      </div>
      <div>
        <label htmlFor="pj-status" className={labelClass}>Status</label>
        <select id="pj-status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className={inputClass}>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="pj-start" className={labelClass}>Start</label>
          <input id="pj-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="pj-end" className={labelClass}>{kind === 'Project' ? 'Target end' : 'Maturity'}</label>
          <input id="pj-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
          {errorText(tried && errors.end)}
        </div>
      </div>
    </FinanceDrawer>
  );
}
