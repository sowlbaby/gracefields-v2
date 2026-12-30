import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BellRing, CalendarDays, HandCoins, Pencil, Plus, Target, Users, X } from 'lucide-react';
import { Modal } from '../components/ui';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { useGiverSearch } from '../components/finance/RecordIncomeDrawer';
import { canSeeEntries, financeAccess } from '../components/finance/financeAccess';
import { AmountInput, FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, KpiRow, KpiTile, Restricted, heroPrimaryButtonClass, useToast } from '../components/finance/financeUi';
import { ART_NAMES, ArtName, Illustration } from '../components/pwa';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { Campaign, DEMO_TODAY, LEDGERS, LedgerId, Pledge, fmtDate, fmtGhs, ledgerName, parseGhs } from '../data/financeData';
import { optionsFor } from '../giving/giving';
import { useGiving } from '../giving/store';
import { ledgerActor } from '../ledger/actors';
import { PROJECT_NEXT, PledgeStanding, SCHEDULE_WORDS, canManageProject, canRemind, decidePledgeChange, isLive, makePledge, pledgeStanding, projectStatus, projectTotals, saveProject, scheduleOf, setProjectStatus } from '../ledger/rules';
import { nowAt } from '../ledger/store';
import { Actor, GivingState, ProjectDetails, ProjectStatus, ScheduleKind } from '../ledger/types';
import { useLedger } from '../ledger/useLedger';
import { monthShort } from '../ledger/view';
import { useIndividualGiving, useSettingValue } from '../settings/useProcessRules';

