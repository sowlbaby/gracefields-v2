import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarCheck, FileSpreadsheet, FileText, Layers, Presentation, Printer, Send, Star, Wallet } from 'lucide-react';
import { SoonChip } from '../../components/settings/settingsUi';
import { BarList, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { accentAt, BRAND, colorAt } from '../../components/analytics/palette';
import { Ctx, MetricResult } from '../../analytics/service';
import { buildReport, Cell, Col, fmtCell, preparedLine, REPORT_CATEGORIES, REPORT_MAP, ReportChart, ReportDef, ReportDoc, reportsFor, ReportTable } from '../../analytics/reports';
import { downloadXlsx } from '../../analytics/xlsx';
import { reportWorkbook } from '../../analytics/reportExport';
import { fmtDay, fmtStamp, NOW } from '../../analytics/time';
import { useSettings } from '../../context/SettingsContext';
import { can, isFeatureOn, reachableScopes } from '../../settings/resolver';
import { BRANCH_IDS, scopeName } from '../../settings/branches';
import { chainFor, ChainDef, DEFAULT_CHAINS, holdersOf, positionLabel, WithApprovals } from '../../settings/approvals';
import { BranchId } from '../../settings/types';
import { wholeMonth, currentStep, decide, figureChanges, finalOf, holdersText, keyOfDoc, mayDecide, MeetingAction, openOf, ReportStore, Submission, SubmissionStatus, submit, toggleAction, useReportStore, versionsOf } from '../../analytics/reportStore';
import { Module } from '../../settings/types';
import { useChurch, useExportLog } from '../../settings/useProcessRules';

/* ---------------- per viewer conveniences (this browser only) ---------------- */

const favKey = (u: string) => `gf_report_favs:${u}`;
const recentKey = (u: string) => `gf_report_recent:${u}`;

function readJson<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, v: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // storage can be blocked; favourites then last for this visit only
  }
}

function useFavourites(userId: string) {
  const [favs, setFavs] = useState<string[]>(() => readJson(favKey(userId), []));
  useEffect(() => setFavs(readJson(favKey(userId), [])), [userId]);
  const toggle = useCallback(
    (id: string) =>
      setFavs((f) => {
        const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
        writeJson(favKey(userId), next);
        return next;
      }),
    [userId],
  );
  return { favs, toggle };
}

type Recent = Record<string, string>;
const readRecent = (userId: string) => readJson<Recent>(recentKey(userId), {});

/* ---------------- library ---------------- */

/** The report opens with its own period; the Period filter on the report changes it. */
const reportPath = (d: ReportDef, search: string) => {
  const params = new URLSearchParams(search);
  params.delete('from');
  params.delete('to');
  params.set('period', d.period);
  return `/analytics/reports/open/${d.id}?${params.toString()}`;
};

export function FavButton({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? `Remove ${label} from favourites` : `Add ${label} to favourites`}
      title={on ? 'Remove from favourites' : 'Add to favourites'}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#D8DDE5] bg-white hover:bg-[#FFF8E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
    >
      <Star className={`h-4 w-4 ${on ? 'fill-[#F0A23B] text-[#F0A23B]' : 'text-[#8A919A]'}`} aria-hidden="true" />
    </button>
  );
}

