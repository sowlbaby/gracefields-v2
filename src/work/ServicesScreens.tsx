import { ReactNode, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, ChevronRight, ListOrdered, Lock, Minus, Plus, Printer, Send, Share2, Trash2, UserX } from 'lucide-react';
import { useAuthRole } from '../context/AuthRoleContext';
import { useServices } from '../context/ServicesContext';
import { usePeople } from '../context/PeopleContext';
import { APPROVAL_STEPS, Approval, SEGMENT_NAMES, SVC_TODAY, Segment, ServiceOccurrence, addDays, fmtDay, fmtLong, fmtTime, rosterStats, segmentStarts, segmentTotals, typeById, weekStart } from '../data/servicesData';
import { inScope, shortStep, useDefaultScope } from '../components/services/servicesUi';
import { BottomSheet, Button, EmptyState, StatusPill, TextField } from '../components/pwa';
import { ErrorText, card, field, label, segBtn } from '../components/member/memberUi';
import { Timekeeper } from '../components/services/timekeeper';
import { printOrder, shareWhatsApp } from '../components/services/orderOfService';
import { useChurch } from '../settings/useProcessRules';

/*
 * Services on a phone (service manager, branch admin, and leaders' Services tab): this week's services,
 * roster gaps with Assign, and one service's order, roster and timing, in the member app's design. The same data and actions as the full system's
 * Services page, so what is done here shows there straight away.
 */

/** How full a roster is: label, percentage, and a bar. The same colours as the full system. */
export function RosterBar({ s }: { s: ServiceOccurrence[] }) {
  if (!s.some((x) => x.roster.length)) return <span className="text-p-label font-medium text-p-quiet">No duties</span>;
  const pct = Math.round(s.reduce((n, x) => n + rosterStats(x).pct, 0) / s.length);
  const fill = pct >= 100 ? 'bg-p-lemon' : pct >= 60 ? 'bg-p-navy' : 'bg-p-wait';
  return (
    <span className="block" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Roster filled">
      <span className="flex items-baseline justify-between text-p-label leading-none">
        <span className="font-medium text-p-quiet">Roster</span>
        <span className="font-bold tabular-nums text-p-navy">{pct}%</span>
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-p-line">
        <span className={`block h-full rounded-full ${fill}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </span>
    </span>
  );
}

export function ApprovalStatus({ approval }: { approval: Approval }) {
  if (approval.status === 'Approved') return <StatusPill tone="ok">Approved</StatusPill>;
  if (approval.status === 'In review') return <StatusPill tone="wait">With {shortStep(APPROVAL_STEPS[approval.step])}</StatusPill>;
  if (approval.status === 'Returned') return <StatusPill tone="stop">Returned</StatusPill>;
  return <StatusPill tone="info">{approval.status === 'Not needed' ? 'No approval needed' : 'Draft'}</StatusPill>;
}

/** Group status for a church wide row: one pill when they agree, else the counts. */
function GroupStatus({ items }: { items: ServiceOccurrence[] }) {
  const kinds = [...new Set(items.map((x) => x.approval.status))];
  if (kinds.length === 1) return <ApprovalStatus approval={items[0].approval} />;
  const text = kinds.map((k) => `${items.filter((x) => x.approval.status === k).length} ${k.toLowerCase()}`).join(' · ');
  return <StatusPill tone={kinds.includes('Returned') ? 'stop' : 'wait'}>{text}</StatusPill>;
}

function DayBlock({ iso }: { iso: string }) {
  const today = iso === SVC_TODAY;
  return (
    <span className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-p-ctl ${today ? 'bg-p-navy text-p-on-navy' : 'bg-p-soft-blue text-p-navy'}`} aria-hidden="true">
      <span className="text-p-label font-bold uppercase leading-none">{fmtDay(iso, { weekday: 'short' })}</span>
      <span className="mt-0.5 text-p-title font-bold leading-none tabular-nums">{fmtDay(iso, { day: 'numeric' })}</span>
    </span>
  );
}

type Sheet = { kind: 'service'; id: string } | { kind: 'branches'; ids: string[] } | { kind: 'assign'; id: string; dutyId: string } | null;

