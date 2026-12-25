import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpCircle, Ban, CheckCheck, ChevronLeft, ChevronRight, Download, MessageSquare, Printer, Search, Wallet, X } from 'lucide-react';
import { Modal } from '../ui';
import { FinanceDrawer, ghostButton, inputClass, labelClass, primaryButton } from '../finance/financeForm';
import { PayStatusPill, QrCode, RegStatusPill } from './registrationUi';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useEventRegs } from '../../context/EventRegContext';
import { UserRoleId } from '../../types';
import { ChurchEvent, PayMethod, SVC_TODAY, eventSetup, fmtDay, fmtLong } from '../../data/servicesData';
import { PayStatus, Registration, balanceOf, holdsPlace, paidOf, payStatus } from '../../data/eventRegData';
import { useSettingValue } from '../../settings/useProcessRules';

/** Who can record money against registrations. */
export const PAYMENT_ROLES: UserRoleId[] = ['admin', 'head-admin', 'leadership', 'pastor', 'treasurer', 'church-treasurer', 'hq-finance'];
const PAGE = 25;
const MERGE = ['{first_name}', '{event}', '{reg_no}', '{balance}', '{room}', '{team}'];
const fmtStamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
const ticketName = (e: ChurchEvent, r: Registration) => eventSetup(e).tickets.find((t) => t.id === r.ticketId)?.name ?? (r.amount ? 'Standard' : 'Free');

