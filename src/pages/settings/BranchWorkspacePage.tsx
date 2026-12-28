import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CircleDashed, Eye, Plus, Rocket, Sparkles, Trash2 } from 'lucide-react';
import { Modal } from '../../components/ui';
import { ApplyTemplateModal } from '../../components/settings/ApplyTemplateModal';
import { FeaturesPanel } from '../../components/settings/FeaturesPanel';
import { btnDark, btnGhost, btnPrimary, controlBase, SCard, SettingRow, SettingsIcon, StateChip } from '../../components/settings/settingsUi';
import { useUnsaved } from '../../components/settings/unsaved';
import { useSettings } from '../../context/SettingsContext';
import { useServices } from '../../context/ServicesContext';
import { ALL_NAV_ITEMS, getNavItemsForRole } from '../../config/roles';
import { BranchAccountRef, isBranchId, scopeName } from '../../settings/branches';
import { FEATURES } from '../../settings/features';
import { branchSummaries, goLiveChecks } from '../../settings/issues';
import { BRANCH_TYPES, BranchView, positionDetail, positionsOf, ProfileField, templateById, templateUpdate } from '../../settings/org';
import { accessOf, isLive, narrowKey, plainSummary, roleOf } from '../../settings/access';
import { approvalsOf, chainFor, holdersOf as positionHolders, positionLabel } from '../../settings/approvals';
import { LeavePositionPrompt } from '../../components/settings/LeavePositionPrompt';
import { Organogram } from '../../components/org/Organogram';
import { branchOrg } from '../../components/org/orgCharts';
import { SETTINGS } from '../../settings/registry';
import { can, hiddenNavIds, isFeatureOn } from '../../settings/resolver';
import { ValidationError } from '../../settings/store';
import { BranchId } from '../../settings/types';
import { UserRoleId } from '../../types';
import { StatusBadge } from './SettingsOverviewPage';
import { useSettingsOutlet } from './SettingsLayout';

const TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'features', label: 'Features' },
  { id: 'team', label: 'Team' },
  { id: 'roles', label: 'Roles' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'services', label: 'Services' },
  { id: 'rules', label: 'Rules' },
  { id: 'finance', label: 'Finance' },
  { id: 'history', label: 'History' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function BranchWorkspacePage() {
  const { branchId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { state, user } = useSettings();
  const { scopeOptions, openReview } = useSettingsOutlet();
  const [preview, setPreview] = useState(false);
  const [applying, setApplying] = useState<string | null>(params.get('template') === 'review' ? 'current' : null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  if (!isBranchId(branchId) || !scopeOptions('branches').includes(branchId)) return <Navigate to="/settings" replace />;
  const id = branchId as BranchId;
  const summary = branchSummaries(state, accessOf(state).users).find((r) => r.b.id === id)!;
  const b = summary.b;
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'profile') as TabId;
  const setTab = (t: TabId) => {
    const next = new URLSearchParams(params);
    next.set('tab', t);
    next.delete('template');
    setParams(next, { replace: true });
  };
  const update = templateUpdate(state, id);
  const canEdit = can(state, user, 'edit', 'settings', id).allowed;
  const drafts = state.drafts.filter((d) => d.scope === id).length;

  // Setup progress: the checks a branch needs before it can run on its own.
  const positions = positionsOf(state).filter((p) => p.branchId === id);
  const checks = [
    { label: 'Resident Pastor assigned', ok: !!positions.find((p) => p.title === 'Resident Pastor')?.holder },
    { label: 'Church Secretary assigned', ok: !!positions.find((p) => p.title === 'Church Secretary')?.holder },
    { label: 'Treasurer assigned', ok: !!positions.find((p) => p.title === 'Treasurer')?.holder },
    { label: 'Bank or MoMo account', ok: !summary.issues.some((i) => i.id === `accounts-${id}`) },
    { label: 'Features work together', ok: !summary.issues.some((i) => i.id.startsWith(`dep-${id}`)) },
    { label: 'Template up to date', ok: !update },
  ];
  const done = checks.filter((c) => c.ok).length;

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = TABS.length;
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : -1;
    if (to < 0) return;
    e.preventDefault();
    tabRefs.current[to]?.focus();
    setTab(TABS[to].id);
  };

  return (
    <>
      <section className="rounded-2xl border border-[#D3D8E0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12.5px] font-semibold text-[#5C636B]">
              <Link to="/settings/branches" className="hover:underline">Branches</Link> / {b.code}
            </p>
            <h1 className="mt-1 flex flex-wrap items-center gap-2 text-[22px] font-bold tracking-tight text-[#1B2A4E]">
              {b.name}
              <span className="rounded-md bg-[#E8ECF5] px-1.5 py-0.5 text-[12px] font-bold text-[#2B4373]">{b.code}</span>
              <StatusBadge status={summary.status} />
            </h1>
            <p className="mt-1 text-[13.5px] text-[#5C636B]">
              {b.location} · {summary.pastor ?? 'No Resident Pastor'} · {templateById(state, b.template)?.name ?? b.template} template (version {b.templateVersion})
            </p>
            {update && (
              <button type="button" onClick={() => setApplying('current')} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#F1F8E0] px-3 py-1 text-[12px] font-bold text-[#3F5D0A] ring-1 ring-[#A6CE39] hover:underline">
                <Sparkles className="h-3.5 w-3.5" />
                Update available: {update.name} version {update.version}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setPreview(true)} className={btnGhost}>
              <Eye className="h-4 w-4" />
              Preview as
            </button>
            <button type="button" onClick={openReview} disabled={state.drafts.length === 0} className={btnDark}>
              Review changes{drafts ? ` (${drafts})` : ''}
            </button>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#5C636B]">
            <span>Setup {done} of {checks.length}</span>
            <span>{Math.round((done / checks.length) * 100)}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuemin={0} aria-valuemax={checks.length} aria-valuenow={done} aria-label="Setup progress">
            <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${(done / checks.length) * 100}%` }} />
          </div>
          <ul className="mt-4 grid grid-cols-1 gap-2 text-[12.5px] font-semibold sm:grid-cols-2 xl:grid-cols-3">
            {checks.map((c) => (
              <li key={c.label} className={`flex h-10 items-center gap-2 rounded-[12px] border px-3 ${c.ok ? 'border-[#CFE3B0] bg-[#F6FAEE] text-[#246E4C]' : 'border-[#F0D3A8] bg-[#FFF8EC] text-[#945B12]'}`}>
                {c.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <CircleDashed className="h-4 w-4 shrink-0" />}
                {c.label}
                <span className="sr-only">{c.ok ? ' done' : ' to do'}</span>
              </li>
            ))}
          </ul>
        </div>
        {b.status === 'Setting up' && <GoLivePanel id={id} canEdit={canEdit} onTab={setTab} />}
      </section>

      <div role="tablist" aria-label={`${b.name} workspace`} className="flex w-full flex-wrap gap-1 rounded-2xl border border-[#D3D8E0] bg-white p-1.5">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { tabRefs.current[i] = el; }}
            type="button"
            role="tab"
            id={`ws-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="ws-panel"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
            className={`relative inline-flex min-h-[40px] min-w-max flex-1 items-center justify-center rounded-[12px] px-3 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
              tab === t.id ? 'bg-[#1B2A4E] text-white' : 'text-[#363F48] hover:bg-[#EEF1F6]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="ws-panel" role="tabpanel" aria-labelledby={`ws-tab-${tab}`} className="space-y-6">
        {tab === 'profile' && <ProfileTab b={b} canEdit={canEdit} onApplyTemplate={() => setApplying('choose')} />}
        {tab === 'features' && <FeaturesPanel scope={id} />}
        {tab === 'team' && <TeamTab id={id} canEdit={canEdit} />}
        {tab === 'roles' && <RolesTab b={b} />}
        {tab === 'approvals' && <ApprovalsTab id={id} />}
        {tab === 'services' && <ServicesTab b={b} />}
        {tab === 'rules' && <RulesTab id={id} />}
        {tab === 'finance' && <FinanceTab b={b} canEdit={canEdit} />}
        {tab === 'history' && <HistoryTab id={id} />}
      </div>

      {preview && <PreviewAsModal id={id} onClose={() => setPreview(false)} />}
      {applying && (
        <ApplyTemplateModal
          branchId={id}
          initialTemplate={applying === 'current' ? b.template : undefined}
          onClose={() => {
            setApplying(null);
            if (params.get('template')) setTab(tab);
          }}
          onDrafted={openReview}
        />
      )}
    </>
  );
}

/* ---------------- profile ---------------- */

const PROFILE_FIELDS: { key: ProfileField; label: string; help: string; type?: 'date' | 'number' | 'select' }[] = [
  { key: 'type', label: 'Type', help: 'Main, Branch, Church plant or International.', type: 'select' },
  { key: 'address', label: 'Address', help: 'Street and landmark members use to find the venue.' },
  { key: 'ghanaPost', label: 'GhanaPost address', help: 'Digital address, for example AK-482-9104.' },
  { key: 'gps', label: 'GPS', help: 'Latitude and longitude of the main entrance.' },
  { key: 'phone', label: 'Phone', help: 'The branch office line shown to visitors.' },
  { key: 'dateOpened', label: 'Date opened', help: 'Used for anniversaries and reports.', type: 'date' },
  { key: 'capacity', label: 'Capacity', help: 'Seats in the main auditorium.', type: 'number' },
];

function ProfileTab({ b, canEdit, onApplyTemplate }: { b: BranchView; canEdit: boolean; onApplyTemplate: () => void }) {
  const { state, store, actor } = useSettings();
  const { register } = useUnsaved();
  const initialKey = PROFILE_FIELDS.map((f) => String(b[f.key])).join('|');
  const initial = useMemo(() => Object.fromEntries(PROFILE_FIELDS.map((f) => [f.key, String(b[f.key])])) as Record<ProfileField, string>, [initialKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = PROFILE_FIELDS.filter((f) => form[f.key] !== initial[f.key]);

  const save = (): boolean => {
    try {
      const patch = Object.fromEntries(dirty.map((f) => [f.key, f.key === 'capacity' ? Number(form.capacity) : form[f.key]]));
      const n = store.saveProfile(b.id, patch, actor);
      setMsg({ ok: true, text: `Saved ${n} ${n === 1 ? 'change' : 'changes'}.` });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.' });
      return false;
    }
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  // Leaving with unsaved profile edits asks Save, Discard or Stay.
  useEffect(() => {
    register(`profile@${b.id}`, dirty.length ? { label: `${b.name} profile`, save: () => saveRef.current(), discard: () => setForm(initial) } : null);
    return () => register(`profile@${b.id}`, null);
  }, [dirty.length, b.id, b.name, initial, register]);

  // Keep the form in step when the saved profile changes (another tab, or after Save).
  useEffect(() => setForm(initial), [initial]);

  return (
    <>
      <SCard title="Profile">
        <div className="gf-list divide-y divide-[#D8DDE5]">
          {[['Name', b.name], ['Code', b.code]].map(([k, v]) => (
            <div key={k} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:gap-6">
              <div>
                <p className="text-[14px] font-semibold text-[#1B2A4E]">{k}</p>
                <p className="text-[12.5px] text-[#5C636B]">Printed on membership numbers and receipts. The Super Admin changes it.</p>
              </div>
              <p className="flex h-11 items-center text-[14px] font-semibold text-[#1B2A4E]">{v}</p>
            </div>
          ))}
          {PROFILE_FIELDS.map((f) => (
            <div key={f.key} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:gap-6">
              <div>
                <label htmlFor={`pf-${f.key}`} className="text-[14px] font-semibold text-[#1B2A4E]">{f.label}</label>
                <p className="text-[12.5px] text-[#5C636B]">{f.help}</p>
              </div>
              <div>
                {f.type === 'select' ? (
                  <select id={`pf-${f.key}`} value={form[f.key]} disabled={!canEdit} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className={`${controlBase} w-full`}>
                    {BRANCH_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                ) : (
                  <input
                    id={`pf-${f.key}`}
                    type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                    value={form[f.key]}
                    disabled={!canEdit}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className={`${controlBase} w-full`}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
        {canEdit && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            {msg && <p className={`text-[13px] font-semibold ${msg.ok ? 'text-[#246E4C]' : 'text-[#A42E27]'}`} role="status">{msg.text}</p>}
            <button type="button" onClick={() => setForm(initial)} disabled={!dirty.length} className={btnGhost}>Discard</button>
            <button type="button" onClick={save} disabled={!dirty.length} className={btnPrimary}>Save</button>
          </div>
        )}
      </SCard>

      <SCard title="Template" action={canEdit && <button type="button" onClick={onApplyTemplate} className={btnGhost}>Apply a template</button>}>
        <p className="text-[13.5px] text-[#363F48]">
          Set up from <strong className="text-[#1B2A4E]">{templateById(state, b.template)?.name}</strong>, version {b.templateVersion}. Applying a template shows every difference first; you keep or skip each one.
        </p>
      </SCard>
    </>
  );
}

/* ---------------- team ---------------- */

function TeamTab({ id, canEdit }: { id: BranchId; canEdit: boolean }) {
  const { state } = useSettings();
  const [editing, setEditing] = useState<string | null>(null);
  const [left, setLeft] = useState<{ userId: string; title: string; newHolder: string | null } | null>(null);
  const chart = branchOrg(state, id, canEdit ? (title) => setEditing(title) : undefined);

  return (
    <SCard title="Team">
      <p className="mb-6 text-[13px] text-[#5C636B]">Approvals and reports point at positions, not people, so they follow whoever holds the position.{canEdit ? ' Tap the arrow on a position to assign or change who holds it, and the camera to add their photo.' : ''}</p>
      <Organogram label="Organisation chart" top={chart.top} levels={chart.levels} canEdit={canEdit} />
      {editing && <AssignModal id={id} title={editing} onClose={() => setEditing(null)} onLeft={setLeft} />}
      {left && <LeavePositionPrompt branchId={id} {...left} onClose={() => setLeft(null)} />}
    </SCard>
  );
}

function AssignModal({ id, title, onClose, onLeft }: { id: BranchId; title: string; onClose: () => void; onLeft: (x: { userId: string; title: string; newHolder: string | null }) => void }) {
  const { state, store, actor } = useSettings();
  const current = positionsOf(state).find((p) => p.branchId === id && p.title === title)!;
  const detail = positionDetail(state, id, title);
  const people = accessOf(state).users.filter((u) => u.status === 'Active');
  const [who, setWho] = useState(current.userId ?? (current.holder ? 'other' : ''));
  const [other, setOther] = useState(current.userId ? '' : current.holder ?? '');
  const [start, setStart] = useState(current.start ?? new Date().toISOString().slice(0, 10));
  const [end, setEnd] = useState(detail?.end ?? '');
  const [acting, setActing] = useState(detail?.acting ?? '');
  const [error, setError] = useState('');

  const save = (vacate = false) => {
    setError('');
    try {
      const u = people.find((x) => x.id === who);
      store.assignPosition(
        id,
        title,
        vacate ? { holder: null } : { holder: u ? u.name : other, userId: u?.id, start, end: end || undefined, acting: acting.trim() || undefined },
        actor,
        current.holder,
      );
      onClose();
      // Someone with a sign in left the position: ask about their access and open work.
      const newHolder = vacate ? null : u ? u.name : other;
      if (current.userId && (vacate || u?.id !== current.userId)) onLeft({ userId: current.userId, title, newHolder });
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${title}, ${scopeName(id)}`}
      description="Access and pending approvals follow the position to the new person."
      size="md"
      eyebrow="Team"
      footer={
        <div className="flex flex-wrap justify-between gap-3">
          {current.holder ? <button type="button" onClick={() => save(true)} className={btnGhost}>End appointment</button> : <span />}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
            <button type="button" onClick={() => save()} disabled={!who || (who === 'other' && !other.trim())} className={btnPrimary}>Save</button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Person</span>
          <select value={who} onChange={(e) => setWho(e.target.value)} className={`${controlBase} mt-2 w-full`}>
            <option value="">Choose a person</option>
            {people.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.title}</option>)}
            <option value="other">Someone without a sign in</option>
          </select>
        </label>
        {who === 'other' && (
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Full name</span>
            <input value={other} onChange={(e) => setOther(e.target.value)} className={`${controlBase} mt-2 w-full`} />
          </label>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Start date</span>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={`${controlBase} mt-2 w-full`} />
          </label>
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">End date (optional)</span>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={`${controlBase} mt-2 w-full`} />
          </label>
        </div>
        <label className="block">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Acting during leave (optional)</span>
          <input value={acting} onChange={(e) => setActing(e.target.value)} placeholder="Name of the person covering" className={`${controlBase} mt-2 w-full`} />
        </label>
        {error && <p className="text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}

/* ---------------- roles ---------------- */

function RolesTab({ b }: { b: BranchView }) {
  const { state } = useSettings();
  const roles = templateById(state, b.template)?.roles ?? [];
  return (
    <SCard title="Roles used here" action={<span className="text-[12.5px] text-[#5C636B]">A branch can take actions away from a role. Only HQ can add to one.</span>}>
      <ul className="gf-list divide-y divide-[#D8DDE5]">
        {roles.map((r) => {
          const holders = accessOf(state).users.filter((u) => u.assignments.some((a) => a.roleId === r && a.branchId === b.id && isLive(a)));
          const narrowed = !!accessOf(state).narrow[narrowKey(b.id, r)];
          return (
            <li key={r} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span>
                <span className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">{roleOf(state, r)?.name ?? r}{narrowed && <span className="rounded-full bg-[#FFF4E5] px-2 py-0.5 text-[11px] font-bold text-[#945B12]">Narrowed here</span>}</span>
                <span className="text-[12.5px] text-[#5C636B]">{roleOf(state, r) ? plainSummary(roleOf(state, r)!) : ''}</span>
                <span className="mt-0.5 block text-[12.5px] text-[#363F48]">{holders.length ? holders.map((u) => u.name).join(', ') : <span className="text-[#8A919A]">Nobody with a sign in</span>}</span>
              </span>
              <Link to={`/settings/roles?role=${r}&branch=${b.id}#branch-variation`} className="text-[12.5px] font-bold whitespace-nowrap text-[#2B4373] hover:underline">{narrowed ? 'Change' : 'Narrow'} for {b.name}<span className="sr-only">: {roleOf(state, r)?.name}</span></Link>
            </li>
          );
        })}
      </ul>
    </SCard>
  );
}

/* ---------------- approvals ---------------- */

function ApprovalsTab({ id }: { id: BranchId }) {
  const { state } = useSettings();
  const chains = approvalsOf(state).chains;
  return (
    <SCard title="Approval chains" action={<Link to={`/settings/approvals?branch=${id}`} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Open the chain builder</Link>}>
      <p className="mb-4 text-[13px] text-[#5C636B]">Each chain uses the church default unless this branch has its own. Names show who approves today.</p>
      <ul className="gf-list divide-y divide-[#D8DDE5]">
        {chains.map((c0) => {
          const { chain, customised } = chainFor(state, c0.id, id);
          return (
            <li key={c0.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">
                  {chain.name}
                  {chain.churchOnly ? <StateChip source="locked" /> : customised ? <StateChip source="customised" /> : <StateChip source="inherited" />}
                </span>
                <span className="mt-0.5 block text-[12.5px] text-[#363F48]">
                  {chain.steps.map((x) => `${positionLabel(x.position)}${x.condition ? ` (above ${x.condition.field === 'amount' ? 'GHS ' : ''}${x.condition.above.toLocaleString('en-GB')})` : ''}${positionHolders(state, x.position, id)[0] ? `: ${positionHolders(state, x.position, id)[0]}` : ''}`).join(chain.order === 'parallel' ? ' + ' : ' → ')}
                </span>
              </span>
              {!chain.churchOnly && <Link to={`/settings/approvals?chain=${chain.id}&branch=${id}`} className="text-[12.5px] font-bold whitespace-nowrap text-[#2B4373] hover:underline">{customised ? 'Edit' : 'Customise'}<span className="sr-only"> {chain.name}</span></Link>}
            </li>
          );
        })}
      </ul>
    </SCard>
  );
}

/* ---------------- services ---------------- */

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function ServicesTab({ b }: { b: BranchView }) {
  const { types } = useServices();
  const mine = types.filter((t) => t.branches.includes('Church wide') || (t.branches as string[]).includes(b.name));
  const when = (t: (typeof types)[number]) => {
    const r = t.recurrence;
    const day = r.kind === 'weekly' ? r.days.map((d) => DAYS[d]).join(', ') : r.kind === 'nth' || r.kind === 'nthRun' ? `${r.nth === -1 ? 'Last' : ['', 'First', 'Second', 'Third', 'Fourth'][r.nth]} ${DAYS[r.day]}` : r.kind === 'annual' ? 'Once a year' : r.kind === 'dates' ? 'Set dates' : 'When planned';
    return `${day} · ${t.start}`;
  };
  return (
    <SCard title={`Service types (${mine.length})`} action={<Link to="/services/types" className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Manage in Services</Link>}>
      <ul className="gf-list divide-y divide-[#D8DDE5]">
        {mine.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>
              <span className="block text-[14px] font-bold text-[#1B2A4E]">{t.name}</span>
              <span className="text-[12.5px] text-[#5C636B]">{t.category}{t.sessions.length > 1 ? ` · ${t.sessions.length} sessions` : ''}{t.branches.includes('Church wide') ? ' · church wide' : ''}</span>
            </span>
            <span className="text-[13px] text-[#363F48]">{when(t)}{t.status === 'Paused' ? ' · paused' : ''}</span>
          </li>
        ))}
      </ul>
    </SCard>
  );
}

/* ---------------- rules ---------------- */

function RulesTab({ id }: { id: BranchId }) {
  const pages = [
    { page: 'follow-up', title: 'Follow up' },
    { page: 'attendance', title: 'Attendance and absentees' },
  ] as const;
  return (
    <>
      {pages.map(({ page, title }) => (
        <SCard key={page} title={title} action={<Link to={`/settings/${page}?scope=${id}`} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Open page</Link>}>
          <div className="gf-list">
            {SETTINGS.filter((d) => d.page === page && d.scopes.includes('branch')).slice(0, 6).map((d) => (
              <SettingRow key={`${d.key}-${id}`} def={d} scope={id} />
            ))}
          </div>
        </SCard>
      ))}
    </>
  );
}

/* ---------------- finance ---------------- */

function FinanceTab({ b, canEdit }: { b: BranchView; canEdit: boolean }) {
  const { store, actor } = useSettings();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<BranchAccountRef | null>(null);
  const [reason, setReason] = useState('');
  const defs = SETTINGS.filter((d) => d.page === 'finance' && d.scopes.includes('branch') && ['finance.methods', 'finance.reportDeadline', 'finance.branchLimit', 'finance.remittancePct'].includes(d.key));
  return (
    <>
      <SCard title="Accounts" action={canEdit && <button type="button" onClick={() => setAdding(true)} className={btnGhost}><Plus className="h-4 w-4" />Add account</button>}>
        {b.accounts.length === 0 ? (
          <p className="text-[13.5px] text-[#5C636B]">No bank or MoMo account yet. Event fees and giving cannot show a payment number for this branch.</p>
        ) : (
          <ul className="gf-list divide-y divide-[#D8DDE5]">
            {b.accounts.map((a) => (
              <li key={a.last4} className="flex items-center justify-between gap-3 py-3 text-[13.5px]">
                <span>
                  <span className="block font-semibold text-[#1B2A4E]">{a.provider} · {a.name}</span>
                  <span className="text-[12px] text-[#5C636B]">{a.kind}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[#5C636B]">•••• {a.last4}</span>
                  {canEdit && (
                    <button type="button" onClick={() => setRemoving(a)} aria-label={`Remove ${a.provider} account ending ${a.last4}`} className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#A42E27] hover:bg-[#FFF5F4]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-[12px] text-[#8A919A]">Only the last 4 digits are kept here. Full numbers stay with the bank.</p>
      </SCard>
      <SCard title="Rules for this branch">
        <div className="gf-list">{defs.map((d) => <SettingRow key={`${d.key}-${b.id}`} def={d} scope={b.id} />)}</div>
      </SCard>
      {adding && <AddAccountModal id={b.id} onClose={() => setAdding(false)} />}
      {removing && (
        <Modal
          open
          onClose={() => setRemoving(null)}
          title={`Remove ${removing.provider} •••• ${removing.last4}?`}
          description="Past receipts keep showing this account."
          size="sm"
          eyebrow="Accounts"
          footer={
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setRemoving(null)} className={btnGhost}>Cancel</button>
              <button type="button" disabled={!reason.trim()} onClick={() => { store.removeAccount(b.id, removing.last4, reason, actor); setRemoving(null); setReason(''); }} className={btnDark}>Remove</button>
            </div>
          }
        >
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Reason (required)</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="mt-2 w-full rounded-[12px] border border-[#D3D8E0] p-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
          </label>
        </Modal>
      )}
    </>
  );
}

function AddAccountModal({ id, onClose }: { id: BranchId; onClose: () => void }) {
  const { store, actor } = useSettings();
  const [acc, setAcc] = useState<BranchAccountRef>({ kind: 'MoMo', provider: 'MTN MoMo', name: '', last4: '' });
  const [error, setError] = useState('');
  const save = () => {
    try {
      store.addAccount(id, acc, actor);
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
    }
  };
  return (
    <Modal open onClose={onClose} title={`Add an account for ${scopeName(id)}`} size="md" eyebrow="Accounts" footer={<div className="flex justify-end gap-3"><button type="button" onClick={onClose} className={btnGhost}>Cancel</button><button type="button" onClick={save} className={btnPrimary}>Add account</button></div>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Kind</span>
          <select value={acc.kind} onChange={(e) => setAcc({ ...acc, kind: e.target.value as BranchAccountRef['kind'], provider: e.target.value === 'Bank' ? 'GCB Bank' : 'MTN MoMo' })} className={`${controlBase} mt-2 w-full`}>
            <option>MoMo</option>
            <option>Bank</option>
          </select>
        </label>
        <label className="block">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Provider</span>
          <select value={acc.provider} onChange={(e) => setAcc({ ...acc, provider: e.target.value })} className={`${controlBase} mt-2 w-full`}>
            {(acc.kind === 'Bank' ? ['GCB Bank', 'Absa Bank', 'Ecobank', 'Stanbic Bank', 'Fidelity Bank'] : ['MTN MoMo', 'Telecel Cash', 'AirtelTigo Money']).map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Account name</span>
          <input value={acc.name} onChange={(e) => setAcc({ ...acc, name: e.target.value })} className={`${controlBase} mt-2 w-full`} />
        </label>
        <label className="block">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Last 4 digits</span>
          <input value={acc.last4} inputMode="numeric" maxLength={4} onChange={(e) => setAcc({ ...acc, last4: e.target.value.replace(/\D/g, '') })} className={`${controlBase} mt-2 w-full font-mono`} />
        </label>
      </div>
      {error && <p className="mt-3 text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
    </Modal>
  );
}

/* ---------------- history ---------------- */

function HistoryTab({ id }: { id: BranchId }) {
  const { state } = useSettings();
  const mine = state.audit.filter((a) => a.scope === id);
  return (
    <SCard title={`Changes for ${scopeName(id)} (${mine.length})`}>
      {mine.length === 0 ? (
        <p className="text-[13.5px] text-[#5C636B]">No changes recorded for {scopeName(id)}.</p>
      ) : (
        <ul className="gf-list divide-y divide-[#D8DDE5]">
          {mine.map((a) => (
            <li key={a.id} className="py-3 text-[13.5px]">
              <span className="font-semibold text-[#1B2A4E]">{a.what}</span>: {a.from} → <strong className="text-[#1B2A4E]">{a.to}</strong>
              <span className="block text-[12px] text-[#5C636B]">{a.by} · {fmtDate(a.at)}{a.reason ? ` · ${a.reason}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </SCard>
  );
}

/* ---------------- preview as ---------------- */

const PREVIEW_ROLES: { id: UserRoleId; label: string }[] = [
  { id: 'pastor', label: 'Resident Pastor' },
  { id: 'admin', label: 'Church Secretary' },
  { id: 'treasurer', label: 'Branch Treasurer' },
  { id: 'leader', label: 'Homecell leader' },
  { id: 'member', label: 'Member' },
];

function PreviewAsModal({ id, onClose }: { id: BranchId; onClose: () => void }) {
  const { state, store } = useSettings();
  const [roleId, setRoleId] = useState<UserRoleId>('pastor');
  const [withDrafts, setWithDrafts] = useState(state.drafts.some((d) => d.scope === id || d.scope === 'church'));
  const snap = withDrafts ? store.preview(state.drafts.map((d) => d.id)).after : state;
  const hidden = hiddenNavIds(snap, id);
  const items = getNavItemsForRole(roleId);
  // Name the feature that was switched off, not every sub feature that went with it.
  const off = FEATURES.filter((f) => f.navIds?.some((n) => hidden.has(n) && items.some((i) => i.id === n)) && (!f.parent || isFeatureOn(snap, f.parent, id)));

  return (
    <Modal open onClose={onClose} title={`Preview ${scopeName(id)}`} description="The menu a person in this branch sees with these settings." size="md" eyebrow="Preview as">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">As</span>
            <select value={roleId} onChange={(e) => setRoleId(e.target.value as UserRoleId)} className={`${controlBase} mt-2 w-56`}>
              {PREVIEW_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
          <label className="inline-flex h-11 items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
            <input type="checkbox" checked={withDrafts} onChange={(e) => setWithDrafts(e.target.checked)} className="h-4 w-4 accent-[#1B2A4E]" />
            Include my drafts
          </label>
        </div>
        <div className="rounded-[20px] bg-[#1B2A4E] p-4 text-white">
          <p className="px-2 pb-2 text-[12px] font-bold text-white/60">Menu</p>
          <ul className="space-y-1">
            {items.map((i) => {
              const gone = hidden.has(i.id);
              return (
                <li key={i.id} className={`flex items-center justify-between rounded-[12px] px-3 py-2 text-[13.5px] font-semibold ${gone ? 'text-white/40' : ''}`}>
                  <span className={`flex items-center gap-2.5 ${gone ? 'line-through' : ''}`}><SettingsIcon name={ALL_NAV_ITEMS.find((n) => n.id === i.id)?.icon ?? 'LayoutGrid'} className="h-4 w-4" />{i.label}</span>
                  {gone && <span className="text-[11px] font-bold">Hidden</span>}
                </li>
              );
            })}
          </ul>
        </div>
        {off.length > 0 && <p className="text-[12.5px] text-[#5C636B]">Hidden because the feature is off here: {off.map((f) => f.name).join(', ')}.</p>}
      </div>
    </Modal>
  );
}

/** A new branch goes live only once it has a Resident Pastor, an Admin and approval chains that can run (flow F1). */
function GoLivePanel({ id, canEdit, onTab }: { id: BranchId; canEdit: boolean; onTab: (t: TabId) => void }) {
  const { state, store, actor } = useSettings();
  const checks = goLiveChecks(state, id);
  const ready = checks.every((c) => c.ok);
  const [error, setError] = useState('');
  const goLive = () => {
    setError('');
    try {
      store.goLive(id, actor);
    } catch (e) {
      if (e instanceof ValidationError) setError(e.problems.join(' '));
      else throw e;
    }
  };
  return (
    <div className="mt-5 rounded-[14px] border border-[#C9D3E6] bg-[#F4F6FA] p-4" data-go-live>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[#1B2A4E]">This branch is still being set up</p>
          <p className="text-[12.5px] text-[#5C636B]">Members and records can be added once it goes live. You can leave and come back.</p>
        </div>
        {canEdit && (
          <button type="button" onClick={goLive} disabled={!ready} className={btnPrimary}>
            <Rocket className="h-4 w-4" />
            Go live
          </button>
        )}
      </div>
      <ul className="mt-3 grid gap-2 text-[12.5px] font-semibold sm:grid-cols-3">
        {checks.map((c) => (
          <li key={c.label}>
            <button type="button" onClick={() => onTab(c.tab as TabId)} className={`flex min-h-10 w-full items-start gap-2 rounded-[12px] border px-3 py-2 text-left ${c.ok ? 'border-[#CFE3B0] bg-[#F6FAEE] text-[#246E4C]' : 'border-[#F0D3A8] bg-[#FFF8EC] text-[#945B12] hover:underline'}`}>
              {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <CircleDashed className="mt-0.5 h-4 w-4 shrink-0" />}
              <span className="min-w-0">
                {c.label}
                {c.detail && <span className="block font-medium text-[#5C636B]">{c.detail}</span>}
              </span>
              <span className="sr-only">{c.ok ? ' done' : ' to do'}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#A42E27]">{error}</p>}
    </div>
  );
}
