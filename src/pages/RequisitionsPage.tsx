import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, CircleDollarSign, Clock, Info, Paperclip, Plus, Trash2 } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeAccess, financeRole } from '../components/finance/financeAccess';
import { AmountInput, AttachmentField, FinanceDrawer, MethodPicker, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinanceHeroCard, HeroPhaseChip, KpiRow, KpiTile, heroPrimaryButtonClass, useToast } from '../components/finance/financeUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { RequisitionAction, useFinance } from '../context/FinanceContext';
import {
  Attachment,
  DEMO_TODAY,
  DEPARTMENTS,
  ExpenseCategory,
  Method,
  MomoNetwork,
  REFERENCE_LABEL,
  REQUISITION_COLUMNS,
  REQUISITION_THRESHOLDS,
  Requisition,
  RequisitionStatus,
  fmtDate,
  fmtDateTime,
  fmtGhs,
  ledgerName,
  parseGhs,
  requisitionApprover,
  requisitionTotal,
} from '../data/financeData';
import { UserRoleId } from '../types';
import { useFinanceLists } from '../settings/useProcessRules';

const COLUMN_TONE: Record<RequisitionStatus, string> = {
  Draft: 'bg-[#ECEEF2] text-[#5C636B]',
  'With HOD': 'bg-[#2B4373]/10 text-[#2B4373]',
  'With Admin': 'bg-[#2B4373]/10 text-[#2B4373]',
  'Awaiting approval': 'bg-[#F0A23B]/15 text-[#8A5A12]',
  Approved: 'bg-[#A6CE39]/25 text-[#4F6B12]',
  Paid: 'bg-[#3BA776]/12 text-[#23704C]',
  Rejected: 'bg-[#E5534B]/12 text-[#B03A33]',
};

const ageDays = (iso: string) => Math.max(0, Math.round((Date.parse(`${DEMO_TODAY}T12:00:00Z`) - Date.parse(iso)) / 864e5));
const ageLabel = (iso: string) => {
  const d = ageDays(iso);
  return d === 0 ? 'today' : `${d}d`;
};

/** The step this role can take on a requisition right now, if any. */
function nextStep(r: Requisition, roleId: UserRoleId, department?: string): { action: RequisitionAction; label: string } | null {
  const role = financeRole(roleId);
  const access = financeAccess(roleId);
  if (r.status === 'Draft' && role.isHod && r.department === department) return { action: 'submit', label: 'Submit' };
  if (r.status === 'With HOD' && role.isHod && r.department === department) return { action: 'hod', label: 'Approve as HOD' };
  if (r.status === 'With Admin' && role.isHeadAdmin) return { action: 'admin', label: 'Reviewed, send for approval' };
  if (r.status === 'Awaiting approval') {
    const who = requisitionApprover(requisitionTotal(r));
    if ((who === 'Resident Pastor' && role.isPastor) || (who === 'Church Treasurer' && role.isChurchTreasurer) || (who === 'General Overseer' && role.isGO)) return { action: 'approve', label: 'Approve' };
  }
  if (r.status === 'Approved' && access?.recordLedger === r.ledgerId) return { action: 'pay', label: 'Pay' };
  return null;
}