export function exportCsv(e: ChurchEvent, list: Registration[]) {
  const head = ['Reg no', 'Name', 'Phone', 'Branch', 'Gender', 'Age', 'Ticket', 'Amount', 'Paid', 'Balance', 'Payment', 'Status', 'Room', 'Team', 'Checked in'];
  const rows = list.map((r) => [r.regNo, r.name, r.phone, r.branch, r.gender, r.age, ticketName(e, r), r.amount, paidOf(r), balanceOf(r), payStatus(r), r.status, r.room ?? '', r.team ?? '', r.checkedIn ? 'Yes' : 'No']);
  const csv = [head, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${e.id}-registrations.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function printBadges(e: ChurchEvent, list: Registration[]) {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return false;
  const badge = (r: Registration) => `<div class="b"><div class="band" style="background:${e.color}">${e.name}</div><div class="n">${r.name}</div><div class="m">${r.regNo}${r.team ? ` · Team ${r.team}` : ''}${r.room ? ` · ${r.room}` : ''}</div><div class="q">${r.regNo}</div></div>`;
  w.document.write(`<!doctype html><html><head><title>Badges · ${e.name}</title><style>body{font-family:'Open Sans',Arial,sans-serif;margin:16px}.g{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.b{border:1px solid #DDE0E6;border-radius:12px;overflow:hidden;page-break-inside:avoid}.band{color:#fff;font-weight:700;padding:10px 14px;font-size:13px}.n{font-size:22px;font-weight:800;color:#1B2A4E;padding:14px 14px 2px}.m{font-size:12px;color:#5C636B;padding:0 14px 10px}.q{font-family:monospace;font-size:11px;color:#2B4373;border-top:1px dashed #DDE0E6;padding:8px 14px}</style></head><body><div class="g">${list.map(badge).join('')}</div><script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}

type Filters = { q: string; branch: string; ticket: string; pay: PayStatus | ''; status: string; room: string; team: string; checked: '' | 'yes' | 'no' };
const EMPTY: Filters = { q: '', branch: '', ticket: '', pay: '', status: '', room: '', team: '', checked: '' };

export function RegistrationsTable({ e, regs, onToast, onSms }: { e: ChurchEvent; regs: Registration[]; onToast: (m: string) => void; onSms: (ids: string[], audience: string) => void }) {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { decide, assign, recordPayment } = useEventRegs();
  const x = eventSetup(e);
  const [f, setF] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [markPaid, setMarkPaid] = useState(false);
  const canPay = PAYMENT_ROLES.includes(roleId);
  const list = regs.filter((r) => r.status !== 'Waitlist');
  const q = f.q.trim().toLowerCase();
  const filtered = list.filter((r) =>
    (!q || r.name.toLowerCase().includes(q) || r.regNo.toLowerCase().includes(q) || r.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§')) &&
    (!f.branch || r.branch === f.branch) &&
    (!f.ticket || r.ticketId === f.ticket) &&
    (!f.pay || payStatus(r) === f.pay) &&
    (!f.status || r.status === f.status) &&
    (!f.room || (f.room === '-' ? !r.room : r.room === f.room)) &&
    (!f.team || (f.team === '-' ? !r.team : r.team === f.team)) &&
    (!f.checked || (f.checked === 'yes') === !!r.checkedIn),
  );
  useEffect(() => setPage(0), [f]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const rows = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const sel = filtered.filter((r) => picked.has(r.id));
  const branches = [...new Set(list.map((r) => r.branch))].sort();
  const active = Object.values(f).filter(Boolean).length;
  const sel_ = 'h-10 rounded-[12px] border border-[#DDE0E6] bg-white px-2.5 text-[12.5px] font-semibold text-[#1B2A4E]';
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const owing = sel.filter((r) => balanceOf(r) > 0 && holdsPlace(r));
  const current = open ? regs.find((r) => r.id === open) ?? null : null;

  return (
    <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-4 sm:p-6" aria-label="Registrations">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search registrations</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input value={f.q} onChange={(ev) => setF({ ...f, q: ev.target.value })} placeholder="Name, reg no or phone" className="h-11 w-full rounded-full bg-[#F2F4F8] pr-4 pl-11 text-[13px] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => exportCsv(e, filtered)} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><Download className="h-4 w-4" />Export {active ? 'filtered' : 'all'}</button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Column filters">
        <select aria-label="Branch filter" value={f.branch} onChange={(ev) => setF({ ...f, branch: ev.target.value })} className={sel_}><option value="">All branches</option>{branches.map((b) => <option key={b}>{b}</option>)}</select>
        {x.paid && <select aria-label="Ticket filter" value={f.ticket} onChange={(ev) => setF({ ...f, ticket: ev.target.value })} className={sel_}><option value="">All tickets</option>{x.tickets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
        {x.paid && <select aria-label="Payment filter" value={f.pay} onChange={(ev) => setF({ ...f, pay: ev.target.value as PayStatus | '' })} className={sel_}><option value="">Any payment</option>{['Unpaid', 'Part paid', 'Paid', 'Waived'].map((s) => <option key={s}>{s}</option>)}</select>}
        <select aria-label="Status filter" value={f.status} onChange={(ev) => setF({ ...f, status: ev.target.value })} className={sel_}><option value="">Any status</option>{['Confirmed', 'Pending payment', 'Pending approval', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
        {x.logistics.accommodation.on && <select aria-label="Room filter" value={f.room} onChange={(ev) => setF({ ...f, room: ev.target.value })} className={sel_}><option value="">Any room</option><option value="-">No room yet</option>{x.logistics.accommodation.rooms.map((r) => <option key={r.name}>{r.name}</option>)}</select>}
        {x.logistics.teams.on && <select aria-label="Team filter" value={f.team} onChange={(ev) => setF({ ...f, team: ev.target.value })} className={sel_}><option value="">Any team</option><option value="-">No team yet</option>{x.logistics.teams.names.map((t) => <option key={t}>{t}</option>)}</select>}
        <select aria-label="Checked in filter" value={f.checked} onChange={(ev) => setF({ ...f, checked: ev.target.value as Filters['checked'] })} className={sel_}><option value="">Checked in or not</option><option value="yes">Checked in</option><option value="no">Not checked in</option></select>
        {active > 0 && <button type="button" onClick={() => setF(EMPTY)} className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-[12.5px] font-bold text-[#2B4373]"><X className="h-3.5 w-3.5" />Clear {active}</button>}
        <span className="ml-auto text-[12.5px] font-semibold text-[#5C636B]">{filtered.length} of {list.length}</span>
      </div>

      {sel.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[14px] bg-[#1B2A4E] px-4 py-2.5 text-white" role="toolbar" aria-label="Bulk actions">
          <span className="mr-1 text-[13px] font-bold">{sel.length} selected</span>
          {x.reg.approval && <button type="button" onClick={() => { const n = decide(sel.map((r) => r.id), true, role.personaName); onToast(n ? `${n} approved` : 'None of these were waiting for approval'); setPicked(new Set()); }} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[12.5px] font-bold hover:bg-white/20"><CheckCheck className="h-4 w-4" />Approve</button>}
          {x.logistics.teams.on && (
            <select aria-label="Assign team" value="" onChange={(ev) => { const n = assign(sel.map((r) => r.id), { team: ev.target.value }, role.personaName); onToast(`${n} assigned to team ${ev.target.value}`); }} className="h-9 rounded-full bg-white/12 px-3 text-[12.5px] font-bold text-white [&>option]:text-[#1B2A4E]">
              <option value="">Assign team</option>{x.logistics.teams.names.map((t) => <option key={t}>{t}</option>)}
            </select>
          )}
          {x.logistics.accommodation.on && (
            <select aria-label="Assign room" value="" onChange={(ev) => { const n = assign(sel.map((r) => r.id), { room: ev.target.value }, role.personaName); onToast(`${n} assigned to ${ev.target.value}`); }} className="h-9 rounded-full bg-white/12 px-3 text-[12.5px] font-bold text-white [&>option]:text-[#1B2A4E]">
              <option value="">Assign room</option>{x.logistics.accommodation.rooms.map((r) => <option key={r.name}>{r.name}</option>)}
            </select>
          )}
          <button type="button" onClick={() => onSms(sel.map((r) => r.id), `${sel.length} selected`)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[12.5px] font-bold hover:bg-white/20"><MessageSquare className="h-4 w-4" />Send SMS</button>
          {canPay && owing.length > 0 && <button type="button" onClick={() => setMarkPaid(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[12.5px] font-bold hover:bg-white/20"><Wallet className="h-4 w-4" />Mark paid</button>}
          <button type="button" onClick={() => exportCsv(e, sel)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[12.5px] font-bold hover:bg-white/20"><Download className="h-4 w-4" />Export</button>
          <button type="button" onClick={() => { if (!printBadges(e, sel)) onToast('Allow pop ups to print badges'); }} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[12.5px] font-bold hover:bg-white/20"><Printer className="h-4 w-4" />Print badges</button>
          <button type="button" onClick={() => setPicked(new Set())} aria-label="Clear selection" className="ml-auto flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="relative mt-3 overflow-x-auto">
        <table className="w-full min-w-[1180px] text-left text-[13px]">
          <thead className="border-b border-[#EEF1F6] text-[11.5px] font-bold uppercase text-[#8A919A]">
            <tr>
              <th className="w-10 py-3"><input type="checkbox" aria-label="Select all on this page" checked={rows.length > 0 && rows.every((r) => picked.has(r.id))} onChange={(ev) => setPicked((p) => { const n = new Set(p); rows.forEach((r) => (ev.target.checked ? n.add(r.id) : n.delete(r.id))); return n; })} className="h-4 w-4 accent-[#1B2A4E]" /></th>
              <th>Reg no</th><th>Name</th><th>Branch</th>{x.paid && <><th>Ticket</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th className="text-right">Balance</th><th>Payment</th></>}<th>Status</th>{x.logistics.accommodation.on && <th>Room</th>}{x.logistics.teams.on && <th>Team</th>}<th>In</th><th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF1F6]">
            {rows.map((r) => (
              <tr key={r.id} className={`h-14 ${r.status === 'Cancelled' ? 'opacity-50' : ''}`}>
                <td><input type="checkbox" aria-label={`Select ${r.name}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4 accent-[#1B2A4E]" /></td>
                <td className="font-semibold tabular-nums text-[#2B4373]">{r.regNo}</td>
                <td>
                  {r.personId ? <button type="button" onClick={() => navigate(`/people/${r.personId}`)} className="font-bold text-[#1B2A4E] hover:underline">{r.name}</button> : <span className="font-bold text-[#1B2A4E]">{r.name}</span>}
                  <span className="block text-[11.5px] text-[#8A919A]">{r.gender[0]} · {r.age}{r.contact === 'New visitor' ? ' · guest' : ''}{r.bookedBy ? ` · with ${r.bookedBy.split(' ')[0]}` : ''}</span>
                </td>
                <td className="text-[#363F48]">{r.branch}</td>
                {x.paid && (
                  <>
                    <td className="text-[#363F48]">{ticketName(e, r)}</td>
                    <td className="text-right tabular-nums">{r.amount}</td>
                    <td className="text-right tabular-nums">{paidOf(r)}</td>
                    <td className={`text-right tabular-nums font-semibold ${balanceOf(r) ? 'text-[#A42E27]' : 'text-[#5C636B]'}`}>{balanceOf(r)}</td>
                    <td><PayStatusPill status={payStatus(r)} />{r.claimedRef && <span className="ml-1 text-[11px] font-bold text-[#945B12]" title={`${r.claimedRef.method} ${r.claimedRef.reference}`}>ref</span>}</td>
                  </>
                )}
                <td><RegStatusPill status={r.status} /></td>
                {x.logistics.accommodation.on && <td className="text-[#363F48]">{r.room ?? <span className="text-[#C3CCD9]">–</span>}</td>}
                {x.logistics.teams.on && <td className="text-[#363F48]">{r.team ?? <span className="text-[#C3CCD9]">–</span>}</td>}
                <td>{r.checkedIn ? <span className="text-[12px] font-bold text-[#246E4C]">Yes</span> : <span className="text-[#C3CCD9]">–</span>}</td>
                <td className="text-right"><button type="button" onClick={() => setOpen(r.id)} aria-label={`Open ${r.regNo}`} className="h-9 rounded-full border border-[#DDE0E6] bg-white px-3.5 text-[12.5px] font-bold text-[#1B2A4E]">Open</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="py-10 text-center text-[13px] text-[#5C636B]">{list.length ? 'No registrations match these filters.' : 'No registrations yet.'}</p>}
      </div>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-[12.5px] text-[#5C636B]">
          Page {page + 1} of {pages}
          <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DDE0E6] disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" aria-label="Next page" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DDE0E6] disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        </div>
      )}

      <RegistrationDrawer e={e} r={current} onClose={() => setOpen(null)} onToast={onToast} />
      <Modal
        open={markPaid}
        onClose={() => setMarkPaid(false)}
        title={`Mark ${owing.length} as paid?`}
        description={`Records GHS ${owing.reduce((n, r) => n + balanceOf(r), 0).toLocaleString()} in cash, posts it to the ledger and texts a receipt to each person.`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMarkPaid(false)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={() => { owing.forEach((r) => recordPayment(r.id, balanceOf(r), 'Cash', undefined, role.personaName)); onToast(`${owing.length} payments recorded`); setMarkPaid(false); setPicked(new Set()); }} className={primaryButton}>Record payments</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">For MoMo or bank, open each registration and enter its reference.</p>
      </Modal>
    </section>
  );
}

export function RegistrationDrawer({ e, r, onClose, onToast }: { e: ChurchEvent; r: Registration | null; onClose: () => void; onToast: (m: string) => void }) {
  const { roleId, role } = useAuthRole();
  const { recordPayment, waive, decide, cancel, promote, addNote } = useEventRegs();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PayMethod>('Cash');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState(true);
  const [waiving, setWaiving] = useState(false);
  useEffect(() => {
    setAmount(r ? String(balanceOf(r) || '') : '');
    setMethod(r?.claimedRef?.method ?? 'Cash');
    setReference(r?.claimedRef?.reference ?? '');
    setError('');
    setNote('');
  }, [r?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null;
  const x = eventSetup(e);
  const canPay = PAYMENT_ROLES.includes(roleId);
  const fields = x.form.filter((f) => !f.prefill && r.answers[f.id]);
  const live = r.status !== 'Cancelled';
  const pay = () => {
    const err = recordPayment(r.id, Number(amount), method, reference, role.personaName);
    if (err) return setError(err);
    onToast(`GHS ${amount} recorded for ${r.name} · posted to the ledger`);
    setError('');
  };
  const sectionTitle = 'mb-2 text-[12px] font-bold uppercase tracking-wide text-[#8A919A]';
  return (
    <FinanceDrawer
      open
      onClose={onClose}
      title={r.name}
      subtitle={`${r.regNo} · ${r.branch} · ${r.gender}, ${r.age}`}
      footer={live ? (
        <div className="flex w-full flex-wrap justify-between gap-2">
          <button type="button" onClick={() => setCancelling(true)} className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold text-[#A42E27] hover:bg-[#FBE9E8]"><Ban className="h-4 w-4" />Cancel registration</button>
          {r.status === 'Waitlist' && <button type="button" onClick={() => onToast(promote(r.id, role.personaName))} className={`${primaryButton} inline-flex items-center gap-1.5`}><ArrowUpCircle className="h-4 w-4" />Promote</button>}
          {r.approval === 'Pending' && (
            <span className="flex gap-2">
              <button type="button" onClick={() => { decide([r.id], false, role.personaName); onToast(`${r.name} rejected`); }} className={ghostButton}>Reject</button>
              <button type="button" onClick={() => { decide([r.id], true, role.personaName); onToast(`${r.name} approved`); }} className={primaryButton}>Approve</button>
            </span>
          )}
        </div>
      ) : undefined}
    >
      <div className="flex flex-wrap items-center gap-2">
        <RegStatusPill status={r.status} />
        <PayStatusPill status={payStatus(r)} />
        {r.approval !== 'Not needed' && <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5C636B]">Approval: {r.approval}</span>}
        {r.contact !== 'Member' && <span className="rounded-full bg-[#FDF1E1] px-2.5 py-0.5 text-[11.5px] font-bold text-[#945B12]">{r.contact === 'Linked' ? 'Guest, linked to a person' : 'New visitor contact'}</span>}
      </div>
      <div className="flex items-start gap-4">
        <QrCode seed={r.regNo} size={96} label={`Check in code for ${r.regNo}`} />
        <dl className="space-y-1 text-[12.5px]">
          <div><dt className="inline text-[#5C636B]">Phone </dt><dd className="inline font-semibold text-[#1B2A4E]">{r.phone}</dd></div>
          <div><dt className="inline text-[#5C636B]">Ticket </dt><dd className="inline font-semibold text-[#1B2A4E]">{ticketName(e, r)}{r.amount ? ` · GHS ${r.amount}` : ''}</dd></div>
          <div><dt className="inline text-[#5C636B]">Registered </dt><dd className="inline font-semibold text-[#1B2A4E]">{fmtStamp(r.registeredAt)}{r.bookedBy ? ` by ${r.bookedBy}` : ''}</dd></div>
          {r.room && <div><dt className="inline text-[#5C636B]">Room </dt><dd className="inline font-semibold text-[#1B2A4E]">{r.room}</dd></div>}
          {r.team && <div><dt className="inline text-[#5C636B]">Team </dt><dd className="inline font-semibold text-[#1B2A4E]">{r.team}</dd></div>}
          {r.waitPos && <div><dt className="inline text-[#5C636B]">Waitlist </dt><dd className="inline font-semibold text-[#1B2A4E]">number {r.waitPos}</dd></div>}
          {r.promoteDeadline && <div><dt className="inline text-[#5C636B]">Pay by </dt><dd className={`inline font-semibold ${r.promoteDeadline < SVC_TODAY ? 'text-[#A42E27]' : 'text-[#1B2A4E]'}`}>{fmtLong(r.promoteDeadline)}</dd></div>}
        </dl>
      </div>

      {fields.length > 0 && (
        <div>
          <p className={sectionTitle}>Form answers</p>
          <dl className="divide-y divide-[#EEF1F6] rounded-[12px] border border-[#DDE0E6] text-[12.5px]">
            {fields.map((f) => (
              <div key={f.id} className="flex gap-3 px-3 py-2">
                <dt className="w-40 shrink-0 text-[#5C636B]">{f.label}{f.visibleTo === 'Coordinator only' && ' (coordinator)'}</dt>
                <dd className="min-w-0 font-semibold text-[#1B2A4E]">{r.answers[f.id].replaceAll('|', ', ')}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {r.amount > 0 && (
        <div>
          <p className={sectionTitle}>Payments · balance GHS {balanceOf(r)}</p>
          {r.payments.length === 0 && <p className="text-[12.5px] text-[#5C636B]">No payments yet.</p>}
          <ul className="space-y-1.5">
            {r.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-[10px] bg-[#F7F8FB] px-3 py-2 text-[12.5px]">
                <span><span className="font-bold text-[#1B2A4E]">GHS {p.amount}</span> · {p.method}{p.reference ? ` · ${p.reference}` : ''}<span className="block text-[11.5px] text-[#8A919A]">{p.receipt} · {p.by} · {fmtStamp(p.at)}</span></span>
                {p.entryId && <span className="text-[11px] font-bold text-[#246E4C]">In ledger</span>}
              </li>
            ))}
          </ul>
          {r.claimedRef && <p className="mt-2 rounded-[10px] bg-[#FDF1E1] px-3 py-2 text-[12.5px] font-semibold text-[#945B12]">Registrant says they paid by {r.claimedRef.method}: {r.claimedRef.reference}. Check it and record below.</p>}
          {canPay && live && balanceOf(r) > 0 && r.status !== 'Waitlist' && (
            <div className="mt-3 space-y-3 rounded-[14px] border border-[#DDE0E6] p-4">
              <p className="text-[13px] font-bold text-[#1B2A4E]">Add payment</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rp-amt" className={labelClass}>Amount (GHS)</label>
                  <input id="rp-amt" inputMode="numeric" value={amount} onChange={(ev) => setAmount(ev.target.value.replace(/[^\d.]/g, ''))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="rp-method" className={labelClass}>Method</label>
                  <select id="rp-method" value={method} onChange={(ev) => setMethod(ev.target.value as PayMethod)} className={inputClass}>{x.methods.filter((m) => m !== 'Payment link').map((m) => <option key={m}>{m}</option>)}</select>
                </div>
              </div>
              {method !== 'Cash' && (
                <div>
                  <label htmlFor="rp-ref" className={labelClass}>Reference</label>
                  <input id="rp-ref" value={reference} onChange={(ev) => setReference(ev.target.value)} className={inputClass} />
                </div>
              )}
              {error && <p role="alert" className="text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={pay} className={primaryButton}>Record and issue receipt</button>
                {x.waivers && <button type="button" onClick={() => setWaiving(true)} className={ghostButton}>Waive balance</button>}
              </div>
              <p className="text-[11.5px] text-[#5C636B]">Posts to the {e.scope === 'Church wide' ? 'HQ Central' : e.scope} ledger as income tagged with {e.name}.</p>
            </div>
          )}
        </div>
      )}

      <div>
        <p className={sectionTitle}>Notes</p>
        <ul className="space-y-1.5">{r.notes.map((n, i) => <li key={i} className="rounded-[10px] bg-[#F7F8FB] px-3 py-2 text-[12.5px] text-[#363F48]">{n.text}<span className="block text-[11px] text-[#8A919A]">{n.by} · {fmtStamp(n.at)}</span></li>)}</ul>
        <div className="mt-2 flex gap-2">
          <input aria-label="Add a note" value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="Add a note for coordinators" className={inputClass} />
          <button type="button" disabled={!note.trim()} onClick={() => { addNote(r.id, note.trim(), role.personaName); setNote(''); }} className="h-11 shrink-0 rounded-full border border-[#DDE0E6] px-4 text-[13px] font-bold text-[#1B2A4E] disabled:opacity-40">Add</button>
        </div>
      </div>

      <div>
        <p className={sectionTitle}>History</p>
        <ol className="space-y-2 border-l-2 border-[#EEF1F6] pl-4">
          {[...r.history].reverse().map((h, i) => <li key={i} className="text-[12.5px]"><span className="font-semibold text-[#1B2A4E]">{h.action}</span><span className="block text-[11.5px] text-[#8A919A]">{h.by} · {fmtStamp(h.at)}</span></li>)}
        </ol>
      </div>

      <Modal
        open={cancelling}
        onClose={() => setCancelling(false)}
        title={`Cancel ${r.regNo}?`}
        description={holdsPlace(r) && x.reg.waitlist ? 'The place goes to the next person on the waitlist, who gets an SMS.' : 'The registrant gets an SMS.'}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCancelling(false)} className={ghostButton}>Keep it</button>
            <button type="button" disabled={!reason.trim()} onClick={() => { onToast(cancel(r.id, reason.trim(), refund && paidOf(r) > 0, role.personaName)); setCancelling(false); setReason(''); }} className={`${primaryButton} disabled:opacity-40`}>Cancel registration</button>
          </div>
        }
      >
        <label htmlFor="rc-reason" className={labelClass}>Reason</label>
        <input id="rc-reason" value={reason} onChange={(ev) => setReason(ev.target.value)} className={inputClass} />
        {paidOf(r) > 0 && (
          <label className="mt-3 flex items-start gap-3 text-[13px] text-[#363F48]">
            <input type="checkbox" checked={refund} onChange={(ev) => setRefund(ev.target.checked)} className="mt-0.5 h-4 w-4 accent-[#A6CE39]" />
            Refund GHS {paidOf(r)}. It is recorded as a reversal request in Finance for the treasurer.
          </label>
        )}
      </Modal>
      <Modal
        open={waiving}
        onClose={() => setWaiving(false)}
        title={`Waive GHS ${balanceOf(r)}?`}
        description="For hardship cases or sponsored places. It is kept in the registration history."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWaiving(false)} className={ghostButton}>Cancel</button>
            <button type="button" disabled={!reason.trim()} onClick={() => { waive(r.id, reason.trim(), role.personaName); onToast(`Balance waived for ${r.name}`); setWaiving(false); setReason(''); }} className={`${primaryButton} disabled:opacity-40`}>Waive</button>
          </div>
        }
      >
        <label htmlFor="rw-reason" className={labelClass}>Reason or sponsor</label>
        <input id="rw-reason" value={reason} onChange={(ev) => setReason(ev.target.value)} placeholder="e.g. Sponsored by the Men's Fellowship" className={inputClass} />
      </Modal>
    </FinanceDrawer>
  );
}

export function WaitlistPanel({ e, regs, onToast }: { e: ChurchEvent; regs: Registration[]; onToast: (m: string) => void }) {
  const { role } = useAuthRole();
  const { promote } = useEventRegs();
  const [open, setOpen] = useState<string | null>(null);
  const x = eventSetup(e);
  const queue = regs.filter((r) => r.status === 'Waitlist').sort((a, b) => (a.waitPos ?? 0) - (b.waitPos ?? 0));
  const promoted = regs.filter((r) => r.promoteDeadline && holdsPlace(r));
  const waitlistDays = useSettingValue<number>('events.waitlistDays');
  const free = x.reg.capacity - regs.filter(holdsPlace).length;
  return (
    <div className="grid grid-cols-12 gap-6">
      <section className="col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-6 xl:col-span-8" aria-labelledby="wl-title">
        <div className="-mx-6 mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF1F6] px-6 pb-4">
          <h3 id="wl-title" className="text-[15px] font-bold text-[#1B2A4E]">Waitlist · {queue.length}</h3>
          <span className="text-[12.5px] font-semibold text-[#5C636B]">{free > 0 ? `${free} place${free === 1 ? '' : 's'} free` : 'Full'} · auto promotes on cancellation</span>
        </div>
        {!x.reg.waitlist ? (
          <p className="py-8 text-center text-[13px] text-[#5C636B]">The waitlist is off for this event. Turn it on in the event's registration settings.</p>
        ) : queue.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[#5C636B]">No one is waiting.</p>
        ) : (
          <ol className="divide-y divide-[#EEF1F6]">
            {queue.map((r) => (
              <li key={r.id} className="flex min-h-[56px] items-center gap-3 py-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEEBFA] text-[12.5px] font-extrabold text-[#4F45A8]">{r.waitPos}</span>
                <button type="button" onClick={() => setOpen(r.id)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{r.name}</span>
                  <span className="block text-[12px] text-[#5C636B]">{r.regNo} · joined {fmtDay(r.registeredAt.slice(0, 10), { day: 'numeric', month: 'short' })}{r.bookedBy ? ` · with ${r.bookedBy}` : ''}{r.amount ? ` · GHS ${r.amount}` : ''}</span>
                </button>
                <button type="button" onClick={() => onToast(promote(r.id, role.personaName))} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-3.5 text-[12.5px] font-bold text-[#1B2A4E]"><ArrowUpCircle className="h-4 w-4" />Promote</button>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className="col-span-12 rounded-[16px] border border-[#DDE0E6] bg-white p-6 xl:col-span-4" aria-labelledby="pr-title">
        <h3 id="pr-title" className="-mx-6 mb-3 border-b border-[#EEF1F6] px-6 pb-4 text-[15px] font-bold text-[#1B2A4E]">Promoted, waiting to pay</h3>
        {promoted.length === 0 ? <p className="text-[13px] text-[#5C636B]">{`When someone is promoted they have ${waitlistDays} ${waitlistDays === 1 ? 'day' : 'days'} to pay before the place passes on.`}</p> : (
          <ul className="space-y-2">
            {promoted.map((r) => (
              <li key={r.id} className="rounded-[12px] bg-[#F7F8FB] px-3 py-2 text-[12.5px]">
                <span className="font-bold text-[#1B2A4E]">{r.name}</span> · {r.regNo}
                <span className={`block font-semibold ${balanceOf(r) === 0 ? 'text-[#246E4C]' : 'text-[#945B12]'}`}>{balanceOf(r) === 0 ? 'Paid' : `GHS ${balanceOf(r)} due by ${fmtDay(r.promoteDeadline!, { day: 'numeric', month: 'short' })}`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <RegistrationDrawer e={e} r={open ? regs.find((r) => r.id === open) ?? null : null} onClose={() => setOpen(null)} onToast={onToast} />
    </div>
  );
}

/** Audience chips and composer with merge fields. */
export function SmsModal({ e, regs, preset, onClose, onToast }: { e: ChurchEvent; regs: Registration[]; preset: { ids: string[]; audience: string } | null; onClose: () => void; onToast: (m: string) => void }) {
  const { role } = useAuthRole();
  const { sendSms } = useEventRegs();
  const audiences = useMemo(() => {
    const live = regs.filter(holdsPlace);
    const list: [string, Registration[]][] = [
      ['All registrants', live],
      ['Unpaid', live.filter((r) => balanceOf(r) > 0)],
      ['Waitlist', regs.filter((r) => r.status === 'Waitlist')],
      ['Pending approval', live.filter((r) => r.approval === 'Pending')],
      ['Not checked in', live.filter((r) => !r.checkedIn)],
    ];
    return list.filter(([, l]) => l.length);
  }, [regs]);
  const [aud, setAud] = useState('All registrants');
  const [body, setBody] = useState('');
  useEffect(() => {
    setAud(preset?.audience ?? 'All registrants');
    setBody('');
  }, [preset]);
  if (!preset) return null;
  const custom = preset.ids.length > 0;
  const to = custom ? preset.ids.length : audiences.find(([a]) => a === aud)?.[1].length ?? 0;
  const sample = custom ? regs.find((r) => r.id === preset.ids[0]) : audiences.find(([a]) => a === aud)?.[1][0];
  const previewText = sample ? body.replaceAll('{first_name}', sample.name.split(' ')[0]).replaceAll('{event}', e.name).replaceAll('{reg_no}', sample.regNo).replaceAll('{balance}', String(balanceOf(sample))).replaceAll('{room}', sample.room ?? 'Dorm A').replaceAll('{team}', sample.team ?? 'Blue') : body;
  return (
    <Modal
      open
      onClose={onClose}
      title="Message registrants"
      description={e.name}
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] text-[#5C636B]">{to} recipients · {Math.max(1, Math.ceil(body.length / 160))} SMS each</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
            <button type="button" disabled={!body.trim() || !to} onClick={() => { const ids = custom ? preset.ids : audiences.find(([a]) => a === aud)![1].map((r) => r.id); sendSms(e.id, ids, custom ? preset.audience : aud, body.trim(), role.personaName); onToast(`SMS sent to ${ids.length}`); onClose(); }} className={`${primaryButton} disabled:opacity-40`}>Send</button>
          </div>
        </div>
      }
    >
      {custom ? (
        <p className="mb-3 rounded-[12px] bg-[#F2F4F8] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E]">To {preset.audience}</p>
      ) : (
        <div className="mb-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Audience">
          {audiences.map(([a, l]) => (
            <button key={a} type="button" role="radio" aria-checked={aud === a} onClick={() => setAud(a)} className={`min-h-[40px] rounded-full px-4 text-[13px] font-bold ${aud === a ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#DDE0E6]'}`}>{a} <span className="opacity-70">{l.length}</span></button>
          ))}
        </div>
      )}
      <label htmlFor="sms-body" className={labelClass}>Message</label>
      <textarea id="sms-body" rows={4} value={body} onChange={(ev) => setBody(ev.target.value)} className={`${inputClass} h-auto py-2.5`} />
      <div className="mt-1 flex flex-wrap gap-1">
        {MERGE.map((m) => <button key={m} type="button" onClick={() => setBody(`${body}${body && !body.endsWith(' ') ? ' ' : ''}${m}`)} className="rounded-full bg-[#F2F4F8] px-2 py-0.5 text-[11px] font-bold text-[#2B4373]">{m}</button>)}
      </div>
      {body && <p className="mt-3 rounded-[12px] bg-[#F7F8FB] px-3 py-2 text-[12.5px] text-[#363F48]"><span className="font-bold text-[#1B2A4E]">Preview: </span>{previewText}</p>}
    </Modal>
  );
}
