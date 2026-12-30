import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Undo2 } from 'lucide-react';
import { useAuthRole } from '../context/AuthRoleContext';
import { ApprovalTarget, useServices } from '../context/ServicesContext';
import { APPROVAL_STEPS, Approval, SVC_TODAY, fmtDay } from '../data/servicesData';
import { ATTENDANCE_SPARKLINE, INCOME_SPARKLINE, NEEDS_ATTENTION_ITEMS, SparkPoint, VISITORS_SPARKLINE } from '../data/leadershipData';
import { BottomSheet, Button, EmptyState, HeroCard, StatusPill } from '../components/pwa';
import { ErrorText, card, field, label } from '../components/member/memberUi';
import { inScope, useDefaultScope } from '../components/services/servicesUi';
import { workLink } from './WorkPage';

interface Item { target: ApprovalTarget; title: string; kind: string; scope: string; submittedBy: string; approval: Approval; steps: readonly string[]; due?: string; mine: boolean }

/** Everything in review in this role's branches, the same list as the Approvals centre; `mine` is what waits on this role's step. */
function useApprovals(): Item[] {
  const { instances, plans, canAct } = useServices();
  const { roleId } = useAuthRole();
  const scope = useDefaultScope();
  return [
    ...instances.filter((s) => s.approval.status === 'In review').map((s) => ({ target: { kind: 'service' as const, id: s.id }, title: `${s.name} · ${fmtDay(s.date)}`, kind: 'Weekly schedule', scope: s.branch, submittedBy: [...s.approval.history].reverse().find((h) => h.action === 'Submitted')?.by ?? '', approval: s.approval, steps: APPROVAL_STEPS as readonly string[], due: s.approval.due ?? s.date, mine: canAct({ kind: 'service', id: s.id }, roleId) })),
    ...plans.filter((p) => p.approval.status === 'In review').map((p) => ({ target: { kind: 'plan' as const, id: p.id }, title: p.title, kind: p.kind, scope: p.scope, submittedBy: p.submittedBy, approval: p.approval, steps: p.steps, due: p.approval.due, mine: canAct({ kind: 'plan', id: p.id }, roleId) })),
  ]
    .filter((i) => i.mine || inScope(scope, i.scope))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || (a.due ?? '').localeCompare(b.due ?? ''));
}

const ghs = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
function change(s: SparkPoint[]) {
  const a = s[s.length - 2].v;
  const b = s[s.length - 1].v;
  return Math.round(((b - a) / a) * 100);
}

/** Leadership home (T1): three key numbers, one trend, decisions waiting. */
export function LeadershipHome() {
  const navigate = useNavigate();
  const items = useApprovals();
  const mine = items.filter((i) => i.mine);
  const kpis = [
    { label: 'Attendance', value: ATTENDANCE_SPARKLINE.at(-1)!.v.toLocaleString(), d: change(ATTENDANCE_SPARKLINE) },
    { label: 'Giving, GHS', value: ghs(INCOME_SPARKLINE.at(-1)!.v), d: change(INCOME_SPARKLINE) },
    { label: 'Visitors', value: String(VISITORS_SPARKLINE.at(-1)!.v), d: change(VISITORS_SPARKLINE) },
  ];
  const max = Math.max(...ATTENDANCE_SPARKLINE.map((p) => p.v));
  const min = Math.min(...ATTENDANCE_SPARKLINE.map((p) => p.v)) * 0.9;
  return (
    <div className="space-y-6" data-leadership-home>
      <HeroCard eyebrow="This week" title={mine.length ? `${mine.length} ${mine.length === 1 ? 'decision waits' : 'decisions wait'} on you` : 'No decisions waiting'} detail={mine.length ? 'The soonest due is first.' : 'Schedules and calendars sent to you show here.'} art="church" action={mine.length ? <Button block={false} onClick={() => navigate(workLink('leadership', 'approvals'))} data-lead-decide>Review</Button> : undefined} />
      {mine.length > 0 && (
        <section className="space-y-2" aria-label="On your desk" data-lead-desk>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-p-title font-bold text-p-navy">On your desk</h2>
            {mine.length > 3 && <button type="button" onClick={() => navigate(workLink('leadership', 'approvals'))} className="min-h-11 text-p-body font-bold text-p-navy underline underline-offset-4">See all {mine.length}</button>}
          </div>
          <ul className={`${card} divide-y divide-p-line`}>
            {mine.slice(0, 3).map((i) => <ApprovalRow key={i.target.id} i={i} onOpen={() => navigate(workLink('leadership', 'approvals', `&open=${encodeURIComponent(i.target.id)}`))} />)}
          </ul>
        </section>
      )}
      <h2 className="text-p-title font-bold text-p-navy">Last Sunday, all branches</h2>
      <div className="grid grid-cols-3 gap-2" data-lead-kpis>
        {kpis.map((k) => (
          <div key={k.label} className={`${card} p-3`}>
            <p className="text-p-label font-medium text-p-quiet">{k.label}</p>
            <p className="mt-1 text-p-title font-bold text-p-navy">{k.value}</p>
            <p className={`mt-1 flex items-center gap-0.5 text-p-label font-bold ${k.d >= 0 ? 'text-p-ok' : 'text-p-stop'}`}>{k.d >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />}{Math.abs(k.d)}%</p>
          </div>
        ))}
      </div>
      <section className={`${card} p-4`} aria-label="Attendance, last 9 Sundays" data-lead-trend>
        <h2 className="text-p-lead font-semibold text-p-navy">Attendance, last 9 Sundays</h2>
        <div className="mt-4 flex h-32 items-end gap-1.5" role="img" aria-label={`From ${ATTENDANCE_SPARKLINE[0].v} to ${ATTENDANCE_SPARKLINE.at(-1)!.v}`}>
          {ATTENDANCE_SPARKLINE.map((p, i) => <span key={p.i} className={`flex-1 rounded-t-md ${i === ATTENDANCE_SPARKLINE.length - 1 ? 'bg-p-lemon' : 'bg-p-blue'}`} style={{ height: `${((p.v - min) / (max - min)) * 100}%` }} />)}
        </div>
      </section>
      <section className="space-y-2" aria-label="Needs attention">
        <h2 className="text-p-title font-bold text-p-navy">Needs attention</h2>
        <div className={`${card} divide-y divide-p-line px-4`}>
          {NEEDS_ATTENTION_ITEMS.slice(0, 3).map((n) => <p key={n.id} className="flex min-h-14 items-center justify-between gap-3 py-2"><span className="text-p-body font-semibold text-p-navy">{n.title}</span><StatusPill tone={n.tone === 'danger' ? 'stop' : n.tone === 'warning' ? 'wait' : 'info'}>{n.meta}</StatusPill></p>)}
        </div>
      </section>
    </div>
  );
}

