import { KeyboardEvent as ReactKeyboardEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { BarList, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { accentAt, BRAND, colorAt } from '../../components/analytics/palette';
import { readLog } from '../../analytics/insightStore';
import { buildReport, fmtCell, REPORT_MAP, ReportDoc, ReportTable } from '../../analytics/reports';
import { addAction, useReportStore } from '../../analytics/reportStore';
import { Ctx } from '../../analytics/service';
import { addDays, fmtDay, fmtStamp, NOW } from '../../analytics/time';
import { accessOf } from '../../settings/access';
import { useSettings } from '../../context/SettingsContext';
import { useChurch } from '../../settings/useProcessRules';

interface Slide {
  key: string;
  title: string;
  body: ReactNode;
}

/** Tables that name people never go on a shared screen. */
const namesPeople = (t: ReportTable) => t.cols.some((c) => c.label === 'Name');
const ROWS_ON_SLIDE = 10;

function slidesFor(doc: ReportDoc, church: string, agenda: string[], decisions: ReactNode): Slide[] {
  const out: Slide[] = [
    {
      key: 'cover',
      title: doc.def.title,
      body: (
        <div className="space-y-4">
          <p className="text-[22px] font-bold uppercase tracking-wide text-[#A6CE39]">{church}</p>
          <p className="text-[28px] text-white/85">{doc.def.question}</p>
          <p className="text-[22px] text-white/70">{doc.branchLabel} · {fmtDay(doc.period.from)} to {fmtDay(doc.period.to)}</p>
        </div>
      ),
    },
    {
      key: 'summary',
      title: 'Summary',
      body: (
        <ul className="space-y-4 text-[26px] leading-snug">
          {doc.summary.map((s, i) => (
            <li key={i} className="flex gap-4">
              <span className="mt-3 h-3 w-3 shrink-0 rounded-full bg-[#A6CE39]" aria-hidden="true" />
              {s}
            </li>
          ))}
        </ul>
      ),
    },
    {
      key: 'figures',
      title: 'Key figures',
      body: (
        <div className={`grid gap-5 ${doc.figures.length > 4 ? 'md:grid-cols-4' : 'md:grid-cols-2'}`}>
          {doc.figures.map((f, k) => {
            const c = f.compare;
            return (
              <div key={f.key} className="rounded-[20px] bg-white/[0.07] p-5" style={{ borderTop: `6px solid ${accentAt(k).color}` }}>
                <p className="text-[18px] text-white/75">{f.def.name}</p>
                <p className="mt-2 text-[40px] font-extrabold leading-tight">{f.state === 'ok' ? f.display.replace(/ \(.*\)/, '') : f.display}</p>
                {c && c.state === 'ok' && c.change && <p className="mt-1 text-[17px] text-white/75">{c.change.abs === 0 ? 'No change' : `${c.change.abs > 0 ? '▲' : '▼'} ${c.changeDisplay.replace(/^[+−]/, '')}`} vs {c.label}</p>}
                {f.target && <p className="text-[16px] text-white/60">Target {f.target.display}{f.target.met === false ? ', not met' : f.target.met ? ', met' : ''}</p>}
              </div>
            );
          })}
        </div>
      ),
    },
    ...doc.charts.map((c, k) => ({
      key: `chart-${c.id}`,
      title: c.title,
      body: (
        <div className="rounded-[20px] bg-white p-6 text-[#1B2A4E]">
          {c.kind === 'line' ? <TimeChart unit={c.unit} height={380} showSpecial={false} series={c.series.map((s, i) => ({ key: s.key, label: s.label, color: colorAt(k + i), dashed: i > 0, points: s.points }))} /> : <div className="text-[16px]"><BarList items={c.items.map((i) => ({ key: i.key, label: i.label, value: i.value, display: i.display }))} /></div>}
        </div>
      ),
    })),
    ...doc.tables.filter((t) => !namesPeople(t)).map((t) => ({
      key: `table-${t.id}`,
      title: t.title,
      body: (
        <div className="overflow-x-auto rounded-[20px] bg-white p-2 text-[#1B2A4E]">
          <table className="w-full border-collapse text-[18px]">
            <thead>
              <tr className="bg-[#EEF3FA]">{t.cols.map((c) => <th key={c.label} scope="col" className={`px-4 py-2.5 text-left font-bold ${c.kind !== 'text' && c.kind !== 'date' ? 'text-right' : ''}`}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.slice(0, ROWS_ON_SLIDE).map((r, i) => (
                <tr key={i} className="border-b border-[#EEF0F4]">{r.map((cell, k) => <td key={k} className={`px-4 py-2 ${t.cols[k].kind !== 'text' && t.cols[k].kind !== 'date' ? 'text-right tabular-nums' : ''} ${k === 0 ? 'font-bold' : ''}`}>{fmtCell(cell, t.cols[k].kind)}</td>)}</tr>
              ))}
            </tbody>
            {t.total && t.rows.length <= ROWS_ON_SLIDE && (
              <tfoot>
                <tr className="border-t-2 border-[#2B4373] bg-[#F4F9EC] font-bold">{t.total.map((cell, k) => <td key={k} className={`px-4 py-2 ${t.cols[k].kind !== 'text' && t.cols[k].kind !== 'date' ? 'text-right tabular-nums' : ''}`}>{k === 0 || cell !== null ? fmtCell(cell, k === 0 ? 'text' : t.cols[k].kind) : ''}</td>)}</tr>
              </tfoot>
            )}
          </table>
          {t.rows.length > ROWS_ON_SLIDE && <p className="px-4 py-2 text-[15px] text-[#5C636B]">The first {ROWS_ON_SLIDE} of {t.rows.length} rows. The full table is in the report.</p>}
        </div>
      ),
    })),
  ];
  if (doc.findings.length)
    out.push({
      key: 'findings',
      title: 'What the analysis found',
      body: (
        <ul className="space-y-5 text-[22px] leading-snug">
          {doc.findings.map((f, i) => (
            <li key={i} className="rounded-[16px] bg-white/[0.07] p-4">
              <p>{f.text}</p>
              <p className="mt-1 text-[18px] text-[#A6CE39]">{f.action} · {f.owner}</p>
            </li>
          ))}
        </ul>
      ),
    });
  if (agenda.length)
    out.push({
      key: 'agenda',
      title: 'Added to this meeting from Analytics',
      body: (
        <ul className="space-y-4 text-[24px] leading-snug">
          {agenda.map((a, i) => <li key={i} className="rounded-[16px] bg-white/[0.07] p-4">{a}</li>)}
        </ul>
      ),
    });
  out.push({ key: 'decisions', title: 'Decisions', body: decisions });
  return out;
}

function Decisions({ ctx, doc }: { ctx: Ctx; doc: ReportDoc }) {
  const { state } = useSettings();
  const { store, apply } = useReportStore();
  const people = useMemo(() => accessOf(state).users.filter((u) => u.status === 'Active' && u.assignments.length).map((u) => ({ name: u.name, title: u.title })), [state]);
  const [text, setText] = useState('');
  const [owner, setOwner] = useState('');
  const [due, setDue] = useState(addDays(ctx.idx.ds.today, 7));
  const [error, setError] = useState<string | null>(null);
  const period = `${fmtDay(doc.period.from)} to ${fmtDay(doc.period.to)}`;
  const mine = store.actions.filter((a) => a.reportId === doc.def.id && a.period === period);
  const save = () => {
    const e = apply(addAction(store, { text, owner, due, reportId: doc.def.id, reportTitle: doc.def.title, period, createdBy: ctx.viewer.name, createdAt: `${NOW.slice(0, 10)}T${new Date().toISOString().slice(11, 19)}Z` }));
    setError(e);
    if (!e) setText('');
  };
  const field = 'w-full rounded-[12px] border border-white/25 bg-white/10 px-3 py-2.5 text-[18px] text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="block">
          <span className="text-[16px] font-bold text-white/80">What was decided</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className={field} placeholder="For example: Branch 3 leaders visit the 54 people who stopped coming." />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[16px] font-bold text-white/80">Who will do it</span>
            <select value={owner} onChange={(e) => setOwner(e.target.value)} className={`${field} [&>option]:text-[#1B2A4E]`}>
              <option value="">Choose a person</option>
              {people.map((p) => <option key={p.name} value={p.name}>{p.name} · {p.title}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-[16px] font-bold text-white/80">By when</span>
            <input type="date" value={due} min={ctx.idx.ds.today} onChange={(e) => setDue(e.target.value)} className={field} />
          </label>
        </div>
        <button type="submit" className="inline-flex h-12 items-center rounded-[12px] bg-[#A6CE39] px-6 text-[18px] font-extrabold text-[#1B2A4E] hover:bg-[#B8DA5A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" data-record>Record as an action</button>
        {error && <p className="text-[16px] font-bold text-[#FFB4A8]" role="alert">{error}</p>}
      </form>
      <div>
        <p className="text-[16px] font-bold text-white/80">Recorded in this meeting ({mine.length})</p>
        {mine.length ? (
          <ul className="mt-2 space-y-2" data-recorded>
            {mine.map((a) => (
              <li key={a.id} className="rounded-[14px] bg-white/[0.08] p-3 text-[17px]">
                <p className="font-semibold">{a.text}</p>
                <p className="text-[15px] text-white/70">{a.owner} · by {fmtDay(a.due)} · recorded {fmtStamp(a.createdAt)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[17px] text-white/60">Nothing yet. Each decision becomes an action with an owner and a date on Reports &gt; Meeting actions.</p>
        )}
      </div>
    </div>
  );
}

export function MeetingMode({ ctx, id, search }: { ctx: Ctx; id: string; search: string }) {
  const navigate = useNavigate();
  const church = useChurch();
  const def = REPORT_MAP[id];
  const doc = useMemo(() => buildReport(id, ctx, { periodChosen: true }), [id, ctx]);
  const agenda = useMemo(() => Object.values(readLog(ctx.viewer.userId).agenda).map((a) => a.finding), [ctx.viewer.userId]);
  const [at, setAt] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const back = `/analytics/reports/open/${id}${search}`;
  const exit = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    navigate(back);
  }, [navigate, back]);
  const slides = useMemo(() => (doc ? slidesFor(doc, church.name, agenda, <Decisions ctx={ctx} doc={doc} />) : []), [doc, church.name, agenda, ctx]);
  const n = slides.length;
  const go = useCallback((k: number) => setAt(Math.max(0, Math.min(n - 1, k))), [n]);

  useEffect(() => {
    root.current?.focus();
  }, []);

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) {
      if (e.key === 'Escape') t.blur();
      return;
    }
    // Space and Enter press a focused button; they must not also turn the slide.
    if (t.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') go(at + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(n - 1);
    else if (e.key === 'Escape') exit();
    else if (e.key === 'f' || e.key === 'F') fullScreen();
    else return;
    e.preventDefault();
  };
  const fullScreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else root.current?.requestFullscreen?.().catch(() => {});
  };

  if (!def || !doc)
    return (
      <div className="rounded-2xl border border-[#D3D8E0] bg-white p-6 text-[14px] text-[#363F48]">
        This report is not open to your role, so it cannot be shown in a meeting.
      </div>
    );
  const slide = slides[at];
  // On top of the app's sidebar and top bar, whatever their stacking.
  return createPortal(
    <div
      ref={root}
      tabIndex={-1}
      onKeyDown={onKey}
      role="dialog"
      aria-modal="true"
      aria-label={`Meeting mode: ${doc.def.title}`}
      data-meeting
      className="fixed inset-0 z-[200] flex flex-col text-white outline-none"
      style={{ background: `radial-gradient(circle at 15% 0%, #2B4373 0%, ${BRAND.navy} 55%, #0F1830 100%)` }}
    >
      <div className="h-1.5 shrink-0" style={{ background: `linear-gradient(90deg, ${BRAND.blue}, ${BRAND.teal}, ${BRAND.lime})` }} aria-hidden="true" />
      <div className="flex shrink-0 items-center justify-between gap-3 px-6 py-3 sm:px-10">
        <p className="truncate text-[15px] font-semibold text-white/70">{doc.def.title} · {doc.branchLabel}</p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={fullScreen} aria-label="Full screen" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 text-[14px] font-bold hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Full screen</span>
          </button>
          <button type="button" onClick={exit} aria-label="Leave meeting mode" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <section key={slide.key} data-slide={slide.key} aria-live="polite" className="gf-page-enter min-h-0 flex-1 overflow-y-auto px-6 pb-6 sm:px-16">
        <div className="mx-auto max-w-[1200px]">
          <h1 className="mb-8 text-[40px] font-extrabold leading-tight !text-white sm:text-[52px]">{slide.title}</h1>
          {slide.body}
        </div>
      </section>
      <div className="flex shrink-0 items-center justify-between gap-4 px-6 py-4 sm:px-10">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className="inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white/10 px-5 text-[16px] font-bold hover:bg-white/20 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          Back
        </button>
        <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
          {slides.map((s, i) => (
            <button key={s.key} type="button" tabIndex={-1} onClick={() => go(i)} className={`h-2.5 rounded-full transition-all ${i === at ? 'w-8 bg-[#A6CE39]' : 'w-2.5 bg-white/30 hover:bg-white/60'}`} />
          ))}
        </div>
        <p className="sr-only" data-slide-count>{`Slide ${at + 1} of ${n}`}</p>
        <button type="button" onClick={() => go(at + 1)} disabled={at === n - 1} className="inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#A6CE39] px-5 text-[16px] font-extrabold text-[#1B2A4E] hover:bg-[#B8DA5A] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <span className="tabular-nums">{at + 1} / {n}</span>
          Next
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
