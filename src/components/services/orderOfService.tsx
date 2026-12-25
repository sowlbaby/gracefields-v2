import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Copy, GripVertical, Lock, Minus, Plus, Printer, RotateCcw, Save, Send, Share2, Trash2 } from 'lucide-react';
import { Modal } from '../ui';
import { PhaseChip } from '../finance/financeUi';
import { inputClass, labelClass, primaryButton } from '../finance/financeForm';
import { ApprovalPill, shortStep } from './servicesUi';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useChurch } from '../../settings/useProcessRules';
import { ROLE_BRANCH, STEP_ROLE, useServices } from '../../context/ServicesContext';
import {
  APPROVAL_STEPS,
  SEGMENT_NAMES,
  Segment,
  ServiceOccurrence,
  fmtLong,
  fmtTime,
  initialsOf,
  segmentStarts,
  segmentTotals,
  stepDone,
  typeById,
} from '../../data/servicesData';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const smallInput = 'h-10 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39] disabled:bg-[#F7F8FB] disabled:text-[#5C636B]';

/** Default approver at each step, until someone acts. */
export function approverFor(step: string, branch: string) {
  if (step === 'Head of Administration') return 'Mrs. Joyce Badu';
  if (step === 'General Overseer') return 'Rev. Kwabena Asante';
  return branch === 'Ahodwo (Main)' ? 'Rev. Daniel Mensah' : branch === 'Branch 3' ? 'Pastor Kwesi Osei' : `${branch} pastor`;
}

