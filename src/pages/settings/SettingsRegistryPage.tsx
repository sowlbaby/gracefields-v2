import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, CircleCheck, Download, RotateCcw, Undo2, X } from 'lucide-react';
import { SCard, SettingRow } from '../../components/settings/settingsUi';
import { AppearancePicker } from '../../components/settings/AppearancePicker';
import { ActivityPanel, ExemptionsPanel, FollowUpPanel, OutcomesPanel, PathwayPanel } from '../../components/settings/ProcessPanels';
import { ImportExportPanel, IntegrationsPanel, PrivacyPanel, ProfilePanel, SecurityPanel } from '../../components/settings/SystemPanels';
import { useSettings } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { isPageAvailable, pageMeta, settingsForPage } from '../../settings/registry';
import { getSetting } from '../../settings/resolver';
import { AuditEntry, PageId, SettingDef } from '../../settings/types';
import { SettingsPageHeader, useSettingsOutlet } from './SettingsLayout';

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export default function SettingsRegistryPage() {
  const { page = 'overview' } = useParams();
  const [params] = useSearchParams();
  const { state } = useSettings();
  const { scope, setScope, scopeOptions, churchWide } = useSettingsOutlet();
  const focus = params.get('focus');
  const pageId = page as PageId;
  const meta = pageMeta(pageId);

  // A page only needs the scope switcher when something on it can differ by branch.
  const all = useMemo(() => settingsForPage(pageId), [pageId]);
  const scoped = all.some((d) => d.scopes.includes('branch') || d.scopes.includes('hq'));
  const effectiveScope = scoped ? scope : 'church';
  // People whose roles reach only their branch see only the settings open to it.
  const defs = churchWide ? all : all.filter((d) => getSetting(state, d.key, effectiveScope).source !== 'locked');

  // Group into cards of at most 6 fields.
  const cards = useMemo(() => {
    const byCard = new Map<string, SettingDef[]>();
    defs.filter((d) => !d.custom).forEach((d) => byCard.set(d.card, [...(byCard.get(d.card) ?? []), d]));
    return [...byCard.entries()].flatMap(([title, list]) => chunk(list, 6).map((part, i) => ({ id: `${title}-${i}`, title: i ? `${title} (continued)` : title, defs: part })));
  }, [defs]);

  // Follow up and activity are edited as sentences; their single rows (branch locks, used in) fold away.
  const folded = pageId === 'follow-up' || pageId === 'activity';
  const [showRows, setShowRows] = useState(false);
  useEffect(() => {
    if (focus && defs.some((d) => d.key === focus)) setShowRows(true);
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!meta || pageId === 'overview') return <Navigate to="/settings" replace />;

  if (!isPageAvailable(pageId)) {
    return (
      <>
        <SettingsPageHeader title={meta.label} />
        <SCard>
          <p className="text-[14px] text-[#5C636B]">Not available yet.</p>
        </SCard>
      </>
    );
  }

  return (
    <>
      <SettingsPageHeader title={meta.label} intro={meta.intro} scope={scoped ? scope : undefined} options={scopeOptions(pageId)} onScope={setScope} />

      {pageId === 'history' && <HistoryTable />}
      {pageId === 'pathway' && <PathwayPanel scope={effectiveScope} />}
      {pageId === 'follow-up' && <FollowUpPanel scope={effectiveScope} />}
      {pageId === 'follow-up' && effectiveScope === 'church' && <OutcomesPanel />}
      {pageId === 'activity' && <ActivityPanel />}
      {pageId === 'activity' && <ExemptionsPanel />}
      {pageId === 'profile' && <ProfilePanel />}
      {pageId === 'integrations' && <IntegrationsPanel />}
      {pageId === 'import' && <ImportExportPanel />}
      {pageId === 'appearance' && (
        <SCard title="Look of the app">
          <AppearancePicker />
        </SCard>
      )}

      {folded && cards.length > 0 && (
        <button
          type="button"
          onClick={() => setShowRows((v) => !v)}
          aria-expanded={showRows}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#D3D8E0] bg-white px-5 py-4 text-left hover:bg-[#F7F8FB]"
        >
          <span>
            <span className="block text-[14.5px] font-bold text-[#1B2A4E]">Each rule on its own</span>
            <span className="block text-[12.5px] text-[#5C636B]">Branch locks, where each rule is used, and its history</span>
          </span>
          <ChevronDown className={`h-5 w-5 shrink-0 text-[#5C636B] transition-transform ${showRows ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      )}

      {(!folded || showRows) && cards.map((c) => (
        <SCard key={c.id} title={c.title}>
          <div className="gf-list">
            {c.defs.map((d) => (
              <SettingRow key={`${d.key}-${effectiveScope}`} def={d} scope={effectiveScope} focused={focus === d.key} />
            ))}
          </div>
        </SCard>
      ))}
      {pageId === 'security' && <SecurityPanel />}
      {pageId === 'privacy' && <PrivacyPanel />}
    </>
  );
}

/* ---------------- change history ---------------- */

/** Restore a settings version, or undo an edit outside the registry. Both add a new entry; nothing is removed. */
function RestoreBox({ entry }: { entry: AuditEntry }) {
  const { state, store, actor } = useSettings();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  useEffect(() => {
    setReason('');
    setError('');
    setDone('');
  }, [entry.id]);
  const version = entry.versionId ? state.versions.find((v) => v.id === entry.versionId) : undefined;
  const also = entry.undo ? store.undoAlsoReverts(entry.id) : null;
  if (!version && !entry.undo) {
    return <p className="text-[12.5px] text-[#5C636B]">This entry has no restore point. Restore an earlier settings version instead.</p>;
  }
  const run = () => {
    try {
      if (version) store.restore(version.id, reason, actor);
      else store.undo(entry.id, reason, actor);
      setError('');
      setDone(version ? `Restored as a new version. It is now at the top of the history.` : 'Undone. A new entry records it at the top of the history.');
      setReason('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <div className="space-y-3 rounded-[14px] border border-[#D3D8E0] p-4">
      <p className="text-[13.5px] font-bold text-[#1B2A4E]">{version ? `Restore version ${version.n}` : 'Undo this change'}</p>
      <p className="text-[12.5px] text-[#5C636B]">
        {version
          ? `Brings every setting back to how it was right after this version, as a new version (${version.changes.length} ${version.changes.length === 1 ? 'value' : 'values'} in it).`
          : `Puts ${also!.areas.join(' and ')} back to how they were before this change.`}
        {also && also.later.length > 0 && ` ${also.later.length} later ${also.later.length === 1 ? 'change' : 'changes'} to the same area will also be undone.`}
      </p>
      <label className="block text-[12.5px] font-bold text-[#1B2A4E]" htmlFor="restore-reason">Reason (required)</label>
      <textarea id="restore-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="w-full rounded-[12px] border border-[#D3D8E0] px-3 py-2 text-[13px] focus:border-[#1B2A4E] focus:outline-none" />
      {error && <p role="alert" className="text-[12.5px] font-semibold text-[#A42E27]">{error}</p>}
      {done && <p role="status" className="text-[12.5px] font-semibold text-[#246E4C]">{done}</p>}
      <button type="button" onClick={run} disabled={!reason.trim()} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1B2A4E] px-4 text-[13px] font-bold text-white disabled:opacity-50">
        {version ? <RotateCcw className="h-4 w-4" /> : <Undo2 className="h-4 w-4" />}
        {version ? 'Restore as new version' : 'Undo change'}
      </button>
    </div>
  );
}

const fmtWhen = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const csvCell = (v: string | undefined) => `"${(v ?? '').replace(/"/g, '""')}"`;

function HistoryTable() {
  const { state } = useSettings();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = state.audit.find((a) => a.id === openId) ?? null;
  const setOpen = (a: AuditEntry | null) => setOpenId(a?.id ?? null);
  const [query, setQuery] = useState('');
  const [who, setWho] = useState('');
  const [branch, setBranch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const people = useMemo(() => [...new Set(state.audit.map((a) => a.by))].sort(), [state.audit]);
  const scopes = useMemo(() => [...new Set(state.audit.map((a) => a.scope))], [state.audit]);
  const q = query.trim().toLowerCase();
  const rows = state.audit.filter(
    (a) =>
      (!q || [a.what, a.from, a.to, a.reason].some((v) => v?.toLowerCase().includes(q))) &&
      (!who || a.by === who) &&
      (!branch || a.scope === branch) &&
      (!from || a.at.slice(0, 10) >= from) &&
      (!to || a.at.slice(0, 10) <= to),
  );
  const filtered = rows.length !== state.audit.length;
  const exportCsv = () => {
    const lines = [['When', 'Who', 'What', 'Old value', 'New value', 'Branch', 'Reason', 'Device', 'Version'].map(csvCell).join(',')];
    rows.forEach((a) => lines.push([a.at, a.by, a.what, a.from, a.to, scopeName(a.scope), a.reason, a.device, a.versionId].map(csvCell).join(',')));
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `settings-history-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const field = 'h-10 rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[13px] text-[#1B2A4E] focus:border-[#1B2A4E] focus:outline-none';
  const th = 'sticky top-0 z-[1] bg-[#F7F8FB] py-3 pr-3 text-left text-[11.5px] font-bold whitespace-nowrap text-[#8A919A] shadow-[inset_0_-1px_0_#DDE0E6]';
  const td = 'py-3 pr-3 align-top';
  return (
    <section className="rounded-2xl border border-[#D3D8E0] bg-white px-6 pb-3">
      <div className="grid grid-cols-1 gap-3 border-b border-[#D8DDE5] pt-5 pb-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))_auto]">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search what changed or why" aria-label="Search history" className={field} />
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Who" className={field}>
          <option value="">Everyone</option>
          {people.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="Branch" className={field}>
          <option value="">All branches</option>
          {scopes.map((sc) => <option key={sc} value={sc}>{scopeName(sc)}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" className={field} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" className={field} />
        <button type="button" onClick={exportCsv} disabled={!rows.length} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[12px] border border-[#D3D8E0] px-3.5 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50">
          <Download className="h-4 w-4" />Export
        </button>
      </div>
      <p className="flex items-center gap-1.5 pt-3 pb-2 text-[12.5px] text-[#5C636B]">
        <CircleCheck className="h-4 w-4 text-[#246E4C]" />
        {filtered ? `${rows.length} of ${state.audit.length} changes.` : `${state.audit.length} changes.`} Select a row for full details, to restore or to undo.
      </p>

      {/* Desktop: table with a header that stays visible while the content area scrolls */}
      <table className="gf-table hidden w-full table-fixed text-[13px] lg:table">
        <colgroup>
          <col className="w-[112px]" />
          <col className="w-[150px]" />
          <col />
          <col className="w-[96px]" />
          <col className="w-[96px]" />
          <col className="w-[110px]" />
          <col />
          <col className="w-[140px]" />
          <col className="w-[28px]" />
        </colgroup>
        <thead>
          <tr>
            {['When', 'Who', 'What', 'Old', 'New', 'Branch', 'Reason', 'Device', ''].map((h, i) => (
              <th key={i} scope="col" className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#D8DDE5]">
          {rows.map((a) => (
            <tr key={a.id} onClick={() => setOpen(a)} className="cursor-pointer hover:bg-[#F7F8FB]">
              <td className={`${td} whitespace-nowrap text-[#5C636B]`}>{fmtWhen(a.at)}</td>
              <td className={`${td} truncate font-semibold text-[#1B2A4E]`} title={a.by}>{a.by}</td>
              <td className={td}>
                <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(a); }} className="text-left font-semibold text-[#1B2A4E] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
                  {a.what}
                </button>
              </td>
              <td className={`${td} truncate whitespace-nowrap text-[#5C636B]`} title={a.from}>{a.from}</td>
              <td className={`${td} truncate whitespace-nowrap font-semibold`} title={a.to}>{a.to}</td>
              <td className={`${td} whitespace-nowrap`}>{scopeName(a.scope)}</td>
              <td className={`${td} truncate text-[#5C636B]`} title={a.reason}>{a.reason}</td>
              <td className={`${td} truncate whitespace-nowrap text-[#5C636B]`} title={a.device}>{a.device}</td>
              <td className={`${td} text-[#8A919A]`}><ChevronRight className="h-4 w-4" /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tablet and phone: one card per change */}
      <ul className="gf-list divide-y divide-[#D8DDE5] lg:hidden">
        {rows.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => setOpen(a)} className="flex w-full items-start justify-between gap-3 py-3 text-left">
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-[#1B2A4E]">{a.what}</span>
                <span className="block text-[12.5px] text-[#5C636B]">{a.from} → <strong className="text-[#1B2A4E]">{a.to}</strong></span>
                <span className="block text-[12px] text-[#8A919A]">{a.by} · {scopeName(a.scope)} · {fmtWhen(a.at)}</span>
              </span>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#8A919A]" />
            </button>
          </li>
        ))}
      </ul>

      <HistoryDrawer entry={open} onClose={() => setOpen(null)} />
    </section>
  );
}

function HistoryDrawer({ entry, onClose }: { entry: AuditEntry | null; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!entry) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, onClose]);
  if (!entry) return null;
  const rows: [string, string | undefined][] = [
    ['When', `${fmtWhen(entry.at)} at ${fmtTime(entry.at)}`],
    ['Who', entry.by],
    ['Branch', scopeName(entry.scope)],
    ['Old value', entry.from],
    ['New value', entry.to],
    ['Reason', entry.reason],
    ['Device', entry.device],
    ['Version', entry.versionId],
  ];
  // Portal to body so animated parents in the content area cannot move a fixed drawer.
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="history-drawer-title">
      <div className="gf-modal-backdrop absolute inset-0 bg-[#0F1B35]/40" onClick={onClose} aria-hidden="true" />
      <aside className="gf-drawer-in absolute inset-y-0 right-0 flex w-[420px] max-w-full flex-col bg-white shadow-[0_0_40px_rgba(15,27,53,0.25)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#D8DDE5] p-6">
          <div>
            <p className="text-[12px] font-bold text-[#8A919A]">Change details</p>
            <h2 id="history-drawer-title" className="mt-1 text-[18px] font-bold text-[#1B2A4E]">{entry.what}</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close details" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
            <X className="h-5 w-5" />
          </button>
        </div>
        <dl className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-6 text-[14px]">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[12px] font-bold text-[#8A919A]">{k}</dt>
              <dd className="mt-0.5 font-semibold break-words text-[#1B2A4E]">{v || '—'}</dd>
            </div>
          ))}
          <p className="rounded-[12px] bg-[#F4F6FA] p-3 text-[12.5px] text-[#5C636B]">History entries cannot be edited or deleted.</p>
          <RestoreBox entry={entry} />
        </dl>
      </aside>
    </div>,
    document.body,
  );
}
