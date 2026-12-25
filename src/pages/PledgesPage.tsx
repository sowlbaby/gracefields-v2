import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowLeft, BellRing, CalendarDays, HandCoins, Plus, Target, Users } from 'lucide-react';
import { Modal } from '../components/ui';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { useGiverSearch } from '../components/finance/RecordIncomeDrawer';
import { canSeeEntries, financeAccess } from '../components/finance/financeAccess';
import { AmountInput, FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, HeroPhaseChip, KpiRow, KpiTile, Restricted, heroPrimaryButtonClass, useToast } from '../components/finance/financeUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { Campaign, DEMO_TODAY, Pledge, PledgeFrequency, fmtDate, fmtGhs, parseGhs, pledgeProgress } from '../data/financeData';
import { useIndividualGiving } from '../settings/useProcessRules';

const STATUS_STYLE = { 'On track': 'bg-[#3BA776]/12 text-[#23704C]', Behind: 'bg-[#E5534B]/12 text-[#B03A33]', Completed: 'bg-[#2B4373]/10 text-[#2B4373]' } as const;
const FREQUENCIES: PledgeFrequency[] = ['Weekly', 'Monthly', 'Quarterly', 'One-off'];

/** FN14: campaigns with targets, member pledges and automatic payment linking. */
export function PledgesPage() {
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const individual = useIndividualGiving();
  const { campaigns, pledges, entries, remindPledgers, logAudit } = useFinance();
  const [openId, setOpenId] = useState<string | null>(null);
  const [newCampaign, setNewCampaign] = useState(false);
  const [newPledge, setNewPledge] = useState(false);
  const [remind, setRemind] = useState<Pledge[] | null>(null);
  const [toast, showToast] = useToast();

  const rows = useMemo(() => pledges.map((p) => ({ p, ...pledgeProgress(p, entries) })), [pledges, entries]);
  if (!canSeeEntries(access) || access?.consolidatedOnly || access?.requisitionsOnly) return <Navigate to="/finance" replace />;

  // Names and individual amounts are for Treasury roles that may see them; others see totals.
  const named = individual;
  const canManage = !!access?.recordLedger && named;
  const campaign = campaigns.find((c) => c.id === openId);
  const totals = (c: Campaign) => {
    const mine = rows.filter((r) => r.p.campaignId === c.id);
    return { pledged: mine.reduce((a, r) => a + r.p.amount, 0), raised: mine.reduce((a, r) => a + r.paid, 0), count: mine.length, behind: mine.filter((r) => r.status === 'Behind') };
  };
  const all = campaigns.map(totals);

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title={campaign ? campaign.name : 'Pledges and campaigns'}
        status={<HeroPhaseChip phase={2} />}
        subtitle={campaign ? campaign.purpose : 'Targets, pledges and what has come in. Pledge income links to the pledge when it is recorded.'}
        tooltip="Raised = paid on the paper pledge cards before October plus every posted Pledges entry linked to the pledge."
        actions={
          campaign ? (
            <>
              <button type="button" onClick={() => setOpenId(null)} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/22">
                <ArrowLeft className="h-4 w-4" />
                All campaigns
              </button>
              {canManage && (
                <button type="button" onClick={() => setNewPledge(true)} className={heroPrimaryButtonClass}>
                  <Plus className="h-4 w-4" strokeWidth={2.6} />
                  Add pledge
                </button>
              )}
            </>
          ) : (
            canManage && (
              <button type="button" onClick={() => setNewCampaign(true)} className={heroPrimaryButtonClass}>
                <Plus className="h-4 w-4" strokeWidth={2.6} />
                New campaign
              </button>
            )
          )
        }
        overlapBelow
      />

      {!campaign ? (
        <>
          <KpiRow>
            <KpiTile float icon={<Target className="h-5 w-5" />} value={fmtGhs(campaigns.reduce((a, c) => a + c.target, 0))} label="Total targets" />
            <KpiTile float icon={<HandCoins className="h-5 w-5" />} value={fmtGhs(all.reduce((a, t) => a + t.raised, 0))} label="Raised" />
            <KpiTile float icon={<Users className="h-5 w-5" />} value={String(all.reduce((a, t) => a + t.count, 0))} label="Pledges" />
            <KpiTile float icon={<BellRing className="h-5 w-5" />} value={String(all.reduce((a, t) => a + t.behind.length, 0))} label="Behind schedule" />
          </KpiRow>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {campaigns.map((c, i) => {
              const t = all[i];
              const pct = Math.min(100, Math.round((t.raised / c.target) * 100));
              return (
                <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className="rounded-2xl border border-[#DDE0E6] bg-white p-6 text-left transition-shadow hover:shadow-[0_10px_30px_rgba(27,42,78,0.08)]">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[16px] font-bold text-[#1B2A4E]">{c.name}</h3>
                    <span className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#5C636B]">
                      <CalendarDays className="h-3.5 w-3.5" />
                      Ends {fmtDate(c.end)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-[12.5px] text-[#5C636B]">{c.purpose}</p>
                  <p className="mt-5 text-[22px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(t.raised)}</p>
                  <p className="text-[12.5px] text-[#5C636B]">raised of {fmtGhs(c.target)}</p>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.name} progress`}>
                    <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-3 flex justify-between text-[12.5px] font-semibold text-[#363F48]">
                    <span>{pct}%</span>
                    <span>{t.count} pledgers{t.behind.length ? ` · ${t.behind.length} behind` : ''}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <CampaignDetail
          campaign={campaign}
          rows={rows.filter((r) => r.p.campaignId === campaign.id)}
          named={named}
          canManage={canManage}
          onRemind={(list) => setRemind(list)}
          onOpenNames={() => logAudit('View individual giving', `${campaign.name} · pledges`, role.personaName)}
        />
      )}

      {canManage && <NewCampaignDrawer open={newCampaign} onClose={() => setNewCampaign(false)} by={role.personaName} onSaved={showToast} />}
      {canManage && campaign && <NewPledgeDrawer open={newPledge} onClose={() => setNewPledge(false)} campaign={campaign} by={role.personaName} onSaved={showToast} />}
      <Modal
        open={!!remind}
        onClose={() => setRemind(null)}
        title="Send pledge reminders?"
        description={`${remind?.length ?? 0} pledger${remind?.length === 1 ? '' : 's'} behind schedule`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRemind(null)} className={ghostButton}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                const n = remindPledgers(remind!.map((p) => p.id), role.personaName);
                setRemind(null);
                showToast(`${n} SMS reminder${n === 1 ? '' : 's'} queued`);
              }}
              className={primaryButton}
            >
              Send SMS
            </button>
          </div>
        }
      >
        <p className="rounded-xl bg-[#F7F8FB] p-3 text-[13px] text-[#363F48]">
          "Dear {'{first_name}'}, thank you for your pledge to the {campaign?.name}. Your balance is GHS {'{balance}'}. God bless you. Gracefields Chapel"
        </p>
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}

type Row = { p: Pledge; paid: number; balance: number; expected: number; status: 'Completed' | 'On track' | 'Behind' };

function CampaignDetail({ campaign, rows, named, canManage, onRemind, onOpenNames }: { campaign: Campaign; rows: Row[]; named: boolean; canManage: boolean; onRemind: (p: Pledge[]) => void; onOpenNames: () => void }) {
  const [filter, setFilter] = useState<'All' | Row['status']>('All');
  useEffect(() => {
    if (named) onOpenNames();
  }, [campaign.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = rows.filter((r) => filter === 'All' || r.status === filter).sort((a, b) => b.balance - a.balance);
  const behind = rows.filter((r) => r.status === 'Behind');
  const raised = rows.reduce((a, r) => a + r.paid, 0);
  const pledged = rows.reduce((a, r) => a + r.p.amount, 0);
  return (
    <>
      <KpiRow>
        <KpiTile float icon={<Target className="h-5 w-5" />} value={fmtGhs(campaign.target)} label="Target" />
        <KpiTile float icon={<HandCoins className="h-5 w-5" />} value={fmtGhs(raised)} label={`Raised · ${Math.round((raised / campaign.target) * 100)}%`} />
        <KpiTile float icon={<Users className="h-5 w-5" />} value={fmtGhs(pledged)} label={`Pledged by ${rows.length}`} />
        <KpiTile float icon={<BellRing className="h-5 w-5" />} value={String(behind.length)} label="Behind schedule" />
      </KpiRow>
      <FinCard
        className="mt-8"
        title="Pledges"
        tooltip="On track = paid at least 90% of what the schedule expects by today. One-off pledges are due on the end date."
        action={
          <div className="flex items-center gap-2">
            <select aria-label="Status" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className={`${inputClass} !h-10 !w-auto`}>
              {['All', 'On track', 'Behind', 'Completed'].map((s) => <option key={s}>{s}</option>)}
            </select>
            {canManage && (
              <button type="button" disabled={!behind.length} onClick={() => onRemind(behind.map((r) => r.p))} className={`${secondaryButton} !h-10 inline-flex items-center gap-1.5 whitespace-nowrap`}>
                <BellRing className="h-4 w-4" />
                <span className="hidden sm:inline">Remind behind</span>
              </button>
            )}
          </div>
        }
      >
        {shown.length === 0 ? (
          <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#5C636B]">No pledges {filter === 'All' ? 'yet' : `marked ${filter.toLowerCase()}`}.</p>
        ) : (
          <div className="relative -mx-6 overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead>
                <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                  <th className="px-6 py-2">Member</th>
                  <th className="px-3 py-2 text-right">Pledged</th>
                  <th className="px-3 py-2">Schedule</th>
                  <th className="px-3 py-2 text-right">Paid</th>
                  <th className="px-3 py-2 text-right">Balance</th>
                  <th className="px-6 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.p.id} className="h-14 border-t border-[#EEF1F6]">
                    <td className="px-6 font-semibold text-[#1B2A4E]">
                      {named ? r.p.personName : <Restricted label="Member" />}
                      {r.p.lastReminder && <span className="ml-2 text-[11px] font-semibold text-[#8A919A]">reminded</span>}
                    </td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums text-[#363F48]">{named ? fmtGhs(r.p.amount) : '•••'}</td>
                    <td className="px-3 whitespace-nowrap text-[#363F48]">{r.p.frequency} · to {fmtDate(r.p.end)}</td>
                    <td className="px-3 text-right whitespace-nowrap tabular-nums text-[#363F48]">{named ? fmtGhs(r.paid) : '•••'}</td>
                    <td className="px-3 text-right font-bold whitespace-nowrap tabular-nums text-[#1B2A4E]">{named ? fmtGhs(r.balance) : '•••'}</td>
                    <td className="px-6"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${STATUS_STYLE[r.status]}`}>{r.status}</span></td>
                  </tr>
                ))}
                <tr className="h-14 border-t-2 border-[#DDE0E6] font-bold text-[#1B2A4E]">
                  <td className="px-6">Total · {shown.length}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(shown.reduce((a, r) => a + r.p.amount, 0))}</td>
                  <td />
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(shown.reduce((a, r) => a + r.paid, 0))}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">{fmtGhs(shown.reduce((a, r) => a + r.balance, 0))}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[12px] text-[#8A919A]">Payments before October 2026 come from the paper pledge cards. From October, Pledges income recorded against a member links here automatically.</p>
      </FinCard>
    </>
  );
}

function NewCampaignDrawer({ open, onClose, by, onSaved }: { open: boolean; onClose: () => void; by: string; onSaved: (m: string) => void }) {
  const { addCampaign } = useFinance();
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [target, setTarget] = useState('');
  const [end, setEnd] = useState('2027-12-31');
  const [tried, setTried] = useState(false);
  const pesewas = parseGhs(target);
  const errors = { name: name.trim() ? '' : 'Name the campaign', target: pesewas ? '' : 'Enter a target above 0', end: end > DEMO_TODAY ? '' : 'End date must be in the future' };
  const save = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean) || !pesewas) return;
    addCampaign({ name: name.trim(), purpose: purpose.trim(), target: pesewas, start: DEMO_TODAY, end }, by);
    onSaved(`${name.trim()} created`);
    setName('');
    setPurpose('');
    setTarget('');
    setTried(false);
    onClose();
  };
  return (
    <FinanceDrawer open={open} onClose={onClose} title="New campaign" footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton}>Create campaign</button></>}>
      <div>
        <label htmlFor="cp-name" className={labelClass}>Name</label>
        <input id="cp-name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. Mission house" />
        {errorText(tried && errors.name)}
      </div>
      <div>
        <label htmlFor="cp-purpose" className={labelClass}>Purpose <span className="font-medium text-[#8A919A]">(optional)</span></label>
        <input id="cp-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="cp-target" className={labelClass}>Target</label>
        <AmountInput id="cp-target" value={target} onChange={setTarget} />
        {errorText(tried && errors.target)}
      </div>
      <div>
        <label htmlFor="cp-end" className={labelClass}>End date</label>
        <input id="cp-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
        {errorText(tried && errors.end)}
      </div>
    </FinanceDrawer>
  );
}