function LibraryRows({ list, search, favs, toggle, recent }: { list: ReportDef[]; search: string; favs: string[]; toggle: (id: string) => void; recent: Recent }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">
      <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto] gap-4 border-b border-[#D3D8E0] bg-[#F7F8FB] px-5 py-2.5 text-[12px] font-bold text-[#5C636B] md:grid">
        <span>Report</span>
        <span>Owner</span>
        <span>Frequency</span>
        <span>Last run</span>
        <span className="w-[168px]" />
      </div>
      <ul className="divide-y divide-[#EEF0F4]">
        {list.map((d) => {
          const cat = REPORT_CATEGORIES.findIndex((c) => c.id === d.category);
          const a = accentAt(cat);
          return (
            <li key={d.id} data-report={d.id} className="grid gap-2 px-5 py-4 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto] md:items-center md:gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]" style={{ backgroundColor: a.tint, color: a.color }} aria-hidden="true">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">
                    {d.title}
                    {!d.built && <SoonChip />}
                    {d.confidentiality === 'Restricted' && <span className="rounded-full bg-[#FDECEA] px-2 py-0.5 text-[11px] font-bold text-[#A23B2C]">Restricted</span>}
                  </p>
                  <p className="text-[12.5px] text-[#5C636B]">{d.question}</p>
                </div>
              </div>
              <p className="text-[12.5px] text-[#363F48]"><span className="font-semibold text-[#8A919A] md:hidden">Owner: </span>{d.owner}</p>
              <p className="text-[12.5px] text-[#363F48]"><span className="font-semibold text-[#8A919A] md:hidden">Frequency: </span>{d.frequency}</p>
              <p className="text-[12.5px] text-[#363F48]"><span className="font-semibold text-[#8A919A] md:hidden">Last run: </span>{recent[d.id] ? fmtStamp(recent[d.id]) : 'Not run yet'}</p>
              <div className="flex w-[168px] items-center gap-2">
                <FavButton on={favs.includes(d.id)} onClick={() => toggle(d.id)} label={d.title} />
                {d.built ? (
                  <Link to={reportPath(d, search)} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[#2B4373] px-3 text-[13px] font-bold text-white hover:bg-[#1B2A4E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
                    Open
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="inline-flex h-9 flex-1 items-center justify-center rounded-[10px] border border-dashed border-[#D3D8E0] text-[12.5px] font-semibold text-[#8A919A]">Coming later</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface ModuleReport {
  title: string;
  description: string;
  path: string;
  icon: typeof Wallet;
  open: boolean;
}

/** Working reports that live inside their modules: submit, check and lock. */
function ModuleReports() {
  const { state, user } = useSettings();
  const scopes = reachableScopes(user, ['church', ...BRANCH_IDS]);
  const sees = (module: Module) => scopes.some((sc) => can(state, user, 'view', module, sc).allowed);
  const groupsUsed = scopes.some((sc) => sc !== 'church' && isFeatureOn(state, 'groups', sc));
  const list: ModuleReport[] = [
    { title: 'Weekly finance reports', description: 'Branch weekly reports: submit, check, approve and lock.', path: '/finance/reports', icon: Wallet, open: sees('finance') },
    { title: 'Attendance reports', description: 'Service attendance by date, service and branch.', path: '/attendance/reports', icon: CalendarCheck, open: sees('attendance') },
    { title: 'Groups reports', description: 'Meeting reports from Homecells, departments and prayer groups.', path: '/groups/reports', icon: Layers, open: groupsUsed && sees('groups') },
  ].filter((r) => r.open);
  if (!list.length) return null;
  return (
    <section aria-labelledby="module-reports" className="space-y-3">
      <h2 id="module-reports" className="text-[15px] font-bold text-[#1B2A4E]">Working reports in each module</h2>
      <ul className="grid gap-3 md:grid-cols-3">
        {list.map((r, k) => {
          const Icon = r.icon;
          const a = accentAt(k + 1);
          return (
            <li key={r.path}>
              <Link to={r.path} className="flex h-full items-start gap-3 rounded-2xl border border-[#D3D8E0] bg-white p-4 hover:border-[#A6CE39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]" style={{ backgroundColor: a.tint, color: a.color }} aria-hidden="true">
                  <Icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[14px] font-bold text-[#1B2A4E]">{r.title}</span>
                  <span className="block text-[12.5px] text-[#5C636B]">{r.description}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ReportsLibrary({ ctx, pageId, search }: { ctx: Ctx; pageId: string; search: string }) {
  const { favs, toggle } = useFavourites(ctx.viewer.userId);
  const recent = useMemo(() => readRecent(ctx.viewer.userId), [ctx.viewer.userId]);
  const all = reportsFor(ctx);
  const cat = REPORT_CATEGORIES.find((c) => c.id === pageId);
  const list =
    pageId === 'favourites'
      ? all.filter((d) => favs.includes(d.id))
      : pageId === 'recent'
        ? all.filter((d) => recent[d.id]).sort((a, b) => recent[b.id].localeCompare(recent[a.id]))
        : cat
          ? all.filter((d) => d.category === cat.id)
          : all;
  const ready = list.filter((d) => d.built);
  const later = list.filter((d) => !d.built);
  const intro =
    pageId === 'favourites'
      ? 'Reports you starred. Favourites are kept in this browser.'
      : pageId === 'recent'
        ? 'Reports you opened, newest first. Kept in this browser.'
        : cat
          ? `${cat.label} reports you may open.`
          : `${ready.length} reports are ready to open, print as PDF or download for Excel. Each one uses the same figures as Analytics.`;
  return (
    <div className="space-y-5">
      <p className="text-[13.5px] text-[#5C636B]">{intro}</p>
      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D3D8E0] bg-white p-8 text-center text-[13.5px] text-[#5C636B]">
          {pageId === 'favourites' ? 'No favourites yet. Star a report in All reports to keep it here.' : pageId === 'recent' ? 'No reports opened yet.' : 'No reports here are open to your role.'}
        </div>
      ) : (
        <>
          {ready.length > 0 && <LibraryRows list={ready} search={search} favs={favs} toggle={toggle} recent={recent} />}
          {later.length > 0 && (
            <section aria-labelledby="later" className="space-y-3">
              <h2 id="later" className="text-[15px] font-bold text-[#1B2A4E]">Coming later</h2>
              <LibraryRows list={later} search={search} favs={favs} toggle={toggle} recent={recent} />
            </section>
          )}
        </>
      )}
      {pageId === 'all' && <ModuleReports />}
    </div>
  );
}

/* ---------------- report document ---------------- */

const LARGE = 100;
const PERIOD_WORDS: Record<ReportDef['period'], string> = { 'last-week': 'last week', 'last-month': 'last month', 'last-12-weeks': 'the last 12 weeks', 'this-quarter': 'this quarter', 'this-year': 'this year' };

function Figure({ r, k }: { r: MetricResult; k: number }) {
  const a = accentAt(k);
  const c = r.compare;
  const up = c?.change ? c.change.abs > 0 : null;
  const good = c?.change && r.def.good !== 'neutral' ? (r.def.good === 'up') === (c.change.abs > 0) : null;
  return (
    <div className="rounded-[14px] border border-[#E3E7EE] p-3.5" style={{ borderTop: `4px solid ${a.color}` }}>
      <p className="text-[12px] font-semibold text-[#5C636B]">{r.def.name}</p>
      <p className={`mt-1 font-extrabold tabular-nums leading-tight text-[#1B2A4E] ${r.state === 'ok' ? 'text-[20px]' : 'text-[14px] text-[#5C636B]'}`}>{r.state === 'ok' ? r.display.replace(/ \(.*\)/, '') : r.display}</p>
      {r.state === 'ok' && r.display.includes('(') && <p className="text-[11.5px] text-[#5C636B]">{r.display.match(/\((.*)\)/)?.[1]}</p>}
      {c && c.state === 'ok' && c.change && (
        <p className={`mt-1 text-[11.5px] font-bold ${good === null ? 'text-[#5C636B]' : good ? 'text-[#2F7D4F]' : 'text-[#A23B2C]'}`}>
          {c.change.abs === 0 ? 'No change' : `${up ? '▲' : '▼'} ${c.changeDisplay.replace(/^[+−]/, '')}`} <span className="font-semibold text-[#5C636B]">vs {c.label}</span>
        </p>
      )}
      {r.target && (
        <p className="mt-0.5 text-[11.5px] text-[#5C636B]">
          Target {r.target.display}
          {r.target.proposed ? ' (proposed)' : ''}
          {r.target.met === true ? ': met' : r.target.met === false ? ': not met' : ''}
        </p>
      )}
    </div>
  );
}

function ChartBlock({ c, k }: { c: ReportChart; k: number }) {
  return (
    <figure className="gf-report-block rounded-[14px] border border-[#E3E7EE] p-4" data-report-chart={c.id}>
      <figcaption className="mb-3">
        <p className="text-[14px] font-bold text-[#1B2A4E]">{c.title}</p>
        <p className="text-[12px] text-[#5C636B]">{c.unit}</p>
      </figcaption>
      {c.kind === 'line' ? (
        <TimeChart unit={c.unit} height={240} fixedWidth={820} showSpecial={false} series={c.series.map((s, i) => ({ key: s.key, label: s.label, color: colorAt(k + i), dashed: i > 0, points: s.points }))} />
      ) : (
        <BarList items={c.items.map((i) => ({ key: i.key, label: i.label, value: i.value, display: i.display }))} />
      )}
      <details className="gf-no-print mt-3 text-[11.5px] text-[#5C636B]">
        <summary className="cursor-pointer font-bold text-[#2B4373]">Read the chart in words</summary>
        <p className="mt-1">{c.summary || 'Nothing to show.'}</p>
      </details>
      <p className="gf-print-only mt-3 text-[10px] text-[#5C636B]"><span className="font-bold">In words: </span>{c.summary || 'Nothing to show.'}</p>
    </figure>
  );
}

function TableBlock({ t, expanded, onExpand }: { t: ReportTable; expanded: boolean; onExpand: () => void }) {
  const rows = expanded ? t.rows : t.rows.slice(0, LARGE);
  const numeric = (c: Col) => c.kind !== 'text' && c.kind !== 'date';
  return (
    <section className="gf-report-table" aria-labelledby={`t-${t.id}`} data-report-table={t.id}>
      <h3 id={`t-${t.id}`} className="mb-2 text-[14px] font-bold text-[#1B2A4E]">{t.title}</h3>
      <div className="overflow-x-auto rounded-[12px] border border-[#E3E7EE]">
        <table className="w-full border-collapse text-[12.5px]">
          <caption className="sr-only">{t.title}</caption>
          <thead>
            <tr className="bg-[#EEF3FA]">
              {t.cols.map((c) => (
                <th key={c.label} scope="col" className={`border-b border-[#2B4373]/30 px-3 py-2 font-bold text-[#1B2A4E] ${numeric(c) ? 'text-right' : 'text-left'}`}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={t.cols.length} className="px-3 py-4 text-center text-[#5C636B]">Nothing in this period.</td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr key={i} className="border-b border-[#EEF0F4] last:border-0">
                  {row.map((cell: Cell, k) => (
                    <td key={k} className={`px-3 py-1.5 ${numeric(t.cols[k]) ? 'text-right tabular-nums' : ''} ${k === 0 ? 'font-semibold text-[#1B2A4E]' : 'text-[#363F48]'}`}>{fmtCell(cell, t.cols[k].kind)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {t.total && (
            <tfoot>
              <tr className="border-t-2 border-[#2B4373] bg-[#F4F9EC] font-bold text-[#1B2A4E]">
                {t.total.map((cell, k) => (
                  <td key={k} className={`px-3 py-2 ${numeric(t.cols[k]) ? 'text-right tabular-nums' : ''}`}>{k === 0 || cell !== null ? fmtCell(cell, k === 0 ? 'text' : t.cols[k].kind) : ''}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {!expanded && t.rows.length > LARGE && (
        <div className="gf-no-print mt-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#5C636B]">
          <span>Showing the first {LARGE} of {t.rows.length.toLocaleString('en-GB')} rows. The PDF and Excel file have them all.</span>
          <button type="button" onClick={onExpand} className="font-bold text-[#2B4373] hover:underline">Show all rows</button>
        </div>
      )}
      {t.note && <p className="mt-1.5 text-[11.5px] text-[#5C636B]">{t.note}</p>}
    </section>
  );
}

const commentKey = (u: string, d: ReportDoc) => `gf_report_comment:${u}:${d.def.id}:${d.period.from}:${d.period.to}:${d.branchLabel}`;


/** The report as a document: the same on screen, on paper and as a final copy. */
export function ReportDocument({ doc, church, comment, onComment, printing }: { doc: ReportDoc; church: ReturnType<typeof useChurch>; comment: string; onComment?: (v: string) => void; printing: boolean }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  return (
  <article data-report-doc={doc.def.id} className="gf-report mx-auto max-w-[920px] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">
    <div className="h-2" style={{ background: `linear-gradient(90deg, ${BRAND.blue}, ${BRAND.teal}, ${BRAND.lime})` }} aria-hidden="true" />
    <div className="space-y-7 p-5 sm:p-8">
      {/* A div, not <header>: the app hides headers when printing. */}
      <div data-report-head className="space-y-4 border-b border-[#E3E7EE] pb-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {church.logo ? <img src={church.logo} alt="" className={`h-11 rounded-[10px] object-contain ${church.logoWide ? 'w-auto' : 'w-11'}`} /> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[#1B2A4E] text-[14px] font-extrabold text-white" aria-hidden="true">{(church.shortName || church.name).slice(0, 2).toUpperCase()}</span>}
            <div className="min-w-0">
              <p className="text-[12.5px] font-bold uppercase tracking-wide text-[#2E9C8F]">{church.name}</p>
              <h1 className="text-[22px] font-extrabold leading-tight text-[#1B2A4E]">{doc.def.title}</h1>
            </div>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold ${doc.status === 'Final' ? 'bg-[#E6F4EA] text-[#2F7D4F]' : 'bg-[#FFF3E0] text-[#945B12]'}`} data-report-status>{doc.status}</span>
        </div>
        <p className="text-[13.5px] text-[#363F48]">{doc.def.question}</p>
        <dl className="grid gap-x-6 gap-y-2 text-[12.5px] sm:grid-cols-2">
          <Meta label="Branch" value={doc.branchLabel} />
          <Meta label="Period" value={`${fmtDay(doc.period.from)} to ${fmtDay(doc.period.to)}${doc.period.soFar ? ' (so far)' : ''}`} />
          <Meta label="Filters used" value={doc.filtersUsed.slice(1).join('; ') || 'None'} />
          <Meta label="Owner" value={`${doc.def.owner} · ${doc.def.frequency}`} />
        </dl>
      </div>

      <section aria-labelledby="r-summary" className="gf-report-block">
        <h2 id="r-summary" className="mb-2 text-[16px] font-bold text-[#1B2A4E]">Summary</h2>
        <ul className="space-y-1.5 rounded-[14px] bg-gradient-to-r from-[#F1F8E0] to-[#EEF3FA] p-4 text-[13.5px] text-[#1B2A4E]">
          {doc.summary.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#7FA51F]" aria-hidden="true" />
              {s}
            </li>
          ))}
        </ul>
      </section>

      {doc.figures.length > 0 && (
        <section aria-labelledby="r-figures" className="gf-report-block">
          <h2 id="r-figures" className="mb-2 text-[16px] font-bold text-[#1B2A4E]">Key figures</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {doc.figures.map((f, k) => (
              <Figure key={f.key} r={f} k={k} />
            ))}
          </div>
        </section>
      )}

      {doc.charts.length > 0 && (
        <section aria-labelledby="r-charts" className="space-y-3">
          <h2 id="r-charts" className="text-[16px] font-bold text-[#1B2A4E]">Charts</h2>
          <div className="grid gap-3">
            {doc.charts.map((c, k) => (
              <ChartBlock key={c.id} c={c} k={k} />
            ))}
          </div>
        </section>
      )}

      {doc.tables.length > 0 && (
        <section aria-labelledby="r-tables" className="space-y-5">
          <h2 id="r-tables" className="text-[16px] font-bold text-[#1B2A4E]">Tables</h2>
          {doc.tables.map((t) => (
            <TableBlock key={t.id} t={t} expanded={printing || !!expanded[t.id]} onExpand={() => setExpanded((e) => ({ ...e, [t.id]: true }))} />
          ))}
        </section>
      )}

      {!doc.custom && <section aria-labelledby="r-findings" className="gf-report-block">
        <h2 id="r-findings" className="mb-2 text-[16px] font-bold text-[#1B2A4E]">Findings and actions</h2>
        {doc.findings.length ? (
          <div className="overflow-x-auto rounded-[12px] border border-[#E3E7EE]">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[#EEF3FA] text-left">
                  {['Finding', 'Action', 'Owner', 'Due'].map((h) => (
                    <th key={h} scope="col" className="border-b border-[#2B4373]/30 px-3 py-2 font-bold text-[#1B2A4E]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {doc.findings.map((f, i) => (
                  <tr key={i} className="border-b border-[#EEF0F4] align-top last:border-0">
                    <td className="px-3 py-2 text-[#1B2A4E]">
                      <span className={`mr-1.5 inline-block rounded-full px-1.5 text-[10.5px] font-bold ${f.tone === 'good' ? 'bg-[#E6F4EA] text-[#2F7D4F]' : f.tone === 'data' ? 'bg-[#ECEEF2] text-[#363F48]' : 'bg-[#FDECEA] text-[#A23B2C]'}`}>{f.tone === 'good' ? 'Good news' : f.tone === 'data' ? 'Data' : 'Concern'}</span>
                      {f.text}
                    </td>
                    <td className="px-3 py-2 text-[#363F48]">{f.action}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-[#363F48]">{f.owner}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-[#363F48]">{fmtDay(f.due)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[13px] text-[#5C636B]">The analysis found nothing that needs action in this report.</p>
        )}
      </section>}

      <section aria-labelledby="r-notes" className="gf-report-block">
        <h2 id="r-notes" className="mb-2 text-[16px] font-bold text-[#1B2A4E]">Notes</h2>
        <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-[#363F48]">
          {doc.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="r-comment" className="gf-report-block">
        <h2 id="r-comment" className="mb-2 text-[16px] font-bold text-[#1B2A4E]">Leader’s comment</h2>
        {onComment ? (
          <label className="gf-no-print block">
            <span className="sr-only">Leader’s comment</span>
            <textarea value={comment} onChange={(e) => onComment(e.target.value)} rows={3} placeholder="Add a comment for whoever reads this report. It prints with the PDF and goes in the Excel summary." className="w-full rounded-[12px] border border-[#D3D8E0] p-3 text-[13px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
          </label>
        ) : (
          <p className="gf-no-print whitespace-pre-wrap rounded-[12px] border border-[#E3E7EE] bg-[#F7F8FB] p-3 text-[13px] text-[#1B2A4E]">{comment || 'No comment.'}</p>
        )}
        <div className="gf-print-only min-h-[80px] whitespace-pre-wrap rounded-[12px] border border-[#8A919A] p-3 text-[12.5px] text-[#1B2A4E]">{comment}</div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E7EE] pt-4 text-[11.5px] text-[#5C636B]">
        <span data-report-prepared>{preparedLine(doc)}</span>
        <span className="font-bold text-[#A23B2C]">{doc.def.confidentiality === 'Restricted' ? 'Restricted: do not share outside the leaders named for it.' : 'Internal: for church leaders.'}</span>
      </div>
    </div>
  </article>
  );
}

/** Printing shows every row and starts from the top of the page. */
export function usePrintMode() {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const scroller = () => document.querySelector<HTMLElement>('[data-analytics-scroll]');
    let at = 0;
    // The page scrolls inside a panel; print from the top so the header is on page 1.
    const before = () => {
      const el = scroller();
      at = el?.scrollTop ?? 0;
      if (el) el.scrollTop = 0;
      flushSync(() => setPrinting(true));
    };
    const after = () => {
      setPrinting(false);
      const el = scroller();
      if (el) el.scrollTop = at;
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  return { printing, setPrinting };
}

export const pageStyle = (doc: ReportDoc) => `@page { size: A4; margin: 16mm 14mm 18mm; @bottom-left { content: "${preparedLine(doc).replace(/"/g, "'")}"; font-size: 8pt; color: #5C636B; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 8pt; color: #5C636B; } }`;

export const btnGhost = 'inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#D3D8E0] bg-white px-3 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] disabled:opacity-50';
export const btnPrimary = 'inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#2B4373] px-3 text-[13px] font-bold text-white hover:bg-[#1B2A4E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] disabled:opacity-50';

/** PDF and Excel for a document, each logged in the export log. */
export function useExports(doc: ReportDoc | null, comment: string, setPrinting: (v: boolean) => void) {
  const church = useChurch();
  const logExport = useExportLog();
  if (!doc) return { pdf: () => {}, excel: () => {} };
  const rows = doc.tables.reduce((n, t) => n + t.rows.length, 0);
  const tag = doc.status === 'Final' ? ` v${doc.version} final` : '';
  return {
    pdf: () => {
      logExport(`Report · ${doc.def.title}${tag} (PDF)`, rows);
      flushSync(() => setPrinting(true));
      window.print();
    },
    excel: () => {
      logExport(`Report · ${doc.def.title}${tag} (Excel)`, rows);
      downloadXlsx(`${doc.def.title} ${doc.period.from} to ${doc.period.to}${tag}`, reportWorkbook(doc, church.name, comment));
    },
  };
}

export function ExportButtons({ pdf, excel }: { pdf: () => void; excel: () => void }) {
  return (
    <>
      <button type="button" onClick={pdf} className={btnGhost}>
        <Printer className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />
        Print or save PDF
      </button>
      <button type="button" onClick={excel} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#2F7D4F] px-3 text-[13px] font-bold text-white hover:bg-[#256940] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
        <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
        Download Excel
      </button>
    </>
  );
}

/* ---------------- view ---------------- */

export function ReportView({ ctx, id, search }: { ctx: Ctx; id: string; search: string }) {
  const def = REPORT_MAP[id];
  const doc = useMemo(() => buildReport(id, ctx, { periodChosen: true }), [id, ctx]);
  const church = useChurch();
  const { favs, toggle } = useFavourites(ctx.viewer.userId);
  const { printing, setPrinting } = usePrintMode();
  const [comment, setComment] = useState('');
  const { pdf, excel } = useExports(doc, comment, setPrinting);
  const back = `/analytics/reports${search}`;

  useEffect(() => {
    if (!doc) return;
    const recent = readRecent(ctx.viewer.userId);
    writeJson(recentKey(ctx.viewer.userId), { ...recent, [doc.def.id]: NOW });
    setComment(readJson(commentKey(ctx.viewer.userId, doc), ''));
  }, [doc, ctx.viewer.userId]);

  if (!def) return <Missing back={back} text="This report does not exist." />;
  if (!doc) return <Missing back={back} text={def.built && !ctx.viewer.tabs[def.tab] ? 'This report is not open to your role.' : 'This report is coming later.'} />;

  const saveComment = (v: string) => {
    setComment(v);
    writeJson(commentKey(ctx.viewer.userId, doc), v);
  };

  return (
    <div className="space-y-4">
      <style>{pageStyle(doc)}</style>
      <div className="gf-no-print flex flex-wrap items-center justify-between gap-3">
        <Link to={back} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B4373] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All reports
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <FavButton on={favs.includes(doc.def.id)} onClick={() => toggle(doc.def.id)} label={doc.def.title} />
          <Link to={`/analytics/reports/meeting/${doc.def.id}${search}`} className={btnGhost}>
            <Presentation className="h-4 w-4 text-[#7FA51F]" aria-hidden="true" />
            Meeting mode
          </Link>
          <Link to={`/communication/reports/send?report=${doc.def.id}&period=${ctx.filters.period}&branch=${ctx.filters.branch}`} className={btnGhost} data-send-by-email>
            <Send className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />
            Send by email
          </Link>
          <ExportButtons pdf={pdf} excel={excel} />
        </div>
      </div>
      <p className="gf-no-print text-[12.5px] text-[#5C636B]">{doc.def.frequency} report. The library opens it for {PERIOD_WORDS[doc.def.period]}; change the period or branch with the filters above.</p>

      {doc.def.chain && (
        <div className="gf-no-print">
          <SubmitPanel ctx={ctx} doc={doc} comment={comment} />
        </div>
      )}
      <ReportDocument doc={doc} church={church} comment={comment} onComment={saveComment} printing={printing} />
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-[92px] shrink-0 font-bold text-[#5C636B]">{label}</dt>
      <dd className="min-w-0 text-[#1B2A4E]">{value}</dd>
    </div>
  );
}

export function Missing({ back, text }: { back: string; text: string }) {
  return (
    <div className="space-y-3 rounded-2xl border border-[#D3D8E0] bg-white p-6">
      <p className="text-[14px] text-[#363F48]">{text}</p>
      <Link to={back} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B4373] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All reports
      </Link>
    </div>
  );
}

/* ---------------- submit and approve ---------------- */

/** Now, on the prototype's date: real time of day, so submissions keep their order. */
const stamp = () => `${NOW.slice(0, 10)}T${new Date().toISOString().slice(11, 19)}Z`;

function chainOf(state: WithApprovals, id: string, branch?: BranchId): ChainDef | undefined {
  return chainFor(state, id, branch).chain ?? DEFAULT_CHAINS.find((c) => c.id === id);
}

const STATUS_TONE: Record<SubmissionStatus, string> = {
  Submitted: 'bg-[#E8EEFA] text-[#1B2A4E]',
  Returned: 'bg-[#FFF3E0] text-[#945B12]',
  Final: 'bg-[#E6F4EA] text-[#2F7D4F]',
  Superseded: 'bg-[#ECEEF2] text-[#5C636B]',
};
const StatusChip = ({ s }: { s: SubmissionStatus }) => <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${STATUS_TONE[s]}`} data-sub-status={s}>{s === 'Submitted' ? 'Waiting for approval' : s}</span>;

const subPath = (id: string) => `/analytics/reports/submitted/${id}`;
const livePath = (sub: Submission) => `/analytics/reports/open/${sub.reportId}?period=custom&from=${sub.from}&to=${sub.to}&branch=${sub.branchId}`;

function Note({ tone = 'info', children }: { tone?: 'info' | 'good' | 'warn' | 'bad'; children: ReactNode }) {
  const c = { info: 'border-[#C9D6F0] bg-[#F3F6FC]', good: 'border-[#BFE3C9] bg-[#F1FAF3]', warn: 'border-[#F3D7A6] bg-[#FFF8EC]', bad: 'border-[#F2C4BE] bg-[#FDF2F0]' }[tone];
  return <div className={`rounded-[14px] border p-4 text-[13px] text-[#1B2A4E] ${c}`}>{children}</div>;
}

/** On a live report that has an approval chain: send it, see where it is, or correct a final copy. */
function SubmitPanel({ ctx, doc, comment }: { ctx: Ctx; doc: ReportDoc; comment: string }) {
  const { state } = useSettings();
  const { store, apply } = useReportStore();
  const navigate = useNavigate();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const chain = chainOf(state, doc.def.chain!, doc.branches.length === 1 ? doc.branches[0] : undefined);
  if (!chain) return null;
  const route = chain.steps.filter((x) => !x.condition).map((x) => positionLabel(x.position)).join(', then ');
  if (doc.branches.length !== 1)
    return (
      <Note>
        <p className="font-bold">Send for approval</p>
        <p className="mt-1 text-[#363F48]">Choose one branch in the filters: a {doc.def.title.toLowerCase()} is sent for one branch at a time. It goes to the {route}.</p>
      </Note>
    );
  if (doc.def.frequency === 'Monthly' && !wholeMonth(doc.period.from, doc.period.to))
    return (
      <Note>
        <p className="font-bold">Send for approval</p>
        <p className="mt-1 text-[#363F48]">A {doc.def.title.toLowerCase()} is sent for one whole month; this page shows {fmtDay(doc.period.from)} to {fmtDay(doc.period.to)}. It goes to the {route}.</p>
        <Link to={`/analytics/reports/open/${doc.def.id}?period=last-month&branch=${doc.branches[0]}`} className="mt-2 inline-flex font-bold text-[#2B4373] hover:underline">Show last month</Link>
      </Note>
    );
  const key = keyOfDoc(doc);
  const final = finalOf(store, key);
  const open = openOf(store, key);
  const send = (correctionNote?: string) => {
    const r = submit(store, { doc, chain, by: ctx.viewer.name, now: stamp(), comment, correctionNote });
    const e = apply(r);
    setError(e);
    if (!e && r.ok) navigate(subPath(r.id));
  };
  if (open?.status === 'Submitted')
    return (
      <Note>
        <p className="flex flex-wrap items-center gap-2 font-bold">Version {open.version} <StatusChip s="Submitted" /></p>
        <p className="mt-1 text-[#363F48]">Sent by {open.submittedBy} on {fmtStamp(open.submittedAt)}. Waiting for the {holdersText(state, open)}.</p>
        <Link to={subPath(open.id)} className="mt-2 inline-flex font-bold text-[#2B4373] hover:underline">Open the submitted copy</Link>
      </Note>
    );
  const changes = final ? figureChanges(final.doc, doc) : [];
  return (
    <Note tone={final ? 'good' : open ? 'warn' : 'info'}>
      {final ? (
        <>
          <p className="flex flex-wrap items-center gap-2 font-bold">Version {final.version} <StatusChip s="Final" /></p>
          <p className="mt-1 text-[#363F48]">Approved on {fmtStamp(final.finalAt!)}. The final copy is locked: later corrections to the records do not change it. This page shows today’s figures.</p>
          <p className="mt-1 text-[#363F48]">{changes.length ? `Since then: ${changes.join('; ')}.` : 'Today’s key figures match the final copy.'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Link to={subPath(final.id)} className="font-bold text-[#2B4373] hover:underline">Open the final copy</Link>
          </div>
          <label className="mt-3 block">
            <span className="text-[12.5px] font-bold text-[#363F48]">Send a correction as version {final.version + 1}: what changed and why?</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mt-1 w-full rounded-[10px] border border-[#D3D8E0] bg-white p-2.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" placeholder="For example: three late attendance records for 15 November were added." />
          </label>
          <button type="button" className={`${btnPrimary} mt-2`} onClick={() => send(note)} disabled={!note.trim()}>Send correction</button>
        </>
      ) : open?.status === 'Returned' ? (
        <>
          <p className="flex flex-wrap items-center gap-2 font-bold">Version {open.version} <StatusChip s="Returned" /></p>
          {open.steps.filter((x) => x.decision === 'Returned').map((x) => (
            <p key={x.position} className="mt-1 text-[#363F48]">Returned by {x.by} on {fmtStamp(x.at!)}: “{x.note}”</p>
          ))}
          <button type="button" className={`${btnPrimary} mt-2`} onClick={() => send()}>Send again with today’s figures</button>
        </>
      ) : (
        <>
          <p className="font-bold">Send for approval</p>
          <p className="mt-1 text-[#363F48]">The report is copied as it is now and goes to the {route}. When the last person approves, the copy becomes final and is locked. You send it as {ctx.viewer.name}.</p>
          <button type="button" className={`${btnPrimary} mt-2`} onClick={() => send()} data-submit>
            <Send className="h-4 w-4" aria-hidden="true" />
            Send for approval
          </button>
        </>
      )}
      {error && <p className="mt-2 font-bold text-[#A23B2C]" role="alert">{error}</p>}
    </Note>
  );
}

const visibleSubs = (ctx: Ctx, store: ReportStore) => store.submissions.filter((x) => REPORT_MAP[x.reportId] && ctx.viewer.tabs[REPORT_MAP[x.reportId].tab] && ctx.viewer.branches.includes(x.branchId));

export function SubmittedList({ ctx }: { ctx: Ctx }) {
  const { state } = useSettings();
  const { store } = useReportStore();
  const list = visibleSubs(ctx, store);
  const mine = list.filter((x) => mayDecide(state, x, ctx.viewer.name));
  const row = (x: Submission) => (
    <li key={x.id} data-sub={x.id} className="grid gap-2 px-5 py-3.5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.6fr)_auto] md:items-center md:gap-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">{x.title} <span className="text-[12px] font-semibold text-[#5C636B]">v{x.version}</span> <StatusChip s={x.status} /></p>
        <p className="text-[12.5px] text-[#5C636B]">{scopeName(x.branchId)} · {fmtDay(x.from)} to {fmtDay(x.to)}</p>
      </div>
      <p className="text-[12.5px] text-[#363F48]">Sent by {x.submittedBy}<br />{fmtStamp(x.submittedAt)}</p>
      <p className="text-[12.5px] text-[#363F48]">{x.status === 'Submitted' ? `Waiting for the ${holdersText(state, x)}` : x.status === 'Final' ? `Final since ${fmtStamp(x.finalAt!)}` : x.status === 'Returned' ? `Returned: ${x.steps.find((s) => s.decision === 'Returned')?.note ?? ''}` : 'Replaced by a later version'}</p>
      <Link to={subPath(x.id)} className={btnPrimary}>Open</Link>
    </li>
  );
  return (
    <div className="space-y-5">
      <p className="text-[13.5px] text-[#5C636B]">Reports sent for approval through the chains in Settings &gt; Approvals. A final copy never changes; a correction becomes the next version. Weekly finance reports are submitted in <Link to="/finance/reports" className="font-bold text-[#2B4373] hover:underline">Finance &gt; Weekly reports</Link>.</p>
      {mine.length > 0 && (
        <section aria-labelledby="sub-mine" className="space-y-2">
          <h2 id="sub-mine" className="text-[15px] font-bold text-[#1B2A4E]">Waiting for you ({mine.length})</h2>
          <ul className="divide-y divide-[#EEF0F4] overflow-hidden rounded-2xl border-2 border-[#A6CE39] bg-white">{mine.map(row)}</ul>
        </section>
      )}
      {list.length ? (
        <section aria-labelledby="sub-all" className="space-y-2">
          <h2 id="sub-all" className="text-[15px] font-bold text-[#1B2A4E]">All submitted reports</h2>
          <ul className="divide-y divide-[#EEF0F4] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">{list.map(row)}</ul>
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#D3D8E0] bg-white p-8 text-center text-[13.5px] text-[#5C636B]">Nothing submitted yet. Open the Monthly branch report for one branch and send it for approval.</div>
      )}
    </div>
  );
}

export function SubmissionView({ ctx, id, search }: { ctx: Ctx; id: string; search: string }) {
  const { state } = useSettings();
  const { store, apply } = useReportStore();
  const church = useChurch();
  const { printing, setPrinting } = usePrintMode();
  const sub = store.submissions.find((x) => x.id === id);
  const visible = !!sub && visibleSubs(ctx, store).includes(sub);
  const { pdf, excel } = useExports(visible ? sub!.doc : null, sub?.comment ?? '', setPrinting);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const live = useMemo(() => (sub && visible && sub.status === 'Final' ? buildReport(sub.reportId, { ...ctx, filters: { ...ctx.filters, period: 'custom', from: sub.from, to: sub.to, branch: sub.branchId } }, { periodChosen: true }) : null), [sub, visible, ctx]);
  const back = `/analytics/reports/submitted${search}`;
  if (!sub || !visible) return <Missing back={back} text="This submitted report does not exist or is not open to your role." />;
  const versions = versionsOf(store, sub);
  const k = currentStep(sub);
  const can = mayDecide(state, sub, ctx.viewer.name);
  const act = (decision: 'Approved' | 'Returned') => {
    const e = apply(decide(store, { id: sub.id, decision, by: ctx.viewer.name, now: stamp(), note, settings: state }));
    setError(e);
    if (!e) setNote('');
  };
  const changed = live ? figureChanges(sub.doc, live) : [];
  return (
    <div className="space-y-4">
      <style>{pageStyle(sub.doc)}</style>
      <div className="gf-no-print flex flex-wrap items-center justify-between gap-3">
        <Link to={back} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B4373] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Submitted reports
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={livePath(sub)} className={btnGhost}>Today’s figures</Link>
          <ExportButtons pdf={pdf} excel={excel} />
        </div>
      </div>

      <section aria-labelledby="approval" className="gf-no-print space-y-3 rounded-2xl border border-[#D3D8E0] bg-white p-5">
        <h2 id="approval" className="flex flex-wrap items-center gap-2 text-[16px] font-bold text-[#1B2A4E]">
          {sub.title}, version {sub.version} <StatusChip s={sub.status} />
        </h2>
        <p className="text-[13px] text-[#363F48]">{scopeName(sub.branchId)} · {fmtDay(sub.from)} to {fmtDay(sub.to)} · sent by {sub.submittedBy} on {fmtStamp(sub.submittedAt)}</p>
        {sub.correction && (
          <Note tone="warn">
            <p className="font-bold">Correction to version {sub.version - 1}</p>
            <p className="mt-1">“{sub.correction.note}”</p>
            {sub.correction.changes.length > 0 && <ul className="mt-1 list-disc pl-5 text-[12.5px]">{sub.correction.changes.map((c) => <li key={c}>{c}</li>)}</ul>}
          </Note>
        )}
        <ol className="space-y-2" aria-label="Approval steps">
          {sub.steps.map((x, i) => (
            <li key={i} data-step={i} className="flex items-start gap-3 text-[13px]">
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold ${x.decision === 'Approved' ? 'bg-[#2F7D4F] text-white' : x.decision === 'Returned' ? 'bg-[#F0A23B] text-white' : i === k ? 'bg-[#2B4373] text-white' : 'bg-[#ECEEF2] text-[#5C636B]'}`} aria-hidden="true">{x.decision === 'Approved' ? '✓' : x.decision === 'Returned' ? '↩' : i + 1}</span>
              <span>
                <span className="font-bold text-[#1B2A4E]">{x.label}</span>
                <span className="block text-[#5C636B]">{x.decision ? `${x.decision} by ${x.by} on ${fmtStamp(x.at!)}${x.note ? `: “${x.note}”` : ''}` : i === k ? `Waiting for ${holdersOf(state, x.position, sub.branchId).join(', ') || 'someone in this position: nobody holds it'}` : 'Not yet'}</span>
              </span>
            </li>
          ))}
        </ol>
        {sub.status === 'Final' && (
          <Note tone="good">
            Final since {fmtStamp(sub.finalAt!)}. This copy is locked: later corrections to the records do not change it.
            {changed.length ? <> Records have changed since: {changed.join('; ')}. <Link to={livePath(sub)} className="font-bold text-[#2B4373] hover:underline">Send a correction from today’s figures</Link>.</> : ' Today’s key figures still match.'}
          </Note>
        )}
        {sub.status === 'Superseded' && <Note>A later version replaced this one. It is kept as it was.</Note>}
        {k >= 0 &&
          (can ? (
            <div className="space-y-2 rounded-[14px] border-2 border-[#A6CE39] bg-[#F7FBEF] p-4">
              <p className="text-[13px] font-bold text-[#1B2A4E]">Your decision as {sub.steps[k].label}</p>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="A note (needed when you return it)" className="w-full rounded-[10px] border border-[#D3D8E0] bg-white p-2.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#2F7D4F] px-4 text-[13px] font-bold text-white hover:bg-[#256940]" onClick={() => act('Approved')} data-approve>Approve</button>
                <button type="button" className={btnGhost} onClick={() => act('Returned')} data-return>Return with a note</button>
              </div>
            </div>
          ) : (
            <p className="text-[12.5px] text-[#5C636B]">{sub.submittedBy === ctx.viewer.name ? 'You sent this report, so someone else approves it.' : `Only the ${sub.steps[k].label} may decide this step.`}</p>
          ))}
        {error && <p className="font-bold text-[#A23B2C]" role="alert">{error}</p>}
        {versions.length > 1 && (
          <div>
            <p className="text-[12.5px] font-bold text-[#5C636B]">Versions</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {versions.map((v) => (
                <li key={v.id}>
                  <Link to={subPath(v.id)} aria-current={v.id === sub.id ? 'page' : undefined} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold ${v.id === sub.id ? 'border-[#2B4373] bg-[#E8EEFA] text-[#1B2A4E]' : 'border-[#D3D8E0] text-[#363F48] hover:bg-[#F7F8FB]'}`}>v{v.version} · {v.status}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <ReportDocument doc={sub.doc} church={church} comment={sub.comment} printing={printing} />
    </div>
  );
}

/* ---------------- meeting actions ---------------- */

export function MeetingActions({ ctx }: { ctx: Ctx }) {
  const { store, set } = useReportStore();
  const today = ctx.idx.ds.today;
  const open = store.actions.filter((a) => !a.done);
  const done = store.actions.filter((a) => a.done);
  const row = (a: MeetingAction) => (
    <li key={a.id} data-action={a.id} className="flex items-start gap-3 px-5 py-3.5">
      <input type="checkbox" checked={a.done} onChange={() => set(toggleAction(store, a.id))} aria-label={`Done: ${a.text}`} className="mt-1 h-4 w-4 accent-[#2F7D4F]" />
      <div className="min-w-0 flex-1">
        <p className={`text-[14px] font-semibold ${a.done ? 'text-[#8A919A] line-through' : 'text-[#1B2A4E]'}`}>{a.text}</p>
        <p className="text-[12.5px] text-[#5C636B]">
          {a.owner} · by {fmtDay(a.due)}
          {!a.done && a.due < today && <span className="ml-2 rounded-full bg-[#FDECEA] px-2 py-0.5 text-[11px] font-bold text-[#A23B2C]">Overdue</span>}
        </p>
        <p className="text-[12px] text-[#8A919A]">From {a.reportTitle}, {a.period}. Recorded by {a.createdBy} on {fmtStamp(a.createdAt)}.</p>
      </div>
    </li>
  );
  return (
    <div className="space-y-5">
      <p className="text-[13.5px] text-[#5C636B]">Decisions recorded in meeting mode, each with an owner and a date. Tick one when it is done.</p>
      {store.actions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D3D8E0] bg-white p-8 text-center text-[13.5px] text-[#5C636B]">No decisions recorded yet. Open a report, choose Meeting mode, and record decisions on the last slide.</div>
      ) : (
        <>
          <section aria-labelledby="act-open" className="space-y-2">
            <h2 id="act-open" className="text-[15px] font-bold text-[#1B2A4E]">To do ({open.length})</h2>
            {open.length ? <ul className="divide-y divide-[#EEF0F4] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">{open.map(row)}</ul> : <p className="text-[13px] text-[#5C636B]">Everything is done.</p>}
          </section>
          {done.length > 0 && (
            <section aria-labelledby="act-done" className="space-y-2">
              <h2 id="act-done" className="text-[15px] font-bold text-[#1B2A4E]">Done ({done.length})</h2>
              <ul className="divide-y divide-[#EEF0F4] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">{done.map(row)}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
