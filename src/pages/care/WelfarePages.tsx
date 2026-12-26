import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { usePeople } from '../../context/PeopleContext';
import { useSettingValue, useSensitiveViewLog } from '../../settings/useProcessRules';
import { USER_BY_ID } from '../../settings/people';
import { canViewCare, CareCtx } from '../../care/access';
import { viewLine } from '../../care/log';
import { homeBranch } from '../../care/requests';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { WelfareRequest } from '../../care/types';
import {
  approve,
  budgetLeft,
  canApprove,
  canRequestWelfare,
  closeWelfare,
  confirmReceived,
  conflict,
  CONFIDENTIAL_PAYEE,
  decline,
  financeQueue,
  followUp,
  isApprover,
  markGiven,
  NewWelfare,
  pastSupportFor,
  releasePayee,
  requestWelfare,
  sendToHq,
  STEP_LABEL,
  WELFARE_NEEDS,
  WELFARE_STEPS,
  welfareFor,
} from '../../care/welfare';
import { CCard, NotFound } from './careUi';
import { area, btnGhost, btnMain, chip, fmtDay, ghs, input, label } from './careStyles';

const nameOf = (id?: string) => (id ? USER_BY_ID[id]?.name ?? 'Someone' : '');
const ledgerName = (l: string) => (l === 'hq' ? 'HQ' : l === 'ahodwo' ? 'Ahodwo (Main)' : l.replace('branch-', 'Branch '));

function useView() {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx: CareCtx = useMemo(() => ({ ...careCtx(), grants: store.grants }), [store.grants]);
  return { user, store, ctx };
}

/** Pesewas from Settings, which hold whole cedis. */
const useLimit = () => Math.round((useSettingValue<number>('care.welfareBranchLimit') ?? 2000) * 100);

function Budget({ ledger }: { ledger: string }) {
  const { store, ctx } = useView();
  const budget = Math.round((useSettingValue<number>('care.welfareBudget', ledger) ?? 0) * 100);
  const b = budgetLeft(store, ledger as 'hq', budget, ctx.now.slice(0, 4));
  return (
    <div className="rounded-[14px] bg-[#F4F6FA] p-4" data-budget={ledger}>
      <p className="text-[12px] font-bold text-[#5C636B]">Welfare budget left · {ledgerName(ledger)}</p>
      <p className="mt-1 text-[22px] font-extrabold tabular-nums text-[#1B2A4E]">{ghs(b.left)}</p>
      <p className="text-[12px] text-[#5C636B]">
        of {ghs(b.budget)} this year · {ghs(b.used)} given
      </p>
    </div>
  );
}

