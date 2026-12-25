import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, CircleCheck, KeyRound, LogOut, Search, ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react';
import { Modal } from '../../components/ui';
import { GrantModal } from '../../components/settings/GrantModal';
import { btnDark, btnGhost, btnPrimary, controlBase, SCard } from '../../components/settings/settingsUi';
import { usePeople } from '../../context/PeopleContext';
import { useSettings } from '../../context/SettingsContext';
import {
  accessOf,
  assignmentBranches,
  assignmentWhere,
  assignProblems,
  canReviewAccess,
  DEMO_TODAY,
  dutyConflicts,
  isLive,
  managesAll,
  plainSummary,
  quarterOf,
  reviewRows,
  roleOf,
  SCOPE_LABELS,
  SENSITIVE_LABELS,
} from '../../settings/access';
import { BRANCH_REGISTRY, isBranchId, scopeName } from '../../settings/branches';
import { needsTwoFactor } from '../../settings/issues';
import { reachableScopes } from '../../settings/resolver';
import { ValidationError } from '../../settings/store';
import { BranchId, DemoUser, RoleAssignment, ScopeKind } from '../../settings/types';
import { SettingsPageHeader } from './SettingsLayout';

const TABS = [
  { id: 'users', label: 'Users' },
  { id: 'review', label: 'Access review' },
  { id: 'sensitive', label: 'Sensitive access' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const fmt = (d: string) => (d ? new Date(d.length === 10 ? `${d}T12:00:00Z` : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never');
const label = 'text-[13px] font-bold text-[#1B2A4E]';

export default function UsersPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'users') as Tab;
  const setTab = (t: Tab) => setParams((p) => { p.set('tab', t); return p; }, { replace: true });

  return (
    <>
      <SettingsPageHeader title="Users" intro="Who can sign in, with which roles and where. Every change is logged." />
      <div role="tablist" aria-label="Users" className="gf-no-scrollbar flex w-full gap-1 overflow-x-auto rounded-2xl border border-[#D3D8E0] bg-white p-1.5">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`h-10 min-w-max flex-1 rounded-[12px] px-4 text-[13px] font-semibold transition-colors ${tab === t.id ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E] hover:bg-[#EEF1F6]'}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'users' && <UsersList />}
        {tab === 'review' && <AccessReview />}
        {tab === 'sensitive' && <SensitiveList />}
      </div>
    </>
  );
}

/* ---------------- list ---------------- */

function StatusBadge({ status }: { status: DemoUser['status'] }) {
  const style = status === 'Active' ? 'bg-[#E8F5EE] text-[#246E4C]' : status === 'Invited' ? 'bg-[#E8ECF5] text-[#2B4373]' : 'bg-[#FFF1F0] text-[#A42E27]';
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${style}`}>{status}</span>;
}

function TwoFactor({ u }: { u: DemoUser }) {
  const { state } = useSettings();
  if (u.twoFactor) return <span className="inline-flex items-center gap-1 font-semibold text-[#246E4C]"><ShieldCheck className="h-4 w-4" />On</span>;
  if (needsTwoFactor(u, state)) return <span className="inline-flex items-center gap-1 font-semibold text-[#A42E27]"><ShieldAlert className="h-4 w-4" />Off, required</span>;
  return <span className="text-[#5C636B]">Off</span>;
}

function RoleChips({ u }: { u: DemoUser }) {
  const { state } = useSettings();
  const live = u.assignments.filter((a) => isLive(a) || a.start > DEMO_TODAY);
  if (!live.length) return <span className="text-[#8A919A]">No current role</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {live.map((a, i) => (
        <span key={i} className="rounded-full bg-[#F2F4F8] px-2 py-0.5 text-[11.5px] font-semibold text-[#363F48]">
          {roleOf(state, a.roleId)?.name} · {assignmentWhere(a)}{a.end ? ` · to ${fmt(a.end)}` : ''}
        </span>
      ))}
    </span>
  );
}

function UsersList() {
  const { state, user } = useSettings();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [branch, setBranch] = useState<'all' | BranchId>('all');
  const [status, setStatus] = useState<'all' | DemoUser['status']>('all');
  const [inviting, setInviting] = useState(false);
  const onlyNo2fa = params.get('filter') === 'no-2fa';
  const managing = params.get('user');
  const users = accessOf(state).users.filter(
    (u) =>
      (!onlyNo2fa || (u.status === 'Active' && needsTwoFactor(u, state) && !u.twoFactor)) &&
      (!q || `${u.name} ${u.title}`.toLowerCase().includes(q.toLowerCase())) &&
      (branch === 'all' || u.assignments.some((a) => isLive(a) && (a.scope === 'all' || assignmentBranches(a).includes(branch)))) &&
      (status === 'all' || u.status === status),
  );
  const open = (id: string | null) => setParams((p) => { if (id) p.set('user', id); else p.delete('user'); return p; }, { replace: true });
  const canInvite = user.assignments.some((a) => isLive(a) && (roleOf(state, a.roleId)?.permissions.settings ?? []).includes('edit'));

  return (
    <SCard
      title={onlyNo2fa ? `Users without required two factor (${users.length})` : `Users (${users.length})`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {onlyNo2fa && <Link to="/settings/users" className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Show everyone</Link>}
          <button type="button" onClick={() => setInviting(true)} disabled={!canInvite} className={btnPrimary}><UserPlus className="h-4 w-4" />Invite a user</button>
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search users</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or title" className={`${controlBase} w-full pl-9`} />
        </label>
        <label>
          <span className="sr-only">Branch</span>
          <select value={branch} onChange={(e) => setBranch(e.target.value as 'all' | BranchId)} className={controlBase}>
            <option value="all">All branches</option>
            {BRANCH_REGISTRY.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={controlBase}>
            <option value="all">Any status</option>
            <option value="Active">Active</option>
            <option value="Invited">Invited</option>
            <option value="Suspended">Suspended</option>
          </select>
        </label>
      </div>

      <div className="relative hidden overflow-x-auto md:block">
        <table className="gf-table w-full min-w-[760px] text-left text-[13px]">
          <thead className="text-[11.5px] font-bold text-[#8A919A]">
            <tr>
              <th scope="col" className="py-2 pr-3">Name</th>
              <th scope="col" className="py-2 pr-3">Roles by branch</th>
              <th scope="col" className="py-2 pr-3">Status</th>
              <th scope="col" className="py-2 pr-3">Two factor</th>
              <th scope="col" className="py-2 pr-3">Last active</th>
              <th scope="col" className="py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8DDE5]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 pr-3"><span className="font-semibold text-[#1B2A4E]">{u.name}</span><span className="block text-[12px] text-[#5C636B]">{u.title}</span></td>
                <td className="py-3 pr-3"><RoleChips u={u} /></td>
                <td className="py-3 pr-3"><StatusBadge status={u.status} /></td>
                <td className="py-3 pr-3 whitespace-nowrap"><TwoFactor u={u} /></td>
                <td className="py-3 pr-3 whitespace-nowrap text-[#5C636B]">{fmt(u.lastActive)}</td>
                <td className="py-3 text-right"><button type="button" onClick={() => open(u.id)} className="font-bold whitespace-nowrap text-[#2B4373] hover:underline">Manage<span className="sr-only"> {u.name}</span></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {users.map((u) => (
          <li key={u.id} className="rounded-[14px] border border-[#D8DDE5] p-4 text-[13px]">
            <div className="flex items-start justify-between gap-2">
              <span><span className="font-semibold text-[#1B2A4E]">{u.name}</span><span className="block text-[12px] text-[#5C636B]">{u.title}</span></span>
              <StatusBadge status={u.status} />
            </div>
            <div className="mt-2"><RoleChips u={u} /></div>
            <div className="mt-2 flex items-center justify-between"><TwoFactor u={u} /><button type="button" onClick={() => open(u.id)} className="font-bold text-[#2B4373]">Manage<span className="sr-only"> {u.name}</span></button></div>
          </li>
        ))}
      </ul>
      {!users.length && <p className="py-6 text-center text-[13px] text-[#5C636B]">Nobody matches these filters.</p>}

      {inviting && <InviteWizard onClose={() => setInviting(false)} onDone={(id) => { setInviting(false); open(id); }} />}
      {managing && accessOf(state).users.some((u) => u.id === managing) && <ManageUser id={managing} onClose={() => open(null)} />}
    </SCard>
  );
}

/* ---------------- assignment form (invite and add role) ---------------- */

function AssignmentFields({ value, onChange }: { value: RoleAssignment; onChange: (a: RoleAssignment) => void }) {
  const { state } = useSettings();
  const roles = accessOf(state).roles.filter((r) => r.level !== 'Member' || value.roleId === r.id);
  const set = (patch: Partial<RoleAssignment>) => onChange({ ...value, ...patch });
  const needsBranch = value.scope !== 'all' && value.scope !== 'selected';
  return (
    <div className="space-y-4">
      <label className="block"><span className={label}>Role</span>
        <select value={value.roleId} onChange={(e) => { const r = roleOf(state, e.target.value); set({ roleId: e.target.value, scope: r?.defaultScope ?? 'own-branch' }); }} className={`${controlBase} mt-2 w-full`}>
          <option value="">Choose a role</option>
          {['Church', 'Branch', 'Ministry', 'Member'].map((l) => (
            <optgroup key={l} label={l}>{roles.filter((r) => r.level === l && !r.custom).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>
          ))}
          {roles.some((r) => r.custom) && <optgroup label="Custom">{roles.filter((r) => r.custom).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className={label}>Scope</span>
          <select value={value.scope} onChange={(e) => set({ scope: e.target.value as ScopeKind })} className={`${controlBase} mt-2 w-full`}>
            {(Object.keys(SCOPE_LABELS) as ScopeKind[]).map((s) => <option key={s} value={s}>{SCOPE_LABELS[s]}</option>)}
          </select>
        </label>
        {needsBranch && (
          <label className="block"><span className={label}>Branch</span>
            <select value={value.branchId ?? ''} onChange={(e) => set({ branchId: e.target.value as BranchId })} className={`${controlBase} mt-2 w-full`}>
              <option value="">Choose a branch</option>
              {BRANCH_REGISTRY.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {value.scope === 'selected' && (
        <fieldset>
          <legend className={label}>Branches</legend>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {BRANCH_REGISTRY.map((b) => (
              <label key={b.id} className="inline-flex items-center gap-2 text-[13px] text-[#363F48]">
                <input type="checkbox" checked={(value.branches ?? []).includes(b.id)} onChange={() => set({ branches: (value.branches ?? []).includes(b.id) ? (value.branches ?? []).filter((x) => x !== b.id) : [...(value.branches ?? []), b.id] })} className="h-4 w-4 accent-[#1B2A4E]" />
                {b.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className={label}>Starts</span>
          <input type="date" value={value.start} onChange={(e) => set({ start: e.target.value })} className={`${controlBase} mt-2 w-full`} />
        </label>
        <label className="block"><span className={label}>Ends (optional)</span>
          <input type="date" value={value.end ?? ''} min={value.start} onChange={(e) => set({ end: e.target.value || undefined })} className={`${controlBase} mt-2 w-full`} />
        </label>
      </div>
    </div>
  );
}

const blankAssignment = (branchId?: BranchId): RoleAssignment => ({ roleId: '', scope: 'own-branch', branchId, start: DEMO_TODAY });

function Problems({ list }: { list: string[] }) {
  if (!list.length) return null;
  return (
    <ul className="space-y-1 rounded-[12px] border border-[#F3C9C5] bg-[#FFF5F4] p-3 text-[13px] font-semibold text-[#A42E27]" role="alert">
      {list.map((p) => <li key={p}>{p}</li>)}
    </ul>
  );
}

/* ---------------- invite wizard ---------------- */

const STEPS = ['Person', 'Role and scope', 'Review access', 'Send invite'];

function InviteWizard({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const { state, store, actor, user } = useSettings();
  const { people } = usePeople();
  const [step, setStep] = useState(0);
  const [q, setQ] = useState('');
  const [personId, setPersonId] = useState('');
  const [contact, setContact] = useState('');
  const [a, setA] = useState<RoleAssignment>(blankAssignment());
  const [error, setError] = useState('');
  // Match by person record, or by name for users created before records were linked.
  const bare = (n: string) => n.replace(/^(Rev\.|Mr\.|Mrs\.|Ms\.|Bro\.|Sis\.|Dr\.)\s*/, '').trim().toLowerCase();
  const users = accessOf(state).users;
  const signedIn = new Set(people.filter((p) => users.some((u) => u.personId === p.id || bare(u.name) === bare(p.fullName))).map((p) => p.id));
  const person = people.find((p) => p.id === personId);
  const matches = people.filter((p) => !q || p.fullName.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  const role = roleOf(state, a.roleId);
  const problems = a.roleId ? assignProblems(state, user, null, a.roleId, a) : [];
  const preview: DemoUser | null = person ? { id: 'preview', name: person.fullName, initials: person.initials, title: '', assignments: [a], twoFactor: false, status: 'Active', lastActive: '' } : null;

  const next = () => {
    setError('');
    if (step === 0 && !person) return setError('Choose a person record.');
    if (step === 1) {
      if (!a.roleId) return setError('Choose a role.');
      if (a.scope !== 'all' && a.scope !== 'selected' && !a.branchId) return setError('Choose the branch.');
      if (problems.length) return;
    }
    if (step === 3) {
      try {
        const u = store.inviteUser({ name: person!.fullName, title: `${role?.name}${a.branchId && a.scope !== 'all' ? ` · ${scopeName(a.branchId)}` : ''}`, personId: person!.id, contact, assignment: a }, actor);
        onDone(u.id);
      } catch (e) {
        setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not send the invite.');
      }
      return;
    }
    setStep(step + 1);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Invite a user"
      description="Start from an existing person record so their sign in and their member record stay one."
      size="lg"
      eyebrow="Users"
      footer={
        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" onClick={() => (step ? setStep(step - 1) : onClose())} className={btnGhost}>{step ? 'Back' : 'Cancel'}</button>
          <button type="button" onClick={next} disabled={(step === 1 && problems.length > 0) || (step === 3 && !contact.trim())} className={step === 3 ? btnPrimary : btnDark}>{step === 3 ? 'Send invite' : 'Next'}</button>
        </div>
      }
    >
      <ol className="mb-5 flex flex-wrap gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ${i === step ? 'bg-[#1B2A4E] text-white' : i < step ? 'bg-[#F1F8E0] text-[#1B2A4E]' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>
            {i < step ? <Check className="h-3.5 w-3.5" /> : <span>{i + 1}</span>}{s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="space-y-3">
          <label className="block"><span className={label}>Find the person</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name" className={`${controlBase} mt-2 w-full`} />
          </label>
          <ul className="divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]" role="radiogroup" aria-label="People">
            {matches.map((p) => {
              const taken = signedIn.has(p.id);
              return (
                <li key={p.id}>
                  <button type="button" role="radio" aria-checked={personId === p.id} disabled={taken} onClick={() => { setPersonId(p.id); setContact(p.email || p.phone || ''); }} className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-[13px] disabled:cursor-not-allowed disabled:opacity-60 ${personId === p.id ? 'bg-[#F1F8E0]' : 'hover:bg-[#F4F6FA]'}`}>
                    <span><span className="font-semibold text-[#1B2A4E]">{p.fullName}</span><span className="block text-[12px] text-[#5C636B]">{p.branchName} · {p.membershipStatus}{p.membershipNo ? ` · ${p.membershipNo}` : ''}</span></span>
                    {taken ? <span className="text-[12px] font-semibold text-[#5C636B]">Already signs in</span> : personId === p.id ? <CircleCheck className="h-5 w-5 text-[#246E4C]" /> : null}
                  </button>
                </li>
              );
            })}
            {!matches.length && <li className="px-3 py-4 text-[13px] text-[#5C636B]">No person record matches. Add them in People first.</li>}
          </ul>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <AssignmentFields value={a} onChange={setA} />
          <Problems list={problems} />
        </div>
      )}

      {step === 2 && role && preview && (
        <div className="space-y-4 text-[13px]">
          <p className="rounded-[14px] bg-[#F4F6FA] p-4 text-[14px] font-semibold text-[#1B2A4E]">{person!.fullName}: {plainSummary({ ...role, defaultScope: a.scope })}</p>
          <p className="text-[#363F48]"><strong className="text-[#1B2A4E]">{role.name}</strong> · {assignmentWhere(a)} · from {fmt(a.start)}{a.end ? ` to ${fmt(a.end)}` : ''}</p>
          {needsTwoFactor(preview, state) && <p className="flex items-center gap-2 font-semibold text-[#945B12]"><ShieldAlert className="h-4 w-4" />Two factor will be required at first sign in.</p>}
          <p className="text-[#5C636B]">Sensitive information is not included. Grant it separately, to this person by name, if they need it.</p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <label className="block"><span className={label}>Send the invite to</span>
            <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email or phone number" className={`${controlBase} mt-2 w-full`} />
          </label>
          <p className="text-[13px] text-[#5C636B]">{person?.fullName} gets a link to set a password{role && needsTwoFactor(preview!, state) ? ' and two factor' : ''}. They show as Invited until they sign in.</p>
        </div>
      )}
      {error && <p className="mt-3 text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
    </Modal>
  );
}

/* ---------------- manage one user ---------------- */

function ManageUser({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, store, actor, user: me } = useSettings();
  const u = accessOf(state).users.find((x) => x.id === id)!;
  const [ending, setEnding] = useState<number | null>(null);
  const [endDate, setEndDate] = useState(DEMO_TODAY);
  const [reason, setReason] = useState('');
  const [adding, setAdding] = useState(false);
  const [a, setA] = useState<RoleAssignment>(blankAssignment());
  const [statusReason, setStatusReason] = useState<string | null>(null);
  const [granting, setGranting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const self = me.id === u.id;
  const conflicts = dutyConflicts(state, u);
  const grants = accessOf(state).grants.filter((g) => g.userId === u.id && isLive(g));
  const addProblems = a.roleId ? assignProblems(state, me, u, a.roleId, a) : [];

  const run = (f: () => void, done?: string) => {
    setError('');
    try {
      f();
      if (done) setNotice(done);
      return true;
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
      return false;
    }
  };

  return (
    <Modal open onClose={onClose} title={u.name} description={`${u.title}${u.contact ? ` · ${u.contact}` : ''}`} size="lg" eyebrow="Manage user">
      <div className="space-y-5 text-[13px]">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={u.status} />
          <TwoFactor u={u} />
          <span className="text-[#5C636B]">Last active {fmt(u.lastActive)}</span>
          <Link to={`/settings/roles?why=${u.id}`} className="ml-auto font-bold text-[#2B4373] hover:underline">Why can this person see this?</Link>
        </div>
        {self && <p className="flex items-center gap-2 rounded-[12px] bg-[#F4F6FA] p-3 font-semibold text-[#363F48]"><AlertTriangle className="h-4 w-4 text-[#945B12]" />This is you. Nobody can change their own roles or status.</p>}
        {conflicts.map((c) => <p key={c} className="flex items-start gap-2 rounded-[12px] border border-[#F2D7A6] bg-[#FFF8EC] p-3 font-semibold text-[#945B12]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{c}</p>)}

        <section>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[#1B2A4E]">Roles</h3>
            {!self && <button type="button" onClick={() => { setAdding(!adding); setA(blankAssignment()); }} className="font-bold text-[#2B4373] hover:underline">{adding ? 'Cancel' : 'Add a role'}</button>}
          </div>
          <ul className="mt-2 divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]">
            {u.assignments.map((x, i) => {
              const live = isLive(x);
              return (
                <li key={i} className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span><span className="font-semibold text-[#1B2A4E]">{roleOf(state, x.roleId)?.name}</span> · {assignmentWhere(x)}<span className="block text-[12px] text-[#5C636B]">From {fmt(x.start)}{x.end ? ` to ${fmt(x.end)}` : ''}{live ? '' : x.start > DEMO_TODAY ? ' · starts later' : ' · ended'}</span></span>
                    {live && !self && <button type="button" onClick={() => { setEnding(i); setEndDate(DEMO_TODAY); setReason(''); }} className="font-bold text-[#2B4373] hover:underline">End role<span className="sr-only"> {roleOf(state, x.roleId)?.name}</span></button>}
                  </div>
                  {ending === i && (
                    <div className="mt-3 flex flex-wrap items-end gap-3">
                      <label className="block"><span className={label}>End on</span><input type="date" value={endDate} min={DEMO_TODAY} onChange={(e) => setEndDate(e.target.value)} className={`${controlBase} mt-2`} /></label>
                      <label className="block min-w-[200px] flex-1"><span className={label}>Reason</span><input value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlBase} mt-2 w-full`} /></label>
                      <button type="button" onClick={() => setEnding(null)} className={btnGhost}>Cancel</button>
                      <button type="button" disabled={!reason.trim()} onClick={() => run(() => store.endAssignment(u.id, i, endDate, reason, actor), endDate === DEMO_TODAY ? 'Role ended.' : `Role ends on ${fmt(endDate)}.`) && setEnding(null)} className={btnDark}>End role</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {adding && (
            <div className="mt-3 space-y-4 rounded-[12px] border border-[#D3D8E0] p-4">
              <AssignmentFields value={a} onChange={setA} />
              <Problems list={addProblems} />
              {a.roleId && !addProblems.length && <p className="rounded-[12px] bg-[#F4F6FA] p-3 text-[#363F48]">{plainSummary({ ...roleOf(state, a.roleId)!, defaultScope: a.scope })} Normal permissions add to their other roles. Sensitive access does not.</p>}
              <div className="flex justify-end"><button type="button" disabled={!a.roleId || addProblems.length > 0} onClick={() => run(() => store.addAssignment(u.id, a, actor), 'Role added.') && setAdding(false)} className={btnDark}>Add role</button></div>
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[#1B2A4E]">Sensitive access</h3>
            {!self && <button type="button" onClick={() => setGranting(true)} className="font-bold text-[#2B4373] hover:underline">Grant access</button>}
          </div>
          {grants.length ? (
            <ul className="mt-2 space-y-1">{grants.map((g) => <li key={g.id} className="text-[#363F48]"><KeyRound className="mr-1.5 inline h-3.5 w-3.5 text-[#5C636B]" />{SENSITIVE_LABELS[g.resource]} · {g.scope === 'all' ? 'Every branch' : scopeName(g.scope)} · approved by {g.approvedBy}{g.end ? ` · until ${fmt(g.end)}` : ''}</li>)}</ul>
          ) : (
            <p className="mt-2 text-[#5C636B]">None.</p>
          )}
        </section>

        {!self && (
          <section className="border-t border-[#D8DDE5] pt-4">
            <h3 className="text-[14px] font-bold text-[#1B2A4E]">Account</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => setStatusReason('')} className={btnGhost}>{u.status === 'Suspended' ? 'Reactivate' : 'Suspend'}</button>
              <button type="button" onClick={() => run(() => store.signOutEverywhere(u.id, actor), `${u.name} is signed out on every device.`)} className={btnGhost}><LogOut className="h-4 w-4" />Sign out everywhere</button>
              <button type="button" onClick={() => run(() => store.resetAccess(u.id, actor), `A new sign in link was sent. ${u.name} must set up two factor again.`)} className={btnGhost}>Reset access</button>
            </div>
            {statusReason !== null && (
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <label className="block min-w-[220px] flex-1"><span className={label}>Reason</span><input value={statusReason} onChange={(e) => setStatusReason(e.target.value)} className={`${controlBase} mt-2 w-full`} /></label>
                <button type="button" onClick={() => setStatusReason(null)} className={btnGhost}>Cancel</button>
                <button type="button" disabled={!statusReason.trim()} onClick={() => run(() => store.setUserStatus(u.id, u.status === 'Suspended' ? 'Active' : 'Suspended', statusReason, actor), u.status === 'Suspended' ? 'Reactivated.' : 'Suspended. They cannot sign in.') && setStatusReason(null)} className={btnDark}>{u.status === 'Suspended' ? 'Reactivate' : 'Suspend'}</button>
              </div>
            )}
          </section>
        )}
        {notice && <p className="font-semibold text-[#246E4C]" role="status">{notice}</p>}
        {error && <p className="font-semibold text-[#A42E27]" role="alert">{error}</p>}
      </div>
      {granting && <GrantModal initialUser={u.id} onClose={() => setGranting(false)} />}
    </Modal>
  );
}

/* ---------------- quarterly access review ---------------- */

function AccessReview() {
  const { state, store, actor, user } = useSettings();
  const quarter = quarterOf();
  // Each branch lead reviews their own branch; HQ can review any.
  const reachable = reachableScopes(user, BRANCH_REGISTRY.map((b) => b.id)).filter((s): s is BranchId => isBranchId(s) && canReviewAccess(state, user, s));
  const [branch, setBranch] = useState<BranchId | ''>(reachable[0] ?? '');
  const [removing, setRemoving] = useState<DemoUser | null>(null);
  const [error, setError] = useState('');
  const rows = useMemo(() => (branch ? reviewRows(state, branch, quarter) : []), [state, branch, quarter]);
  const done = rows.filter((r) => r.review).length;

  if (!branch) return <SCard><p className="text-[13.5px] text-[#5C636B]">You do not review access for any branch.</p></SCard>;

  const decide = (u: DemoUser, d: 'kept' | 'removed') => {
    setError('');
    try {
      store.reviewAccess(u.id, branch, d, actor, quarter);
      setRemoving(null);
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
    }
  };

  return (
    <SCard title={`Access review ${quarter.replace('-', ' ')}`} action={<span className="text-[12.5px] font-semibold text-[#5C636B]">Every quarter, each branch lead confirms or removes each person's access.</span>}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="block"><span className={label}>Branch</span>
          <select value={branch} onChange={(e) => setBranch(e.target.value as BranchId)} className={`${controlBase} mt-2 w-56`}>
            {reachable.map((b) => <option key={b} value={b}>{scopeName(b)}</option>)}
          </select>
        </label>
        <div className="min-w-[200px] flex-1">
          <p className="text-[12.5px] font-semibold text-[#363F48]">{done} of {rows.length} reviewed</p>
          <div className="mt-1.5 h-2 rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={rows.length} aria-label="Reviewed"><div className="h-2 rounded-full bg-[#A6CE39]" style={{ width: `${rows.length ? (done / rows.length) * 100 : 0}%` }} /></div>
        </div>
      </div>
      <p className="mt-3 text-[12.5px] text-[#5C636B]">Church wide roles are reviewed by HQ, not the branch.</p>
      <ul className="mt-4 divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]">
        {rows.map(({ user: u, roles, review }) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 text-[13px]">
            <span className="min-w-0">
              <span className="font-semibold text-[#1B2A4E]">{u.name}</span>
              <span className="block text-[12px] text-[#5C636B]">{roles.map((a) => roleOf(state, a.roleId)?.name).join(', ')} · last active {fmt(u.lastActive)}{u.status !== 'Active' ? ` · ${u.status}` : ''}</span>
            </span>
            {review ? (
              <span className={`inline-flex items-center gap-1.5 font-semibold ${review.decision === 'kept' ? 'text-[#246E4C]' : 'text-[#A42E27]'}`}><CircleCheck className="h-4 w-4" />{review.decision === 'kept' ? 'Kept' : 'Removed'} by {review.by}</span>
            ) : u.id === user.id ? (
              <span className="text-[12.5px] text-[#5C636B]">Someone else reviews you</span>
            ) : (
              <span className="flex gap-2">
                <button type="button" onClick={() => decide(u, 'kept')} className="inline-flex h-9 items-center rounded-[10px] border border-[#D3D8E0] px-3 font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]">Keep<span className="sr-only"> {u.name}</span></button>
                <button type="button" onClick={() => setRemoving(u)} className="inline-flex h-9 items-center rounded-[10px] border border-[#F3C9C5] px-3 font-bold text-[#A42E27] hover:bg-[#FFF5F4]">Remove<span className="sr-only"> {u.name}</span></button>
              </span>
            )}
          </li>
        ))}
        {!rows.length && <li className="px-3 py-4 text-[13px] text-[#5C636B]">Nobody has branch access here.</li>}
      </ul>
      {error && <p className="mt-3 text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
      {removing && (
        <Modal
          open
          onClose={() => setRemoving(null)}
          title={`Remove ${removing.name}'s access in ${scopeName(branch)}?`}
          description="Their roles in this branch end today. Their person record and history stay."
          size="sm"
          eyebrow="Access review"
          footer={<div className="flex justify-end gap-3"><button type="button" onClick={() => setRemoving(null)} className={btnGhost}>Cancel</button><button type="button" onClick={() => decide(removing, 'removed')} className={btnDark}>Remove access</button></div>}
        >
          <p className="text-[13px] text-[#363F48]">{reviewRows(state, branch, quarter).find((r) => r.user.id === removing.id)?.roles.map((a) => roleOf(state, a.roleId)?.name).join(', ')}</p>
        </Modal>
      )}
    </SCard>
  );
}

/* ---------------- sensitive access ---------------- */

function SensitiveList() {
  const { state, store, actor, user } = useSettings();
  const [granting, setGranting] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const grants = accessOf(state).grants;
  const name = (id: string) => accessOf(state).users.find((u) => u.id === id)?.name ?? id;

  return (
    <SCard title={`Sensitive access (${grants.filter((g) => isLive(g)).length} current)`} action={<button type="button" onClick={() => setGranting(true)} className={btnPrimary}><KeyRound className="h-4 w-4" />Grant access</button>}>
      <p className="mb-4 text-[13px] text-[#5C636B]">Granted to named people only. You can grant only what you hold yourself{managesAll(state, user) ? '' : ' in your branch'}.</p>
      <div className="relative overflow-x-auto">
        <table className="gf-table w-full min-w-[760px] text-left text-[13px]">
          <thead className="text-[11.5px] font-bold text-[#8A919A]">
            <tr>
              <th scope="col" className="py-2 pr-3">Person</th>
              <th scope="col" className="py-2 pr-3">Information</th>
              <th scope="col" className="py-2 pr-3">Where</th>
              <th scope="col" className="py-2 pr-3">Reason</th>
              <th scope="col" className="py-2 pr-3">Approved by</th>
              <th scope="col" className="py-2 pr-3">Until</th>
              <th scope="col" className="py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8DDE5]">
            {grants.map((g) => {
              const live = isLive(g);
              return (
                <tr key={g.id} className={live ? '' : 'text-[#8A919A]'}>
                  <td className="py-3 pr-3 font-semibold">{name(g.userId)}</td>
                  <td className="py-3 pr-3">{SENSITIVE_LABELS[g.resource]}</td>
                  <td className="py-3 pr-3 whitespace-nowrap">{g.scope === 'all' ? 'Every branch' : scopeName(g.scope)}</td>
                  <td className="py-3 pr-3">{g.reason}</td>
                  <td className="py-3 pr-3 whitespace-nowrap">{g.approvedBy}</td>
                  <td className="py-3 pr-3 whitespace-nowrap">{live ? (g.end ? fmt(g.end) : 'No end date') : 'Ended'}</td>
                  <td className="py-3 text-right">{live && <button type="button" onClick={() => { setRevoking(g.id); setReason(''); }} className="font-bold text-[#A42E27] hover:underline">Revoke<span className="sr-only"> {SENSITIVE_LABELS[g.resource]} for {name(g.userId)}</span></button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {granting && <GrantModal onClose={() => setGranting(false)} />}
      {revoking && (
        <Modal
          open
          onClose={() => setRevoking(null)}
          title="Revoke sensitive access"
          description="It stops today. The grant stays in history."
          size="sm"
          eyebrow="Sensitive access"
          footer={
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setRevoking(null)} className={btnGhost}>Cancel</button>
              <button
                type="button"
                disabled={!reason.trim()}
                onClick={() => {
                  try {
                    store.revokeGrant(revoking, reason, actor);
                    setRevoking(null);
                  } catch (e) {
                    setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not revoke.');
                  }
                }}
                className={btnDark}
              >
                Revoke
              </button>
            </div>
          }
        >
          <label className="block"><span className={label}>Reason</span><input value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlBase} mt-2 w-full`} /></label>
          {error && <p className="mt-3 text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
        </Modal>
      )}
    </SCard>
  );
}