export function Initials({ name, size = 28, tone = 'navy' }: { name: string; size?: number; tone?: 'navy' | 'green' | 'amber' | 'red' | 'grey' }) {
  const bg = { navy: 'bg-[#1B2A4E] text-white', green: 'bg-[#3BA776] text-white', amber: 'bg-[#F0A23B] text-white', red: 'bg-[#E5534B] text-white', grey: 'bg-[#E8ECF5] text-[#5C636B]' }[tone];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-bold ${bg}`} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initialsOf(name) || '?'}
    </span>
  );
}

export const orderText = (s: ServiceOccurrence) => {
  const starts = segmentStarts(s);
  return [`*${s.name}*`, `${fmtLong(s.date)} · ${s.branch}`, '', ...s.order.map((o, i) => `${fmtTime(starts[i])}  ${o.name}${o.person ? ` (${o.person})` : ''} · ${o.minutes} min`)].join('\n');
};
export const shareWhatsApp = (s: ServiceOccurrence) => window.open(`https://wa.me/?text=${encodeURIComponent(orderText(s))}`, '_blank', 'noopener');

/** Clean A4 order of service in a new window, ready to print or save as PDF. */
export function printOrder(s: ServiceOccurrence, churchName = 'Gracefields Chapel') {
  const w = window.open('', '_blank', 'width=820,height=1000');
  if (!w) return false;
  const starts = segmentStarts(s);
  const body = s.sessions
    .map((ses) => {
      const rows = s.order.map((o, i) => ({ o, at: starts[i] })).filter(({ o }) => o.session === ses.id);
      if (!rows.length) return '';
      return `<h2>${esc(ses.name)} <span>${esc(fmtTime(ses.start))} to ${esc(fmtTime(ses.end))} · ${esc(ses.venue)}</span></h2><table><thead><tr><th>Time</th><th>Segment</th><th>Led by</th><th class="n">Min</th></tr></thead><tbody>${rows
        .map(({ o, at }) => `<tr><td>${esc(fmtTime(at))}</td><td><strong>${esc(o.name)}</strong>${o.notes ? `<div class="note">${esc(o.notes)}</div>` : ''}</td><td>${esc(o.person ?? '')}</td><td class="n">${o.minutes}</td></tr>`)
        .join('')}</tbody></table>`;
    })
    .join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Order of service · ${esc(s.name)} · ${esc(s.date)}</title>
<style>@page{size:A4;margin:18mm}body{font:13px/1.5 system-ui,sans-serif;color:#1B2A4E;margin:0}h1{font-size:22px;margin:0}p{margin:2px 0;color:#5C636B}h2{font-size:15px;margin:26px 0 6px}h2 span{font-weight:400;color:#5C636B;font-size:12.5px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px;border-bottom:1px solid #DDE0E6;vertical-align:top}th{font-size:11.5px;color:#5C636B}.n{text-align:right}.note{color:#5C636B;font-size:11.5px}.foot{margin-top:28px;font-size:11px}</style></head>
<body><h1>${esc(churchName)} · ${esc(s.name)}</h1><p>${esc(fmtLong(s.date))} · ${esc(s.branch)} · ${esc(s.online ?? s.venue)}</p><p>Status: ${esc(s.approval.status)} · version ${s.version}</p>${body}
<p class="foot">Printed ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p><script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}

/* ---------------- builder ---------------- */

export function OrderBuilder({ service, onToast }: { service: ServiceOccurrence; onToast: (m: string) => void }) {
  const { roleId, role } = useAuthRole();
  const { instances, canDraft, updateOrder } = useServices();
  const church = useChurch();
  const [rows, setRows] = useState<Segment[]>(service.order);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<'template' | 'lastWeek' | null>(null);
  useEffect(() => setRows(service.order), [service.id, service.order]);

  const status = service.approval.status;
  const editable = canDraft(service, roleId) && (status === 'Draft' || status === 'Returned');
  const dirty = JSON.stringify(rows) !== JSON.stringify(service.order);
  const preview = { sessions: service.sessions, order: rows };
  const starts = segmentStarts(preview);
  const totals = segmentTotals(preview);
  const roster = [...new Set(service.roster.filter((r) => r.person && r.status !== 'Declined').map((r) => r.person!))];
  const t = typeById(service.typeId);
  const lastWeek = instances
    .filter((x) => x.typeId === service.typeId && x.branch === service.branch && x.date < service.date && x.order.length)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  const patch = (i: number, p: Partial<Segment>) => setRows((r) => r.map((o, j) => (j === i ? { ...o, ...p } : o)));
  const move = (from: number, to: number) =>
    setRows((r) => {
      const next = [...r];
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      return next;
    });
  const save = () => {
    updateOrder(service.id, rows, role.personaName, `${service.name}, ${service.date} · ${rows.length} segments, ${rows.reduce((n, o) => n + o.minutes, 0)} min`);
    onToast('Order of service saved');
  };
  const loadTemplate = () => {
    setRows(
      t.order.map((o, i) => ({
        id: `${service.id}-t${Date.now()}-${i}`,
        name: o.name,
        minutes: o.minutes,
        session: service.sessions[o.session]?.id ?? service.sessions[0].id,
        person: rows.find((r) => r.name === o.name)?.person ?? null,
      })),
    );
    onToast(`Loaded the ${t.name} template. Save to keep it.`);
  };
  const duplicateLast = () => {
    if (!lastWeek) return;
    // Map sessions by position; people come across only if they are on this week's roster.
    setRows(lastWeek.order.map((o, i) => ({ ...o, id: `${service.id}-d${Date.now()}-${i}`, session: service.sessions[lastWeek.sessions.findIndex((x) => x.id === o.session)]?.id ?? service.sessions[0].id, person: o.person && roster.includes(o.person) ? o.person : null })));
    onToast(`Copied from ${fmtLong(lastWeek.date)}. Save to keep it.`);
  };

  return (
    <div className="space-y-5">
      {status === 'In review' && (
        <Banner tone="amber" icon={Lock}>
          In review. It is read only until it is approved or returned.
        </Banner>
      )}
      {status === 'Approved' && (
        <Banner tone="green" icon={Lock}>
          Approved and published. Editing creates version {service.version + 1} and restarts approval. <PhaseChip phase={2} />
        </Banner>
      )}
      {status === 'Returned' && (
        <Banner tone="red" icon={AlertTriangle}>
          Returned by {shortStep(APPROVAL_STEPS[service.approval.step])}: “{[...service.approval.history].reverse().find((h) => h.action === 'Returned')?.comment}”
        </Banner>
      )}
      {!editable && (status === 'Draft' || status === 'Returned') && <Banner tone="grey" icon={Lock}>Only the branch admin or Head of Administration edits this order of service.</Banner>}

      {/* Running totals per session */}
      <div className="space-y-2.5 rounded-[14px] border border-[#DDE0E6] p-4" aria-label="Running total">
        {totals.map(({ session, planned, slot }) => {
          const over = planned > slot;
          return (
            <div key={session.id} className="flex items-center gap-3 text-[12.5px]">
              <span className="w-28 shrink-0 truncate font-bold text-[#1B2A4E] sm:w-36">{session.name}</span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EEF1F6]">
                <div className={`h-full rounded-full ${over ? 'bg-[#E5534B]' : planned === slot ? 'bg-[#A6CE39]' : 'bg-[#2B4373]'}`} style={{ width: `${Math.min(100, (planned / slot) * 100)}%` }} />
              </div>
              <span className={`w-36 shrink-0 text-right font-semibold tabular-nums ${over ? 'text-[#A42E27]' : 'text-[#5C636B]'}`}>
                {planned} of {slot} min{over ? ` · ${planned - slot} over` : ''}
              </span>
            </div>
          );
        })}
      </div>

      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setConfirm('template')} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
            <RotateCcw className="h-4 w-4" />
            Load type template
          </button>
          <button type="button" disabled={!lastWeek} onClick={() => setConfirm('lastWeek')} title={lastWeek ? `From ${fmtLong(lastWeek.date)}` : 'No earlier service to copy'} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB] disabled:opacity-40">
            <Copy className="h-4 w-4" />
            Duplicate last week
          </button>
        </div>
      )}

      <ol className="divide-y divide-[#EEF1F6] rounded-[14px] border border-[#DDE0E6]" aria-label="Order of service">
        {rows.map((o, i) => {
          const ses = service.sessions.find((x) => x.id === o.session);
          const newSession = i === 0 || rows[i - 1].session !== o.session;
          return (
            <li
              key={o.id}
              draggable={editable}
              onDragStart={() => setDragFrom(i)}
              onDragOver={(e) => editable && dragFrom !== null && e.preventDefault()}
              onDrop={() => {
                if (dragFrom !== null && dragFrom !== i) move(dragFrom, i);
                setDragFrom(null);
              }}
              onDragEnd={() => setDragFrom(null)}
              className={`px-3 py-2.5 ${dragFrom === i ? 'opacity-50' : ''}`}
            >
              {newSession && service.sessions.length > 1 && <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#8A919A]">{ses?.name}</p>}
              <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
                {editable ? (
                  <span className="flex items-center">
                    <GripVertical className="h-4 w-4 cursor-grab text-[#B5BAC1]" aria-hidden="true" />
                    <span className="flex flex-col">
                      <button type="button" aria-label={`Move ${o.name} up`} disabled={i === 0} onClick={() => move(i, i - 1)} className="text-[#8A919A] disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" aria-label={`Move ${o.name} down`} disabled={i === rows.length - 1} onClick={() => move(i, i + 1)} className="text-[#8A919A] disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                    </span>
                  </span>
                ) : (
                  <span className="w-5" />
                )}
                <span className="w-[68px] shrink-0 text-[12.5px] font-bold tabular-nums text-[#2B4373]">{fmtTime(starts[i])}</span>
                <input aria-label={`Segment ${i + 1} name`} list="oos-names" disabled={!editable} value={o.name} onChange={(e) => patch(i, { name: e.target.value })} className={`${smallInput} min-w-[140px] flex-1 font-semibold`} />
                <span className="flex min-w-[180px] flex-1 items-center gap-2">
                  {o.person ? <Initials name={o.person} /> : <Initials name="?" tone="grey" />}
                  <select aria-label={`Led by for ${o.name}`} disabled={!editable} value={o.person ?? ''} onChange={(e) => patch(i, { person: e.target.value || null })} className={smallInput}>
                    <option value="">Unassigned</option>
                    {[...new Set([...roster, ...(o.person ? [o.person] : [])])].map((p) => <option key={p}>{p}</option>)}
                  </select>
                </span>
                <div className="inline-flex items-center rounded-full border border-[#DDE0E6]">
                  <button type="button" aria-label={`Less time for ${o.name}`} disabled={!editable} onClick={() => patch(i, { minutes: Math.max(1, o.minutes - 5) })} className="flex h-9 w-8 items-center justify-center text-[#2B4373] disabled:opacity-30"><Minus className="h-3.5 w-3.5" /></button>
                  <span className="w-12 text-center text-[13px] font-bold tabular-nums text-[#1B2A4E]">{o.minutes}′</span>
                  <button type="button" aria-label={`More time for ${o.name}`} disabled={!editable} onClick={() => patch(i, { minutes: o.minutes + 5 })} className="flex h-9 w-8 items-center justify-center text-[#2B4373] disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
                </div>
                {editable && service.sessions.length > 1 && (
                  <select aria-label={`Session for ${o.name}`} disabled={!editable} value={o.session} onChange={(e) => patch(i, { session: e.target.value })} className={`${smallInput} w-36`}>
                    {service.sessions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                )}
                {editable && (
                  <button type="button" aria-label={`Remove ${o.name}`} onClick={() => setRows((r) => r.filter((_, j) => j !== i))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
              {(editable || o.notes) && (
                <input aria-label={`Notes for ${o.name}`} disabled={!editable} value={o.notes ?? ''} onChange={(e) => patch(i, { notes: e.target.value || undefined })} placeholder="Notes" className="mt-1.5 ml-[100px] h-8 w-[calc(100%-100px)] rounded-[10px] border border-transparent bg-transparent px-2 text-[12.5px] text-[#5C636B] outline-none hover:border-[#DDE0E6] focus:border-[#DDE0E6] disabled:hover:border-transparent" />
              )}
            </li>
          );
        })}
        {rows.length === 0 && <li className="px-4 py-10 text-center text-[13px] text-[#5C636B]">No segments yet. Load the type template or add one.</li>}
      </ol>
      <datalist id="oos-names">{SEGMENT_NAMES.map((n) => <option key={n} value={n} />)}</datalist>

      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRows((r) => [...r, { id: `${service.id}-n${Date.now()}`, name: 'Testimonies', minutes: 10, person: null, session: service.sessions[service.sessions.length - 1].id }])}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-dashed border-[#C3CCD9] px-5 text-[13px] font-bold text-[#2B4373] hover:bg-[#F7F8FB]"
          >
            <Plus className="h-4 w-4" />
            Add segment
          </button>
          <span className="flex-1" />
          {dirty && <button type="button" onClick={() => setRows(service.order)} className="h-11 rounded-full px-4 text-[13px] font-bold text-[#5C636B] hover:bg-[#F2F4F8]">Discard</button>}
          <button type="button" disabled={!dirty} onClick={save} className={`${primaryButton} inline-flex items-center gap-2 disabled:opacity-40`}>
            <Save className="h-4 w-4" />
            Save changes
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-t border-[#EEF1F6] pt-4">
        <button type="button" onClick={() => printOrder(service, church.name) || onToast('Allow pop ups to print')} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
          <Printer className="h-4 w-4" />
          Print or PDF
        </button>
        <button type="button" onClick={() => shareWhatsApp(service)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">
          <Share2 className="h-4 w-4" />
          Share to WhatsApp
        </button>
        {dirty && <span className="self-center text-[12px] font-semibold text-[#945B12]">Unsaved changes are not printed or shared.</span>}
      </div>

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === 'template' ? 'Load the type template?' : 'Duplicate last week?'}
        description={confirm === 'template' ? `Replaces these segments with the ${t.name} defaults.` : lastWeek ? `Replaces these segments with the order from ${fmtLong(lastWeek.date)}.` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(null)} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]">Cancel</button>
            <button type="button" onClick={() => { if (confirm === 'template') loadTemplate(); else duplicateLast(); setConfirm(null); }} className={primaryButton}>Replace</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">Nothing is saved until you press Save changes.</p>
      </Modal>
    </div>
  );
}

function Banner({ tone, icon: Icon, children }: { tone: 'amber' | 'green' | 'red' | 'grey'; icon: typeof Lock; children: React.ReactNode }) {
  const cls = { amber: 'bg-[#F0A23B]/12 text-[#945B12]', green: 'bg-[#3BA776]/10 text-[#246E4C]', red: 'bg-[#E5534B]/10 text-[#A42E27]', grey: 'bg-[#F2F4F8] text-[#5C636B]' }[tone];
  return (
    <p className={`flex flex-wrap items-center gap-2 rounded-[12px] px-4 py-3 text-[13px] font-semibold ${cls}`}>
      <Icon className="h-4 w-4 shrink-0" />
      {children}
    </p>
  );
}

/* ---------------- approval panel ---------------- */

export function ApprovalPanel({ service, onToast }: { service: ServiceOccurrence; onToast: (m: string) => void }) {
  const { roleId, role } = useAuthRole();
  const { canAct, canDraft, actOnApproval, submitInstance, approvalMode, setApprovalMode } = useServices();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    setComment('');
    setError('');
  }, [service.id, service.approval.status, service.approval.step]);

  const a = service.approval;
  const target = { kind: 'service' as const, id: service.id };
  const mine = canAct(target, roleId);
  const drafter = canDraft(service, roleId) && (a.status === 'Draft' || a.status === 'Returned');
  const over = segmentTotals(service).filter((x) => x.planned > x.slot);
  const parallel = approvalMode === 'parallel';
  const canConfigure = roleId === 'head-admin' || roleId === 'leadership';
  const myStep = APPROVAL_STEPS.find((st) => STEP_ROLE[st] === roleId);
  const outOfScope = myStep && ROLE_BRANCH[roleId] && ROLE_BRANCH[roleId] !== service.branch;

  const act = (action: 'approve' | 'return') => {
    const err = actOnApproval(target, action, roleId, role.personaName, comment);
    if (err) return setError(err);
    onToast(action === 'approve' ? 'Approved' : 'Returned to the drafter with your comment');
  };
  const submit = () => {
    const err = submitInstance(service.id, roleId, role.personaName, note);
    if (err) {
      setSubmitting(false);
      return setError(err);
    }
    setSubmitting(false);
    setNote('');
    onToast(`Submitted to ${parallel ? 'all three approvers' : 'the Resident Pastor'}`);
  };

  if (a.status === 'Not needed') {
    return (
      <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6">
        <h3 className="text-[16px] font-bold text-[#1B2A4E]">Approval</h3>
        <p className="mt-2 text-[13px] text-[#5C636B]">This service type does not need weekly approval.</p>
      </section>
    );
  }

  return (
    <section className="rounded-[16px] border border-[#DDE0E6] bg-white p-6" aria-labelledby="approval-title">
      <div className="-mx-6 mb-4 flex items-center justify-between gap-2 border-b border-[#EEF1F6] px-6 pb-4">
        <h3 id="approval-title" className="text-[16px] font-bold text-[#1B2A4E]">Approval</h3>
        <ApprovalPill approval={a} />
      </div>

      <div className="mb-4 flex items-center justify-between gap-2 rounded-[12px] bg-[#F7F8FB] px-3 py-2 text-[12px]">
        <span className="font-semibold text-[#5C636B]">
          {parallel ? 'Parallel: all three sign, any order' : 'Sequential: one after another'}
          <span className="ml-1.5 rounded-full bg-[#F0A23B]/15 px-1.5 py-0.5 text-[10.5px] font-bold text-[#945B12]">To confirm</span>
        </span>
        {canConfigure && (
          <button type="button" onClick={() => { setApprovalMode(parallel ? 'sequential' : 'parallel', role.personaName); onToast(`Approval chain set to ${parallel ? 'sequential' : 'parallel'}`); }} className="shrink-0 font-bold text-[#2B4373] hover:underline">
            Switch
          </button>
        )}
      </div>

      <ol className="space-y-4">
        {APPROVAL_STEPS.map((st, i) => {
          const done = a.status === 'Approved' || stepDone(a, st);
          const returned = a.status === 'Returned' && i === a.step;
          const waiting = !done && a.status === 'In review' && (parallel || i === a.step);
          const ev = [...a.history].reverse().find((h) => h.step === st);
          const who = ev?.by ?? approverFor(st, service.branch);
          return (
            <li key={st} className="flex gap-3">
              <div className="flex flex-col items-center">
                <Initials name={who} size={34} tone={done ? 'green' : returned ? 'red' : waiting ? 'amber' : 'grey'} />
                {i < APPROVAL_STEPS.length - 1 && <span className={`mt-1 w-0.5 flex-1 ${done ? 'bg-[#3BA776]' : 'bg-[#E3E7EE]'}`} />}
              </div>
              <div className="min-w-0 pb-1">
                <p className="text-[13px] font-bold text-[#1B2A4E]">{st}</p>
                <p className="text-[12px] text-[#5C636B]">{who}</p>
                <p className={`text-[12px] font-semibold ${done ? 'text-[#246E4C]' : returned ? 'text-[#A42E27]' : waiting ? 'text-[#945B12]' : 'text-[#8A919A]'}`}>
                  {done && ev ? `Approved ${fmtStamp(ev.at)}` : returned && ev ? `Returned ${fmtStamp(ev.at)}` : waiting ? 'Waiting' : a.status === 'Draft' ? 'Not submitted' : 'Not yet'}
                </p>
                {ev?.comment && (done || returned) && <p className={`mt-1 rounded-lg px-2.5 py-1.5 text-[12px] ${returned ? 'bg-[#E5534B]/8 text-[#A42E27]' : 'bg-[#F7F8FB] text-[#363F48]'}`}>“{ev.comment}”</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {a.history.find((h) => h.action === 'Submitted') && (
        <p className="mt-4 text-[12px] text-[#5C636B]">
          Submitted by {[...a.history].reverse().find((h) => h.action === 'Submitted')!.by} · {fmtStamp([...a.history].reverse().find((h) => h.action === 'Submitted')!.at)}
        </p>
      )}

      {mine && (
        <div className="mt-5 space-y-2 border-t border-[#EEF1F6] pt-4">
          <label htmlFor="ap-comment" className={labelClass}>Comment <span className="font-medium text-[#8A919A]">(needed to return)</span></label>
          <textarea id="ap-comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className={`${inputClass} h-auto py-2.5`} />
          {over.length > 0 && <p className="text-[12px] font-semibold text-[#A42E27]">{over.map((x) => `${x.session.name} runs ${x.planned - x.slot} min over`).join(' · ')}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => act('return')} className="h-11 flex-1 rounded-full border border-[#DDE0E6] bg-white text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">Return</button>
            <button type="button" onClick={() => act('approve')} className={`${primaryButton} flex-1`}>Approve</button>
          </div>
        </div>
      )}
      {drafter && (
        <div className="mt-5 border-t border-[#EEF1F6] pt-4">
          <button type="button" onClick={() => (over.length ? setSubmitting(true) : submit())} className={`${primaryButton} inline-flex w-full items-center justify-center gap-2`}>
            <Send className="h-4 w-4" />
            {a.status === 'Returned' ? 'Resubmit for approval' : 'Submit for approval'}
          </button>
        </div>
      )}
      {!mine && !drafter && a.status === 'In review' && (
        <p className="mt-5 border-t border-[#EEF1F6] pt-4 text-[12.5px] text-[#5C636B]">
          {outOfScope ? `Waiting on ${service.branch}'s pastor, not Ahodwo's.` : myStep && stepDone(a, myStep) ? 'You have approved. Waiting on the others.' : `Waiting on ${parallel ? 'the remaining approvers' : APPROVAL_STEPS[a.step]}.`}
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}

      <Modal
        open={submitting}
        onClose={() => setSubmitting(false)}
        title="Runs over the slot"
        description={over.map((x) => `${x.session.name}: ${x.planned} of ${x.slot} min`).join(' · ')}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSubmitting(false)} className="h-11 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]">Keep editing</button>
            <button type="button" onClick={submit} className={primaryButton}>Submit anyway</button>
          </div>
        }
      >
        <label htmlFor="ap-note" className={labelClass}>Note for the approvers</label>
        <textarea id="ap-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why it runs over" className={`${inputClass} h-auto py-2.5`} />
      </Modal>
    </section>
  );
}

export const fmtStamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