function ApprovalRow({ i, onOpen }: { i: Item; onOpen: () => void }) {
  const late = !!i.due && i.due < SVC_TODAY;
  return (
    <li>
      <button type="button" onClick={onOpen} className="p-press flex min-h-16 w-full items-center gap-3 p-4 text-left" data-approval={i.target.id}>
        <span className="min-w-0 flex-1">
          <span className="block text-p-lead font-semibold text-p-navy">{i.title}</span>
          <span className="block text-p-label font-medium text-p-quiet">{i.kind} · {i.scope}{i.due ? ` · due ${fmtDay(i.due)}` : ''}</span>
        </span>
        {i.mine ? <StatusPill tone={late ? 'stop' : 'wait'}>{late ? 'Late' : 'Your step'}</StatusPill> : <StatusPill tone="info">In review</StatusPill>}
        <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
      </button>
    </li>
  );
}

/** Approvals (T3 list, T4 review): Approve and Return are buttons, never a swipe. Returning needs a comment. */
export function Approvals() {
  const items = useApprovals();
  const { actOnApproval } = useServices();
  const { roleId, role } = useAuthRole();
  const [params, setParams] = useSearchParams();
  const [showAll, setShowAll] = useState(false);
  // `open=` comes from My desk or a notice: that item opens straight away.
  const [open, setOpen] = useState<Item | null>(() => items.find((i) => i.target.id === params.get('open')) ?? null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const mine = items.filter((i) => i.mine);
  const list = showAll || !mine.length ? items : mine;
  const show = (i: Item) => {
    setOpen(i);
    setComment('');
    setError('');
    setNote('');
  };
  const close = () => {
    setOpen(null);
    if (params.has('open')) {
      params.delete('open');
      setParams(params, { replace: true });
    }
  };
  const act = (action: 'approve' | 'return') => {
    if (!open) return;
    if (action === 'return' && !comment.trim()) return setError('Add a comment so they know what to change.');
    const err = actOnApproval(open.target, action, roleId, role.personaName, comment.trim());
    if (err) return setError(err);
    setNote(action === 'approve' ? `${open.title} approved` : `${open.title} returned with your comment`);
    close();
  };
  return (
    <div className="space-y-4" data-approvals>
      <div className="flex items-center justify-between gap-3">
        <p className="text-p-body text-p-quiet"><strong className="text-p-navy">{mine.length}</strong> waiting on you</p>
        {mine.length > 0 && <button type="button" onClick={() => setShowAll(!showAll)} className="min-h-11 text-p-body font-bold text-p-navy underline underline-offset-4" data-approvals-all>{showAll ? 'Only mine' : 'Show all'}</button>}
      </div>
      {note && <p role="status" className="rounded-p-card bg-p-soft-teal px-4 py-3 text-p-body font-semibold text-p-navy" data-approval-note>{note}</p>}
      {list.length ? (
        <ul className={`${card} divide-y divide-p-line`}>
          {list.map((i) => (
            <ApprovalRow key={i.target.id} i={i} onOpen={() => show(i)} />
          ))}
        </ul>
      ) : (
        <EmptyState art="certificate" title="Nothing to approve" detail="Schedules and calendars sent to you show here." />
      )}
      {open && (
        <BottomSheet open title={open.title} onClose={close}>
          <div className="space-y-4" data-approval-review>
            <p className="text-p-body text-p-quiet">{open.kind} · {open.scope} · sent by {open.submittedBy || 'the office'}</p>
            <ol className="space-y-2" aria-label="Steps">
              {open.steps.map((s, i) => {
                const did = open.approval.history.some((h) => h.step === s && h.action === 'Approved');
                return <li key={s} className="flex min-h-11 items-center gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-p-label font-bold ${did ? 'bg-p-ok text-white' : 'bg-p-page text-p-navy'}`}>{i + 1}</span><span className="text-p-body font-semibold text-p-navy">{s}</span>{did && <StatusPill tone="ok">Approved</StatusPill>}</li>;
              })}
            </ol>
            {open.mine ? (
              <>
                <div><label htmlFor="ap-comment" className={label}>Comment (needed to return)</label><textarea id="ap-comment" rows={3} value={comment} onChange={(e) => { setComment(e.target.value); setError(''); }} className={`${field} py-3`} /></div>
                <ErrorText>{error}</ErrorText>
                <div className="grid grid-cols-2 gap-2">
                  <Button tone="white" icon={Undo2} onClick={() => act('return')} data-approval-return>Return</Button>
                  <Button onClick={() => act('approve')} data-approval-approve>Approve</Button>
                </div>
              </>
            ) : (
              <p className={`${card} p-4 text-p-body text-p-quiet`}>This is waiting on another step. You can follow it here.</p>
            )}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
