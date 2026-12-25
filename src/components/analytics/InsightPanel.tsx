import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, ChevronDown, CircleCheck, ClipboardList, EyeOff, Lightbulb, ListChecks, UserPlus, Users } from 'lucide-react';
import { useVisitors, FollowUpTaskRequest } from '../../context/VisitorsContext';
import { AssimStageId } from '../../data/assimilationData';
import { buildViewer } from '../../analytics/access';
import { PATH_STAGES, stageDate } from '../../analytics/explore';
import { branchOn, memberOn } from '../../analytics/generate';
import { actionResult, analyse, forPage, Insight, InsightPage, thresholds } from '../../analytics/insights';
import { useInsightLog, without } from '../../analytics/insightStore';
import { fmtCount } from '../../analytics/rules';
import { Ctx } from '../../analytics/service';
import { fmtDay } from '../../analytics/time';
import { TabId } from '../../analytics/registry';
import { accessOf } from '../../settings/access';
import { scopeName } from '../../settings/branches';
import { Modal } from '../ui';
import { CardBoundary, PeopleList } from './AnalyticsCharts';
import { BRAND } from './palette';

const TONE = {
  concern: { bar: BRAND.coral, chip: 'bg-[#FDECEA] text-[#A23B2C]', label: 'Needs attention' },
  good: { bar: '#3BA776', chip: 'bg-[#E6F4EA] text-[#2F7D4F]', label: 'Good news' },
  data: { bar: BRAND.amber, chip: 'bg-[#FFF3E0] text-[#7A4A0C]', label: 'Data check' },
} as const;

const CONFIDENCE_STYLE = { High: 'bg-[#E6F4EA] text-[#2F7D4F]', Medium: 'bg-[#E8EEFA] text-[#2B4373]', Low: 'bg-[#FFF3E0] text-[#7A4A0C]' } as const;

const DISMISS_REASONS = ['Already being handled', 'Expected (we know why)', 'The records are wrong', 'Not something we can act on', 'Other'];

const STAGE_TO_ASSIM: Record<string, AssimStageId> = { first: 'first', regular: 'regular', 'nmc-enrolled': 'nmc', 'nmc-completed': 'nmc', encounter: 'encounter', 'passed-out': 'passout', department: 'dept', threshingfield: 'threshing' };

const btn = 'inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-bold disabled:cursor-not-allowed disabled:opacity-50';
const btnPrimary = `${btn} bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]`;
const btnSoft = `${btn} border border-[#2B4373]/25 bg-[#E8EEFA] text-[#1B2A4E] hover:bg-[#DCE5F7]`;
const btnGhost = `${btn} border border-[#D3D8E0] bg-white text-[#5C636B] hover:bg-[#F4F6FA]`;