/** FN15: department requests through HOD, Administration and an approver chosen by amount; paying creates the expense. */
export function RequisitionsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { requisitions } = useFinance();
  const [openId, setOpenId] = useState<string | null>(null);
  const [raising, setRaising] = useState(false);
  const [toast, showToast] = useToast();

  useEffect(() => {
    if (params.get('new') === '1') {
      setRaising(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  // Heads of department see their department; branch roles their ledger; HQ roles everything.
  const visible = useMemo(
    () =>
      requisitions.filter((r) => {
        if (access?.requisitionsOnly) return r.department === access.department;
        if (access && !access.views.includes('church')) return access.views.includes(r.ledgerId);
        return true;
      }),
    [requisitions, access],
  );
  if (!access || access.countOnly || access.statusOnly || access.consolidatedOnly) return <Navigate to="/finance" replace />;

  const canRaise = financeRole(roleId).isHod;
  const mine = visible.filter((r) => nextStep(r, roleId, access.department));
  const open = requisitions.find((r) => r.id === openId) ?? null;
  const live = visible.filter((r) => r.status !== 'Paid' && r.status !== 'Rejected');

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Requisitions"
        status={<HeroPhaseChip phase={2} />}
        chip={access.requisitionsOnly ? `${access.department} department` : undefined}
        subtitle="Raise > HOD > Administration > approver by amount > paid. Paying posts the expense automatically."
        tooltip={`Final approver by amount (to confirm): up to ${fmtGhs(REQUISITION_THRESHOLDS.pastor)} Resident Pastor, up to ${fmtGhs(REQUISITION_THRESHOLDS.treasurer)} Church Treasurer, above that the General Overseer.`}
        actions={
          canRaise && (
            <button type="button" onClick={() => setRaising(true)} className={heroPrimaryButtonClass}>
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              Raise requisition
            </button>
          )
        }
        overlapBelow
      />

      <KpiRow>
        <KpiTile float icon={<Check className="h-5 w-5" />} value={String(mine.length)} label="Need your action" />
        <KpiTile float icon={<Clock className="h-5 w-5" />} value={String(live.length)} label="In progress" />
        <KpiTile float icon={<CircleDollarSign className="h-5 w-5" />} value={fmtGhs(live.reduce((a, r) => a + requisitionTotal(r), 0))} label="Value in progress" />
        <KpiTile float icon={<Paperclip className="h-5 w-5" />} value={String(visible.filter((r) => r.status === 'Approved').length)} label="Approved, to pay" />
      </KpiRow>

      <section aria-label="Requisition board" className="mt-8 -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-3 gf-no-scrollbar">
        {REQUISITION_COLUMNS.map((col) => {
          const cards = visible.filter((r) => r.status === col).sort((a, b) => a.movedAt.localeCompare(b.movedAt));
          return (
            <div key={col} className="flex w-[78%] shrink-0 snap-start flex-col rounded-2xl bg-[#EEF1F6] p-3 sm:w-[280px]" aria-label={col}>
              <div className="flex items-center justify-between px-1 pb-3">
                <h3 className="text-[13px] font-bold text-[#1B2A4E]">{col}</h3>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#5C636B]">{cards.length}</span>
              </div>
              <div className="space-y-2.5">
                {cards.length === 0 && <p className="rounded-xl border border-dashed border-[#C9CED8] px-3 py-5 text-center text-[12px] text-[#8A919A]">Nothing here</p>}
                {cards.map((r) => {
                  const step = nextStep(r, roleId, access.department);
                  const age = ageDays(r.movedAt);
                  return (
                    <button key={r.id} type="button" onClick={() => setOpenId(r.id)} className={`w-full rounded-xl border bg-white p-3.5 text-left transition-shadow hover:shadow-[0_6px_18px_rgba(27,42,78,0.1)] ${step ? 'border-[#A6CE39]' : 'border-[#DDE0E6]'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11.5px] font-bold text-[#5C636B]">{r.id}</span>
                        <span className={`text-[11.5px] font-semibold ${age > 7 && col !== 'Paid' && col !== 'Rejected' ? 'text-[#B03A33]' : 'text-[#8A919A]'}`}>{ageLabel(r.movedAt)}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[13px] font-bold text-[#1B2A4E]">{r.purpose}</p>
                      <p className="mt-2 text-[15px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(requisitionTotal(r))}</p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-[#5C636B]">
                        <span className="truncate">{r.department}{access.views.includes('church') ? ` · ${ledgerName(r.ledgerId)}` : ''}</span>
                        {step && <span className="shrink-0 rounded-full bg-[#A6CE39]/25 px-2 py-0.5 text-[10.5px] font-bold text-[#4F6B12]">Your turn</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      <RequisitionDrawer requisition={open} onClose={() => setOpenId(null)} onDone={showToast} onExpense={() => navigate('/finance/expenses')} />
      {canRaise && <RaiseDrawer open={raising} onClose={() => setRaising(false)} department={access.department ?? 'General'} by={role.personaName} onSaved={showToast} />}
      <FinanceToast message={toast} />
    </div>
  );
}

function RequisitionDrawer({ requisition: r, onClose, onDone, onExpense }: { requisition: Requisition | null; onClose: () => void; onDone: (m: string) => void; onExpense: () => void }) {
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { actOnRequisition } = useFinance();
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [method, setMethod] = useState<Method | ''>('');
  const [network, setNetwork] = useState<MomoNetwork>('MTN');
  const [payee, setPayee] = useState('');
  const [reference, setReference] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);

  useEffect(() => {
    setNote('');
    setRejecting(false);
    setPaying(false);
    setError('');
    setMethod('');
    setPayee('');
    setReference('');
    setAttachment(null);
  }, [r?.id]);
  if (!r) return null;

  const step = nextStep(r, roleId, access?.department);
  const total = requisitionTotal(r);
  const canReject = step && step.action !== 'pay' && r.status !== 'Draft';
  const act = (action: RequisitionAction) => {
    const err = actOnRequisition(r.id, action, role.personaName, { note, payment: action === 'pay' && method ? { method, network: method === 'MoMo' ? network : undefined, payee, reference, attachment: attachment ?? undefined } : undefined });
    if (err) return setError(err);
    const moved: Record<RequisitionAction, string> = {
      submit: 'sent to the HOD',
      hod: 'sent to Administration',
      admin: `sent to the ${requisitionApprover(total)} for approval`,
      approve: 'approved, ready to pay',
      reject: 'rejected',
      pay: `paid · expense of ${fmtGhs(total)} posted`,
    };
    onDone(`${r.id} ${moved[action]}`);
    onClose();
  };

  return (
    <FinanceDrawer
      open
      onClose={onClose}
      title={r.id}
      subtitle={`${r.department} · ${ledgerName(r.ledgerId)}`}
      footer={
        step || canReject ? (
          rejecting ? (
            <>
              <button type="button" onClick={() => setRejecting(false)} className={ghostButton}>Back</button>
              <button type="button" onClick={() => act('reject')} className="h-11 rounded-full bg-[#E5534B] px-5 text-[13px] font-bold text-white hover:bg-[#D2453D]">Reject</button>
            </>
          ) : paying ? (
            <>
              <button type="button" onClick={() => setPaying(false)} className={ghostButton}>Back</button>
              <button type="button" onClick={() => (method ? act('pay') : setError('Choose a method'))} className={primaryButton}>Pay {fmtGhs(total)}</button>
            </>
          ) : (
            <>
              {canReject && <button type="button" onClick={() => setRejecting(true)} className={secondaryButton}>Reject</button>}
              {step && <button type="button" onClick={() => (step.action === 'pay' ? setPaying(true) : act(step.action))} className={primaryButton}>{step.label}</button>}
            </>
          )
        ) : undefined
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${COLUMN_TONE[r.status]}`}>{r.status}</span>
        <span className="text-[12px] text-[#5C636B]">Needed by {fmtDate(r.neededBy)} · final approver {requisitionApprover(total)}</span>
      </div>
      <div>
        <p className="text-[15px] font-bold text-[#1B2A4E]">{r.purpose}</p>
        <p className="text-[12.5px] text-[#5C636B]">{r.category}</p>
      </div>
      <table className="w-full text-[13px]">
        <tbody>
          {r.items.map((i, n) => (
            <tr key={n} className="h-11 border-b border-[#EEF1F6]">
              <td className="text-[#363F48]">{i.description}</td>
              <td className="text-right whitespace-nowrap tabular-nums text-[#363F48]">{fmtGhs(i.amount)}</td>
            </tr>
          ))}
          <tr className="h-11 font-bold text-[#1B2A4E]">
            <td>Total</td>
            <td className="text-right tabular-nums">{fmtGhs(total)}</td>
          </tr>
        </tbody>
      </table>
      {r.attachments.length > 0 && (
        <ul className="space-y-1.5">
          {r.attachments.map((a) => (
            <li key={a.name} className="flex items-center gap-2 text-[12.5px] font-semibold text-[#2B4373]">
              <Paperclip className="h-4 w-4" />
              {a.name} <span className="font-medium text-[#8A919A]">{a.sizeKb} KB</span>
            </li>
          ))}
        </ul>
      )}
      {r.expenseEntryId && (
        <button type="button" onClick={onExpense} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Paid as expense · open the expense ledger</button>
      )}

      {rejecting && (
        <div>
          <label htmlFor="rq-note" className={labelClass}>Why is it rejected?</label>
          <textarea id="rq-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
        </div>
      )}
      {paying && (
        <div className="space-y-4 rounded-2xl border border-[#DDE0E6] p-4">
          <p className="text-[13px] font-bold text-[#1B2A4E]">Payment · posts a {r.category} expense of {fmtGhs(total)}</p>
          <div>
            <label htmlFor="rq-payee" className={labelClass}>Paid to</label>
            <input id="rq-payee" value={payee} onChange={(e) => setPayee(e.target.value)} className={inputClass} />
          </div>
          <MethodPicker method={method} onMethod={setMethod} network={network} onNetwork={setNetwork} />
          <div>
            <label htmlFor="rq-ref" className={labelClass}>{method ? (REFERENCE_LABEL[method] ?? 'Reference') : 'Reference'}</label>
            <input id="rq-ref" value={reference} onChange={(e) => setReference(e.target.value)} className={`${inputClass} tabular-nums`} />
          </div>
          <AttachmentField value={attachment} onChange={setAttachment} />
        </div>
      )}
      {error && <p role="alert" className="text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}

      <div>
        <h4 className="mb-2 text-[13px] font-bold text-[#1B2A4E]">History</h4>
        <ol className="space-y-2.5 border-l-2 border-[#EEF1F6] pl-4">
          {r.history.map((h, n) => (
            <li key={n} className="text-[12.5px]">
              <span className="font-bold text-[#1B2A4E]">{h.action}</span> <span className="text-[#5C636B]">· {h.by} · {fmtDateTime(h.at)}</span>
              {h.note && <p className="mt-0.5 text-[#363F48]">{h.note}</p>}
            </li>
          ))}
        </ol>
      </div>
    </FinanceDrawer>
  );
}

function RaiseDrawer({ open, onClose, department: home, by, onSaved }: { open: boolean; onClose: () => void; department: string; by: string; onSaved: (m: string) => void }) {
  const { expense } = useFinanceLists();
  const { createRequisition } = useFinance();
  const [department, setDepartment] = useState(home);
  const [purpose, setPurpose] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Departmental expenses');
  const [items, setItems] = useState([{ description: '', amount: '' }]);
  const [neededBy, setNeededBy] = useState('2027-01-15');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDepartment(home);
    setPurpose('');
    setItems([{ description: '', amount: '' }]);
    setAttachment(null);
    setTried(false);
  }, [open, home]);

  const parsed = items.map((i) => ({ description: i.description.trim(), amount: parseGhs(i.amount) ?? 0 }));
  const total = parsed.reduce((a, i) => a + i.amount, 0);
  const errors = {
    purpose: purpose.trim() ? '' : 'Say what it is for',
    items: parsed.every((i) => i.description && i.amount > 0) ? '' : 'Each item needs a description and an amount',
    neededBy: neededBy >= DEMO_TODAY ? '' : 'Needed by cannot be in the past',
  };
  const save = (submit: boolean) => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    // Raised by the head of department, so the HOD step is already done.
    const req = createRequisition({ ledgerId: 'ahodwo', department, purpose: purpose.trim(), category, items: parsed, neededBy, attachments: attachment ? [attachment] : [], raisedBy: by }, submit, department === home);
    onSaved(`${req.id} ${submit ? `sent to ${req.status === 'With Admin' ? 'Administration' : 'the HOD'}` : 'saved as draft'}`);
    onClose();
  };

  return (
    <FinanceDrawer
      open={open}
      onClose={onClose}
      title="Raise requisition"
      subtitle={`Ahodwo (Main) · raised by ${by}`}
      footer={
        <>
          <button type="button" onClick={() => save(false)} className={secondaryButton}>Save draft</button>
          <button type="button" onClick={() => save(true)} className={primaryButton}>Submit {total ? fmtGhs(total) : ''}</button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rq-dept" className={labelClass}>Department</label>
          <select id="rq-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
            {DEPARTMENTS.filter((d) => d !== 'General').map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="rq-cat" className={labelClass}>Expense category</label>
          <select id="rq-cat" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={inputClass}>
            {expense.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="rq-purpose" className={labelClass}>Purpose</label>
        <input id="rq-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className={inputClass} placeholder="e.g. Replace two wireless microphones" />
        {errorText(tried && errors.purpose)}
      </div>
      <div>
        <span className={labelClass}>Items</span>
        <div className="space-y-2">
          {items.map((it, n) => (
            <div key={n} className="grid grid-cols-[1fr_130px_auto] items-start gap-2">
              <input aria-label={`Item ${n + 1}`} value={it.description} onChange={(e) => setItems(items.map((x, k) => (k === n ? { ...x, description: e.target.value } : x)))} className={inputClass} placeholder="Item" />
              <AmountInput id={`rq-amt-${n}`} value={it.amount} onChange={(v) => setItems(items.map((x, k) => (k === n ? { ...x, amount: v } : x)))} />
              <button type="button" aria-label={`Remove item ${n + 1}`} disabled={items.length === 1} onClick={() => setItems(items.filter((_, k) => k !== n))} className="flex h-11 w-11 items-center justify-center rounded-full text-[#5C636B] hover:bg-[#F2F4F8] disabled:opacity-30">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setItems([...items, { description: '', amount: '' }])} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#2B4373] hover:underline">
          <Plus className="h-4 w-4" />
          Add item
        </button>
        {errorText(tried && errors.items)}
        <div className="mt-3 flex justify-between rounded-xl bg-[#F7F8FB] px-3.5 py-2.5 text-[13px] font-bold text-[#1B2A4E]">
          <span>Total · approver {requisitionApprover(total)}</span>
          <span className="tabular-nums">{fmtGhs(total)}</span>
        </div>
      </div>
      <div>
        <label htmlFor="rq-need" className={labelClass}>Needed by</label>
        <input id="rq-need" type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={inputClass} />
        {errorText(tried && errors.neededBy)}
      </div>
      <AttachmentField value={attachment} onChange={setAttachment} hint="Quote or invoice, PDF or image up to 10 MB" />
      <p className="flex items-start gap-2 text-[12px] text-[#5C636B]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Welfare support for members goes through a Pastoral care welfare request, not a requisition.
      </p>
    </FinanceDrawer>
  );
}
