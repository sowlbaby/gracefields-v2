import { useEffect, useState } from 'react';
import { AlertTriangle, Flag, Lightbulb, MessageSquare, Play, Printer, RotateCcw, Share2, SkipForward, Square, ThumbsUp, Timer, TimerReset, Trash2 } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { ROLE_BRANCH } from '../../context/ServicesContext';
import { fmtLong, fmtTime, ServiceOccurrence, SVC_TODAY } from '../../data/servicesData';
import {
  addComment, buildReport, canKeepTime, clockTime, CommentTone, endService, fmtClock, fmtDiff, lateBy, lateText, nextItem, removeComment,
  reportText, resetItem, resetService, runningId, ServiceReport, ServiceRun, setItemComment, startItem, startService, stopItem, TONES, useNow, useServiceRun, VerdictKind, verdict,
} from '../../services/timekeeping';

/*
 * Time adherence tab: the service manager runs the order of service live, times each item against
 * its plan, adds comments, and gets a report (docs/service-timekeeping-spec.md).
 */

const card = 'rounded-[16px] border border-[#DDE0E6] bg-white p-5 sm:p-6';
/** On a phone the sections sit on the page without an outer card, so the lists keep the full width. */
const boxFor = (phone?: boolean) => (phone ? '' : card);
const headFor = (phone?: boolean) => (phone ? 'text-p-title font-bold text-p-navy' : 'text-[16px] font-bold text-[#1B2A4E]');

const VERDICT_TONE: Record<VerdictKind, string> = {
  'On time': 'bg-[#3BA776]/[0.12] text-[#246E4C]',
  Over: 'bg-[#E5534B]/[0.12] text-[#A42E27]',
  Under: 'bg-[#F2B33D]/[0.18] text-[#8A5A00]',
  Skipped: 'bg-[#F2F4F8] text-[#5C636B]',
};
const TONE_STYLE: Record<CommentTone, { icon: typeof ThumbsUp; chip: string; label: string; heading: string }> = {
  Positive: { icon: ThumbsUp, chip: 'bg-[#3BA776]/[0.12] text-[#246E4C]', label: 'Positive', heading: 'What went well' },
  Concern: { icon: AlertTriangle, chip: 'bg-[#E5534B]/[0.12] text-[#A42E27]', label: 'Concern', heading: 'Concerns' },
  Recommendation: { icon: Lightbulb, chip: 'bg-[#2B4373]/[0.1] text-[#2B4373]', label: 'Recommendation', heading: 'Recommendations' },
};