/** "What this means": up to 5 insights for this page from the rules in analytics/insights. */
export function InsightPanel({ ctx, page, onPeople }: { ctx: Ctx; page: InsightPage; onPeople: (list: PeopleList) => void }) {
  const all = useMemo(() => analyse(ctx), [ctx]);
  const { log, update } = useInsightLog(ctx.viewer.userId);
  const { shown, more, hidden } = forPage(all, page, log.dismissed, ctx);
  const [showHidden, setShowHidden] = useState(false);
  const t = thresholds(ctx);
  return (
    <section aria-labelledby="wtm" data-insights className="rounded-2xl border border-[#D3D8E0] bg-white p-6" style={{ borderTop: `4px solid ${BRAND.lime}` }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E]" aria-hidden="true">
            <Lightbulb className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 id="wtm" className="text-[16px] font-bold text-[#1B2A4E]">What this means</h2>
            <p className="text-[12.5px] text-[#5C636B]">Worked out from your records by fixed rules in the app. No data is sent to an outside service.</p>
          </div>
        </div>
        {shown.length > 0 && <span className="rounded-full bg-[#E8EEFA] px-2.5 py-1 text-[12px] font-bold text-[#2B4373]">{shown.length} finding{shown.length === 1 ? '' : 's'}</span>}
      </div>

      {shown.length === 0 ? (
        <p data-no-change className="mt-4 rounded-[12px] bg-[#F1F8E0] px-4 py-3 text-[13.5px] text-[#3F5D0A]">
          <span className="font-bold">No significant change.</span> Nothing in the last 4 weeks passed the thresholds in Settings &gt; Targets ({Math.round(t.pct * 100)}% and {fmtCount(t.people)} people), and no follow up is waiting.
        </p>
      ) : (
        <ol className="mt-4 space-y-4">
          {shown.map((i) => (
            <li key={i.id}>
              <CardBoundary title={i.finding.slice(0, 40)}>
                <InsightCard ctx={ctx} insight={i} onPeople={onPeople} log={log} update={update} />
              </CardBoundary>
            </li>
          ))}
        </ol>
      )}
      {more > 0 && <p className="mt-3 text-[12.5px] text-[#5C636B]">{more} more finding{more === 1 ? '' : 's'} with lower priority. Showing the 5 that affect the most people, ranked by urgency and confidence.</p>}

      {hidden.length > 0 && (
        <div className="mt-4 border-t border-[#EEF0F4] pt-3">
          <button type="button" onClick={() => setShowHidden((v) => !v)} aria-expanded={showHidden} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline">
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            Dismissed ({hidden.length})
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showHidden ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {showHidden && (
            <ul className="mt-2 space-y-2">
              {hidden.map((i) => {
                const d = log.dismissed[i.id];
                return (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#F7F8FB] px-3 py-2 text-[12.5px]">
                    <span className="min-w-0 text-[#363F48]">
                      {i.finding} <span className="text-[#5C636B]">· Dismissed {fmtDay(d.at)}: {d.reason}. It comes back if it gets worse.</span>
                    </span>
                    <button type="button" onClick={() => update((l) => ({ ...l, dismissed: without(l.dismissed, i.id) }))} className="font-bold text-[#2B4373] hover:underline">
                      Show again
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

type Update = ReturnType<typeof useInsightLog>['update'];

function InsightCard({ ctx, insight: i, onPeople, log, update }: { ctx: Ctx; insight: Insight; onPeople: (list: PeopleList) => void; log: ReturnType<typeof useInsightLog>['log']; update: Update }) {
  const tone = TONE[i.tone];
  const today = ctx.idx.ds.today;
  const { createFollowUpTasks } = useVisitors();
  const [open, setOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [created, setCreated] = useState<{ created: number; skipped: number; hidden: number } | null>(null);

  const people = i.people;
  const allowed = useMemo(() => new Set(people ? ctx.viewer.names[people.kind] : []), [people, ctx.viewer]);
  const named = useMemo(() => (people ? people.ids.filter((p) => allowed.has(branchOn(ctx.idx.ds.people[p], today))) : []), [people, allowed, ctx, today]);
  const assigned = log.assigned[i.id];
  const action = log.actions[i.id];
  const onAgenda = !!log.agenda[i.id];

  const createTasks = () => {
    if (!people) return;
    const requests: FollowUpTaskRequest[] = named.map((idx) => {
      const p = ctx.idx.ds.people[idx];
      const v = p.visitor !== undefined ? ctx.idx.ds.visitors[p.visitor] : undefined;
      const stage = memberOn(p, today) || !v ? 'member' : STAGE_TO_ASSIM[[...PATH_STAGES].reverse().find((s) => stageDate(v, s.id))!.id];
      return { personId: p.recordId ?? p.id, name: p.name, branch: scopeName(branchOn(p, today)), locality: p.locality, stage, reason: `From Analytics: ${people.detail[idx] ?? people.title}` };
    });
    const r = createFollowUpTasks(requests, ctx.viewer.name);
    setCreated({ ...r, hidden: people.ids.length - named.length });
    update((l) => ({ ...l, actions: { ...l.actions, [i.id]: { kind: 'tasks', at: today, people: named, created: r.created } } }));
  };

  const result = action ? actionResult(ctx, action) : null;

  return (
    <article data-insight={i.id} className="rounded-[14px] border border-[#E6E9EF] bg-white p-4 sm:p-5" style={{ borderLeft: `5px solid ${tone.bar}` }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${tone.chip}`}>{tone.label}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${CONFIDENCE_STYLE[i.confidence.level]}`}>Confidence: {i.confidence.level}</span>
        {assigned && <span className="rounded-full bg-[#E3F5F2] px-2.5 py-0.5 text-[11.5px] font-bold text-[#14564E]">Assigned to {assigned.toName}</span>}
        {onAgenda && <span className="rounded-full bg-[#F1EAFA] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5B3A8A]">On the meeting agenda</span>}
      </div>

      <dl className="mt-3 space-y-2.5 text-[13.5px]">
        <div>
          <dt className="sr-only">What we found</dt>
          <dd className="text-[15px] font-bold leading-snug text-[#1B2A4E]">{i.finding}</dd>
        </div>
        {i.where && (
          <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
            <dt className="shrink-0 text-[12px] sm:w-[92px] font-bold uppercase tracking-wide text-[#2B4373]">Where</dt>
            <dd className="text-[#363F48]">{i.where}</dd>
          </div>
        )}
        {i.why && (
          <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
            <dt className="shrink-0 text-[12px] sm:w-[92px] font-bold uppercase tracking-wide text-[#2B4373]">From the data</dt>
            <dd className="text-[#363F48]">{i.why}</dd>
          </div>
        )}
        <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
          <dt className="shrink-0 text-[12px] sm:w-[92px] font-bold uppercase tracking-wide text-[#2B4373]">Confidence</dt>
          <dd className="text-[#363F48]">
            {i.confidence.level}: {i.confidence.reason}
          </dd>
        </div>
        {i.action && (
          <div className="flex flex-col gap-0.5 rounded-[10px] bg-[#F7FBEC] px-3 py-2 sm:flex-row sm:gap-2">
            <dt className="shrink-0 text-[12px] sm:w-[80px] font-bold uppercase tracking-wide text-[#3F5D0A]">Suggested</dt>
            <dd className="font-semibold text-[#1B2A4E]">{i.action}</dd>
          </div>
        )}
      </dl>

      {(created || result) && (
        <div role="status" className="mt-3 rounded-[10px] bg-[#E8EEFA] px-3 py-2 text-[12.5px] text-[#1B2A4E]">
          {created ? (
            <>
              <CircleCheck className="mr-1 inline h-4 w-4 text-[#2F7D4F]" aria-hidden="true" />
              {fmtCount(created.created)} follow up task{created.created === 1 ? '' : 's'} created
              {created.skipped > 0 && `; ${fmtCount(created.skipped)} already had an open task`}
              {created.hidden > 0 && `; ${fmtCount(created.hidden)} are in branches not open to your role`}.{' '}
              <Link to="/visitors/tasks" className="font-bold underline">Open follow up tasks</Link>
            </>
          ) : result && 'due' in result ? (
            <>Follow up tasks created {fmtDay(action!.at)} for {fmtCount(action!.people.length)} people. What happened will show here on {fmtDay(result.due)}, 4 weeks later.</>
          ) : result ? (
            <>4 weeks after the tasks of {fmtDay(action!.at)}: {fmtCount(result.cameBack)} of {fmtCount(result.of)} people came to a Sunday service.</>
          ) : null}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {people && (
          <button type="button" className={btnSoft} onClick={() => onPeople({ title: people.title, people: people.ids, kind: people.kind, detail: (p) => people.detail[p] ?? '' })}>
            <Users className="h-4 w-4" aria-hidden="true" />
            See people ({fmtCount(people.ids.length)})
          </button>
        )}
        {people && (
          <button type="button" className={btnPrimary} onClick={createTasks} disabled={!named.length || !!created} title={!named.length ? 'Not open to your role' : undefined}>
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            Create follow up tasks
          </button>
        )}
        <button type="button" className={btnSoft} onClick={() => setAssigning((v) => !v)} aria-expanded={assigning}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {assigned ? 'Reassign' : 'Assign'}
        </button>
        <button
          type="button"
          className={btnSoft}
          aria-pressed={onAgenda}
          onClick={() => update((l) => ({ ...l, agenda: onAgenda ? without(l.agenda, i.id) : { ...l.agenda, [i.id]: { finding: i.finding, at: today } } }))}
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          {onAgenda ? 'Remove from meeting' : 'Add to meeting'}
        </button>
        <button type="button" className={btnGhost} onClick={() => setDismissing(true)}>
          <EyeOff className="h-4 w-4" aria-hidden="true" />
          Dismiss
        </button>
      </div>

      {assigning && <AssignRow ctx={ctx} insight={i} current={assigned?.to} onDone={(to, toName) => { update((l) => ({ ...l, assigned: { ...l.assigned, [i.id]: { to, toName, at: today, by: ctx.viewer.name } } })); setAssigning(false); }} />}

      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline">
        <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
        How we worked this out
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="mt-2 rounded-[12px] bg-[#F7F8FB] p-3 text-[12.5px] text-[#363F48]">
          <p className="font-bold text-[#1B2A4E]">{i.method.name}</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            {i.method.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          {i.method.parts && (
            <table className="mt-2 w-full max-w-md text-left">
              <caption className="sr-only">Parts of the finding</caption>
              <tbody>
                {i.method.parts.map((p) => (
                  <tr key={p.label} className="border-b border-[#E6E9EF] last:border-0">
                    <th scope="row" className="py-1 pr-3 font-medium">{p.label}</th>
                    <td className="py-1 text-right font-bold tabular-nums">{p.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {i.method.total && <p className="mt-2 font-semibold">{i.method.total}</p>}
        </div>
      )}

      <DismissDialog
        open={dismissing}
        onClose={() => setDismissing(false)}
        onConfirm={(reason) => {
          update((l) => ({ ...l, dismissed: { ...l.dismissed, [i.id]: { reason, affected: i.affected, at: today, by: ctx.viewer.name } } }));
          setDismissing(false);
        }}
      />
    </article>
  );
}

/** People who can open this insight's branch and page. */
function AssignRow({ ctx, insight, current, onDone }: { ctx: Ctx; insight: Insight; current?: string; onDone: (id: string, name: string) => void }) {
  const tab: TabId = insight.pages.includes('visitors') ? 'visitors' : 'attendance';
  const options = useMemo(
    () =>
      accessOf(ctx.state).users.filter((u) => {
        if (u.status !== 'Active') return false;
        const v = buildViewer(ctx.state, u);
        return v.tabs[tab] && (insight.branch ? v.branches.includes(insight.branch) : ctx.viewer.branches.every((b) => v.branches.includes(b)));
      }),
    [ctx, insight.branch, tab],
  );
  const [pick, setPick] = useState(current ?? options[0]?.id ?? '');
  const id = `assign-${insight.id}`;
  return (
    <div className="mt-3 flex flex-wrap items-end gap-2 rounded-[12px] bg-[#F7F8FB] p-3">
      <label htmlFor={id} className="min-w-[220px] flex-1 text-[12px] font-bold uppercase tracking-wide text-[#2B4373]">
        Assign to
        <select id={id} value={pick} onChange={(e) => setPick(e.target.value)} className="mt-1 block h-10 w-full rounded-[10px] border border-[#D3D8E0] bg-white px-3 text-[13.5px] font-medium normal-case tracking-normal text-[#1B2A4E]">
          {options.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} · {u.title}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className={btnPrimary} disabled={!pick} onClick={() => onDone(pick, options.find((u) => u.id === pick)!.name)}>
        Assign
      </button>
      {!options.length && <p className="w-full text-[12.5px] text-[#5C636B]">No one else can see {insight.branch ? scopeName(insight.branch) : 'these branches'} on this page.</p>}
    </div>
  );
}

function DismissDialog({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const final = reason === 'Other' ? note.trim() : reason;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Dismiss this finding"
      description="It stays hidden for you unless it gets worse."
      icon={<EyeOff className="h-5 w-5" />}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btnPrimary} disabled={!final} onClick={() => onConfirm(final)}>
            Dismiss
          </button>
        </div>
      }
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Why?</legend>
        {DISMISS_REASONS.map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#E6E9EF] px-3 py-2 text-[13.5px] has-[:checked]:border-[#A6CE39] has-[:checked]:bg-[#F7FBEC]">
            <input type="radio" name="dismiss-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-[#7FA51F]" />
            {r}
          </label>
        ))}
        {reason === 'Other' && (
          <label className="block text-[12.5px] font-bold text-[#363F48]">
            Reason
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className="mt-1 block h-10 w-full rounded-[10px] border border-[#D3D8E0] px-3 text-[13.5px] font-normal" />
          </label>
        )}
      </fieldset>
    </Modal>
  );
}