/** One sheet at a time: a service, a church wide service's branches, or assigning a duty. */
function useSheet() {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [note, setNote] = useState('');
  const view = <ServiceSheets sheet={sheet} setSheet={setSheet} onDone={(m) => { setNote(m); setSheet(null); }} />;
  return { setSheet, note, setNote, view };
}

/** This week's worship services, one card each; church wide services fold their branches into one card. */
export function ServicesWeek() {
  const [params] = useSearchParams();
  const { instances } = useServices();
  const scope = useDefaultScope();
  const { setSheet, note, setNote, view } = useSheet();
  const monday = weekStart(SVC_TODAY);
  const sunday = addDays(monday, 6);
  const week = instances.filter((s) => inScope(scope, s.branch) && s.date >= monday && s.date <= sunday && typeById(s.typeId).category === 'Worship service');
  const rows = [...week.reduce((m, x) => {
    const k = scope === 'all' ? `${x.typeId}|${x.date}|${x.start}` : x.id;
    return m.set(k, [...(m.get(k) ?? []), x]);
  }, new Map<string, ServiceOccurrence[]>()).values()];
  if (params.get('id')) return <ServiceDetail id={params.get('id')!} />;
  if (!rows.length) return <EmptyState art="church" title="No services this week" detail="Services planned for this week show here." />;
  return (
    <div className="space-y-3" data-svc-week>
      <p className="text-p-body text-p-quiet">Week of {fmtDay(monday)} to {fmtDay(sunday)}{scope === 'all' ? ' · all branches' : ` · ${scope}`}</p>
      {note && <p role="status" className="rounded-p-card bg-p-soft-teal px-4 py-3 text-p-body font-semibold text-p-navy" data-svc-note>{note}</p>}
      <ul className="space-y-3">
        {rows.map((items) => {
          const s = items[0];
          const group = items.length > 1;
          return (
            <li key={s.id} className={s.date < SVC_TODAY ? 'opacity-60' : ''}>
              <button type="button" onClick={() => { setNote(''); setSheet(group ? { kind: 'branches', ids: items.map((x) => x.id) } : { kind: 'service', id: s.id }); }} className={`${card} p-press block w-full p-4 text-left`} data-svc-row={s.id}>
                <span className="flex items-start gap-3">
                  <DayBlock iso={s.date} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-p-lead font-semibold leading-snug text-p-navy">{s.name}</span>
                    <span className="mt-0.5 block text-p-label font-medium text-p-quiet">{fmtTime(s.start)} to {fmtTime(s.end)} · {group ? `${items.length} branches` : s.branch}</span>
                  </span>
                  <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                </span>
                <span className="mt-3 grid grid-cols-[minmax(0,1fr)_96px] items-center gap-4 border-t border-p-line pt-3">
                  <span className="min-w-0"><GroupStatus items={items} /></span>
                  <RosterBar s={items} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {view}
    </div>
  );
}

/** Duties still open or declined in the next two weeks, declined first. */
export function RosterGaps() {
  const [params] = useSearchParams();
  const { instances } = useServices();
  const scope = useDefaultScope();
  const { setSheet, note, setNote, view } = useSheet();
  const until = addDays(SVC_TODAY, 14);
  const gaps = instances
    .filter((s) => inScope(scope, s.branch) && s.date >= SVC_TODAY && s.date <= until)
    .flatMap((s) => s.roster.filter((r) => !r.person || r.status === 'Declined').map((r) => ({ s, r })))
    .sort((a, b) => Number(b.r.status === 'Declined') - Number(a.r.status === 'Declined') || a.s.date.localeCompare(b.s.date));
  if (params.get('id')) return <ServiceDetail id={params.get('id')!} />;
  return (
    <div className="space-y-3" data-svc-gaps>
      <p className="text-p-body text-p-quiet"><strong className="text-p-navy">{gaps.length}</strong> {gaps.length === 1 ? 'duty needs' : 'duties need'} someone in the next two weeks</p>
      {note && <p role="status" className="rounded-p-card bg-p-soft-teal px-4 py-3 text-p-body font-semibold text-p-navy" data-svc-note>{note}</p>}
      {gaps.length ? (
        <ul className={`${card} divide-y divide-p-line`}>
          {gaps.map(({ s, r }) => {
            const declined = r.status === 'Declined';
            return (
              <li key={`${s.id}-${r.id}`} className="flex items-center gap-3 p-4" data-svc-gap={r.id}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${declined ? 'bg-p-stop-soft text-p-stop' : 'bg-p-wait-soft text-p-wait'}`} aria-hidden="true">
                  {declined ? <UserX className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-p-body font-bold leading-snug text-p-navy">{r.role} · {declined ? `${r.person} declined` : 'unassigned'}</span>
                  <span className="block text-p-label font-medium leading-snug text-p-quiet">{s.name} · {fmtDay(s.date)} · {s.branch}{r.reason ? ` · “${r.reason}”` : ''}</span>
                </span>
                <Button tone="white" block={false} className="shrink-0" onClick={() => { setNote(''); setSheet({ kind: 'assign', id: s.id, dutyId: r.id }); }} data-svc-assign={r.id}>Assign</Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState art="certificate" title="Every duty is filled" detail="Open or declined duties for the next two weeks show here." />
      )}
      {view}
    </div>
  );
}

/** Open a service's own screen; Back returns to the list it came from. */
export function useOpenService() {
  const [params, setParams] = useSearchParams();
  return (id: string, view?: 'order' | 'roster' | 'time') => {
    const next = new URLSearchParams(params);
    next.set('id', id);
    if (view) next.set('view', view);
    else next.delete('view');
    setParams(next);
  };
}

function ServiceSheets({ sheet, setSheet, onDone }: { sheet: Sheet; setSheet: (s: Sheet) => void; onDone: (msg: string) => void }) {
  const openService = useOpenService();
  const { instances } = useServices();
  if (!sheet) return null;
  const close = () => setSheet(null);

  if (sheet.kind === 'branches') {
    const items = sheet.ids.map((id) => instances.find((x) => x.id === id)).filter((x): x is ServiceOccurrence => !!x);
    if (!items.length) return null;
    return (
      <BottomSheet open title={`${items[0].name} · ${fmtDay(items[0].date)}`} onClose={close}>
        <ul className={`${card} divide-y divide-p-line`} data-svc-branches>
          {items.map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => setSheet({ kind: 'service', id: x.id })} className="p-press block w-full p-4 text-left" data-svc-branch={x.id}>
                <span className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-p-body font-bold text-p-navy">{x.branch}</span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                </span>
                <span className="mt-2 grid grid-cols-[minmax(0,1fr)_96px] items-center gap-4">
                  <span className="min-w-0"><ApprovalStatus approval={x.approval} /></span>
                  <RosterBar s={[x]} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    );
  }

  const s = instances.find((x) => x.id === sheet.id);
  if (!s) return null;
  if (sheet.kind === 'assign') return <AssignSheet s={s} dutyId={sheet.dutyId} onClose={close} onDone={onDone} />;

  const st = rosterStats(s);
  return (
    <BottomSheet open title={s.name} onClose={close}>
      <div className="space-y-4" data-svc-sheet={s.id}>
        <p className="text-p-body text-p-quiet">{fmtDay(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · {fmtTime(s.start)} to {fmtTime(s.end)} · {s.branch}</p>
        <div className="grid grid-cols-[minmax(0,1fr)_96px] items-center gap-4">
          <span className="min-w-0"><ApprovalStatus approval={s.approval} /></span>
          <RosterBar s={[s]} />
        </div>
        {s.roster.length > 0 && (
          <section className="space-y-2" aria-label="Roster">
            <h3 className="text-p-lead font-semibold text-p-navy">Roster · {st.filled} of {st.total} filled</h3>
            <RosterList s={s} onAssign={(dutyId) => setSheet({ kind: 'assign', id: s.id, dutyId })} />
          </section>
        )}
        <Button tone="white" icon={ListOrdered} onClick={() => openService(s.id)} data-svc-open-detail>Order of service and timing</Button>
      </div>
    </BottomSheet>
  );
}

function RosterList({ s, onAssign }: { s: ServiceOccurrence; onAssign: (dutyId: string) => void }) {
  return (
    <ul className={`${card} divide-y divide-p-line`} data-svc-roster>
      {s.roster.map((r) => {
        const gap = !r.person || r.status === 'Declined';
        return (
          <li key={r.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className="block text-p-body font-bold text-p-navy">{r.role}</span>
              <span className="block text-p-label font-medium text-p-quiet">{!r.person ? 'Unassigned' : r.status === 'Declined' ? `${r.person} declined` : r.person}</span>
            </span>
            {gap ? (
              <Button tone="white" block={false} className="shrink-0" onClick={() => onAssign(r.id)}>Assign</Button>
            ) : (
              <StatusPill tone={r.status === 'Confirmed' ? 'ok' : 'wait'}>{r.status === 'Confirmed' ? 'Confirmed' : 'Waiting'}</StatusPill>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Assign one open or declined duty: search a name, tap to assign. They are asked to confirm. */
function AssignSheet({ s, dutyId, onClose, onDone }: { s: ServiceOccurrence; dutyId: string; onClose: () => void; onDone: (msg: string) => void }) {
  const { role } = useAuthRole();
  const { assignDuty } = useServices();
  const { people } = usePeople();
  const [query, setQuery] = useState('');
  const duty = s.roster.find((r) => r.id === dutyId);
  if (!duty) return null;
  const q = query.trim().toLowerCase();
  const busy = new Set(s.roster.filter((r) => r.person && r.status !== 'Declined').map((r) => r.person));
  const matches = q.length < 2 ? [] : people.filter((p) => p.membershipStatus !== 'Deceased' && !p.categories.includes('Child') && p.fullName.toLowerCase().includes(q)).slice(0, 6);
  const pick = (name: string) => {
    assignDuty(s.id, duty.id, name, role.personaName);
    onDone(`${name} assigned as ${duty.role}. They are asked to confirm.`);
  };
  return (
    <BottomSheet open title={`Assign ${duty.role}`} onClose={onClose}>
      <div className="space-y-4" data-svc-assign-sheet>
        <p className="text-p-body text-p-quiet">{s.name} · {fmtDay(s.date)} · {s.branch}{duty.status === 'Declined' ? ` · ${duty.person} declined` : ''}</p>
        <TextField label="Person" placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" data-svc-assign-search />
        {matches.length > 0 && (
          <ul className={`${card} divide-y divide-p-line`} aria-label="People">
            {matches.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => pick(p.fullName)} disabled={busy.has(p.fullName)} className="p-press flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left disabled:opacity-50" data-svc-person={p.id}>
                  <span className="min-w-0 flex-1 truncate text-p-body font-bold text-p-navy">{p.fullName}</span>
                  <span className="shrink-0 text-p-label font-medium text-p-quiet">{busy.has(p.fullName) ? 'Already on this service' : p.branchName}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {q.length >= 2 && !matches.length && <p className="text-p-body text-p-quiet">No one matches.</p>}
        <p className="text-p-label font-medium text-p-quiet">They get a notice to confirm or decline.</p>
      </div>
    </BottomSheet>
  );
}

type View = 'order' | 'roster' | 'time';
const VIEWS: { id: View; label: string }[] = [
  { id: 'order', label: 'Order' },
  { id: 'roster', label: 'Roster' },
  { id: 'time', label: 'Time' },
];

/**
 * One service on a phone: its order of service, roster, and time adherence (the same timer as the full system).
 * `bare`: the screen's own header already shows the name and Back.
 */
export function ServiceDetail({ id, bare = false }: { id: string; bare?: boolean }) {
  const [params, setParams] = useSearchParams();
  const { instances } = useServices();
  const [assign, setAssign] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const s = instances.find((x) => x.id === id);
  const view = (VIEWS.some((v) => v.id === params.get('view')) ? params.get('view') : 'order') as View;
  const back = () => {
    const next = new URLSearchParams(params);
    next.delete('id');
    next.delete('view');
    setParams(next);
  };
  const pick = (v: View) => {
    const next = new URLSearchParams(params);
    next.set('view', v);
    setParams(next, { replace: true });
  };
  const backButton = (
    <button type="button" onClick={back} className="p-press inline-flex min-h-11 items-center gap-1.5 text-p-body font-bold text-p-navy" data-svc-back>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />Back
    </button>
  );
  if (!s) return <div className="space-y-4">{!bare && backButton}<EmptyState art="church" title="Service not found" detail="It may have been removed." /></div>;
  const gaps = s.roster.filter((r) => !r.person || r.status === 'Declined').length;

  return (
    <div className="space-y-4" data-svc-detail={s.id}>
      {!bare && backButton}
      <div>
        {!bare && <h2 className="text-p-title font-bold leading-snug text-p-navy">{s.name}</h2>}
        <p className="mt-0.5 text-p-body font-medium text-p-quiet">{fmtLong(s.date)} · {fmtTime(s.start)} to {fmtTime(s.end)} · {s.branch}</p>
      </div>
      <div className={`${card} grid grid-cols-[minmax(0,1fr)_96px] items-center gap-4 p-4`}>
        <span className="min-w-0"><ApprovalStatus approval={s.approval} /></span>
        <RosterBar s={[s]} />
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-p-ctl bg-p-soft-blue p-1" role="tablist" aria-label="Service">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => pick(v.id)} className={segBtn(view === v.id)} data-svc-view={v.id}>
            {v.label}{v.id === 'roster' && gaps > 0 ? ` · ${gaps}` : ''}
          </button>
        ))}
      </div>
      {note && <p role="status" className="rounded-p-card bg-p-soft-teal px-4 py-3 text-p-body font-semibold text-p-navy" data-svc-note>{note}</p>}

      {view === 'order' && <PhoneOrder s={s} onNote={setNote} />}
      {view === 'roster' && (s.roster.length ? <RosterList s={s} onAssign={(d) => { setNote(''); setAssign(d); }} /> : <EmptyState art="certificate" title="No duties" detail="This service has no roster." />)}
      {view === 'time' && <Timekeeper service={s} phone stickyTop={bare ? 'calc(56px + var(--p-safe-top))' : undefined} />}

      {assign && <AssignSheet s={s} dutyId={assign} onClose={() => setAssign(null)} onDone={(m) => { setNote(m); setAssign(null); }} />}
    </div>
  );
}

function Notice({ tone, children }: { tone: 'wait' | 'ok' | 'stop' | 'info'; children: ReactNode }) {
  const cls = { wait: 'bg-p-wait-soft text-p-wait', ok: 'bg-p-ok-soft text-p-ok', stop: 'bg-p-stop-soft text-p-stop', info: 'bg-p-soft-blue text-p-navy' }[tone];
  return <p className={`flex items-start gap-2 rounded-p-card px-4 py-3 text-p-body font-semibold ${cls}`}>{tone === 'stop' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}<span>{children}</span></p>;
}

/**
 * The order of service on a phone: running totals per session, then each item with its start time.
 * Whoever drafts it (branch admin, Head of Administration) edits an item in a sheet, saves, and submits.
 */
function PhoneOrder({ s, onNote }: { s: ServiceOccurrence; onNote: (m: string) => void }) {
  const { roleId, role } = useAuthRole();
  const { canDraft, updateOrder, submitInstance } = useServices();
  const church = useChurch();
  const [rows, setRows] = useState<Segment[]>(s.order);
  const [edit, setEdit] = useState<number | null>(null);
  const [error, setError] = useState('');
  useEffect(() => setRows(s.order), [s.id, s.order]);

  const status = s.approval.status;
  const editable = canDraft(s, roleId) && (status === 'Draft' || status === 'Returned');
  const dirty = JSON.stringify(rows) !== JSON.stringify(s.order);
  const preview = { sessions: s.sessions, order: rows };
  const starts = segmentStarts(preview);
  const totals = segmentTotals(preview);
  const returned = status === 'Returned' ? [...s.approval.history].reverse().find((h) => h.action === 'Returned')?.comment : undefined;

  const patch = (i: number, p: Partial<Segment>) => setRows((r) => r.map((o, j) => (j === i ? { ...o, ...p } : o)));
  const move = (from: number, to: number) => {
    setRows((r) => {
      const next = [...r];
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      return next;
    });
    setEdit(to);
  };
  const add = () => {
    setRows((r) => [...r, { id: `${s.id}-n${Date.now()}`, name: 'Testimonies', minutes: 10, person: null, session: s.sessions[s.sessions.length - 1].id }]);
    setEdit(rows.length);
  };
  const save = () => {
    updateOrder(s.id, rows, role.personaName, `${s.name}, ${s.date} · ${rows.length} segments, ${rows.reduce((n, o) => n + o.minutes, 0)} min`);
    setError('');
    onNote('Order of service saved');
  };
  const submit = () => {
    const err = submitInstance(s.id, roleId, role.personaName);
    if (err) return setError(err);
    setError('');
    onNote('Sent for approval');
  };

  return (
    <div className="space-y-4" data-svc-order>
      {status === 'In review' && <Notice tone="wait">In review. It cannot be changed until it is approved or returned.</Notice>}
      {status === 'Approved' && <Notice tone="ok">Approved and published.</Notice>}
      {status === 'Returned' && <Notice tone="stop">Returned by {shortStep(APPROVAL_STEPS[s.approval.step])}{returned ? `: “${returned}”` : ''}</Notice>}
      {!editable && (status === 'Draft' || status === 'Returned') && <Notice tone="info">Only the branch admin or Head of Administration changes this order of service.</Notice>}

      <section className={`${card} space-y-3 p-4`} aria-label="Time per session">
        {totals.map(({ session, planned, slot }) => {
          const over = planned > slot;
          return (
            <div key={session.id}>
              <p className="flex items-baseline justify-between gap-3 text-p-label">
                <span className="min-w-0 truncate font-bold text-p-navy">{session.name}</span>
                <span className={`shrink-0 font-bold tabular-nums ${over ? 'text-p-stop' : 'text-p-quiet'}`}>{planned} of {slot} min{over ? ` · ${planned - slot} over` : ''}</span>
              </p>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-p-line">
                <span className={`block h-full rounded-full ${over ? 'bg-p-stop' : planned === slot ? 'bg-p-lemon' : 'bg-p-navy'}`} style={{ width: `${Math.min(100, (planned / slot) * 100)}%` }} />
              </span>
            </div>
          );
        })}
      </section>

      {s.sessions.map((ses) => {
        const items = rows.map((o, i) => ({ o, i })).filter(({ o }) => o.session === ses.id);
        if (!items.length) return null;
        return (
          <section key={ses.id} className="space-y-2" aria-label={ses.name}>
            <h3 className="text-p-label font-bold uppercase text-p-quiet">{ses.name} · {fmtTime(ses.start)} to {fmtTime(ses.end)}</h3>
            <ol className={`${card} divide-y divide-p-line`}>
              {items.map(({ o, i }) => {
                const body = (
                  <>
                    <span className="w-[72px] shrink-0 pt-0.5 text-p-label font-bold tabular-nums text-p-blue">{fmtTime(starts[i])}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-p-body font-bold leading-snug text-p-navy">{o.name}</span>
                      <span className={`block text-p-label font-medium ${o.person ? 'text-p-quiet' : 'text-p-wait'}`}>{o.person ?? 'No one yet'}</span>
                      {o.notes && <span className="mt-0.5 block text-p-label italic text-p-quiet">{o.notes}</span>}
                    </span>
                    <span className="shrink-0 pt-0.5 text-p-label font-bold tabular-nums text-p-navy">{o.minutes} min</span>
                  </>
                );
                return (
                  <li key={o.id}>
                    {editable ? (
                      <button type="button" onClick={() => setEdit(i)} className="p-press flex w-full items-start gap-3 px-4 py-3 text-left" data-svc-seg={o.id}>{body}<ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" /></button>
                    ) : (
                      <div className="flex items-start gap-3 px-4 py-3" data-svc-seg={o.id}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      {!rows.length && <EmptyState art="church" title="No items yet" detail={editable ? 'Add the first item.' : 'The order of service has not been written yet.'} />}

      <ErrorText>{error}</ErrorText>
      {editable && (
        <div className="space-y-2">
          <Button tone="white" icon={Plus} onClick={add} data-svc-add>Add an item</Button>
          {dirty ? (
            <div className="grid grid-cols-2 gap-2">
              <Button tone="ghost" onClick={() => setRows(s.order)} data-svc-discard>Discard</Button>
              <Button onClick={save} data-svc-save>Save changes</Button>
            </div>
          ) : (
            <Button icon={Send} onClick={submit} data-svc-submit>{status === 'Returned' ? 'Send again for approval' : 'Send for approval'}</Button>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button tone="white" icon={Share2} onClick={() => shareWhatsApp(s)}>WhatsApp</Button>
        <Button tone="white" icon={Printer} onClick={() => printOrder(s, church.name) || setError('Allow pop ups to print.')}>Print</Button>
      </div>
      {dirty && <p className="text-p-label font-medium text-p-wait">Unsaved changes are not shared or printed.</p>}

      {edit !== null && rows[edit] && (
        <SegmentSheet
          s={s}
          seg={rows[edit]}
          first={edit === 0}
          last={edit === rows.length - 1}
          onChange={(p) => patch(edit, p)}
          onMove={(d) => move(edit, edit + d)}
          onRemove={() => { setRows((r) => r.filter((_, j) => j !== edit)); setEdit(null); }}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}

/** Change one item: name, who leads it, minutes, session and notes. Changes are kept until Save. */
function SegmentSheet({ s, seg, first, last, onChange, onMove, onRemove, onClose }: { s: ServiceOccurrence; seg: Segment; first: boolean; last: boolean; onChange: (p: Partial<Segment>) => void; onMove: (d: 1 | -1) => void; onRemove: () => void; onClose: () => void }) {
  const roster = [...new Set([...s.roster.filter((r) => r.person && r.status !== 'Declined').map((r) => r.person!), ...(seg.person ? [seg.person] : [])])];
  return (
    <BottomSheet open title="Change item" onClose={onClose}>
      <div className="space-y-4" data-svc-seg-sheet>
        <TextField label="Item" list="svc-seg-names" value={seg.name} onChange={(e) => onChange({ name: e.target.value })} data-svc-seg-name />
        <datalist id="svc-seg-names">{SEGMENT_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
        <div>
          <label htmlFor="svc-seg-person" className={label}>Led by</label>
          <select id="svc-seg-person" value={seg.person ?? ''} onChange={(e) => onChange({ person: e.target.value || null })} className={field}>
            <option value="">No one yet</option>
            {roster.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <p className={label}>Minutes</p>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="5 minutes less" onClick={() => onChange({ minutes: Math.max(1, seg.minutes - 5) })} className="p-press flex h-12 w-12 items-center justify-center rounded-full border border-p-field bg-p-card text-p-navy"><Minus className="h-5 w-5" /></button>
            <span className="min-w-16 text-center text-p-title font-bold tabular-nums text-p-navy" data-svc-seg-min>{seg.minutes}</span>
            <button type="button" aria-label="5 minutes more" onClick={() => onChange({ minutes: seg.minutes + 5 })} className="p-press flex h-12 w-12 items-center justify-center rounded-full border border-p-field bg-p-card text-p-navy"><Plus className="h-5 w-5" /></button>
          </div>
        </div>
        {s.sessions.length > 1 && (
          <div>
            <label htmlFor="svc-seg-session" className={label}>Session</label>
            <select id="svc-seg-session" value={seg.session} onChange={(e) => onChange({ session: e.target.value })} className={field}>
              {s.sessions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        )}
        <TextField label="Notes" value={seg.notes ?? ''} onChange={(e) => onChange({ notes: e.target.value || undefined })} />
        <div className="grid grid-cols-2 gap-2">
          <Button tone="white" icon={ArrowUp} disabled={first} onClick={() => onMove(-1)}>Move up</Button>
          <Button tone="white" icon={ArrowDown} disabled={last} onClick={() => onMove(1)}>Move down</Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button tone="ghost" icon={Trash2} onClick={onRemove} data-svc-seg-remove>Remove</Button>
          <Button onClick={onClose} data-svc-seg-done>Done</Button>
        </div>
      </div>
    </BottomSheet>
  );
}