function NewPledgeDrawer({ open, onClose, campaign, by, onSaved }: { open: boolean; onClose: () => void; campaign: Campaign; by: string; onSaved: (m: string) => void }) {
  const { addPledge, pledges } = useFinance();
  const [query, setQuery] = useState('');
  const [member, setMember] = useState<{ id: string; name: string } | null>(null);
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<PledgeFrequency>('Monthly');
  const [start, setStart] = useState(DEMO_TODAY);
  const [end, setEnd] = useState(campaign.end);
  const [tried, setTried] = useState(false);
  const candidates = useGiverSearch(query);
  const pesewas = parseGhs(amount);
  const existing = member && pledges.find((p) => p.campaignId === campaign.id && p.personId === member.id);
  const errors = { member: member ? (existing ? 'This member already has a pledge in this campaign' : '') : 'Pick the member', amount: pesewas ? '' : 'Enter an amount above 0', end: end > start ? '' : 'End must be after start' };
  const save = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean) || !pesewas || !member) return;
    addPledge({ campaignId: campaign.id, personId: member.id, personName: member.name, amount: pesewas, frequency, start, end, createdBy: by });
    onSaved(`${fmtGhs(pesewas)} pledge added · ${member.name}`);
    setMember(null);
    setQuery('');
    setAmount('');
    setTried(false);
    onClose();
  };
  return (
    <FinanceDrawer open={open} onClose={onClose} title="Add pledge" subtitle={campaign.name} footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton}>Add pledge</button></>}>
      <div>
        <label htmlFor="pl-member" className={labelClass}>Member</label>
        {member ? (
          <div className="flex items-center justify-between rounded-xl border border-[#DDE0E6] px-3.5 py-2.5">
            <span className="text-[13.5px] font-bold text-[#1B2A4E]">{member.name}</span>
            <button type="button" onClick={() => setMember(null)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Change</button>
          </div>
        ) : (
          <>
            <input id="pl-member" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or membership no." className={inputClass} autoComplete="off" />
            {candidates.length > 0 && (
              <ul className="mt-1 rounded-xl border border-[#DDE0E6] bg-white p-1" role="listbox" aria-label="Members">
                {candidates.map((c) => (
                  <li key={c.id}>
                    <button type="button" role="option" aria-selected={false} onClick={() => setMember({ id: c.id, name: c.name })} className="w-full rounded-lg px-3 py-2 text-left text-[13px] hover:bg-[#F7F8FB]">
                      <span className="font-bold text-[#1B2A4E]">{c.name}</span> <span className="text-[#5C636B]">· {c.branch}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {errorText(tried && errors.member)}
      </div>
      <div>
        <label htmlFor="pl-amount" className={labelClass}>Amount pledged</label>
        <AmountInput id="pl-amount" value={amount} onChange={setAmount} />
        {errorText(tried && errors.amount)}
      </div>
      <div>
        <label htmlFor="pl-freq" className={labelClass}>Frequency</label>
        <select id="pl-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as PledgeFrequency)} className={inputClass}>
          {FREQUENCIES.map((f) => <option key={f}>{f}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="pl-start" className={labelClass}>Start</label>
          <input id="pl-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="pl-end" className={labelClass}>End</label>
          <input id="pl-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
          {errorText(tried && errors.end)}
        </div>
      </div>
      {pesewas && frequency !== 'One-off' && end > start && (
        <p className="rounded-xl bg-[#2B4373]/8 px-3 py-2 text-[12px] font-semibold text-[#2B4373]">
          About {fmtGhs(Math.round(pesewas / Math.max(1, Math.round((Date.parse(end) - Date.parse(start)) / ({ Weekly: 7, Monthly: 30.4, Quarterly: 91.3 }[frequency] * 864e5)))))} per {frequency === 'Weekly' ? 'week' : frequency === 'Monthly' ? 'month' : 'quarter'}.
        </p>
      )}
    </FinanceDrawer>
  );
}