const STANDING_STYLE: Record<PledgeStanding, string> = { 'On track': 'bg-[#3BA776]/12 text-[#23704C]', Behind: 'bg-[#F0A23B]/15 text-[#8A5A12]', Completed: 'bg-[#2B4373]/10 text-[#2B4373]', Cancelled: 'bg-[#EEF1F6] text-[#5C636B]' };
const STATUS_STYLE: Record<ProjectStatus, string> = { Draft: 'bg-[#EEF1F6] text-[#5C636B]', Open: 'bg-[#3BA776]/12 text-[#23704C]', Closed: 'bg-[#2B4373]/10 text-[#2B4373]', Completed: 'bg-[#A6CE39]/25 text-[#4E6B12]', Cancelled: 'bg-[#B03A33]/10 text-[#B03A33]' };
const STATUS_ACTION: Record<ProjectStatus, string> = { Draft: 'Back to draft', Open: 'Open for pledges', Closed: 'Close', Completed: 'Mark completed', Cancelled: 'Cancel project' };
const FILTERS: ('All' | ProjectStatus)[] = ['All', 'Open', 'Draft', 'Closed', 'Completed', 'Cancelled'];
const KINDS: ScheduleKind[] = ['once', 'weekly', 'monthly', 'dates'];
const artOf = (s: GivingState, id: string): ArtName => {
  const a = s.projects[id]?.art as ArtName | undefined;
  return a && ART_NAMES.includes(a) ? a : 'offering';
};
const scopeWords = (d?: ProjectDetails) => (!d || d.branches === 'all' ? 'Whole church' : d.branches.map(ledgerName).join(', '));
export const StatusChip = ({ status }: { status: ProjectStatus }) => <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold whitespace-nowrap ${STATUS_STYLE[status]}`}>{status}</span>;

/**
 * B5: pledge projects. Admin and HQ finance set them up; a branch treasurer runs their own branch's.
 * Totals for everyone who opens Finance; names and individual amounts only with the individual giving permission.
 */
export function PledgesPage() {
  const navigate = useNavigate();
  const { campaignId } = useParams();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const named = useIndividualGiving();
  const actor = ledgerActor(roleId, role.personaName);
  const { campaigns, pledges } = useFinance();
  const { state } = useLedger();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [editing, setEditing] = useState<Campaign | 'new' | null>(null);
  const [toast, showToast] = useToast();

  const allowed = (canSeeEntries(access) && !access?.consolidatedOnly && !access?.requisitionsOnly) || actor.role === 'admin';
  if (!allowed) return <Navigate to="/finance" replace />;

  // A branch treasurer sees whole church projects and their own branch's.
  const visible = campaigns.filter((c) => {
    const d = state.projects[c.id];
    return actor.role !== 'branch-treasurer' || !d || d.branches === 'all' || d.branches.includes(actor.branchId!);
  });
  const campaign = visible.find((c) => c.id === campaignId);
  const canCreate = actor.role === 'admin' || actor.role === 'hq-finance' || (actor.role === 'branch-treasurer' && named);
  const totals = visible.map((c) => projectTotals(state, c, { pledges }));
  const shown = visible.filter((c) => filter === 'All' || projectStatus(state, c.id) === filter);

  if (campaignId && campaign) return <ProjectPage campaign={campaign} actor={actor} named={named} onEdit={() => setEditing(campaign)} editing={editing} setEditing={setEditing} />;

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Pledge projects"
        subtitle="Targets, pledges and what has come in. Members pledge in the app; finance records pledges made in church."
        tooltip="Received = paid on the paper pledge cards before October plus every confirmed pledge payment. Pledged amounts follow agreed changes."
        actions={
          canCreate && (
            <button type="button" onClick={() => setEditing('new')} className={heroPrimaryButtonClass} data-pp-new>
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              New project
            </button>
          )
        }
        overlapBelow
      />
      <KpiRow>
        <KpiTile float icon={<Target className="h-5 w-5" />} value={fmtGhs(visible.reduce((a, c) => a + c.target, 0))} label="Total targets" />
        <KpiTile float icon={<HandCoins className="h-5 w-5" />} value={fmtGhs(totals.reduce((a, t) => a + t.received, 0))} label="Received" />
        <KpiTile float icon={<Users className="h-5 w-5" />} value={fmtGhs(totals.reduce((a, t) => a + t.pledged, 0))} label="Pledged" />
        <KpiTile float icon={<BellRing className="h-5 w-5" />} value={fmtGhs(totals.reduce((a, t) => a + t.left, 0))} label="Left to give" />
      </KpiRow>

      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Status">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`h-9 rounded-full px-4 text-[12.5px] font-bold ${filter === f ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`} data-pp-filter={f}>
            {f}
          </button>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((c) => {
          const t = totals[visible.indexOf(c)];
          const d = state.projects[c.id];
          const pct = Math.min(100, Math.round((t.received / c.target) * 100));
          return (
            <button key={c.id} type="button" onClick={() => navigate(`/finance/pledges/${c.id}`)} className="overflow-hidden rounded-2xl border border-[#DDE0E6] bg-white text-left transition-shadow hover:shadow-[0_10px_30px_rgba(27,42,78,0.08)]" data-pp-card={c.id}>
              <div className="flex h-28 items-end justify-center bg-[#E8ECF5] pt-3">
                <Illustration name={artOf(state, c.id)} className="h-24 w-auto" />
              </div>
              <div className="p-6">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[16px] font-bold text-[#1B2A4E]">{c.name}</h3>
                  <StatusChip status={projectStatus(state, c.id)} />
                </div>
                <p className="mt-1 line-clamp-1 text-[12.5px] text-[#5C636B]">{c.purpose}</p>
                <p className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-[#5C636B]"><CalendarDays className="h-3.5 w-3.5" />{fmtDate(c.start)} to {fmtDate(c.end)} · {scopeWords(d)}</p>
                <p className="mt-4 text-[22px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(t.received)}</p>
                <p className="text-[12.5px] text-[#5C636B]">received of {fmtGhs(c.target)}</p>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.name} progress`}>
                  <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-3 flex justify-between text-[12.5px] font-semibold text-[#363F48]">
                  <span>{pct}%</span>
                  <span>{t.pledgers} {t.pledgers === 1 ? 'pledge' : 'pledges'}</span>
                </div>
              </div>
            </button>
          );
        })}
        {!shown.length && <p className="text-[13px] text-[#5C636B]">No {filter === 'All' ? '' : filter.toLowerCase()} projects.</p>}
      </div>
      {editing && <ProjectDrawer campaign={editing === 'new' ? null : editing} actor={actor} onClose={() => setEditing(null)} onSaved={showToast} />}
      <FinanceToast message={toast} />
    </div>
  );
}