/** Reset needs a second tap within a few seconds, so a slip of the thumb cannot wipe a time. */
function ResetButton({ label, onReset, pill, dark }: { label: string; onReset: () => void; pill?: boolean; dark?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(t);
  }, [armed]);
  const tap = () => (armed ? (setArmed(false), onReset()) : setArmed(true));
  if (pill) {
    return (
      <button type="button" onClick={tap} aria-label={armed ? `Tap again to ${label.toLowerCase()}` : label}
        className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-bold transition-colors ${armed ? 'bg-[#E5534B] text-white' : dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-[#F2F4F8] text-[#1B2A4E] hover:bg-[#E8ECF5]'}`}>
        <TimerReset className="h-4 w-4" />{armed ? 'Tap again to reset' : label}
      </button>
    );
  }
  return (
    <button type="button" onClick={tap} aria-label={armed ? `Tap again to ${label.toLowerCase()}` : label} title={armed ? 'Tap again to reset' : label}
      className={`flex h-10 shrink-0 items-center justify-center gap-1 rounded-full transition-all ${armed ? 'bg-[#E5534B] px-3 text-[12px] font-bold text-white' : 'w-10 text-[#8A919A] hover:bg-[#F2F4F8] hover:text-[#A42E27]'}`}>
      <TimerReset className="h-4 w-4" />{armed && 'Reset?'}
    </button>
  );
}

function VerdictChip({ kind, diff }: { kind: VerdictKind; diff: number }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums ${VERDICT_TONE[kind]}`}>
      {kind === 'Over' || kind === 'Under' ? `${kind} ${fmtDiff(diff).slice(1)}` : kind === 'Skipped' ? 'Not timed' : 'On time'}
    </span>
  );
}

/** `stickyTop`: where the running clock sticks on a phone, below a sticky header if there is one. */
export function Timekeeper({ service: s, phone, stickyTop }: { service: ServiceOccurrence; phone?: boolean; stickyTop?: string }) {
  const { roleId, role } = useAuthRole();
  const [run, update] = useServiceRun(s);
  const live = runningId(run);
  const now = useNow(!!run.startedAt && !run.endedAt);
  const canRun = canKeepTime(roleId, ROLE_BRANCH[roleId], s);
  const onTheDay = s.date === SVC_TODAY;
  const canTime = canRun && onTheDay && !run.endedAt;
  const report = buildReport(s, run, now);

  return (
    <div className="space-y-6">
      <LivePanel s={s} run={run} now={now} live={live} canTime={canTime} canRun={canRun} onTheDay={onTheDay} update={update} sticky={phone && !!run.startedAt && !run.endedAt} stickyTop={stickyTop} />

      <div className="grid grid-cols-12 gap-6">
        <section className={`${boxFor(phone)} col-span-12 xl:col-span-7`}>
          <h3 className={`mb-1 ${headFor(phone)}`}>Order of service</h3>
          <p className="mb-4 text-[12.5px] text-[#5C636B]">Tap Start on each item as it begins. Starting the next item stops the one before. Tapped by mistake? Reset clears that item's time.</p>
          {s.sessions.map((ses) => {
            const items = s.order.filter((o) => o.session === ses.id);
            if (!items.length) return null;
            return (
              <div key={ses.id} className="mb-5 last:mb-0">
                <p className="mb-2 text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                  {ses.name} · {fmtTime(ses.start)}
                </p>
                <ol className="divide-y divide-[#EEF1F6] overflow-hidden rounded-[14px] border border-[#DDE0E6]">
                  {items.map((seg) => (
                    <ItemRow key={seg.id} n={s.order.indexOf(seg) + 1} seg={seg} run={run} now={now} running={live === seg.id} canTime={canTime} canComment={canRun} update={update} />
                  ))}
                </ol>
              </div>
            );
          })}
        </section>

        <div className="col-span-12 xl:col-span-5">
          <CommentsPanel run={run} canComment={canRun} by={role.personaName} update={update} phone={phone} />
        </div>
      </div>

      {run.startedAt && <ReportPanel s={s} r={report} phone={phone} />}
    </div>
  );
}

/* ---------------- live panel ---------------- */

function LivePanel({ s, run, now, live, canTime, canRun, onTheDay, update, sticky, stickyTop }: {
  s: ServiceOccurrence; run: ServiceRun; now: number; live: string | null; canTime: boolean; canRun: boolean; onTheDay: boolean; sticky?: boolean; stickyTop?: string;
  update: (f: (r: ServiceRun) => ServiceRun) => void;
}) {
  const seg = live ? s.order.find((o) => o.id === live) : null;
  const v = seg ? verdict(seg.minutes, run.items[seg.id], now) : null;
  const plan = seg ? seg.minutes * 60_000 : 0;
  const left = plan - (v?.used ?? 0);
  const next = s.order.slice(seg ? s.order.indexOf(seg) + 1 : 0).find((o) => !run.items[o.id]?.spans.length);
  const barTone = left < 0 ? 'bg-[#E5534B]' : left <= 60_000 ? 'bg-[#F2B33D]' : 'bg-[#A6CE39]';
  const planned = s.order.reduce((n, o) => n + o.minutes, 0);
  const big = 'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-bold transition-colors disabled:opacity-40';

  return (
    // On phones the running clock stays at the top while the list scrolls.
    <section className={`overflow-hidden rounded-[20px] bg-[#1B2A4E] text-white shadow-[0_14px_32px_rgba(27,42,78,0.18)] ${sticky ? 'sticky top-0 z-20' : ''}`} style={sticky && stickyTop ? { top: stickyTop } : undefined}>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#A6CE39]"><Timer className="h-6 w-6" /></span>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[#A6CE39]">{run.endedAt ? 'Service ended' : run.startedAt ? 'Service running' : 'Not started'}</p>
            <p className="text-[30px] font-extrabold leading-tight tabular-nums" aria-live="off">{run.startedAt ? fmtClock((run.endedAt ?? now) - run.startedAt) : `${fmtTime(s.start)}`}</p>
            <p className="text-[12.5px] text-white/70">
              {run.startedAt
                ? `${lateText(lateBy(run.startedAt, s.start), 'Started')} · ${clockTime(run.startedAt)}${run.endedAt ? ` to ${clockTime(run.endedAt)}` : ''} · plan ${fmtClock(planned * 60_000)}`
                : `Planned ${fmtTime(s.start)} to ${fmtTime(s.end)} · ${s.order.length} items · ${fmtClock(planned * 60_000)}`}
            </p>
          </div>
        </div>
        {canRun && (
          <div className="flex flex-wrap gap-2">
            {!run.startedAt && (
              <button type="button" disabled={!canTime} onClick={() => update((r) => startService(r, Date.now()))} className={`${big} bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#B6DC4A]`}>
                <Play className="h-4 w-4" />Start service
              </button>
            )}
            {run.startedAt && !run.endedAt && (
              <button type="button" disabled={!canTime} onClick={() => update((r) => endService(r, Date.now()))} className={`${big} bg-white/10 text-white hover:bg-white/20`}>
                <Flag className="h-4 w-4" />End service
              </button>
            )}
            {run.endedAt && onTheDay && (
              <button type="button" onClick={() => update((r) => ({ ...r, endedAt: undefined }))} className={`${big} bg-white/10 text-white hover:bg-white/20`}>
                <RotateCcw className="h-4 w-4" />Reopen
              </button>
            )}
            {run.startedAt && onTheDay && <ResetButton pill dark label="Reset clock" onReset={() => update(resetService)} />}
          </div>
        )}
      </div>
      {!onTheDay && !run.startedAt && <p className="border-t border-white/10 px-5 py-3 text-[12.5px] text-white/70 sm:px-6">The clock opens on the day of the service, {fmtLong(s.date)}.</p>}

      {run.startedAt && !run.endedAt && (
        <div className="border-t border-white/10 bg-white/[0.04] p-5 sm:p-6">
          {seg && v ? (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11.5px] font-semibold uppercase tracking-wide text-white/60">Now</p>
                  <p className="truncate text-[18px] font-bold">{seg.name}</p>
                  {seg.person && <p className="text-[12.5px] text-white/70">{seg.person}</p>}
                </div>
                <div className="text-right">
                  <p className="text-[26px] font-extrabold leading-none tabular-nums">{fmtClock(v.used)}<span className="text-[14px] font-semibold text-white/60"> / {seg.minutes}:00</span></p>
                  <p className={`mt-1 text-[12.5px] font-bold ${left < 0 ? 'text-[#FF8A84]' : left <= 60_000 ? 'text-[#F2B33D]' : 'text-[#A6CE39]'}`}>
                    {left < 0 ? `Over by ${fmtClock(-left)}` : `${fmtClock(left)} left`}
                  </p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={`${seg.name} time used`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((v.used / plan) * 100))}>
                <div className={`h-full rounded-full transition-[width] ${barTone}`} style={{ width: `${Math.min(100, (v.used / plan) * 100)}%` }} />
              </div>
            </>
          ) : (
            <p className="text-[14px] text-white/80">{next ? `Ready for ${next.name}.` : 'Every item has been timed.'}</p>
          )}
          {canTime && (
            <div className="mt-4 flex flex-wrap gap-2">
              {seg && (
                <button type="button" onClick={() => update((r) => stopItem(r, Date.now()))} className={`${big} bg-white text-[#1B2A4E] hover:bg-[#F2F4F8]`}>
                  <Square className="h-4 w-4" />Stop
                </button>
              )}
              {next && (
                <button type="button" onClick={() => update((r) => nextItem(r, s.order, Date.now()))} className={`${big} min-w-0 bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#B6DC4A]`}>
                  {seg ? <SkipForward className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0" />}
                  <span className="truncate">{seg ? 'Next' : 'Start'}: {next.name}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------------- itinerary row ---------------- */

function ItemRow({ n, seg, run, now, running, canTime, canComment, update }: {
  n: number; seg: ServiceOccurrence['order'][number]; run: ServiceRun; now: number; running: boolean; canTime: boolean; canComment: boolean;
  update: (f: (r: ServiceRun) => ServiceRun) => void;
}) {
  const log = run.items[seg.id];
  const v = verdict(seg.minutes, log, now);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(log?.comment ?? '');
  const started = !!log?.spans.length;
  // Beside the name from tablet size up, under it on phones so the name has room.
  const status = running ? <span className="rounded-full bg-[#A6CE39] px-2.5 py-0.5 text-[11.5px] font-bold text-[#1B2A4E]">Running</span> : <VerdictChip kind={v.kind} diff={v.diff} />;

  return (
    <li className={running ? 'bg-[#F4F9E6]' : 'bg-white'}>
      <div className="flex items-center gap-3 p-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${running ? 'bg-[#A6CE39] text-[#1B2A4E]' : started ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{n}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold text-[#1B2A4E]">{seg.name}</span>
          <span className="block truncate text-[12px] text-[#5C636B]">
            {seg.minutes} min{seg.person ? ` · ${seg.person}` : ''}
            {started && <> · <span className="font-semibold tabular-nums text-[#1B2A4E]">{fmtClock(v.used)}</span></>}
          </span>
          {log?.comment && !open && <span className="mt-0.5 block truncate text-[12px] italic text-[#5C636B]">“{log.comment}”</span>}
          {(running || started) && <span className="mt-1 block sm:hidden">{status}</span>}
        </span>
        {(running || started) && <span className="hidden sm:block">{status}</span>}
        {canComment && (
          <button
            type="button"
            onClick={() => { setDraft(log?.comment ?? ''); setOpen((o) => !o); }}
            aria-label={`Comment on ${seg.name}`}
            aria-expanded={open}
            title="Comment"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${log?.comment ? 'bg-[#E8ECF5] text-[#2B4373]' : 'text-[#8A919A] hover:bg-[#F2F4F8]'}`}
          >
            <MessageSquare className="h-4 w-4" />
          </button>
        )}
        {canTime && started && <ResetButton label={`Reset ${seg.name} time`} onReset={() => update((r) => resetItem(r, seg.id))} />}
        {canTime && (
          <button
            type="button"
            onClick={() => update((r) => (running ? stopItem(r, Date.now()) : startItem(r, seg.id, Date.now())))}
            aria-label={`${running ? 'Stop' : started ? 'Carry on timing' : 'Start'} ${seg.name}`}
            title={running ? 'Stop' : started ? 'Carry on timing' : 'Start'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${running ? 'bg-[#1B2A4E] text-white hover:bg-[#2B4373]' : 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#B6DC4A]'}`}
          >
            {running ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-2 px-3 pb-3 sm:flex-row sm:items-start">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            autoFocus
            placeholder={`What happened during ${seg.name.toLowerCase()}?`}
            aria-label={`Comment on ${seg.name}`}
            className="gf-input min-h-[60px] flex-1 rounded-[12px] border border-[#DDE0E6] px-3 py-2 text-[13px]"
          />
          <button
            type="button"
            onClick={() => { update((r) => setItemComment(r, seg.id, draft)); setOpen(false); }}
            className="min-h-[40px] rounded-full bg-[#1B2A4E] px-4 text-[13px] font-bold text-white hover:bg-[#2B4373]"
          >
            Save
          </button>
        </div>
      )}
    </li>
  );
}

/* ---------------- general comments ---------------- */

function CommentsPanel({ run, canComment, by, update, phone }: { run: ServiceRun; canComment: boolean; by: string; update: (f: (r: ServiceRun) => ServiceRun) => void; phone?: boolean }) {
  const [tone, setTone] = useState<CommentTone>('Positive');
  const [text, setText] = useState('');
  const add = () => {
    if (!text.trim()) return;
    update((r) => addComment(r, tone, text, by, Date.now()));
    setText('');
  };
  return (
    <section className={`${boxFor(phone)} h-full`}>
      <h3 className={`mb-1 ${headFor(phone)}`}>How the service went</h3>
      <p className="mb-4 text-[12.5px] text-[#5C636B]">General comments go into the report.</p>
      {canComment && (
        <div className="mb-5 space-y-2.5">
          <div role="radiogroup" aria-label="Kind of comment" className="flex flex-wrap gap-1.5">
            {TONES.map((t) => {
              const T = TONE_STYLE[t];
              const on = tone === t;
              return (
                <button key={t} type="button" role="radio" aria-checked={on} onClick={() => setTone(t)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition-colors ${on ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'}`}>
                  <T.icon className="h-3.5 w-3.5" />{T.label}
                </button>
              );
            })}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label="Comment on the service"
            placeholder={tone === 'Positive' ? 'What went well?' : tone === 'Concern' ? 'What went wrong?' : 'What should we do next time?'}
            className="gf-input min-h-[80px] w-full rounded-[12px] border border-[#DDE0E6] px-3 py-2 text-[13px]" />
          <button type="button" onClick={add} disabled={!text.trim()} className="min-h-[40px] rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373] disabled:opacity-40">
            Add comment
          </button>
        </div>
      )}
      {run.comments.length === 0 ? (
        <p className="rounded-[12px] bg-[#F5F7FB] p-4 text-center text-[13px] text-[#5C636B]">No comments yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {[...run.comments].reverse().map((c) => {
            const T = TONE_STYLE[c.tone];
            return (
              <li key={c.id} className="rounded-[14px] border border-[#E3E8F1] p-3">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${T.chip}`}><T.icon className="h-3 w-3" />{T.label}</span>
                  <span className="min-w-0 flex-1 truncate text-[11.5px] text-[#8A919A]">{c.by} · {clockTime(c.at)}</span>
                  {canComment && (
                    <button type="button" onClick={() => update((r) => removeComment(r, c.id))} aria-label="Remove comment" title="Remove" className="flex h-7 w-7 items-center justify-center rounded-full text-[#8A919A] hover:bg-[#F2F4F8]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-[13px] text-[#363F48]">{c.text}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------------- report ---------------- */

const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function printReport(s: ServiceOccurrence, r: ServiceReport) {
  const w = window.open('', '_blank', 'width=820,height=1000');
  if (!w) return;
  const rows = r.rows
    .map((x) => `<tr><td><strong>${esc(x.seg.name)}</strong>${x.comment ? `<div class="note">${esc(x.comment)}</div>` : ''}</td><td>${esc(x.seg.person ?? '')}</td><td class="n">${x.seg.minutes}:00</td><td class="n">${x.kind === 'Skipped' ? '–' : fmtClock(x.used)}</td><td class="n ${x.kind === 'Over' ? 'over' : ''}">${x.kind === 'Skipped' ? 'Not timed' : x.kind === 'On time' ? 'On time' : fmtDiff(x.diff)}</td></tr>`)
    .join('');
  const group = (t: CommentTone) => (r.comments[t].length ? `<h2>${TONE_STYLE[t].heading}</h2><ul>${r.comments[t].map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul>` : '');
  const start = r.startedAt ? `${lateText(lateBy(r.startedAt, r.plannedStart), 'Started')} (${clockTime(r.startedAt)}, planned ${fmtTime(r.plannedStart)})` : 'Not started';
  const end = r.endedAt ? `${lateText(lateBy(r.endedAt, r.plannedEnd), 'Ended')} (${clockTime(r.endedAt)}, planned ${fmtTime(r.plannedEnd)})` : 'Still running';
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Service report · ${esc(s.name)} · ${esc(s.date)}</title>
<style>@page{size:A4;margin:18mm}body{font:13px/1.5 system-ui,sans-serif;color:#1B2A4E;margin:0}h1{font-size:22px;margin:0}p{margin:2px 0;color:#5C636B}h2{font-size:15px;margin:24px 0 6px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #DDE0E6;vertical-align:top}th{font-size:11.5px;color:#5C636B}.n{text-align:right;white-space:nowrap}.over{color:#A42E27;font-weight:700}.note{color:#5C636B;font-size:11.5px}.sum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}.sum div{border:1px solid #DDE0E6;border-radius:10px;padding:8px}.sum b{display:block;font-size:17px}ul{margin:0;padding-left:18px}</style></head>
<body><h1>Service report · ${esc(s.name)}</h1><p>${esc(fmtLong(s.date))} · ${esc(s.branch)}</p><p>${esc(start)} · ${esc(end)}</p>
<div class="sum"><div><b>${fmtClock(r.actualMs)}</b>Length (plan ${fmtClock(r.plannedMs)})</div><div><b>${r.counts['On time']}</b>On time</div><div><b>${r.counts.Over}</b>Over</div><div><b>${r.counts.Under}</b>Under</div></div>
<h2>Order of service</h2><table><thead><tr><th>Item</th><th>Led by</th><th class="n">Plan</th><th class="n">Actual</th><th class="n">Difference</th></tr></thead><tbody>${rows}</tbody></table>
${group('Positive')}${group('Concern')}${group('Recommendation')}<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

/** `phone`: the items are a list, not a table, so each name has the full width. */
function ReportPanel({ s, r, phone }: { s: ServiceOccurrence; r: ServiceReport; phone?: boolean }) {
  const stat = (value: string, label: string, tone = 'text-[#1B2A4E]') => (
    <div className="rounded-[14px] border border-[#E3E8F1] bg-[#F5F7FB] p-3">
      <p className={`text-[18px] font-extrabold leading-tight tabular-nums ${tone}`}>{value}</p>
      <p className="text-[11.5px] font-medium text-[#5C636B]">{label}</p>
    </div>
  );
  const btn = 'inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F2F4F8]';
  const startLate = r.startedAt ? lateBy(r.startedAt, r.plannedStart) : 0;
  const endLate = r.endedAt ? lateBy(r.endedAt, r.plannedEnd) : 0;

  return (
    <section className={boxFor(phone)}>
      <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 ${phone ? '' : '-mx-5 border-b border-[#EEF1F6] px-5 pb-4 sm:-mx-6 sm:px-6'}`}>
        <div>
          <h3 className={headFor(phone)}>Service report</h3>
          <p className="text-[12.5px] text-[#5C636B]">{r.endedAt ? 'Final' : 'Updates as the service runs'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => printReport(s, r)} className={btn}><Printer className="h-4 w-4" />Print</button>
          <button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(reportText(s, r))}`, '_blank', 'noopener')} className={btn}><Share2 className="h-4 w-4" />WhatsApp</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat(r.startedAt ? clockTime(r.startedAt) : '–', r.startedAt ? `${lateText(startLate, 'Started')} · plan ${fmtTime(r.plannedStart)}` : 'Not started', Math.abs(startLate) > 5 ? 'text-[#A42E27]' : undefined)}
        {stat(r.endedAt ? clockTime(r.endedAt) : '–', r.endedAt ? `${lateText(endLate, 'Ended')} · plan ${fmtTime(r.plannedEnd)}` : 'Still running', Math.abs(endLate) > 10 ? 'text-[#A42E27]' : undefined)}
        {stat(fmtClock(r.actualMs), `Length · plan ${fmtClock(r.plannedMs)}`)}
        {stat(`${r.counts['On time']} · ${r.counts.Over} · ${r.counts.Under}`, 'On time · over · under')}
      </div>
      {r.worst && (
        <p className="mt-3 rounded-[12px] bg-[#E5534B]/[0.08] px-3 py-2 text-[12.5px] text-[#A42E27]">
          Biggest overrun: <strong>{r.worst.seg.name}</strong>, {fmtDiff(r.worst.diff).slice(1)} over its {r.worst.seg.minutes} minutes.
        </p>
      )}

      {phone ? (
        <ol className="mt-5 divide-y divide-[#EEF1F6] overflow-hidden rounded-[14px] border border-[#DDE0E6]" data-report-items>
          {r.rows.map((x) => (
            <li key={x.seg.id} className="px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-[#1B2A4E]">{x.seg.name}</p>
                  {x.seg.person && <p className="text-[12px] text-[#5C636B]">{x.seg.person}</p>}
                </div>
                <VerdictChip kind={x.kind} diff={x.diff} />
              </div>
              <p className="mt-1 text-[12px] tabular-nums text-[#5C636B]">Plan {x.seg.minutes}:00 · Actual <strong className="text-[#1B2A4E]">{x.kind === 'Skipped' ? '–' : fmtClock(x.used)}</strong></p>
              {x.comment && <p className="mt-0.5 text-[12px] italic text-[#5C636B]">“{x.comment}”</p>}
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="gf-keep-table w-full text-[13px]">
            <thead>
              <tr className="border-b border-[#DDE0E6] text-left text-[11.5px] font-semibold text-[#5C636B]">
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3 text-right">Plan</th>
                <th className="py-2 pr-3 text-right">Actual</th>
                <th className="py-2 text-right">Result</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.seg.id} className="border-b border-[#EEF1F6] align-top">
                  <td className="py-2.5 pr-3">
                    <span className="font-bold text-[#1B2A4E]">{x.seg.name}</span>
                    {x.seg.person && <span className="block text-[12px] text-[#5C636B]">{x.seg.person}</span>}
                    {x.comment && <span className="block text-[12px] italic text-[#5C636B]">“{x.comment}”</span>}
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums text-[#5C636B]">{x.seg.minutes}:00</td>
                  <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-[#1B2A4E]">{x.kind === 'Skipped' ? '–' : fmtClock(x.used)}</td>
                  <td className="py-2.5 text-right"><VerdictChip kind={x.kind} diff={x.diff} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {TONES.some((t) => r.comments[t].length) && (
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {TONES.map((t) => {
            const T = TONE_STYLE[t];
            return (
              <div key={t} className="rounded-[14px] border border-[#E3E8F1] p-3">
                <p className={`mb-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold ${T.chip}`}><T.icon className="h-3 w-3" />{T.heading}</p>
                {r.comments[t].length ? (
                  <ul className="list-disc space-y-1 pl-4 text-[12.5px] text-[#363F48]">{r.comments[t].map((c) => <li key={c.id}>{c.text}</li>)}</ul>
                ) : (
                  <p className="text-[12.5px] text-[#8A919A]">None</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
