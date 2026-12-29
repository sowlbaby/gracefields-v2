import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertTriangle, Plus } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { canSeeEntries, financeAccess, financeRole } from '../components/finance/financeAccess';
import { ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, useToast } from '../components/finance/financeUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { LEDGERS, LedgerId, MOMO_NETWORKS, MomoNetwork, fmtGhs } from '../data/financeData';
import {
  addAccount,
  approveAccount,
  changeDetails,
  checkAgain,
  detailsOf,
  GivingAccount,
  PayDetails,
  PayState,
  PROVIDER_IDS,
  ProviderId,
  PROVIDERS,
  rejectAccount,
  Result,
  setOn,
  STATE_WORDS,
  waitingApproval,
} from '../giving/giving';
import { readGiving, useGiving, writeGiving } from '../giving/store';

const TONE: Record<PayState, string> = {
  successful: 'bg-[#3BA776]/12 text-[#2C7D58]',
  waiting: 'bg-[#EEF1F6] text-[#2B4373]',
  checking: 'bg-[#F0A23B]/15 text-[#8A5A12]',
  failed: 'bg-[#B03A33]/10 text-[#B03A33]',
  cancelled: 'bg-[#EEF1F6] text-[#5C636B]',
};
const ways = (d: PayDetails) => [...d.networks.map((n) => `${n} MoMo`), ...(d.card ? ['Card'] : [])].join(', ') || 'None';
const fee = (d: PayDetails) => (d.feePercent ? `${d.feePercent}% · ${d.feePaidBy === 'giver' ? 'giver adds it' : 'church pays'}` : 'No fee');
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Online giving for Treasury: each branch's payment accounts with the providers the church uses (MoMo API,
 * Paystack, PaySwitch, Moolre), the approvals, and every online payment with its state.
 * SERVER: secret keys are entered on the server only, never on this page.
 */
