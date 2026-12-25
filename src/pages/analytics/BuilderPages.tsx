import { ReactNode, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { accessOf, userOf } from '../../settings/access';
import { scopeName } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { useSettings } from '../../context/SettingsContext';
import { useChurch } from '../../settings/useProcessRules';
import { blankSpec, describeSpec, fieldsFor, Output, ReportSpec, runSpec, TOPIC_MAP, TopicDef, TopicId, topicsFor, valuesOf } from '../../analytics/builder';
import { PERIOD_OPTIONS } from '../../analytics/filters';
import { ReportChart, ReportDef, ReportDoc, reportsFor } from '../../analytics/reports';
import { ReportCategory } from '../../analytics/reportCategories';
import { canOpenSaved, Channel, CHANNEL_LABEL, contactOf, deleteReport, Delivery, nextRun, recipientsFor, runSchedule, SavedReport, saveReport, saveSchedule, Schedule, useSaved } from '../../analytics/savedStore';
import { Ctx } from '../../analytics/service';
import { fmtDay, fmtStamp, NOW } from '../../analytics/time';
import { btnGhost, btnPrimary, ExportButtons, Missing, pageStyle, ReportDocument, useExports, usePrintMode } from './ReportsPages';

/** Now, on the prototype's date, with the real time of day so saves keep their order. */
const stamp = () => `${NOW.slice(0, 10)}T${new Date().toISOString().slice(11, 19)}Z`;

const TOPIC_CATEGORY: Record<TopicId, ReportCategory> = { people: 'people', attendance: 'attendance', visitors: 'visitors', groups: 'groups', income: 'finance', expenses: 'finance', care: 'care' };

const field = 'h-10 w-full rounded-[10px] border border-[#D3D8E0] bg-white px-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';

/* ---------------- a built report as a document ---------------- */

/** The same document as the fixed reports, so it prints, downloads and reads the same way. */
export function customDoc(ctx: Ctx, out: Output, meta: { id: string; name: string; owner: string; spec: ReportSpec }): ReportDoc {
  const t = out.topic;
  const def: ReportDef = { id: `custom:${meta.id}`, title: meta.name, question: describeSpec(meta.spec), owner: meta.owner, frequency: 'On request', category: TOPIC_CATEGORY[t.id], tab: t.tab, built: true, confidentiality: t.sensitive ? 'Restricted' : 'Internal', period: meta.spec.period as ReportDef['period'] };
  const chart: ReportChart[] = !out.chart || !out.series.length
    ? []
    : out.chart === 'line'
      ? [{ id: 'chart', kind: 'line', title: out.cols[1]?.label ?? '', unit: out.cols[1]?.kind === 'money' ? 'GHS' : '', summary: out.series.map((x) => `${x.label}: ${x.value}`).join('; '), series: [{ key: 'v', label: out.cols[1]?.label ?? '', points: out.series.map((x) => ({ date: new Date(Date.parse(/^\d/.test(x.label) ? x.label : `1 ${x.label}`) + 43200000).toISOString().slice(0, 10), value: out.cols[1]?.kind === 'money' ? Math.round(x.value / 100) : Math.round(x.value) })) }] }]
      : [{ id: 'chart', kind: 'bar', title: `${out.cols[1]?.label ?? ''} by ${out.cols[0]?.label.toLowerCase() ?? ''}`, unit: '', summary: out.series.map((x) => `${x.label}: ${x.value}`).join('; '), items: out.series.map((x) => ({ key: x.label, label: x.label, value: x.value, display: out.cols[1]?.kind === 'money' ? `GHS ${Math.round(x.value / 100).toLocaleString('en-GB')}` : Math.round(x.value).toLocaleString('en-GB') })) }];
  const branchLabel = out.branches.length === ctx.viewer.branches.length && ctx.viewer.churchWide ? 'All branches' : out.branches.length === 1 ? scopeName(out.branches[0]) : `${out.branches.length} branches`;
  const summary = [
    `${t.label} for ${out.period.label}, ${branchLabel.toLowerCase() === 'all branches' ? 'all branches' : branchLabel}: ${out.countHidden ? `fewer than 5 ${t.rows}` : `${out.rowCount.toLocaleString('en-GB')} ${out.rowCount === 1 ? t.row : t.rows}`}.`,
    meta.spec.group ? `Grouped by ${out.cols[0]?.label.toLowerCase()}, showing ${out.cols[1]?.label.toLowerCase()}.` : `One row for each ${t.row}.`,
    out.hidden.length ? `${out.hidden.join(', ')} ${out.hidden.length === 1 ? 'is' : 'are'} left out for your role.` : 'Built with the report builder from the choices saved with it.',
  ];
  return {
    def,
    period: out.period,
    prev: out.period,
    branches: out.branches,
    branchLabel,
    filtersUsed: [out.period.label, ...meta.spec.filters.map((f) => `${t.fields.find((x) => x.id === f.field)?.label}: ${f.values.join(', ')}`)],
    status: 'Draft',
    version: 1,
    summary,
    figures: [],
    charts: chart,
    tables: out.needsGroup ? [] : [{ id: 'data', title: meta.name, cols: out.cols, rows: out.rows, total: out.total ?? undefined }],
    findings: [],
    notes: out.notes,
    preparedBy: ctx.viewer.name,
    preparedAt: NOW,
    custom: true,
  };
}

/* ---------------- builder ---------------- */

function Step({ n, title, children, hint }: { n: number; title: string; children: ReactNode; hint?: string }) {
  return (
    <section aria-labelledby={`step-${n}`} className="rounded-2xl border border-[#D3D8E0] bg-white p-5" data-step={n}>
      <h2 id={`step-${n}`} className="flex items-center gap-2.5 text-[15px] font-bold text-[#1B2A4E]">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2B4373] text-[13px] font-extrabold text-white" aria-hidden="true">{n}</span>
        {title}
      </h2>
      {hint && <p className="mt-1 pl-[38px] text-[12.5px] text-[#5C636B]">{hint}</p>}
      <div className="mt-3 pl-0 sm:pl-[38px]">{children}</div>
    </section>
  );
}