function Steps({ w }: { w: WelfareRequest }) {
  const at = w.status === 'Declined' ? -1 : WELFARE_STEPS.indexOf(w.status);
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Steps" data-welfare-steps>
      <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1B2A4E] px-3 text-[12px] font-bold text-white">
        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Request
      </li>
      {WELFARE_STEPS.map((s, i) => (
        <li key={s} aria-current={i === at ? 'step' : undefined} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold ${i < at ? 'bg-[#1B2A4E] text-white' : i === at ? 'border-2 border-[#A6CE39] bg-[#F1F8E0] text-[#1B2A4E]' : 'bg-[#F4F6FA] text-[#8A919A]'}`}>
          {i < at && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          {STEP_LABEL[s]}
        </li>
      ))}
      {w.status === 'Declined' && <li className="inline-flex h-9 items-center rounded-full border-2 border-[#1B2A4E] px-3 text-[12px] font-bold text-[#1B2A4E]">Declined</li>}
    </ol>
  );
}

/* ---------------- lists ---------------- */

export function WelfareListPage({ variant }: { variant: 'requests' | 'approvals' | 'paid' }) {
  const { user, store, ctx } = useView();
  const all = useMemo(() => welfareFor(user, store, ctx), [user, store, ctx]);
  const list = variant === 'approvals' ? all.filter((w) => w.status === 'Review' && isApprover(user, w)) : variant === 'paid' ? all.filter((w) => ['Paid', 'Received', 'Follow up', 'Closed'].includes(w.status)) : all.filter((w) => ['Review', 'Approved', 'Declined'].includes(w.status));
  const ledger = homeBranch(user);
  return (
    <div className="space-y-6" data-welfare-list={variant}>
      <CCard
        title={variant === 'approvals' ? 'Waiting for your approval' : variant === 'paid' ? 'Paid or given' : 'Welfare requests'}
        action={
          canRequestWelfare(user) ? (
            <Link to="/care/welfare/new" className={btnMain} data-new-welfare>
              <Plus className="h-4 w-4" aria-hidden="true" /> New request
            </Link>
          ) : undefined
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Budget ledger={ledger} />
          {user.assignments.some((a) => a.roleId === 'general-overseer') && <Budget ledger="hq" />}
        </div>
        {list.length ? (
          <ul className="divide-y divide-[#EEF0F4]">
            {list.map((w) => (
              <li key={w.id}>
                <Link to={`/care/welfare/help/${w.ref}`} className="flex flex-wrap items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]" data-welfare-row={w.ref}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-[#1B2A4E]">
                      {w.ref} · {w.need}
                    </span>
                    <span className="block text-[12.5px] text-[#5C636B]">
                      {w.method === 'Items' ? w.items : ghs(w.amount)} · {w.level === 'hq' ? 'HQ approves' : 'Branch approves'} · asked by {nameOf(w.requestedBy)}
                    </span>
                  </span>
                  {w.urgency === 'Today' && w.status === 'Review' && <span className="rounded-full bg-[#1B2A4E] px-2.5 py-1 text-[11.5px] font-bold text-white">Today</span>}
                  <span className="rounded-full bg-[#F4F6FA] px-2.5 py-1 text-[11.5px] font-bold text-[#5C636B]">{w.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-[#5C636B]">{variant === 'approvals' ? 'Nothing is waiting for you.' : 'No one is waiting.'}</p>
        )}
        <p className="mt-4 text-[12.5px] text-[#5C636B]">Names of people helped are never published. Finance sees only the reference, amount, payee, method and ledger.</p>
      </CCard>
    </div>
  );
}

/* ---------------- PC13: the form ---------------- */

export function NewWelfarePage() {
  const { user, store, ctx } = useView();
  const navigate = useNavigate();
  const { people } = usePeople();
  const limit = useLimit();
  const cases = store.cases.filter((c) => c.status !== 'Closed' && canViewCare(user, c, ctx));
  const [f, setF] = useState<NewWelfare & { amountText: string; relativeText: string; doc: string }>({ recipientName: '', relativePersonIds: [], need: 'Food', amount: 0, amountText: '', reason: '', urgency: 'This week', documents: [], consent: false, payee: '', method: 'MoMo', confidentialPayee: false, relativeText: '', doc: '' });
  const [why, setWhy] = useState('');
  if (!canRequestWelfare(user)) return <NotFound />;
  const amount = Math.round(Number(f.amountText || 0) * 100);
  const past = f.recipientName.trim() ? pastSupportFor(store, f.recipientName) : [];
  const recipient = people.find((p) => p.fullName.toLowerCase() === f.recipientName.trim().toLowerCase());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = requestWelfare(user, { ...f, amount, recipientPersonId: recipient?.id }, readCare(), careCtx(), limit);
    if (!res.ok) return setWhy(res.why);
    writeCare(res.store);
    navigate(`/care/welfare/help/${res.value.ref}`);
  };
  return (
    <form onSubmit={submit} className="space-y-6" data-welfare-form>
      <CCard title="Who and what">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Who is the help for
            <input list="wf-people" value={f.recipientName} onChange={(e) => setF({ ...f, recipientName: e.target.value })} className={`${input} mt-1`} required data-wf-recipient />
            <datalist id="wf-people">
              {people.slice(0, 200).map((p) => (
                <option key={p.id} value={p.fullName} />
              ))}
            </datalist>
          </label>
          <label className={label}>
            Linked case (optional)
            <select value={f.caseId ?? ''} onChange={(e) => setF({ ...f, caseId: e.target.value || undefined })} className={`${input} mt-1`}>
              <option value="">None</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ref} · {c.personName}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className={`${label} mt-4`}>Need</p>
        <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Need">
          {WELFARE_NEEDS.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={f.need === n} onClick={() => setF({ ...f, need: n })} className={chip(f.need === n)} data-wf-need={n}>
              {n}
            </button>
          ))}
        </div>
        <p className={`${label} mt-4`}>Money or items</p>
        <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Method">
          {(['MoMo', 'Bank transfer', 'Cash', 'Items'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={f.method === m} onClick={() => setF({ ...f, method: m })} className={chip(f.method === m)} data-wf-method={m}>
              {m}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {f.method === 'Items' ? (
            <label className={`${label} sm:col-span-2`}>
              Items
              <input value={f.items ?? ''} onChange={(e) => setF({ ...f, items: e.target.value })} className={`${input} mt-1`} placeholder="Rice, oil, school books" data-wf-items />
            </label>
          ) : (
            <>
              <label className={label}>
                Amount (GHS)
                <input inputMode="decimal" value={f.amountText} onChange={(e) => setF({ ...f, amountText: e.target.value.replace(/[^\d.]/g, '') })} className={`${input} mt-1`} data-wf-amount />
                {amount > limit && <span className="mt-1 block text-[12.5px] font-bold text-[#1B2A4E]" data-wf-hq>Above the branch limit of {ghs(limit)}, so HQ approves it.</span>}
              </label>
              <label className={label}>
                Pay to
                <input value={f.payee} onChange={(e) => setF({ ...f, payee: e.target.value })} className={`${input} mt-1`} placeholder="Person, school, hospital or landlord" data-wf-payee />
              </label>
              <label className="flex min-h-[44px] items-center gap-3 text-[13.5px] font-bold text-[#1B2A4E] sm:col-span-2">
                <input type="checkbox" checked={f.confidentialPayee} onChange={(e) => setF({ ...f, confidentialPayee: e.target.checked })} className="h-5 w-5 accent-[#A6CE39]" data-wf-confidential />
                The payee’s name could show a private need: Finance sees “{CONFIDENTIAL_PAYEE}” until the approver releases it for payment
              </label>
            </>
          )}
        </div>
      </CCard>

      <CCard title="Why">
        <label className={label}>
          Reason. Only carers and the approver see this; Finance never does.
          <textarea value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} rows={3} maxLength={800} className={`${area} mt-1`} required data-wf-reason />
        </label>
        <p className={`${label} mt-4`}>How urgent</p>
        <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="How urgent">
          {(['Today', 'This week', 'This month'] as const).map((u) => (
            <button key={u} type="button" role="radio" aria-checked={f.urgency === u} onClick={() => setF({ ...f, urgency: u })} className={chip(f.urgency === u)}>
              {u}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Documents (names only in this sample)
            <div className="mt-1 flex gap-2">
              <input value={f.doc} onChange={(e) => setF({ ...f, doc: e.target.value })} className={input} placeholder="Hospital bill, school letter" />
              <button type="button" className={btnGhost} onClick={() => f.doc.trim() && setF({ ...f, documents: [...f.documents, f.doc.trim()], doc: '' })}>
                Add
              </button>
            </div>
            {f.documents.length > 0 && <span className="mt-1 block text-[12.5px] text-[#363F48]">{f.documents.join(', ')}</span>}
          </label>
          <label className={label}>
            Close relatives (they cannot approve it)
            <select value="" onChange={(e) => e.target.value && setF({ ...f, relativePersonIds: [...f.relativePersonIds, e.target.value] })} className={`${input} mt-1`} data-wf-relative>
              <option value="">Add a relative</option>
              {people
                .filter((p) => !f.relativePersonIds.includes(p.id))
                .slice(0, 300)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
            </select>
            {f.relativePersonIds.length > 0 && <span className="mt-1 block text-[12.5px] text-[#363F48]">{f.relativePersonIds.map((id) => people.find((p) => p.id === id)?.fullName).join(', ')}</span>}
          </label>
        </div>
        <label className={`${label} mt-4`}>
          Past support
          <input value={f.pastSupport ?? ''} onChange={(e) => setF({ ...f, pastSupport: e.target.value })} className={`${input} mt-1`} placeholder="Any help given before" />
          {past.length > 0 && (
            <span className="mt-1 block text-[12.5px] font-bold text-[#1B2A4E]" data-wf-past>
              Helped before: {past.map((w) => `${w.ref} (${w.need}, ${w.status})`).join(', ')}
            </span>
          )}
        </label>
        <label className="mt-3 flex min-h-[44px] items-center gap-3 text-[13.5px] font-bold text-[#1B2A4E]">
          <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="h-5 w-5 accent-[#A6CE39]" data-wf-consent />
          The person agreed to this request and to the approver seeing it (required)
        </label>
      </CCard>
      {why && (
        <p className="text-[13.5px] font-bold text-[#1B2A4E]" role="alert">
          {why}
        </p>
      )}
      <button type="submit" className={btnMain} data-wf-send>
        Send for review
      </button>
    </form>
  );
}

/* ---------------- one request ---------------- */

export function WelfareDetailPage({ refId }: { refId: string }) {
  const { user, store, ctx } = useView();
  const w = store.welfare.find((x) => x.ref === refId);
  const allowed = canViewCare(user, w, ctx, 'read', store);
  const logView = useSensitiveViewLog();
  const logged = useRef('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (w && allowed && logged.current !== w.id) {
      logged.current = w.id;
      const line = viewLine(w);
      logView(line.what, line.record);
    }
  }, [w, allowed, logView]);
  if (!w || !allowed) return <NotFound />;
  const cur = () => readCare().welfare.find((x) => x.id === w.id)!;
  const run = (res: ReturnType<typeof approve>, done: string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
  };
  const clash = isApprover(user, w) ? conflict(user, w) : null;
  const finance = financeQueue(store).find((x) => x.ref === w.ref);
  const linked = w.caseId ? store.cases.find((c) => c.id === w.caseId) : undefined;
  const carer = !isApprover(user, w) || w.requestedBy === user.id || (linked && canViewCare(user, linked, ctx));
  const rows: [string, string | undefined][] = [
    ['For', w.recipientName],
    ['Need', w.need],
    [w.method === 'Items' ? 'Items' : 'Amount', w.method === 'Items' ? w.items : ghs(w.amount)],
    ['Reason', w.reason],
    ['How urgent', w.urgency],
    ['Pay to', w.method === 'Items' ? undefined : `${w.payee ?? ''}${w.confidentialPayee ? ` (Finance sees “${CONFIDENTIAL_PAYEE}”${w.payeeReleased ? ', released for payment' : ''})` : ''}`],
    ['Method', w.method],
    ['Documents', w.documents?.join(', ')],
    ['Past support', w.pastSupport],
    ['Consent', w.consent ? 'The person agreed' : undefined],
    ['Linked case', linked ? `${linked.ref}${linked && !canViewCare(user, linked, ctx) ? ' (case notes stay with its carers)' : ''}` : undefined],
    ['Approver', w.level === 'hq' ? 'General Overseer (above the branch limit)' : 'Resident Pastor of the branch'],
    ['Approved by', w.approvedBy ? `${nameOf(w.approvedBy)}, ${fmtDay(w.approvedAt)}` : undefined],
    ['Declined', w.declinedReason],
    ['Follow up', w.followUp ? `${w.followUp}${w.followUpDate ? ` · ${fmtDay(w.followUpDate)}` : ''}` : undefined],
  ];

  return (
    <div className="space-y-6" data-welfare={w.ref}>
      <CCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[18px] font-bold text-[#1B2A4E]">{w.ref}</h1>
            <p className="text-[12.5px] text-[#5C636B]">
              {w.status} · {ledgerName(w.level === 'hq' ? 'hq' : w.branchId)} ledger · asked by {nameOf(w.requestedBy)}
            </p>
          </div>
          {canApprove(user, w) && (
            <button type="button" className={btnMain} onClick={() => run(approve(user, cur(), readCare(), ctx), 'Approved. Finance can now pay it.')} data-wf-approve>
              Approve
            </button>
          )}
        </div>
        <div className="mt-4">
          <Steps w={w} />
        </div>
        {message && (
          <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status" data-wf-message>
            {message}
          </p>
        )}
      </CCard>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <CCard title="Request">
          <dl className="grid gap-3 sm:grid-cols-2" data-wf-details>
            {rows
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className={k === 'Reason' ? 'sm:col-span-2' : ''}>
                  <dt className="text-[12px] font-bold text-[#8A919A]">{k}</dt>
                  <dd className="whitespace-pre-wrap text-[14px] text-[#363F48]">{v}</dd>
                </div>
              ))}
          </dl>
        </CCard>

        <div className="space-y-6">
          {w.status === 'Review' && isApprover(user, w) && (
            <CCard title="Review">
              {clash ? (
                <>
                  <p className="text-[14px] font-bold text-[#1B2A4E]" data-wf-conflict>
                    {clash}
                  </p>
                  {w.level === 'branch' && (
                    <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={() => run(sendToHq(user, cur(), readCare(), ctx), 'Sent to HQ to approve.')} data-wf-to-hq>
                      Send to HQ to approve
                    </button>
                  )}
                </>
              ) : (
                <>
                  <input value={reason} onChange={(e) => setReason(e.target.value)} className={input} placeholder="Reason, if you decline" aria-label="Reason for declining" />
                  <button type="button" className={`${btnGhost} mt-3 w-full`} disabled={!reason.trim()} onClick={() => run(decline(user, cur(), reason, readCare(), ctx), 'Declined.')} data-wf-decline>
                    Decline
                  </button>
                </>
              )}
            </CCard>
          )}
          {w.status === 'Approved' && w.method !== 'Items' && finance && (
            <CCard title="With Finance">
              <p className="text-[13px] text-[#5C636B]">This is everything Finance sees:</p>
              <dl className="mt-2 space-y-1 text-[13.5px] text-[#363F48]" data-wf-finance-view>
                <div>Reference: {finance.ref}</div>
                <div>Amount: {ghs(finance.amount)}</div>
                <div>Payee: {finance.payee}</div>
                <div>Method: {finance.method}</div>
                <div>Ledger: {ledgerName(finance.ledgerId)}</div>
              </dl>
              {w.confidentialPayee && !w.payeeReleased && w.approvedBy === user.id && (
                <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={() => run(releasePayee(user, cur(), readCare(), ctx), 'Payee released for payment only.')} data-wf-release>
                  Release payee for payment
                </button>
              )}
              {w.confidentialPayee && !w.payeeReleased && w.approvedBy !== user.id && <p className="mt-3 text-[13px] text-[#5C636B]">Waiting for the approver to release the payee.</p>}
            </CCard>
          )}
          {w.status === 'Approved' && w.method === 'Items' && carer && (
            <CCard title="Give the items">
              <button type="button" className={`${btnGhost} w-full`} onClick={() => run(markGiven(user, cur(), readCare(), ctx), 'Recorded as given.')} data-wf-given>
                Items given
              </button>
            </CCard>
          )}
          {w.status === 'Paid' && (
            <CCard title="Confirm received">
              <p className="text-[13px] text-[#5C636B]">Check with the person that the help reached them.</p>
              <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={() => run(confirmReceived(user, cur(), readCare(), ctx), 'Receipt confirmed.')} data-wf-received>
                They received it
              </button>
            </CCard>
          )}
          {(w.status === 'Received' || w.status === 'Follow up') && (
            <CCard title="Follow up">
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={area} aria-label="Follow up" placeholder="How are they doing now?" data-wf-follow />
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-2`} aria-label="Follow up date" />
              <div className="mt-3 flex gap-2">
                <button type="button" className={btnGhost} onClick={() => run(followUp(user, cur(), note, date, readCare(), ctx), 'Follow up saved.')} data-wf-follow-save>
                  Save
                </button>
                <button type="button" className={btnGhost} onClick={() => run(closeWelfare(user, cur(), readCare(), ctx), 'Closed.')} data-wf-close>
                  Close
                </button>
              </div>
            </CCard>
          )}
          <CCard title="History">
            <ol className="space-y-2 text-[13px] text-[#363F48]">
              {[...(w.history ?? [])].reverse().map((h, i) => (
                <li key={i}>
                  {h.action} <span className="text-[#8A919A]">· {h.by === 'finance' ? 'Finance' : nameOf(h.by)}, {fmtDay(h.at)}</span>
                </li>
              ))}
            </ol>
          </CCard>
        </div>
      </div>
    </div>
  );
}