export function GivingAccountsPage() {
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const fr = financeRole(roleId);
  const { accounts, payments } = useGiving();
  const ledgers = useMemo(() => LEDGERS.filter((l) => access?.views.includes(l.id)), [access]);
  const [ledgerId, setLedgerId] = useState<LedgerId>(ledgers[0]?.id ?? 'ahodwo');
  const [editing, setEditing] = useState<GivingAccount | 'new' | null>(null);
  const [toast, showToast] = useToast();

  if (!access || !(canSeeEntries(access) || fr.isGO) || access.statusOnly) return <Navigate to="/finance" replace />;

  const me = role.personaName;
  // The Church Treasurer runs every branch; a branch treasurer runs their own. Approvals are church level.
  const canEdit = fr.isChurchTreasurer || (roleId === 'treasurer' && access.recordLedger === ledgerId);
  const isApprover = fr.isChurchTreasurer || fr.isGO;
  const mine = accounts.filter((a) => a.ledgerId === ledgerId);
  const waiting = accounts.filter((a) => waitingApproval(a) && access.views.includes(a.ledgerId));
  const branchPayments = payments.filter((p) => p.ledgerId === ledgerId).slice().reverse();
  const now = () => new Date().toISOString();
  const run = (r: Result<GivingAccount>, done: string) => {
    if (!r.ok) return showToast(r.why);
    writeGiving({ accounts: r.accounts });
    showToast(done);
  };

  return (
    <div className="pb-10" data-giving-accounts>
      <FinanceHeroCard
        title="Online giving"
        subtitle="Each branch's payment accounts, and every gift given in the app. Gifts are recorded only when the provider confirms them."
        toolbar={
          ledgers.length > 1 ? (
            <select value={ledgerId} onChange={(e) => setLedgerId(e.target.value as LedgerId)} aria-label="Branch" className="h-10 rounded-full border border-white/30 bg-white/10 px-4 text-[13px] font-bold text-white" data-giving-branch>
              {ledgers.map((l) => (
                <option key={l.id} value={l.id} className="text-[#1B2A4E]">
                  {l.name}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      {accounts.some((a) => a.testMode) && (
        <p className="mt-6 flex items-start gap-2 rounded-2xl bg-[#F0A23B]/12 px-4 py-3 text-[13px] font-semibold text-[#8A5A12]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Test mode: payments use the providers' test systems and no money moves. Accounts go live once the server holds the providers' keys.
        </p>
      )}

      {waiting.length > 0 && (
        <FinCard title="Waiting for approval" className="mt-6">
          <ul className="divide-y divide-[#EEF1F6]" data-giving-waiting>
            {waiting.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 text-[13px]">
                  <p className="font-bold text-[#1B2A4E]">
                    {PROVIDERS[a.provider].name} · {LEDGERS.find((l) => l.id === a.ledgerId)!.name} · {a.pending ? 'changed payment details' : 'new account'}
                  </p>
                  <p className="text-[#5C636B]">
                    Pays out to {(a.pending?.details ?? a).settlesTo} · by {a.pending?.by ?? a.proposedBy}
                    {a.pending && <span className="block">Now: {a.settlesTo}</span>}
                  </p>
                </div>
                {isApprover && (
                  <div className="flex gap-2">
                    <button type="button" className={secondaryButton} onClick={() => run(rejectAccount(readGiving().accounts, a.id, me, isApprover, now()), 'Refused.')} data-giving-refuse>
                      Refuse
                    </button>
                    <button type="button" className={primaryButton} onClick={() => run(approveAccount(readGiving().accounts, a.id, me, isApprover, now()), 'Approved.')} data-giving-approve>
                      Approve
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </FinCard>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1fr]">
        <FinCard
          title={`Payment accounts · ${LEDGERS.find((l) => l.id === ledgerId)!.name}`}
          action={
            canEdit && (
              <button type="button" className={secondaryButton} onClick={() => setEditing('new')} data-giving-add>
                <Plus className="mr-1 inline h-4 w-4" />
                Add account
              </button>
            )
          }
        >
          {mine.length ? (
            <ul className="space-y-3">
              {mine.map((a, i) => (
                <li key={a.id} className="rounded-xl border border-[#EEF1F6] p-4 text-[13px]" data-giving-account={a.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[14px] font-bold text-[#1B2A4E]">
                      {i + 1}. {PROVIDERS[a.provider].name}
                    </p>
                    <span className="flex gap-1.5">
                      {a.testMode && <span className="rounded-full bg-[#F0A23B]/15 px-2.5 py-0.5 text-[11.5px] font-bold text-[#8A5A12]">Test mode</span>}
                      <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${a.status === 'Live' ? 'bg-[#3BA776]/12 text-[#2C7D58]' : 'bg-[#EEF1F6] text-[#5C636B]'}`}>{a.status}</span>
                    </span>
                  </div>
                  <dl className="mt-2 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-[#363F48]">
                    <dt className="text-[#5C636B]">Takes</dt>
                    <dd>{ways(a)}</dd>
                    <dt className="text-[#5C636B]">{PROVIDERS[a.provider].idLabel.split(' or ')[0]}</dt>
                    <dd className="font-mono">{a.merchantId}</dd>
                    <dt className="text-[#5C636B]">Pays out to</dt>
                    <dd>{a.settlesTo}</dd>
                    <dt className="text-[#5C636B]">Fee</dt>
                    <dd>{fee(a)}</dd>
                    <dt className="text-[#5C636B]">Secret key</dt>
                    <dd>Kept on the server only</dd>
                  </dl>
                  {a.pending && <p className="mt-2 font-semibold text-[#8A5A12]">New details waiting for approval. Members still pay into the account above.</p>}
                  {canEdit && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={secondaryButton} onClick={() => setEditing(a)} data-giving-edit>
                        Change details
                      </button>
                      {a.status !== 'Waiting approval' && (
                        <button type="button" className={ghostButton} onClick={() => run(setOn(readGiving().accounts, a.id, a.status !== 'Live', me, now()), a.status === 'Live' ? 'Turned off. Members no longer see it.' : 'Turned on.')} data-giving-toggle>
                          {a.status === 'Live' ? 'Turn off' : 'Turn on'}
                        </button>
                      )}
                    </div>
                  )}
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[12px] font-semibold text-[#5C636B]">History</summary>
                    <ol className="mt-1 space-y-0.5 text-[12px] text-[#5C636B]">
                      {[...a.history].reverse().map((h, j) => (
                        <li key={j}>
                          {when(h.at)} · {h.action} · {h.by}
                        </li>
                      ))}
                    </ol>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-[#5C636B]">No accounts yet. Members of this branch see the ways to give instead.</p>
          )}
          <p className="mt-3 text-[12px] text-[#5C636B]">Members are offered each way to pay through the first live account that takes it, in this order.</p>
        </FinCard>

        <FinCard title="Online payments">
          {branchPayments.length ? (
            <ul className="divide-y divide-[#EEF1F6]" data-giving-payments>
              {branchPayments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]" data-giving-payment={p.state}>
                  <div className="min-w-0">
                    <p className="font-bold text-[#1B2A4E]">
                      {access.individual ? p.giverName : 'Named giver'} · {fmtGhs(p.amount)} {p.category.toLowerCase()}
                    </p>
                    <p className="text-[#5C636B]">
                      {when(p.createdAt)} · {PROVIDERS[p.provider].name} · {p.kind === 'momo' ? `${p.network} MoMo ${p.phoneMasked}` : 'Card'} · {p.providerRef ?? p.reference}
                      {p.entryId ? ' · in the ledger' : ''}
                    </p>
                  </div>
                  <span className="flex items-center gap-2">
                    {p.state === 'checking' && canEdit && (
                      <button type="button" className={ghostButton} onClick={() => writeGiving({ payments: checkAgain(readGiving().payments, p.id, now()) })}>
                        Check with provider
                      </button>
                    )}
                    <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${TONE[p.state]}`}>{STATE_WORDS[p.state]}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-[#5C636B]">No online gifts for this branch yet.</p>
          )}
        </FinCard>
      </div>

      {editing && (
        <AccountForm
          ledgerId={ledgerId}
          account={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(provider, details, testMode) => {
            const r = editing === 'new' ? addAccount(readGiving().accounts, { ledgerId, provider, testMode, ...details }, me, now()) : changeDetails(readGiving().accounts, editing.id, details, me, now());
            if (!r.ok) return r.why;
            writeGiving({ accounts: r.accounts });
            setEditing(null);
            showToast(editing === 'new' ? 'Added. It needs approval before members can use it.' : r.value.pending ? 'Saved. The new details need approval; members still pay into the old ones.' : 'Saved.');
            return null;
          }}
        />
      )}
      <FinanceToast message={toast} />
    </div>
  );
}

function AccountForm({ ledgerId, account, onClose, onSave }: { ledgerId: LedgerId; account?: GivingAccount; onClose: () => void; onSave: (p: ProviderId, d: PayDetails, testMode: boolean) => string | null }) {
  const [provider, setProvider] = useState<ProviderId>(account?.provider ?? 'paystack');
  const [d, setD] = useState<PayDetails>(account ? detailsOf(account.pending?.details ?? account) : { merchantId: '', settlesTo: '', networks: [], card: false, feePercent: 0, feePaidBy: 'church' });
  const [error, setError] = useState('');
  const p = PROVIDERS[provider];
  const toggleNet = (n: MomoNetwork) => setD({ ...d, networks: d.networks.includes(n) ? d.networks.filter((x) => x !== n) : [...d.networks, n] });
  return (
    <FinCard title={account ? `Change ${p.name} details` : `Add an account for ${LEDGERS.find((l) => l.id === ledgerId)!.name}`} className="mt-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="ga-provider" className={labelClass}>Provider</label>
          <select id="ga-provider" value={provider} disabled={!!account} onChange={(e) => setProvider(e.target.value as ProviderId)} className={inputClass}>
            {PROVIDER_IDS.map((id) => (
              <option key={id} value={id}>
                {PROVIDERS[id].name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ga-id" className={labelClass}>{p.idLabel}</label>
          <input id="ga-id" value={d.merchantId} onChange={(e) => setD({ ...d, merchantId: e.target.value })} className={`${inputClass} font-mono`} autoComplete="off" />
          <p className="mt-1 text-[12px] text-[#5C636B]">Public id only. Secret keys are entered on the server.</p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="ga-settles" className={labelClass}>Pays out to (bank account or wallet)</label>
          <input id="ga-settles" value={d.settlesTo} onChange={(e) => setD({ ...d, settlesTo: e.target.value })} className={inputClass} placeholder="Bank, branch, account name and number" />
        </div>
        <fieldset className="sm:col-span-2">
          <legend className={labelClass}>Takes</legend>
          <div className="flex flex-wrap gap-2">
            {p.kinds.includes('momo') &&
              MOMO_NETWORKS.map((n) => (
                <label key={n} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F2F4F8] px-3.5 text-[13px] font-semibold text-[#1B2A4E]">
                  <input type="checkbox" checked={d.networks.includes(n)} onChange={() => toggleNet(n)} />
                  {n} MoMo
                </label>
              ))}
            {p.kinds.includes('card') && (
              <label className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F2F4F8] px-3.5 text-[13px] font-semibold text-[#1B2A4E]">
                <input type="checkbox" checked={d.card} onChange={() => setD({ ...d, card: !d.card })} />
                Card
              </label>
            )}
          </div>
        </fieldset>
        <div>
          <label htmlFor="ga-fee" className={labelClass}>Provider fee (%)</label>
          <input id="ga-fee" inputMode="decimal" value={String(d.feePercent)} onChange={(e) => setD({ ...d, feePercent: Number(e.target.value) || 0 })} className={inputClass} />
        </div>
        <div>
          <label htmlFor="ga-payer" className={labelClass}>Who pays the fee</label>
          <select id="ga-payer" value={d.feePaidBy} onChange={(e) => setD({ ...d, feePaidBy: e.target.value as PayDetails['feePaidBy'] })} className={inputClass}>
            <option value="church">The church</option>
            <option value="giver">The giver adds it</option>
          </select>
        </div>
      </div>
      {error && <p className="mt-3 text-[12.5px] font-semibold text-[#B03A33]" role="alert">{error}</p>}
      <p className="mt-3 text-[12px] text-[#5C636B]">{account?.status === 'Live' ? 'Changes to a live account need approval by someone else. Members keep paying into the current details until then.' : 'A new account needs approval by someone else before members can use it.'}</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={ghostButton} onClick={onClose}>Cancel</button>
        <button type="button" className={primaryButton} onClick={() => setError(onSave(provider, d, account?.testMode ?? true) ?? '')} data-giving-save>
          {account ? 'Save changes' : 'Add account'}
        </button>
      </div>
    </FinCard>
  );
}
