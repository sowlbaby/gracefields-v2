import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Monitor, UserX } from 'lucide-react';
import { useAuthRole } from '../context/AuthRoleContext';
import { useServices } from '../context/ServicesContext';
import { usePeople } from '../context/PeopleContext';
import { APPROVAL_STEPS, Approval, SVC_TODAY, ServiceOccurrence, addDays, fmtDay, fmtTime, rosterStats, typeById, weekStart } from '../data/servicesData';
import { inScope, shortStep, useDefaultScope } from '../components/services/servicesUi';
import { BottomSheet, Button, EmptyState, StatusPill, TextField } from '../components/pwa';
import { card } from '../components/member/memberUi';

/*
 * Services on a phone (service manager, branch admin, and leaders' Services tab): this week's services,
 * roster gaps with Assign, in the member app's design. The same data and actions as the full system's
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

function ApprovalStatus({ approval }: { approval: Approval }) {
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
  const { instances } = useServices();
  const scope = useDefaultScope();
  const { setSheet, note, setNote, view } = useSheet();
  const until = addDays(SVC_TODAY, 14);
  const gaps = instances
    .filter((s) => inScope(scope, s.branch) && s.date >= SVC_TODAY && s.date <= until)
    .flatMap((s) => s.roster.filter((r) => !r.person || r.status === 'Declined').map((r) => ({ s, r })))
    .sort((a, b) => Number(b.r.status === 'Declined') - Number(a.r.status === 'Declined') || a.s.date.localeCompare(b.s.date));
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

function ServiceSheets({ sheet, setSheet, onDone }: { sheet: Sheet; setSheet: (s: Sheet) => void; onDone: (msg: string) => void }) {
  const navigate = useNavigate();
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
            <ul className={`${card} divide-y divide-p-line`}>
              {s.roster.map((r) => {
                const gap = !r.person || r.status === 'Declined';
                return (
                  <li key={r.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block text-p-body font-bold text-p-navy">{r.role}</span>
                      <span className="block text-p-label font-medium text-p-quiet">{!r.person ? 'Unassigned' : r.status === 'Declined' ? `${r.person} declined` : r.person}</span>
                    </span>
                    {gap ? (
                      <Button tone="white" block={false} className="shrink-0" onClick={() => setSheet({ kind: 'assign', id: s.id, dutyId: r.id })}>Assign</Button>
                    ) : (
                      <StatusPill tone={r.status === 'Confirmed' ? 'ok' : 'wait'}>{r.status === 'Confirmed' ? 'Confirmed' : 'Waiting'}</StatusPill>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <Button tone="ghost" icon={Monitor} onClick={() => navigate(`/services/s/${s.id}`)}>Order of service and more</Button>
      </div>
    </BottomSheet>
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
