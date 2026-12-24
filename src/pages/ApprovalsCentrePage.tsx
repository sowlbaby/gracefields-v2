import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCheck, ClipboardCheck, Clock, ExternalLink, Search, Undo2 } from 'lucide-react';
import { Modal } from '../components/ui';
import { PhaseChip } from '../components/finance/financeUi';
import { ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { ApprovalPill, ApprovalSteps, EventStatusPill, RegistrationBar, ServicesHeroCard, ServicesToast, heroPrimaryButtonClass, shortStep, useServicesToast } from '../components/services/servicesUi';
import { AlmanacGrid, MonthPreview, OrderPreview } from '../components/services/planningUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { ApprovalTarget, useServices } from '../context/ServicesContext';
import { APPROVAL_STEPS, Approval, BRANCHES, ChurchEvent, PlanApproval, SVC_TODAY, Scope, ServiceOccurrence, fmtDay, fmtLong } from '../data/servicesData';

type Tab = 'weekly' | 'monthly' | 'almanac' | 'events' | 'changes';
const TAB_LABEL: Record<Tab, string> = { weekly: 'Weekly schedules', monthly: 'Monthly calendars', almanac: 'Almanac', events: 'Events', changes: 'Changes' };
interface Item {
  target: ApprovalTarget;
  tab: Tab;
  title: string;
  scope: Scope;
  submittedBy: string;
  approval: Approval;
  steps: readonly string[];
  due?: string;
  service?: ServiceOccurrence;
  plan?: PlanApproval;
  event?: ChurchEvent;
  mine: boolean;
}

export default function ApprovalsCentrePage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { instances, plans, events, canAct, actOnApproval, approvalMode } = useServices();
  const [toast, showToast] = useServicesToast();
  const [tab, setTab] = useState<Tab>('weekly');
  const [onlyMine, setOnlyMine] = useState(true);
  const [query, setQuery] = useState('');
  const [branch, setBranch] = useState<Scope | 'all'>('all');
  const [review, setReview] = useState<Item | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState(false);

  const items: Item[] = [
    ...instances
      .filter((s) => s.approval.status === 'In review' || s.approval.status === 'Returned')
      .map((s) => ({
        target: { kind: 'service' as const, id: s.id },
        tab: 'weekly' as Tab,
        title: `${s.name} · ${fmtDay(s.date)}`,
        scope: s.branch,
        submittedBy: [...s.approval.history].reverse().find((h) => h.action === 'Submitted')?.by ?? '',
        approval: s.approval,
        steps: APPROVAL_STEPS as readonly string[],
        // Weekly schedules are due the Friday before the service.
        due: s.approval.due ?? s.date,
        service: s,
        mine: canAct({ kind: 'service', id: s.id }, roleId),
      })),
    ...plans
      .filter((p) => p.approval.status === 'In review' || p.approval.status === 'Returned')
      .map((p) => ({
        target: { kind: 'plan' as const, id: p.id },
        tab: (p.kind === 'Monthly calendar' ? 'monthly' : p.kind === 'Almanac' ? 'almanac' : 'events') as Tab,
        title: p.title,
        scope: p.scope,
        submittedBy: p.submittedBy,
        approval: p.approval,
        steps: p.steps,
        due: p.approval.due,
        plan: p,
        event: p.refId ? events.find((e) => e.id === p.refId) : undefined,
        mine: canAct({ kind: 'plan', id: p.id }, roleId),
      })),
  ].sort((a, b) => Number(b.mine) - Number(a.mine) || (a.due ?? '').localeCompare(b.due ?? ''));

  const q = query.trim().toLowerCase();
  const filtered = items.filter((i) => (!onlyMine || i.mine) && (branch === 'all' || i.scope === branch) && (!q || i.title.toLowerCase().includes(q) || i.scope.toLowerCase().includes(q) || i.submittedBy.toLowerCase().includes(q)));
  const counts: Record<Tab, number> = { weekly: 0, monthly: 0, almanac: 0, events: 0, changes: 0 };
  filtered.forEach((i) => counts[i.tab]++);
  const list = filtered.filter((i) => i.tab === tab);
  const mineCount = items.filter((i) => i.mine).length;
  const bulkable = roleId === 'leadership';
  const pickable = list.filter((i) => i.mine);
  useEffect(() => setPicked(new Set()), [tab, onlyMine, branch, query]);
  // If nothing waits on this role, show everything in flow.
  useEffect(() => {
    if (mineCount === 0) setOnlyMine(false);
  }, [roleId]); // eslint-disable-line react-hooks/exhaustive-deps

  const kpis = [
    { label: 'Waiting on me', value: mineCount, icon: ClipboardCheck, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'In review', value: items.filter((i) => i.approval.status === 'In review').length, icon: Clock, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Returned', value: items.filter((i) => i.approval.status === 'Returned').length, icon: Undo2, tint: 'bg-[#FBE9E8] text-[#A42E27]' },
    { label: 'Overdue', value: items.filter((i) => i.approval.status === 'In review' && i.due && i.due < SVC_TODAY).length, icon: AlertTriangle, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
  ];

  const runBulk = () => {
    let n = 0;
    pickable.filter((i) => picked.has(i.target.id)).forEach((i) => !actOnApproval(i.target, 'approve', roleId, role.personaName) && n++);
    showToast(`${n} approved`);
    setPicked(new Set());
    setBulk(false);
  };

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Approvals"
        chip={`${mineCount} on you`}
        subtitle={`Weekly schedules go ${approvalMode === 'parallel' ? 'to all three approvers at once' : 'Resident Pastor > Head of Administration > General Overseer'}; calendars and the almanac go to the General Overseer`}
        overlapBelow
        actions={
          bulkable && tab !== 'changes' && (
            <button type="button" disabled={!picked.size} onClick={() => setBulk(true)} className={`${heroPrimaryButtonClass} disabled:opacity-50`}>
              <CheckCheck className="h-4 w-4" />
              Approve selected{picked.size ? ` (${picked.size})` : ''}
            </button>
          )
        }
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

      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Approval type">
        {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold ${tab === t ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2]'}`}>
            {TAB_LABEL[t]}
            {t === 'changes' ? <span className={`text-[10px] font-bold ${tab === t ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>Phase 2</span> : <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${tab === t ? 'bg-white/20' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{counts[t]}</span>}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search approvals</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by service, branch or who submitted" className="h-11 w-full rounded-full bg-[#F2F4F8] pr-4 pl-11 text-[13px] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value as Scope | 'all')} className="h-11 rounded-[14px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">
            <option value="all">All branches</option>
            <option value="Church wide">Church wide</option>
            {BRANCHES.map((b) => <option key={b}>{b}</option>)}
          </select>
          <div className="flex rounded-full bg-[#F2F4F8] p-1" role="group" aria-label="Show">
            <button type="button" aria-pressed={onlyMine} onClick={() => setOnlyMine(true)} className={`h-9 rounded-full px-3.5 text-[12.5px] font-bold ${onlyMine ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}>Waiting on me</button>
            <button type="button" aria-pressed={!onlyMine} onClick={() => setOnlyMine(false)} className={`h-9 rounded-full px-3.5 text-[12.5px] font-bold ${!onlyMine ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B]'}`}>All in flow</button>
          </div>
        </div>
      </div>

      <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6" aria-label={TAB_LABEL[tab]}>
        {tab === 'changes' ? (
          <div className="py-10 text-center">
            <p className="flex items-center justify-center gap-2 text-[15px] font-bold text-[#1B2A4E]">Changes after approval <PhaseChip phase={2} /></p>
            <p className="mx-auto mt-1 max-w-md text-[13px] text-[#5C636B]">Edits to an approved schedule create a new version that restarts the chain. Those versions will be reviewed here.</p>
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <CheckCheck className="h-9 w-9 text-[#A6CE39]" />
            <p className="text-[14px] font-bold text-[#1B2A4E]">{onlyMine ? 'Nothing waiting on you here' : 'Nothing in review'}</p>
            {onlyMine && <button type="button" onClick={() => setOnlyMine(false)} className="text-[13px] font-bold text-[#2B4373] hover:underline">Show all in flow</button>}
          </div>
        ) : (
          <>
            {bulkable && pickable.length > 0 && (
              <label className="-mx-6 mb-2 flex items-center gap-3 border-b border-[#EEF1F6] px-6 pb-3 text-[12.5px] font-semibold text-[#5C636B]">
                <input type="checkbox" checked={picked.size === pickable.length} onChange={(e) => setPicked(e.target.checked ? new Set(pickable.map((i) => i.target.id)) : new Set())} className="h-4 w-4 accent-[#1B2A4E]" />
                Select all waiting on me ({pickable.length})
              </label>
            )}
            <ul className="divide-y divide-[#EEF1F6]">
              {list.map((i) => {
                const overdue = i.approval.status === 'In review' && i.due && i.due < SVC_TODAY;
                const returned = i.approval.status === 'Returned' ? [...i.approval.history].reverse().find((h) => h.action === 'Returned') : undefined;
                return (
                  <li key={i.target.id} className="flex min-h-[64px] flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
                    {bulkable && (
                      <input
                        type="checkbox"
                        aria-label={`Select ${i.title} ${i.scope}`}
                        disabled={!i.mine}
                        checked={picked.has(i.target.id)}
                        onChange={(e) => setPicked((p) => { const n = new Set(p); if (e.target.checked) n.add(i.target.id); else n.delete(i.target.id); return n; })}
                        className="h-4 w-4 accent-[#1B2A4E] disabled:opacity-30"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{i.title}</p>
                      <p className="truncate text-[12.5px] text-[#5C636B]">{i.scope}{i.submittedBy ? ` · submitted by ${i.submittedBy}` : ''}{i.plan?.version && i.plan.version > 1 ? ` · version ${i.plan.version}` : ''}</p>
                      {returned?.comment && <p className="mt-1 truncate text-[12px] text-[#A42E27]">{shortStep(returned.step ?? '')}: “{returned.comment}”</p>}
                    </div>
                    <ApprovalPill approval={i.approval} steps={i.steps} />
                    {i.due && <span className={`w-24 text-right text-[12px] font-semibold ${overdue ? 'text-[#A42E27]' : 'text-[#5C636B]'}`}>{overdue ? 'Overdue ' : 'Due '}{fmtDay(i.due, { day: 'numeric', month: 'short' })}</span>}
                    <button type="button" onClick={() => setReview(i)} className={`h-9 shrink-0 rounded-full px-4 text-[12.5px] font-bold ${i.mine ? 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}>{i.mine ? 'Review' : 'View'}</button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <ReviewScreen item={review && (items.find((i) => i.target.id === review.target.id) ?? null)} onClose={() => setReview(null)} onDone={(m) => { showToast(m); setReview(null); }} onOpen={(id) => navigate(`/services/s/${id}?tab=order`)} />
      <Modal
        open={bulk}
        onClose={() => setBulk(false)}
        title={`Approve ${picked.size} item${picked.size === 1 ? '' : 's'}?`}
        description="Each is approved at your step and recorded in its history."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBulk(false)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={runBulk} className={primaryButton}>Approve all</button>
          </div>
        }
      >
        <ul className="max-h-60 space-y-1 overflow-y-auto text-[13px] text-[#363F48]">
          {pickable.filter((i) => picked.has(i.target.id)).map((i) => <li key={i.target.id}>{i.title} · {i.scope}</li>)}
        </ul>
      </Modal>
      <ServicesToast message={toast} />
    </div>
  );
}

/** Side by side: what is being approved on the left, decision on the right. */
function ReviewScreen({ item, onClose, onDone, onOpen }: { item: Item | null; onClose: () => void; onDone: (m: string) => void; onOpen: (id: string) => void }) {
  const { roleId, role } = useAuthRole();
  const { actOnApproval, approvalMode } = useServices();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setComment('');
    setError('');
  }, [item?.target.id]);
  if (!item) return null;
  const act = (action: 'approve' | 'return') => {
    const err = actOnApproval(item.target, action, roleId, role.personaName, comment);
    if (err) return setError(err);
    onDone(action === 'approve' ? `${item.title} approved` : `${item.title} returned with your comment`);
  };
  return (
    <Modal open onClose={onClose} title={item.title} description={`${item.scope}${item.submittedBy ? ` · submitted by ${item.submittedBy}` : ''}`} size="lg">
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {item.service && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[13px] font-bold text-[#1B2A4E]">Order of service · {fmtLong(item.service.date)}</p>
                <button type="button" onClick={() => onOpen(item.service!.id)} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline">Open service<ExternalLink className="h-3.5 w-3.5" /></button>
              </div>
              <OrderPreview s={item.service} />
            </>
          )}
          {item.plan?.kind === 'Monthly calendar' && item.plan.period && <MonthPreview period={item.plan.period} scope={item.plan.scope} />}
          {item.plan?.kind === 'Almanac' && item.plan.period && <AlmanacGrid year={item.plan.period} />}
          {item.event && (
            <div className="space-y-3">
              <div className="h-16 rounded-2xl" style={{ background: `linear-gradient(135deg, ${item.event.color}, ${item.event.color}99)` }} aria-hidden="true" />
              <div className="flex items-center gap-2"><p className="text-[15px] font-bold text-[#1B2A4E]">{item.event.name}</p><EventStatusPill status={item.event.status} /></div>
              <p className="text-[13px] text-[#363F48]">{fmtLong(item.event.start)} to {fmtLong(item.event.end)} · {item.event.venue}</p>
              <p className="text-[13px] text-[#5C636B]">{item.event.blurb}</p>
              <RegistrationBar e={item.event} />
            </div>
          )}
        </div>
        <aside className="space-y-4 lg:border-l lg:border-[#EEF1F6] lg:pl-6">
          <div>
            <p className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Approval</p>
            <ApprovalSteps approval={item.approval} steps={item.steps} parallel={!!item.service && approvalMode === 'parallel'} />
          </div>
          {item.mine ? (
            <div className="space-y-2">
              <label htmlFor="rs-comment" className={labelClass}>Comment <span className="font-medium text-[#8A919A]">(needed to return)</span></label>
              <textarea id="rs-comment" rows={4} value={comment} onChange={(e) => setComment(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
              {error && <p role="alert" className="text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => act('return')} className="h-11 flex-1 rounded-full border border-[#DDE0E6] bg-white text-[13px] font-bold text-[#1B2A4E]">Return</button>
                <button type="button" onClick={() => act('approve')} className={`${primaryButton} flex-1`}>Approve</button>
              </div>
            </div>
          ) : (
            <p className="rounded-[12px] bg-[#F7F8FB] px-3 py-2.5 text-[12.5px] text-[#5C636B]">{item.approval.status === 'Returned' ? 'Returned to the drafter.' : 'Not waiting on you.'}</p>
          )}
        </aside>
      </div>
    </Modal>
  );
}