function Chip({ on, onClick, children, disabled, label }: { on: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; label?: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} disabled={disabled} onClick={onClick} className={`inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] disabled:opacity-40 ${on ? 'border-[#2B4373] bg-[#E8EEFA] text-[#1B2A4E]' : 'border-[#D3D8E0] bg-white text-[#363F48] hover:bg-[#F7F8FB]'}`}>
      {children}
    </button>
  );
}

export function ReportBuilder({ ctx, id, search }: { ctx: Ctx; id?: string; search: string }) {
  const { state } = useSettings();
  const church = useChurch();
  const navigate = useNavigate();
  const { store, apply } = useSaved();
  const existing = id ? store.reports.find((r) => r.id === id) : undefined;
  const topics = topicsFor(ctx.viewer);
  const [spec, setSpec] = useState<ReportSpec>(() => existing?.spec ?? blankSpec(topics[0]?.id ?? 'people'));
  const [name, setName] = useState(existing?.name ?? '');
  const [share, setShare] = useState<string[]>(existing?.share ?? []);
  const [filterField, setFilterField] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { printing } = usePrintMode();
  const t: TopicDef | undefined = TOPIC_MAP[spec.topic];
  const out = useMemo(() => (t ? runSpec(ctx, spec) : null), [ctx, spec, t]);
  const doc = useMemo(() => (out ? customDoc(ctx, out, { id: existing?.id ?? 'draft', name: name.trim() || 'New report', owner: ctx.viewer.name, spec }) : null), [ctx, out, existing, name, spec]);
  const values = useMemo(() => (filterField ? valuesOf(ctx, spec, filterField) : []), [ctx, spec, filterField]);
  const roles = accessOf(state).roles;
  if (!topics.length) return <Missing back={`/analytics/reports${search}`} text="The report builder needs at least one analytics area open to your role." />;
  if (existing && existing.ownerId !== ctx.viewer.userId) return <Missing back="/analytics/reports/created" text="Only the person who made this report can change it." />;
  const fields = t ? fieldsFor(ctx.viewer, t) : [];
  const groupable = fields.filter((f) => f.groupable);
  const set = (p: Partial<ReportSpec>) => setSpec((s) => ({ ...s, ...p }));
  const save = () => {
    const r = saveReport(store, { id: existing?.id, name, spec, share, viewer: ctx.viewer, now: stamp() });
    const e = apply(r);
    setError(e);
    if (!e && r.ok) navigate(`/analytics/reports/custom/${r.id}?period=${spec.period}`);
  };
  return (
    <div className="space-y-4">
      <Link to="/analytics/reports/created" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B4373] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Created reports
      </Link>
      <p className="text-[13.5px] text-[#5C636B]">Only areas and fields open to your role are offered. A saved report keeps your choices, not the figures: whoever opens it sees today’s figures for what their own role may see.</p>
      <div className="space-y-4">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Step n={1} title="Choose a topic">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Topic">
              {topics.map((x) => (
                <Chip key={x.id} on={spec.topic === x.id} onClick={() => setSpec({ ...blankSpec(x.id), period: spec.period })}>{x.label}</Chip>
              ))}
            </div>
          </Step>
          <Step n={2} title="Choose fields" hint="The columns when rows are listed one by one.">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Fields">
              {fields.map((f) => (
                <Chip key={f.id} on={spec.fields.includes(f.id)} onClick={() => set({ fields: spec.fields.includes(f.id) ? spec.fields.filter((x) => x !== f.id) : [...spec.fields, f.id] })}>{f.label}</Chip>
              ))}
            </div>
            {t && fields.length < t.fields.length && <p className="mt-2 text-[12px] text-[#5C636B]">Not open to your role: {t.fields.filter((f) => !fields.includes(f)).map((f) => f.label).join(', ')}.</p>}
          </Step>
          <Step n={3} title="Filter">
            <label className="block">
              <span className="text-[12.5px] font-bold text-[#363F48]">Period</span>
              <select value={spec.period} onChange={(e) => set({ period: e.target.value as ReportSpec['period'] })} className={`${field} mt-1`} aria-label="Period">
                {PERIOD_OPTIONS.filter((p) => p.id !== 'custom').map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </label>
            <p className="mt-1 text-[12px] text-[#5C636B]">{t?.periodNote} The preview covers every branch open to you; opened later, the report follows the branch filter.</p>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <select value={filterField} onChange={(e) => setFilterField(e.target.value)} className={field} aria-label="Filter by">
                <option value="">Add a filter on…</option>
                {groupable.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </div>
            {filterField && (
              <div className="mt-2 flex max-h-[160px] flex-wrap gap-1.5 overflow-y-auto" role="group" aria-label={`Values of ${filterField}`}>
                {values.map((v) => {
                  const cur = spec.filters.find((f) => f.field === filterField)?.values ?? [];
                  const on = cur.includes(v);
                  const next = on ? cur.filter((x) => x !== v) : [...cur, v];
                  return (
                    <Chip key={v} on={on} onClick={() => set({ filters: [...spec.filters.filter((f) => f.field !== filterField), ...(next.length ? [{ field: filterField, values: next }] : [])] })}>{v}</Chip>
                  );
                })}
              </div>
            )}
            {spec.filters.length > 0 && (
              <ul className="mt-2 space-y-1 text-[12.5px] text-[#363F48]" data-filters>
                {spec.filters.map((f) => (
                  <li key={f.field} className="flex items-center justify-between gap-2 rounded-[8px] bg-[#F4F6FA] px-2.5 py-1.5">
                    <span><b>{t?.fields.find((x) => x.id === f.field)?.label}:</b> {f.values.join(', ')}</span>
                    <button type="button" className="font-bold text-[#A23B2C] hover:underline" onClick={() => set({ filters: spec.filters.filter((x) => x.field !== f.field) })}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </Step>
          <Step n={4} title="Group and total">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[12.5px] font-bold text-[#363F48]">Group rows by</span>
                <select value={spec.group ?? ''} onChange={(e) => set({ group: e.target.value || null, display: e.target.value ? spec.display : 'table' })} className={`${field} mt-1`} aria-label="Group rows by">
                  <option value="">Do not group: list rows</option>
                  {groupable.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-[12.5px] font-bold text-[#363F48]">Show</span>
                <select value={spec.measure} onChange={(e) => set({ measure: e.target.value })} className={`${field} mt-1`} aria-label="Show">
                  {t?.measures.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
              </label>
            </div>
            <label className="mt-2 inline-flex items-center gap-2 text-[13px] text-[#363F48]">
              <input type="checkbox" checked={spec.total} onChange={(e) => set({ total: e.target.checked })} className="h-4 w-4 accent-[#2F7D4F]" />
              Add a total row
            </label>
          </Step>
          <Step n={5} title="Table or chart" hint={spec.group ? undefined : 'Group the rows to draw a chart.'}>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Display">
              <Chip on={spec.display === 'table'} onClick={() => set({ display: 'table' })}>Table</Chip>
              <Chip on={spec.display === 'bar'} disabled={!spec.group} onClick={() => set({ display: 'bar' })}>Table and bar chart</Chip>
              <Chip on={spec.display === 'line'} disabled={!spec.group || !t?.fields.find((f) => f.id === spec.group)?.time} onClick={() => set({ display: 'line' })}>Table and line over time</Chip>
            </div>
          </Step>
        </div>
        <div className="min-w-0 space-y-2">
          <h2 className="flex items-center gap-2.5 text-[15px] font-bold text-[#1B2A4E]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#7FA51F] text-[13px] font-extrabold text-white" aria-hidden="true">6</span>
            Preview
          </h2>
          {out?.needsGroup && <p className="rounded-[12px] border border-[#F3D7A6] bg-[#FFF8EC] p-3 text-[13px] text-[#1B2A4E]" role="status">{out.notes[out.notes.length - 1]}</p>}
          <div data-preview>{doc && <ReportDocument doc={doc} church={church} comment="" printing={printing} />}</div>
        </div>
        <Step n={7} title="Save">
            <label className="block">
              <span className="text-[12.5px] font-bold text-[#363F48]">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className={`${field} mt-1`} placeholder="For example: Members by age band" aria-label="Report name" />
            </label>
            <fieldset className="mt-3">
              <legend className="text-[12.5px] font-bold text-[#363F48]">Who can open it</legend>
              <label className="mt-1 flex items-center gap-2 text-[13px]">
                <input type="radio" checked={!share.length} onChange={() => setShare([])} className="accent-[#2B4373]" />
                Only me
              </label>
              <label className="flex items-center gap-2 text-[13px]">
                <input type="radio" checked={share.length > 0} onChange={() => setShare(share.length ? share : [roles.find((x) => x.id === 'resident-pastor')?.id ?? roles[0]?.id].filter((r): r is string => !!r))} className="accent-[#2B4373]" />
                Share with roles
              </label>
              {share.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Roles">
                  {roles.map((r) => (
                    <Chip key={r.id} on={share.includes(r.id)} onClick={() => setShare(share.includes(r.id) ? share.filter((x) => x !== r.id) : [...share, r.id])}>{r.name}</Chip>
                  ))}
                </div>
              )}
              {share.length > 0 && <p className="mt-2 text-[12px] text-[#5C636B]">Each person sees only what their own role may see: their branches, their fields, and no group of fewer than 5 people for giving and care.</p>}
            </fieldset>
            <button type="button" onClick={save} className={`${btnPrimary} mt-3`} data-save-report>{existing ? 'Save changes' : 'Save report'}</button>
            {error && <p className="mt-2 text-[13px] font-bold text-[#A23B2C]" role="alert">{error}</p>}
          </Step>
      </div>
    </div>
  );
}

/* ---------------- created reports ---------------- */

export function CreatedReports({ ctx }: { ctx: Ctx }) {
  const { state } = useSettings();
  const { store, apply } = useSaved();
  const [error, setError] = useState<string | null>(null);
  const roleName = (id: string) => accessOf(state).roles.find((r) => r.id === id)?.name ?? id;
  const mine = store.reports.filter((r) => r.ownerId === ctx.viewer.userId);
  const shared = store.reports.filter((r) => r.ownerId !== ctx.viewer.userId && canOpenSaved(state, ctx.viewer, r));
  const row = (r: SavedReport) => (
    <li key={r.id} data-saved={r.id} className="grid gap-2 px-5 py-3.5 md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_auto] md:items-center md:gap-4">
      <div className="min-w-0">
        <p className="text-[14px] font-bold text-[#1B2A4E]">{r.name}</p>
        <p className="text-[12.5px] text-[#5C636B]">{describeSpec(r.spec)} · {PERIOD_OPTIONS.find((p) => p.id === r.spec.period)?.label}</p>
      </div>
      <p className="text-[12.5px] text-[#363F48]">{r.ownerId === ctx.viewer.userId ? (r.share.length ? `Shared with ${r.share.map(roleName).join(', ')}` : 'Only you') : `Shared by ${r.ownerName}`}<br />Saved {fmtStamp(r.updatedAt)}</p>
      <div className="flex flex-wrap gap-2">
        <Link to={`/analytics/reports/custom/${r.id}?period=${r.spec.period}`} className={btnPrimary}>Open</Link>
        {r.ownerId === ctx.viewer.userId && (
          <>
            <Link to={`/analytics/reports/builder/${r.id}`} className={btnGhost} aria-label={`Change ${r.name}`}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button type="button" className={btnGhost} aria-label={`Delete ${r.name}`} onClick={() => setError(apply(deleteReport(store, r.id, ctx.viewer)))}>
              <Trash2 className="h-4 w-4 text-[#A23B2C]" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </li>
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-[#5C636B]">Reports made with the report builder: yours, and ones shared with your role.</p>
        <Link to="/analytics/reports/builder" className={btnPrimary} data-new-report>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create a report
        </Link>
      </div>
      {error && <p className="text-[13px] font-bold text-[#A23B2C]" role="alert">{error}</p>}
      <section aria-labelledby="cr-mine" className="space-y-2">
        <h2 id="cr-mine" className="text-[15px] font-bold text-[#1B2A4E]">Your reports ({mine.length})</h2>
        {mine.length ? <ul className="divide-y divide-[#EEF0F4] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">{mine.map(row)}</ul> : <div className="rounded-2xl border border-dashed border-[#D3D8E0] bg-white p-6 text-center text-[13.5px] text-[#5C636B]">You have not made a report yet.</div>}
      </section>
      {shared.length > 0 && (
        <section aria-labelledby="cr-shared" className="space-y-2">
          <h2 id="cr-shared" className="text-[15px] font-bold text-[#1B2A4E]">Shared with you ({shared.length})</h2>
          <ul className="divide-y divide-[#EEF0F4] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">{shared.map(row)}</ul>
        </section>
      )}
    </div>
  );
}

export function SavedReportView({ ctx, id }: { ctx: Ctx; id: string }) {
  const { state } = useSettings();
  const church = useChurch();
  const { store } = useSaved();
  const r = store.reports.find((x) => x.id === id);
  const { printing, setPrinting } = usePrintMode();
  const open = !!r && canOpenSaved(state, ctx.viewer, r);
  const out = useMemo(() => (r && open ? runSpec(ctx, r.spec, { periodChosen: true }) : null), [ctx, r, open]);
  const doc = useMemo(() => (r && out ? customDoc(ctx, out, { id: r.id, name: r.name, owner: r.ownerName, spec: r.spec }) : null), [ctx, out, r]);
  const { pdf, excel } = useExports(doc, '', setPrinting);
  if (!r || !open || !doc) return <Missing back="/analytics/reports/created" text="This report does not exist, or it is not shared with your role." />;
  return (
    <div className="space-y-4">
      <style>{pageStyle(doc)}</style>
      <div className="gf-no-print flex flex-wrap items-center justify-between gap-3">
        <Link to="/analytics/reports/created" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B4373] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Created reports
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {r.ownerId === ctx.viewer.userId && (
            <Link to={`/analytics/reports/builder/${r.id}`} className={btnGhost}>
              <Pencil className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />
              Change
            </Link>
          )}
          <Link to={`/analytics/reports/scheduled?new=custom:${r.id}`} className={btnGhost}>
            <CalendarClock className="h-4 w-4 text-[#7FA51F]" aria-hidden="true" />
            Schedule
          </Link>
          <ExportButtons pdf={pdf} excel={excel} />
        </div>
      </div>
      <p className="gf-no-print text-[12.5px] text-[#5C636B]">{r.ownerId === ctx.viewer.userId ? 'Your report.' : `Shared by ${r.ownerName}.`} It opens for {PERIOD_OPTIONS.find((p) => p.id === r.spec.period)?.label.toLowerCase()}; change the period or branch with the filters above.</p>
      {out?.needsGroup && <p className="rounded-[12px] border border-[#F3D7A6] bg-[#FFF8EC] p-3 text-[13px] text-[#1B2A4E]">{out.notes[out.notes.length - 1]}</p>}
      <ReportDocument doc={doc} church={church} comment="" printing={printing} />
    </div>
  );
}

/* ---------------- schedules ---------------- */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STATUS_TONE: Record<Delivery['status'], string> = { Sent: 'bg-[#E6F4EA] text-[#2F7D4F]', 'No access': 'bg-[#ECEEF2] text-[#363F48]', Failed: 'bg-[#FDECEA] text-[#A23B2C]', Stopped: 'bg-[#FFF3E0] text-[#945B12]' };

const whenText = (s: Pick<Schedule, 'frequency' | 'day' | 'time'>) => (s.frequency === 'weekly' ? `Every ${WEEKDAYS[s.day]} at ${s.time}` : `${s.frequency === 'monthly' ? 'Every month' : 'Every quarter'} on day ${s.day} at ${s.time}`);

export function Schedules({ ctx, search }: { ctx: Ctx; search: string }) {
  const { state } = useSettings();
  const church = useChurch();
  const { store, apply } = useSaved();
  const params = new URLSearchParams(search);
  const options = [...reportsFor(ctx).filter((d) => d.built).map((d) => ({ key: `std:${d.id}`, label: d.title })), ...store.reports.filter((r) => canOpenSaved(state, ctx.viewer, r)).map((r) => ({ key: `custom:${r.id}`, label: `${r.name} (created)` }))];
  const blank = { report: params.get('new') && options.some((o) => o.key === params.get('new')) ? params.get('new')! : options[0]?.key ?? '', branch: (ctx.viewer.churchWide ? 'all' : ctx.viewer.branches[0]) as Schedule['branch'], frequency: 'weekly' as Schedule['frequency'], day: 1, time: '07:00', recipients: [] as string[], channels: ['email', 'in-app'] as Channel[] };
  const [form, setForm] = useState(blank);
  const [show, setShow] = useState(!!params.get('new'));
  const [error, setError] = useState<string | null>(null);
  const people = recipientsFor(state);
  const mine = store.schedules.filter((s) => s.createdBy === ctx.viewer.userId);
  const log = store.deliveries.filter((d) => mine.some((s) => s.id === d.scheduleId)).slice(0, 60);
  const linkFor = (s: Schedule) => (s.report.startsWith('std:') ? `${window.location.origin}/#/analytics/reports/open/${s.report.slice(4)}?branch=${s.branch}` : `${window.location.origin}/#/analytics/reports/custom/${s.report.slice(7)}?branch=${s.branch}`);
  const create = () => {
    const title = options.find((o) => o.key === form.report)?.label ?? '';
    const r = saveSchedule(store, { ...form, title, createdBy: ctx.viewer.userId, active: true }, stamp());
    const e = apply(r);
    setError(e);
    if (!e) {
      setShow(false);
      setForm(blank);
    }
  };
  const sendNow = (s: Schedule) => setError(apply(runSchedule(store, { id: s.id, state, now: stamp(), church: church.name, link: linkFor(s) })));
  const toggle = (s: Schedule) => setError(apply(saveSchedule(store, { ...s, active: !s.active }, stamp())));
  const remove = (s: Schedule) => apply({ ok: true, id: s.id, store: { ...store, schedules: store.schedules.filter((x) => x.id !== s.id) } });
  const nameOf = (uid: string) => userOf(state, uid)?.name ?? uid;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[720px] text-[13.5px] text-[#5C636B]">Send a report on a schedule. Each person gets a secure link, never figures or names in the message, and sees only what their own role may see when they sign in. Access is checked again at every send; people whose access ended are stopped.</p>
        {!show && (
          <button type="button" className={btnPrimary} onClick={() => setShow(true)} data-new-schedule>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New schedule
          </button>
        )}
      </div>
      {show && (
        <section aria-labelledby="sc-new" className="space-y-3 rounded-2xl border-2 border-[#A6CE39] bg-white p-5">
          <h2 id="sc-new" className="text-[15px] font-bold text-[#1B2A4E]">New schedule</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="block xl:col-span-2">
              <span className="text-[12.5px] font-bold text-[#363F48]">Report</span>
              <select value={form.report} onChange={(e) => setForm({ ...form, report: e.target.value })} className={`${field} mt-1`} aria-label="Report">
                {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-[12.5px] font-bold text-[#363F48]">Branch</span>
              <select value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value as Schedule['branch'] })} className={`${field} mt-1`} aria-label="Branch">
                {ctx.viewer.churchWide && <option value="all">All branches</option>}
                {ctx.viewer.branches.map((b) => <option key={b} value={b}>{scopeName(b as BranchId)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-[12.5px] font-bold text-[#363F48]">How often</span>
              <select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as Schedule['frequency'], day: 1 })} className={`${field} mt-1`} aria-label="How often">
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[12.5px] font-bold text-[#363F48]">{form.frequency === 'weekly' ? 'Day' : 'Day of the month'}</span>
              {form.frequency === 'weekly' ? (
                <select value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })} className={`${field} mt-1`} aria-label="Day">
                  {WEEKDAYS.map((d, k) => <option key={d} value={k}>{d}</option>)}
                </select>
              ) : (
                <input type="number" min={1} max={28} value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })} className={`${field} mt-1`} aria-label="Day of the month" />
              )}
            </label>
            <label className="block">
              <span className="text-[12.5px] font-bold text-[#363F48]">Time</span>
              <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className={`${field} mt-1`} aria-label="Time" />
            </label>
            <fieldset className="xl:col-span-2">
              <legend className="text-[12.5px] font-bold text-[#363F48]">Send by</legend>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {(Object.keys(CHANNEL_LABEL) as Channel[]).map((c) => (
                  <Chip key={c} on={form.channels.includes(c)} onClick={() => setForm({ ...form, channels: form.channels.includes(c) ? form.channels.filter((x) => x !== c) : [...form.channels, c] })}>{CHANNEL_LABEL[c]}</Chip>
                ))}
              </div>
              {(form.channels.includes('sms') || form.channels.includes('whatsapp')) && <p className="mt-1 text-[12px] text-[#5C636B]">SMS and WhatsApp carry the report’s name and a link only.</p>}
            </fieldset>
          </div>
          <fieldset>
            <legend className="text-[12.5px] font-bold text-[#363F48]">Send to ({form.recipients.length})</legend>
            <div className="mt-1 grid max-h-[220px] gap-1 overflow-y-auto rounded-[12px] border border-[#E3E7EE] p-2 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label="Recipients">
              {people.map((u) => (
                <label key={u.id} className="flex items-start gap-2 rounded-[8px] px-2 py-1.5 text-[13px] hover:bg-[#F7F8FB]">
                  <input type="checkbox" checked={form.recipients.includes(u.id)} onChange={() => setForm({ ...form, recipients: form.recipients.includes(u.id) ? form.recipients.filter((x) => x !== u.id) : [...form.recipients, u.id] })} className="mt-0.5 h-4 w-4 accent-[#2F7D4F]" />
                  <span>
                    <span className="font-semibold text-[#1B2A4E]">{u.name}</span>
                    <span className="block text-[11.5px] text-[#5C636B]">{u.title}{contactOf(u).phone ? '' : ' · no phone number'}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-[12.5px] text-[#5C636B]">First send: {fmtStamp(nextRun(form, stamp()))}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={create} data-save-schedule>Save schedule</button>
            <button type="button" className={btnGhost} onClick={() => { setShow(false); setError(null); }}>Cancel</button>
          </div>
          {error && <p className="text-[13px] font-bold text-[#A23B2C]" role="alert">{error}</p>}
        </section>
      )}
      {!show && error && <p className="text-[13px] font-bold text-[#A23B2C]" role="alert">{error}</p>}
      <section aria-labelledby="sc-list" className="space-y-2">
        <h2 id="sc-list" className="text-[15px] font-bold text-[#1B2A4E]">Your schedules ({mine.length})</h2>
        {mine.length ? (
          <ul className="divide-y divide-[#EEF0F4] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white">
            {mine.map((s) => (
              <li key={s.id} data-schedule={s.id} className="grid gap-2 px-5 py-3.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.6fr)_auto] lg:items-center lg:gap-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">
                    {s.title}
                    {!s.active && <span className="rounded-full bg-[#ECEEF2] px-2 py-0.5 text-[11px] font-bold text-[#5C636B]">Paused</span>}
                  </p>
                  <p className="text-[12.5px] text-[#5C636B]">{s.branch === 'all' ? 'All branches' : scopeName(s.branch)} · {whenText(s)} · {s.channels.map((c) => CHANNEL_LABEL[c]).join(', ')}</p>
                  <p className="text-[12.5px] text-[#363F48]">{s.active ? `Next send ${fmtStamp(nextRun(s, stamp()))}` : 'Not sending'}{s.lastRun ? ` · last sent ${fmtStamp(s.lastRun)}` : ''}</p>
                </div>
                <p className="text-[12.5px] text-[#363F48]">
                  To {s.recipients.filter((x) => !s.stopped.includes(x)).map(nameOf).join(', ') || 'nobody'}
                  {s.stopped.length > 0 && <span className="block font-semibold text-[#945B12]">Stopped, access ended: {s.stopped.map(nameOf).join(', ')}</span>}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnPrimary} onClick={() => sendNow(s)} disabled={!s.active} data-send-now>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Send now
                  </button>
                  <button type="button" className={btnGhost} onClick={() => toggle(s)}>{s.active ? 'Pause' : 'Resume'}</button>
                  <button type="button" className={btnGhost} onClick={() => remove(s)} aria-label={`Delete schedule for ${s.title}`}>
                    <Trash2 className="h-4 w-4 text-[#A23B2C]" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#D3D8E0] bg-white p-6 text-center text-[13.5px] text-[#5C636B]">No schedules yet.</div>
        )}
      </section>
      {log.length > 0 && (
        <section aria-labelledby="sc-log" className="space-y-2">
          <h2 id="sc-log" className="text-[15px] font-bold text-[#1B2A4E]">Sending log</h2>
          <p className="text-[12.5px] text-[#5C636B]">Sending is simulated in this prototype; the log shows what each person would get. Failures and people without access are recorded, never skipped silently.</p>
          <div className="overflow-x-auto rounded-2xl border border-[#D3D8E0] bg-white">
            <table className="w-full min-w-[760px] border-collapse text-[12.5px]" data-delivery-log>
              <thead>
                <tr className="bg-[#EEF3FA] text-left">
                  {['When', 'Report', 'To', 'By', 'Result', 'Detail', 'Message'].map((h) => <th key={h} scope="col" className="px-3 py-2 font-bold text-[#1B2A4E]">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {log.map((d) => (
                  <tr key={d.id} className="border-t border-[#EEF0F4] align-top" data-delivery={d.status}>
                    <td className="whitespace-nowrap px-3 py-2">{fmtStamp(d.at)}</td>
                    <td className="px-3 py-2">{d.title}</td>
                    <td className="px-3 py-2 font-semibold text-[#1B2A4E]">{d.recipientName}</td>
                    <td className="px-3 py-2">{CHANNEL_LABEL[d.channel]}</td>
                    <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_TONE[d.status]}`}>{d.status}</span></td>
                    <td className="px-3 py-2 text-[#363F48]">{d.detail}</td>
                    <td className="max-w-[260px] px-3 py-2 text-[#5C636B]">{d.message || '·'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