function ProjectPage({ campaign, actor, named, onEdit, editing, setEditing }: { campaign: Campaign; actor: Actor; named: boolean; onEdit: () => void; editing: Campaign | 'new' | null; setEditing: (v: Campaign | 'new' | null) => void }) {
  const everyDays = useSettingValue<number>('finance.pledgeReminderDays') ?? 30;
  const navigate = useNavigate();
  const { pledges, remindPledgers, logAudit } = useFinance();
  const { state, ctx, run, read } = useLedger();
  const { accounts } = useGiving();
  const [toast, showToast] = useToast();
  const [standing, setStanding] = useState<'All' | PledgeStanding>('All');
  const [recording, setRecording] = useState(false);
  const [remind, setRemind] = useState<Pledge[] | null>(null);
  const [moving, setMoving] = useState<ProjectStatus | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const d = state.projects[campaign.id];
  const status = projectStatus(state, campaign.id);
  const t = projectTotals(state, campaign, { pledges });
  const manage = !!d && canManageProject(actor, d);
  const finance = (actor.role === 'hq-finance' || actor.role === 'branch-treasurer') && named;
  const rows = pledges.filter((p) => p.campaignId === campaign.id).map((p) => ({ p, s: pledgeStanding(state, p, DEMO_TODAY) }));
  const shown = rows.filter((r) => standing === 'All' || r.s.status === standing).sort((a, b) => b.s.left - a.s.left);
  const remindable = rows.filter((r) => r.s.status === 'Behind' && canRemind(state, r.p, DEMO_TODAY, everyDays)).map((r) => r.p);
  const changes = state.pledgeChanges.filter((c) => c.status === 'Requested' && rows.some((r) => r.p.id === c.pledgeId));
  const ids = new Set(rows.map((r) => r.p.id));
  const waiting = state.submissions.filter((x) => isLive(x) && x.items.some((i) => (i.pledgeId && ids.has(i.pledgeId)) || i.projectId === campaign.id));
  const payTo = optionsFor(accounts, d?.treasury ?? 'hq');
  const months = Object.keys(t.byMonth).sort().slice(-12);
  const peak = Math.max(1, ...months.map((m) => t.byMonth[m]));
  const logged = useRef('');

  // Opening the names behind a project is a view of individual giving: recorded.
  useEffect(() => {
    if (!named || logged.current === campaign.id) return;
    logged.current = campaign.id;
    logAudit('View individual giving', `${campaign.name} · pledges`, actor.name);
  }, [campaign.id, named]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (to: ProjectStatus) => {
    const r = run(setProjectStatus(read(), campaign.id, to, actor, ctx(), nowAt(), reason));
    if (!r.ok) return setError(r.why);
    setMoving(null);
    setReason('');
    setError('');
    showToast(r.held ? `Cancelled · ${fmtGhs(r.held)} received is flagged for finance to decide` : `${campaign.name}: ${to.toLowerCase()}`);
  };

  return (
    <div className="pb-10" data-pp-project={campaign.id}>
      <FinanceHeroCard
        title={campaign.name}
        status={<span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white/90" data-pp-status>{status}</span>}
        subtitle={campaign.purpose}
        actions={
          <>
            <button type="button" onClick={() => navigate('/finance/pledges')} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/22">
              <ArrowLeft className="h-4 w-4" />
              All projects
            </button>
            {manage && PROJECT_NEXT[status].length > 0 && (
              <button type="button" onClick={onEdit} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/22" data-pp-edit>
                <Pencil className="h-4 w-4" />
                Edit
              </button>
            )}
            {finance && status === 'Open' && (
              <button type="button" onClick={() => setRecording(true)} className={heroPrimaryButtonClass} data-pp-record>
                <Plus className="h-4 w-4" strokeWidth={2.6} />
                Record a pledge
              </button>
            )}
          </>
        }
        overlapBelow
      />
      <KpiRow>
        <KpiTile float icon={<Target className="h-5 w-5" />} value={fmtGhs(t.target)} label="Target" />
        <KpiTile float icon={<Users className="h-5 w-5" />} value={fmtGhs(t.pledged)} label={`Pledged by ${t.pledgers}`} />
        <KpiTile float icon={<HandCoins className="h-5 w-5" />} value={fmtGhs(t.received)} label={`Received · ${Math.round((t.received / t.target) * 100)}%`} />
        <KpiTile float icon={<BellRing className="h-5 w-5" />} value={fmtGhs(t.left)} label="Left to give" />
      </KpiRow>

      {status === 'Cancelled' && (
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-[#B03A33]/25 bg-[#B03A33]/6 p-5 text-[13px] text-[#363F48]" data-pp-cancelled>
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B03A33]" />
          <div>
            <p className="font-bold text-[#1B2A4E]">Cancelled{d?.cancelReason ? `: ${d.cancelReason}` : ''}</p>
            <p className="mt-1">It takes no new pledges or payments. {fmtGhs(t.received - t.before)} was received in the app’s records{t.before ? ` and ${fmtGhs(t.before)} on paper cards` : ''}. Finance decides what happens to it: refunds or moving it are done by reversal and a new entry. Nothing moves by itself.</p>
            {waiting.length > 0 && <p className="mt-1 font-semibold text-[#B03A33]">{waiting.length} logged {waiting.length === 1 ? 'payment is' : 'payments are'} still waiting in Payments to confirm.</p>}
          </div>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <FinCard title="Received each month" tooltip="Confirmed payments by the date paid. Paper card payments from before October are not by month.">
          {months.length ? (
            <div className="flex h-48 items-end justify-center gap-2" role="img" aria-label="Money received each month" data-pp-chart>
              {months.map((m) => (
                <div key={m} className="flex min-w-0 max-w-[88px] flex-1 flex-col items-center gap-1.5" title={`${monthShort(m)}: ${fmtGhs(t.byMonth[m])}`}>
                  <span className="text-[10.5px] font-semibold tabular-nums text-[#5C636B]">{Math.round(t.byMonth[m] / 100).toLocaleString()}</span>
                  <div className="w-full rounded-t-md bg-[#2B4373]" style={{ height: `${Math.max(4, (t.byMonth[m] / peak) * 140)}px` }} />
                  <span className="text-[11px] font-semibold text-[#5C636B]">{monthShort(m)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-[#5C636B]">Nothing received in the app yet.</p>
          )}
        </FinCard>

        <FinCard title="Details">
          <dl className="text-[13px]">
            {[
              ['Branches', scopeWords(d)],
              ['Received by', `${ledgerName(d?.treasury ?? 'hq')} treasury`],
              ['Payment details', payTo.length ? `${payTo.length} ${payTo.length === 1 ? 'way' : 'ways'} to pay, from Payment details` : 'None live yet: add them in Payment details'],
              ['Dates', `${fmtDate(campaign.start)} to ${fmtDate(campaign.end)}`],
              ['Members see progress', d?.showProgress ? 'Yes, as a share of the target' : 'No'],
              ['Suggested amounts', d?.suggested?.length ? d.suggested.map(fmtGhs).join(', ') : 'None'],
              ['Minimum', d?.minimum ? fmtGhs(d.minimum) : 'None'],
              ...(t.extra ? [['Extra giving above pledges', fmtGhs(t.extra)]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-t border-[#EEF1F6] py-2.5 first:border-0">
                <dt className="text-[#5C636B]">{k}</dt>
                <dd className="text-right font-semibold text-[#1B2A4E]">{v}</dd>
              </div>
            ))}
          </dl>
          {status === 'Closed' && <p className="mt-3 text-[12px] text-[#5C636B]">Closed to new pledges. Payments towards existing pledges still come in.</p>}
          {manage && PROJECT_NEXT[status].length > 0 && (
            <div className="mt-4 border-t border-[#EEF1F6] pt-4">
              {moving ? (
                <div className="space-y-3">
                  <p className="text-[13px] font-semibold text-[#1B2A4E]">{STATUS_ACTION[moving]}?</p>
                  {moving === 'Cancelled' && (
                    <>
                      <label htmlFor="pp-reason" className={labelClass}>Reason</label>
                      <input id="pp-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} data-pp-reason />
                      <p className="text-[12px] text-[#5C636B]">New pledges and payments stop. Money already received stays where it is for finance to decide on.</p>
                    </>
                  )}
                  {errorText(error)}
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setMoving(null); setError(''); }} className={ghostButton}>Back</button>
                    <button type="button" onClick={() => move(moving)} className={primaryButton} data-pp-move-confirm>{STATUS_ACTION[moving]}</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {PROJECT_NEXT[status].map((to) => (
                    <button key={to} type="button" onClick={() => (to === 'Cancelled' ? setMoving(to) : move(to))} className={to === 'Cancelled' ? ghostButton : secondaryButton} data-pp-move={to}>
                      {STATUS_ACTION[to]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </FinCard>
      </div>

      {finance && changes.length > 0 && (
        <FinCard className="mt-6" title="Changes asked for">
          <ul className="divide-y divide-[#EEF1F6]">
            {changes.map((c) => {
              const p = rows.find((r) => r.p.id === c.pledgeId)!.p;
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13px]" data-pp-change={c.id}>
                  <span>
                    <span className="font-bold text-[#1B2A4E]">{p.personName}</span> asks to {c.kind === 'cancel' ? 'cancel their pledge' : `lower it from ${fmtGhs(c.from)} to ${fmtGhs(c.to)}`}
                    {c.reason && <span className="block text-[#5C636B]">“{c.reason}”</span>}
                  </span>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => { const r = run(decidePledgeChange(read(), c.id, false, actor, nowAt())); if (r.ok) showToast('Kept as pledged'); }} className={ghostButton}>Keep as pledged</button>
                    <button type="button" onClick={() => { const r = run(decidePledgeChange(read(), c.id, true, actor, nowAt())); if (r.ok) showToast('Change agreed'); }} className={primaryButton} data-pp-agree>Agree</button>
                  </span>
                </li>
              );
            })}
          </ul>
        </FinCard>
      )}

      <FinCard
        className="mt-6"
        title="Pledges"
        tooltip="On track = given at least 90% of what the chosen dates expect by today. Members never see this, or anyone else's pledge."
        action={
          <div className="flex items-center gap-2">
            <select aria-label="Standing" value={standing} onChange={(e) => setStanding(e.target.value as typeof standing)} className={`${inputClass} h-10! w-auto!`}>
              {['All', 'On track', 'Behind', 'Completed', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}
            </select>
            {finance && (
              <button type="button" disabled={!remindable.length} onClick={() => setRemind(remindable)} title="Only members who want reminders, and not reminded in the last month" className={`${secondaryButton} h-10! inline-flex items-center gap-1.5 whitespace-nowrap`} data-pp-remind>
                <BellRing className="h-4 w-4" />
                <span className="hidden sm:inline">Send reminders{remindable.length ? ` (${remindable.length})` : ''}</span>
              </button>
            )}
          </div>
        }
      >
        {shown.length === 0 ? (
          <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#5C636B]">No pledges {standing === 'All' ? 'yet' : `marked ${standing.toLowerCase()}`}.</p>
        ) : (
          <div className="relative -mx-6 overflow-x-auto">
            <table className="w-full min-w-[880px] text-[13px]">
              <thead>
                <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                  <th className="px-6 py-2">Member</th>
                  <th className="px-3 py-2 text-right">Pledged</th>
                  <th className="px-3 py-2">How</th>
                  <th className="px-3 py-2 text-right">Given</th>
                  <th className="px-3 py-2 text-right">Left to give</th>
                  <th className="px-3 py-2">Next date</th>
                  <th className="px-6 py-2">Standing</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ p, s }) => (
                  <tr key={p.id} className="h-14 border-t border-[#EEF1F6]" data-pp-row={p.id}>
                    <td className="px-6 font-semibold text-[#1B2A4E]">
                      {named ? p.personName : <Restricted label="Member" />}
                      {s.pending && <span className="ml-2 text-[11px] font-semibold text-[#8A5A12]">change asked</span>}
                    </td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums text-[#363F48]">{named ? fmtGhs(s.amount) : '•••'}</td>
                    <td className="px-3 whitespace-nowrap text-[#363F48]">{SCHEDULE_WORDS[scheduleOf(p, state.pledgeTerms[p.id])]}</td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums text-[#363F48]">{named ? fmtGhs(s.paid) : '•••'}</td>
                    <td className="px-3 text-right font-bold whitespace-nowrap tabular-nums text-[#1B2A4E]">{named ? fmtGhs(s.left) : '•••'}</td>
                    <td className="px-3 whitespace-nowrap text-[#363F48]">{s.next && s.status !== 'Completed' ? fmtDate(s.next.date) : '—'}</td>
                    <td className="px-6"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${STANDING_STYLE[s.status]}`}>{s.status}</span></td>
                  </tr>
                ))}
                <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                  <td className="px-6">Total · {shown.length}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(shown.reduce((a, r) => a + r.s.amount, 0))}</td>
                  <td />
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(shown.reduce((a, r) => a + r.s.paid, 0))}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(shown.reduce((a, r) => a + r.s.left, 0))}</td>
                  <td colSpan={2} />
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[12px] text-[#8A919A]">Payments before October 2026 come from the paper pledge cards. From October, confirmed pledge payments count here and in the branch’s income.</p>
      </FinCard>

      {recording && <RecordPledgeDrawer campaign={campaign} actor={actor} onClose={() => setRecording(false)} onSaved={showToast} />}
      {editing && editing !== 'new' && <ProjectDrawer campaign={editing} actor={actor} onClose={() => setEditing(null)} onSaved={showToast} />}
      <Modal
        open={!!remind}
        onClose={() => setRemind(null)}
        title="Send kind reminders?"
        description={`${remind?.length ?? 0} ${remind?.length === 1 ? 'member wants' : 'members want'} reminders and ${remind?.length === 1 ? 'was' : 'were'} not reminded this month`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRemind(null)} className={ghostButton}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                const n = remindPledgers(remind!.map((p) => p.id), actor.name);
                setRemind(null);
                showToast(`${n} reminder${n === 1 ? '' : 's'} queued`);
              }}
              className={primaryButton}
              data-pp-remind-send
            >
              Send
            </button>
          </div>
        }
      >
        <p className="rounded-xl bg-[#F7F8FB] p-3 text-[13px] text-[#363F48]">
          "Dear {'{first_name}'}, thank you for your pledge to the {campaign.name}. This is a gentle reminder of your next date. God bless you. Gracefields Chapel"
        </p>
        <p className="mt-2 text-[12px] text-[#5C636B]">No amounts are shown in the message.</p>
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}

/** New project or edit: everything members and finance need. Whole church projects are received by HQ. */
function ProjectDrawer({ campaign, actor, onClose, onSaved }: { campaign: Campaign | null; actor: Actor; onClose: () => void; onSaved: (m: string) => void }) {
  const navigate = useNavigate();
  const { addCampaign, updateCampaign } = useFinance();
  const { state, run, read } = useLedger();
  const { accounts } = useGiving();
  const before = campaign ? state.projects[campaign.id] : undefined;
  const branchOnly = actor.role === 'branch-treasurer';
  const [name, setName] = useState(campaign?.name ?? '');
  const [purpose, setPurpose] = useState(campaign?.purpose ?? '');
  const [art, setArt] = useState<ArtName>(campaign ? artOf(state, campaign.id) : 'church');
  const [target, setTarget] = useState(campaign ? (campaign.target / 100).toFixed(2) : '');
  const [start, setStart] = useState(campaign?.start ?? DEMO_TODAY);
  const [end, setEnd] = useState(campaign?.end ?? '2027-12-31');
  const [whole, setWhole] = useState(branchOnly ? false : before ? before.branches === 'all' : true);
  const [branches, setBranches] = useState<LedgerId[]>(branchOnly ? [actor.branchId!] : before && before.branches !== 'all' ? before.branches : []);
  const [treasury, setTreasury] = useState<LedgerId>(branchOnly ? actor.branchId! : before?.treasury ?? 'hq');
  const [showProgress, setShowProgress] = useState(before?.showProgress ?? true);
  const [suggested, setSuggested] = useState(before?.suggested?.map((v) => v / 100).join(', ') ?? '');
  const [minimum, setMinimum] = useState(before?.minimum ? (before.minimum / 100).toFixed(2) : '');
  const [openNow, setOpenNow] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const pesewas = parseGhs(target);
  const suggestedP = suggested.split(',').map((x) => x.trim()).filter(Boolean).map((x) => parseGhs(x));
  const treasuries: LedgerId[] = whole ? ['hq'] : [...new Set<LedgerId>([...branches, 'hq'])];
  const payTo = optionsFor(accounts, whole ? 'hq' : treasury);
  const errors = { name: name.trim() ? '' : 'Name the project', target: pesewas ? '' : 'Enter a target above 0', end: end > start ? '' : 'The closing date must be after the opening date', suggested: suggestedP.some((x) => !x) ? 'Write amounts like 500, 1000' : '' };

  const save = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean) || !pesewas) return;
    const details: ProjectDetails = { status: before?.status ?? (openNow ? 'Open' : 'Draft'), branches: whole ? 'all' : branches, treasury: whole ? 'hq' : treasury, art, showProgress, ...(suggestedP.length ? { suggested: suggestedP as number[] } : {}), ...(parseGhs(minimum) ? { minimum: parseGhs(minimum)! } : {}) };
    // Check first, so a refused project never leaves a campaign behind.
    const check = saveProject(read(), campaign?.id ?? 'new', details, actor, nowAt());
    if (!check.ok) return setError(check.why);
    const fields = { name: name.trim(), purpose: purpose.trim(), target: pesewas, start, end };
    const id = campaign ? (updateCampaign(campaign.id, fields, actor.name), campaign.id) : addCampaign(fields, actor.name).id;
    run(saveProject(read(), id, details, actor, nowAt()));
    onSaved(campaign ? `${fields.name} saved` : `${fields.name} created${details.status === 'Open' ? ' and open for pledges' : ' as a draft'}`);
    onClose();
    if (!campaign) navigate(`/finance/pledges/${id}`);
  };
  const toggle = (b: LedgerId) => setBranches((all) => (all.includes(b) ? all.filter((x) => x !== b) : [...all, b]));

  return (
    <FinanceDrawer open title={campaign ? 'Edit project' : 'New project'} onClose={onClose} width="max-w-[560px]" footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton} data-pp-save>{campaign ? 'Save' : 'Create project'}</button></>}>
      <div className="space-y-4" data-pp-drawer>
        <div>
          <label htmlFor="pp-name" className={labelClass}>Name</label>
          <input id="pp-name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="For example Mission house" data-pp-name />
          {errorText(tried && errors.name)}
        </div>
        <div>
          <label htmlFor="pp-purpose" className={labelClass}>Purpose</label>
          <input id="pp-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className={inputClass} placeholder="One line members will read" />
        </div>
        <fieldset>
          <legend className={labelClass}>Picture</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {ART_NAMES.map((a) => (
              <button key={a} type="button" aria-pressed={art === a} aria-label={a} onClick={() => setArt(a)} className={`flex h-16 items-center justify-center rounded-xl border-2 bg-[#F7F8FB] ${art === a ? 'border-[#1B2A4E]' : 'border-transparent'}`}>
                <Illustration name={a} className="h-12 w-auto" />
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="pp-target" className={labelClass}>Target</label>
          <AmountInput id="pp-target" value={target} onChange={setTarget} />
          {errorText(tried && errors.target)}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="pp-start" className={labelClass}>Opens</label>
            <input id="pp-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="pp-end" className={labelClass}>Closes</label>
            <input id="pp-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
          </div>
        </div>
        {errorText(tried && errors.end)}
        {!branchOnly && (
          <fieldset className="space-y-2">
            <legend className={labelClass}>Who can pledge</legend>
            <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]"><input type="radio" checked={whole} onChange={() => setWhole(true)} className="accent-[#2B4373]" />Whole church</label>
            <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]"><input type="radio" checked={!whole} onChange={() => setWhole(false)} className="accent-[#2B4373]" data-pp-chosen />Chosen branches</label>
            {!whole && (
              <div className="flex flex-wrap gap-2 pl-6">
                {LEDGERS.filter((l) => l.id !== 'hq').map((l) => (
                  <button key={l.id} type="button" aria-pressed={branches.includes(l.id)} onClick={() => toggle(l.id)} className={`h-9 rounded-full px-3 text-[12.5px] font-bold ${branches.includes(l.id) ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] text-[#1B2A4E]'}`}>
                    {l.name}
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        )}
        <div>
          <label htmlFor="pp-treasury" className={labelClass}>Received by</label>
          <select id="pp-treasury" value={whole ? 'hq' : treasury} disabled={whole || branchOnly} onChange={(e) => setTreasury(e.target.value as LedgerId)} className={inputClass}>
            {treasuries.map((l) => <option key={l} value={l}>{ledgerName(l)} treasury</option>)}
          </select>
          <p className="mt-1 text-[12px] text-[#5C636B]">{whole ? 'Whole church projects go to HQ. A branch that receives money for it holds it to remit, through the usual transfers.' : 'Members pay using this treasury’s payment details.'} {payTo.length ? `${payTo.length} ${payTo.length === 1 ? 'way' : 'ways'} to pay are live.` : 'No payment details are live for it yet.'}</p>
        </div>
        <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
          <input type="checkbox" checked={showProgress} onChange={(e) => setShowProgress(e.target.checked)} className="h-4 w-4 accent-[#2B4373]" />
          Members see progress (a share of the target, never names or amounts)
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pp-suggested" className={labelClass}>Suggested amounts <span className="font-medium text-[#8A919A]">(optional)</span></label>
            <input id="pp-suggested" value={suggested} onChange={(e) => setSuggested(e.target.value)} className={inputClass} placeholder="500, 1000, 2000" />
            {errorText(tried && errors.suggested)}
          </div>
          <div>
            <label htmlFor="pp-min" className={labelClass}>Minimum <span className="font-medium text-[#8A919A]">(optional)</span></label>
            <AmountInput id="pp-min" value={minimum} onChange={setMinimum} />
          </div>
        </div>
        {!campaign && (
          <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} className="h-4 w-4 accent-[#2B4373]" data-pp-open-now />
            Open for pledges now (otherwise it is saved as a draft)
          </label>
        )}
        {errorText(error)}
      </div>
    </FinanceDrawer>
  );
}

/** A pledge made in church, for a member or a visitor. */
function RecordPledgeDrawer({ campaign, actor, onClose, onSaved }: { campaign: Campaign; actor: Actor; onClose: () => void; onSaved: (m: string) => void }) {
  const { run, read, ctx } = useLedger();
  const [query, setQuery] = useState('');
  const [giver, setGiver] = useState<{ id: string; name: string } | null>(null);
  const [visitor, setVisitor] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<ScheduleKind>('monthly');
  const [start, setStart] = useState(DEMO_TODAY);
  const [dates, setDates] = useState<string[]>([]);
  const [newDate, setNewDate] = useState('');
  const [reminders, setReminders] = useState(true);
  const [error, setError] = useState('');
  const candidates = useGiverSearch(query);
  const visitorId = useMemo(() => `pv-${Date.now().toString(36)}`, []);
  const save = () => {
    const who = visitor ? { id: visitorId, name: visitorName } : giver;
    if (!who || !who.name.trim()) return setError(visitor ? 'Enter the visitor’s name.' : 'Pick the member.');
    const r = run(makePledge(read(), { campaignId: campaign.id, memberId: who.id, memberName: who.name, amount: parseGhs(amount) ?? 0, schedule: kind, start, dates: kind === 'dates' ? dates : undefined, reminders }, actor, ctx(), nowAt()));
    if (!r.ok) return setError(r.why);
    onSaved(`${fmtGhs(r.pledge.amount)} pledge recorded · ${r.pledge.personName}`);
    onClose();
  };
  return (
    <FinanceDrawer open title="Record a pledge" subtitle={campaign.name} onClose={onClose} footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton} data-rp-save>Record pledge</button></>}>
      <div className="space-y-4">
        <div className="inline-flex rounded-full bg-[#F2F4F8] p-1" role="group" aria-label="Who pledged">
          {[false, true].map((v) => (
            <button key={String(v)} type="button" aria-pressed={visitor === v} onClick={() => setVisitor(v)} className={`h-9 rounded-full px-4 text-[12.5px] font-bold ${visitor === v ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E]'}`} data-rp-who={v ? 'visitor' : 'member'}>
              {v ? 'Visitor' : 'Member'}
            </button>
          ))}
        </div>
        {visitor ? (
          <div>
            <label htmlFor="rp-visitor" className={labelClass}>Visitor’s name</label>
            <input id="rp-visitor" value={visitorName} onChange={(e) => setVisitorName(e.target.value)} className={inputClass} data-rp-visitor />
          </div>
        ) : (
          <div>
            <label htmlFor="rp-member" className={labelClass}>Member</label>
            {giver ? (
              <div className="flex items-center justify-between rounded-xl border border-[#DDE0E6] px-3.5 py-2.5">
                <span className="text-[13.5px] font-bold text-[#1B2A4E]">{giver.name}</span>
                <button type="button" onClick={() => setGiver(null)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Change</button>
              </div>
            ) : (
              <>
                <input id="rp-member" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or membership no." className={inputClass} autoComplete="off" data-rp-search />
                {candidates.length > 0 && (
                  <ul className="mt-1 rounded-xl border border-[#DDE0E6] bg-white p-1" role="listbox" aria-label="Members">
                    {candidates.map((c) => (
                      <li key={c.id}>
                        <button type="button" role="option" aria-selected={false} onClick={() => setGiver({ id: c.id, name: c.name })} className="w-full rounded-lg px-3 py-2 text-left text-[13px] hover:bg-[#F7F8FB]" data-rp-pick={c.id}>
                          <span className="font-bold text-[#1B2A4E]">{c.name}</span> <span className="text-[#5C636B]">· {c.branch}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
        <div>
          <label htmlFor="rp-amount" className={labelClass}>Amount pledged</label>
          <AmountInput id="rp-amount" value={amount} onChange={setAmount} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="rp-kind" className={labelClass}>How</label>
            <select id="rp-kind" value={kind} onChange={(e) => setKind(e.target.value as ScheduleKind)} className={inputClass}>
              {KINDS.map((k) => <option key={k} value={k}>{k === 'dates' ? 'Own dates' : SCHEDULE_WORDS[k]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rp-start" className={labelClass}>{kind === 'once' ? 'Date' : 'Start'}</label>
            <input id="rp-start" type="date" value={start} max={campaign.end} onChange={(e) => setStart(e.target.value)} className={inputClass} />
          </div>
        </div>
        {kind === 'dates' && (
          <div>
            <label htmlFor="rp-date" className={labelClass}>Dates</label>
            <div className="flex gap-2">
              <input id="rp-date" type="date" min={start} max={campaign.end} value={newDate} onChange={(e) => setNewDate(e.target.value)} className={inputClass} />
              <button type="button" onClick={() => { if (newDate) setDates([...new Set([...dates, newDate])].sort()); setNewDate(''); }} className={secondaryButton}>Add</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {dates.map((x) => (
                <button key={x} type="button" onClick={() => setDates(dates.filter((y) => y !== x))} className="inline-flex h-8 items-center gap-1 rounded-full bg-[#E8ECF5] px-3 text-[12px] font-bold text-[#1B2A4E]" aria-label={`Remove ${fmtDate(x)}`}>
                  {fmtDate(x)}
                  <X className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
          <input type="checkbox" checked={reminders} onChange={(e) => setReminders(e.target.checked)} className="h-4 w-4 accent-[#2B4373]" />
          Kind reminders (at most once a month)
        </label>
        {errorText(error)}
      </div>
    </FinanceDrawer>
  );
}
