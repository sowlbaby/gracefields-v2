import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Clock, Columns2, FileStack, Send, Star } from 'lucide-react';
import { Modal } from '../components/ui';
import { ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { ApprovalPill, ServicesHeroCard, ServicesToast, heroGhostButtonClass, shortStep, useServicesToast } from '../components/services/servicesUi';
import { AlmanacGrid, MonthPreview } from '../components/services/planningUi';
import { fmtStamp } from '../components/services/orderOfService';
import { useAuthRole } from '../context/AuthRoleContext';
import { useServices } from '../context/ServicesContext';
import { UserRoleId } from '../types';
import { BRANCHES, PlanApproval, SVC_TODAY, Scope, fmtDay, planId } from '../data/servicesData';

type Tab = 'almanac' | 'monthly' | 'compare';
const TAB_LABEL: Record<Tab, string> = { almanac: 'Almanac', monthly: 'Monthly calendars', compare: 'Compare branches' };
const MONTHS = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04'];
/** The almanac is church wide; branch calendars are drafted by their own secretary. */
const ALMANAC_ROLES: UserRoleId[] = ['head-admin', 'leadership'];
const CAL_ROLES: UserRoleId[] = ['admin', 'head-admin', 'pastor'];
const ROLE_BRANCH: Partial<Record<UserRoleId, Scope>> = { admin: 'Ahodwo (Main)', pastor: 'Ahodwo (Main)' };
const monthLabel = (m: string) => fmtDay(`${m}-01`, { month: 'long', year: 'numeric' });

export default function ServicesPlanningPage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { plans, canAct, actOnApproval, submitPlan } = useServices();
  const [toast, showToast] = useServicesToast();
  const [tab, setTab] = useState<Tab>('almanac');
  const [year, setYear] = useState('2027');
  const [view, setView] = useState<{ period: string; scope: Scope } | null>(null);
  const [submit, setSubmit] = useState<{ kind: 'Monthly calendar' | 'Almanac'; period: string; scope: Scope } | null>(null);
  const [note, setNote] = useState('');
  const [compare, setCompare] = useState<{ month: string; a: Scope; b: Scope }>({ month: '2027-01', a: 'Ahodwo (Main)', b: 'Branch 2' });
  const myBranch = ROLE_BRANCH[roleId];
  const branches = myBranch ? [myBranch] : BRANCHES;

  const almanac = plans.find((p) => p.id === planId('almanac', year));
  const calPlan = (period: string, scope: Scope) => plans.find((p) => p.id === planId('cal', period, scope));
  const calendars = plans.filter((p) => p.kind === 'Monthly calendar');
  const kpis = [
    { label: `${year} almanac`, value: almanac?.approval.status ?? 'Not started', icon: Star, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Calendars approved', value: calendars.filter((p) => p.approval.status === 'Approved').length, icon: CheckCircle2, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Waiting on the GO', value: calendars.filter((p) => p.approval.status === 'In review').length, icon: Clock, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Services generated', value: calendars.reduce((n, p) => n + (p.generated ?? 0), 0), icon: FileStack, tint: 'bg-[#E3EAF7] text-[#2B4373]' },
  ];

  /** Approve inline; returning needs a comment, so it goes through the review screen. */
  const approve = (p: PlanApproval) => {
    const err = actOnApproval({ kind: 'plan', id: p.id }, 'approve', roleId, role.personaName);
    showToast(err || `${p.title} approved${p.kind === 'Monthly calendar' ? '. Services for the month are generated.' : ''}`);
  };
  const doSubmit = () => {
    const s = submit!;
    const err = submitPlan(s.kind, s.period, s.scope, role.personaName, note);
    showToast(err || `${s.kind === 'Almanac' ? `${s.period} almanac` : `${monthLabel(s.period)} calendar`} sent to the General Overseer`);
    setSubmit(null);
    setNote('');
  };
  const PlanActions = ({ p, kind, period, scope }: { p?: PlanApproval; kind: 'Monthly calendar' | 'Almanac'; period: string; scope: Scope }) => {
    const canSubmit = (kind === 'Almanac' ? ALMANAC_ROLES : CAL_ROLES).includes(roleId) && roleId !== 'leadership' && (!p || p.approval.status === 'Draft' || p.approval.status === 'Returned');
    const mine = p && canAct({ kind: 'plan', id: p.id }, roleId);
    return (
      <span className="inline-flex flex-wrap justify-end gap-2">
        {mine && <button type="button" onClick={() => approve(p)} className="h-9 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">Approve</button>}
        {mine && <button type="button" onClick={() => navigate('/services/approvals')} className="h-9 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E]">Review</button>}
        {canSubmit && <button type="button" onClick={() => setSubmit({ kind, period, scope })} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E]"><Send className="h-3.5 w-3.5" />{p?.approval.status === 'Returned' ? 'Resubmit' : 'Submit'}</button>}
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Planning"
        chip={`${year}`}
        subtitle="The almanac sets the year; each branch's monthly calendar is approved by the General Overseer, which generates that month's services"
        overlapBelow
        actions={<button type="button" onClick={() => navigate('/services/calendar?view=almanac')} className={heroGhostButtonClass}><CalendarDays className="h-4 w-4" />Open calendar</button>}
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}><k.icon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className={`font-extrabold leading-none tabular-nums text-[#1B2A4E] ${typeof k.value === 'number' ? 'text-[28px]' : 'text-[19px]'}`}>{k.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Planning">
        {(Object.keys(TAB_LABEL) as Tab[]).filter((t) => t !== 'compare' || !myBranch).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold ${tab === t ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#E6EAF2]'}`}>
            {t === 'compare' && <Columns2 className="h-4 w-4" />}
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      {tab === 'almanac' && (
        <div className="grid grid-cols-12 gap-6">
          <section className="col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-6 xl:col-span-9" aria-labelledby="alm-title">
            <div className="-mx-6 mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F6] px-6 pb-4">
              <div className="flex items-center gap-3">
                <h3 id="alm-title" className="text-[15px] font-bold text-[#1B2A4E]">{year} almanac</h3>
                {almanac ? <ApprovalPill approval={almanac.approval} steps={almanac.steps} /> : <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5C636B]">Not started</span>}
                {almanac?.version && <span className="text-[12px] font-semibold text-[#5C636B]">Version {almanac.version}</span>}
              </div>
              <div className="flex items-center gap-2">
                <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} className="h-10 rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">
                  {['2026', '2027'].map((y) => <option key={y}>{y}</option>)}
                </select>
                <PlanActions p={almanac} kind="Almanac" period={year} scope="Church wide" />
              </div>
            </div>
            <AlmanacGrid year={year} />
          </section>
          <section className="col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-6 xl:col-span-3" aria-labelledby="ver-title">
            <h3 id="ver-title" className="-mx-6 mb-4 border-b border-[#EEF1F6] px-6 pb-4 text-[15px] font-bold text-[#1B2A4E]">Version history</h3>
            {!almanac?.approval.history.length ? (
              <p className="text-[13px] text-[#5C636B]">{year < SVC_TODAY.slice(0, 4) ? 'Approved before this system.' : 'Not submitted yet.'}</p>
            ) : (
              <ol className="space-y-4">
                {(() => {
                  let v = 0;
                  return almanac.approval.history.map((h, i) => {
                    if (h.action === 'Submitted') v++;
                    return (
                      <li key={i} className="relative pl-5 text-[12.5px]">
                        <span className={`absolute top-1.5 left-0 h-2.5 w-2.5 rounded-full ${h.action === 'Approved' ? 'bg-[#3BA776]' : h.action === 'Returned' ? 'bg-[#E5534B]' : 'bg-[#2B4373]'}`} />
                        <p className="font-bold text-[#1B2A4E]">{h.action === 'Submitted' ? `Version ${v} submitted` : `${h.action}${h.step ? ` by ${shortStep(h.step)}` : ''}`}</p>
                        <p className="text-[#5C636B]">{h.by} · {fmtStamp(h.at)}</p>
                        {h.comment && <p className="mt-0.5 text-[#363F48]">“{h.comment}”</p>}
                      </li>
                    );
                  });
                })()}
              </ol>
            )}
          </section>
        </div>
      )}

      {tab === 'monthly' && (
        <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6" aria-labelledby="cal-title">
          <h3 id="cal-title" className="-mx-6 mb-2 border-b border-[#EEF1F6] px-6 pb-4 text-[15px] font-bold text-[#1B2A4E]">Monthly calendars{myBranch ? ` · ${myBranch}` : ' by branch'}</h3>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-b border-[#EEF1F6] text-[11.5px] font-bold uppercase text-[#8A919A]">
                <tr><th className="py-3">Month</th><th>Branch</th><th>Status</th><th>Services generated</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {MONTHS.flatMap((m) => branches.map((b) => {
                  const p = calPlan(m, b);
                  const returned = p?.approval.status === 'Returned' ? [...p.approval.history].reverse().find((h) => h.action === 'Returned') : undefined;
                  return (
                    <tr key={m + b} className="h-14">
                      <td className="font-bold text-[#1B2A4E]">{monthLabel(m)}</td>
                      <td className="text-[#363F48]">{b}</td>
                      <td>
                        {p ? <ApprovalPill approval={p.approval} steps={p.steps} /> : <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5C636B]">{m < SVC_TODAY.slice(0, 7) ? 'Before this system' : 'Not submitted'}</span>}
                        {returned?.comment && <span className="ml-2 text-[12px] text-[#A42E27]">“{returned.comment}”</span>}
                      </td>
                      <td className="tabular-nums text-[#5C636B]">{p?.generated ? `${p.generated} new` : p?.approval.status === 'Approved' ? 'Already in place' : '–'}</td>
                      <td className="text-right">
                        <span className="inline-flex gap-2">
                          <button type="button" onClick={() => setView({ period: m, scope: b })} className="h-9 rounded-full px-3 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F2F4F8]">View</button>
                          <PlanActions p={p} kind="Monthly calendar" period={m} scope={b} />
                        </span>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'compare' && (
        <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6" aria-label="Compare branches">
          <div className="-mx-6 mb-4 flex flex-wrap items-center gap-2 border-b border-[#EEF1F6] px-6 pb-4">
            <select aria-label="Month" value={compare.month} onChange={(e) => setCompare({ ...compare, month: e.target.value })} className="h-10 rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">{MONTHS.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select>
            <select aria-label="First branch" value={compare.a} onChange={(e) => setCompare({ ...compare, a: e.target.value as Scope })} className="h-10 rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
            <span className="text-[12.5px] text-[#8A919A]">beside</span>
            <select aria-label="Second branch" value={compare.b} onChange={(e) => setCompare({ ...compare, b: e.target.value as Scope })} className="h-10 rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E]">{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {[compare.a, compare.b].map((b, i) => {
              const p = calPlan(compare.month, b);
              return (
                <div key={i} className="min-w-0">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-[14px] font-bold text-[#1B2A4E]">{b}</p>
                    {p ? <ApprovalPill approval={p.approval} steps={p.steps} /> : <span className="text-[12px] font-semibold text-[#8A919A]">Not submitted</span>}
                  </div>
                  <MonthPreview period={compare.month} scope={b} compact />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <Modal open={!!view} onClose={() => setView(null)} title={view ? `${monthLabel(view.period)} · ${view.scope}` : ''} description="Services, programmes and events planned for the month" size="lg">
        {view && <MonthPreview period={view.period} scope={view.scope} />}
      </Modal>
      <Modal
        open={!!submit}
        onClose={() => setSubmit(null)}
        title={submit ? `Submit ${submit.kind === 'Almanac' ? `the ${submit.period} almanac` : `${monthLabel(submit.period)} for ${submit.scope}`}?` : ''}
        description="Goes to the General Overseer for approval."
        size="sm"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setSubmit(null)} className={ghostButton}>Cancel</button><button type="button" onClick={doSubmit} className={primaryButton}>Submit</button></div>}
      >
        <label htmlFor="pl-note" className={labelClass}>Note for the reviewer <span className="font-medium text-[#8A919A]">(optional)</span></label>
        <input id="pl-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        {submit?.kind === 'Monthly calendar' && <p className="mt-2 text-[12px] text-[#5C636B]">When approved, the month's services are generated from the active service types.</p>}
      </Modal>
      <ServicesToast message={toast} />
    </div>
  );
}
