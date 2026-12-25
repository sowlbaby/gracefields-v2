import { Fragment, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronDown, ChevronRight, CircleCheck, CircleX, Copy, Eye, GitCompare, HelpCircle, KeyRound, Lock } from 'lucide-react';
import { Modal } from '../../components/ui';
import { GrantModal } from '../../components/settings/GrantModal';
import { btnDark, btnGhost, btnPrimary, controlBase, SCard, SideList } from '../../components/settings/settingsUi';
import { useUnsaved } from '../../components/settings/unsaved';
import { useSettings } from '../../context/SettingsContext';
import {
  ACTION_LABELS,
  accessOf,
  actionsIn,
  ALL_ACTIONS,
  assignmentWhere,
  FINE_ACTIONS,
  fineAllowed,
  holdersOf,
  isLive,
  managesAll,
  MODULE_ACTIONS,
  narrowKey,
  plainSummary,
  roleOf,
  SCOPE_LABELS,
  SENSITIVE_LABELS,
} from '../../settings/access';
import { BRANCH_REGISTRY, scopeName } from '../../settings/branches';
import { can, DENIAL_TEXT, Resource } from '../../settings/resolver';
import { MODULE_LABELS, MODULES } from '../../settings/roles';
import { ValidationError } from '../../settings/store';
import { Action, BranchId, Module, RoleDef, RoleLevel, ScopeId, ScopeKind, SensitiveResource } from '../../settings/types';
import { SettingsPageHeader } from './SettingsLayout';

const LEVELS: (RoleLevel | 'Custom')[] = ['Church', 'Branch', 'Ministry', 'Member', 'Custom'];
const SCOPES = Object.keys(SCOPE_LABELS) as ScopeKind[];
const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const iconBtn = 'inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]';

export default function RolesPage() {
  const { state, user } = useSettings();
  const [params, setParams] = useSearchParams();
  const roles = accessOf(state).roles;
  const selected = roleOf(state, params.get('role') ?? '') ?? roles.find((r) => r.id === 'resident-pastor')!;
  const [tool, setTool] = useState<'compare' | 'why' | 'preview' | null>(params.get('why') ? 'why' : null);
  const select = (id: string) => setParams((p) => { p.set('role', id); p.delete('branch'); return p; }, { replace: true });
  const grouped = LEVELS.map((l) => ({ level: l, list: roles.filter((r) => (l === 'Custom' ? r.custom : !r.custom && r.level === l)) })).filter((g) => g.list.length);

  return (
    <>
      <SettingsPageHeader
        title="Roles and access"
        intro="What each role can do, and where. Sensitive information is granted to named people, never to a role."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setTool('compare')} className={iconBtn}><GitCompare className="h-4 w-4" />Compare roles</button>
            <button type="button" onClick={() => setTool('why')} className={iconBtn}><HelpCircle className="h-4 w-4" />Why can this person see this?</button>
            <button type="button" onClick={() => setTool('preview')} className={iconBtn}><Eye className="h-4 w-4" />Preview as</button>
          </div>
        }
      />

      {!managesAll(state, user) && (
        <p className="flex items-center gap-2 rounded-[12px] bg-[#F4F6FA] px-4 py-3 text-[13px] text-[#363F48]"><Lock className="h-4 w-4 text-[#5C636B]" />Only someone who manages every branch can change roles. You can look and compare.</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <label className="block lg:hidden">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Role</span>
          <select value={selected.id} onChange={(e) => select(e.target.value)} className={`${controlBase} mt-2 w-full`}>
            {grouped.map((g) => (
              <optgroup key={g.level} label={g.level}>
                {g.list.map((r) => <option key={r.id} value={r.id}>{r.name} ({holdersOf(state, r.id).length})</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <SideList
          label="Roles"
          selected={selected.id}
          onSelect={select}
          groups={grouped.map((g) => ({
            title: g.level === 'Member' ? 'Member' : `${g.level} level`,
            items: g.list.map((r) => ({ id: r.id, label: r.name, count: holdersOf(state, r.id).length, countLabel: 'holders' })),
          }))}
        />

        <RoleEditor key={selected.id} role={selected} onDuplicated={select} />
      </div>

      {tool === 'compare' && <CompareModal first={selected.id} onClose={() => setTool(null)} />}
      {tool === 'why' && <WhyModal initialUser={params.get('why') ?? undefined} onClose={() => { setTool(null); setParams((p) => { p.delete('why'); return p; }, { replace: true }); }} />}
      {tool === 'preview' && <PreviewUserModal onClose={() => setTool(null)} />}
    </>
  );
}

/* ---------------- role editor ---------------- */

function RoleEditor({ role, onDuplicated }: { role: RoleDef; onDuplicated: (id: string) => void }) {
  const { state, store, actor, user } = useSettings();
  const { register } = useUnsaved();
  const [params] = useSearchParams();
  const [perms, setPerms] = useState(role.permissions);
  const [scope, setScope] = useState(role.defaultScope);
  const [fine, setFine] = useState<string[] | undefined>(role.fine);
  const [open, setOpen] = useState<Module[]>([]);
  const [saving, setSaving] = useState(false);
  const [dup, setDup] = useState(false);
  const [granting, setGranting] = useState(false);
  const holders = holdersOf(state, role.id);
  const holdsIt = user.assignments.some((a) => a.roleId === role.id && isLive(a));
  const canEdit = managesAll(state, user) && !holdsIt;
  const draft: RoleDef = { ...role, permissions: perms, defaultScope: scope, fine };
  const dirty = JSON.stringify(perms) !== JSON.stringify(role.permissions) || scope !== role.defaultScope || JSON.stringify(fine ?? null) !== JSON.stringify(role.fine ?? null);

  const reset = () => { setPerms(role.permissions); setScope(role.defaultScope); setFine(role.fine); };
  // After a save the stored role is the new starting point.
  useEffect(reset, [role]);
  useEffect(() => {
    register(`role-${role.id}`, dirty ? { label: role.name, save: () => { setSaving(true); return false; }, discard: reset } : null);
    return () => register(`role-${role.id}`, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, role.id]);

  const toggle = (m: Module, a: Action) =>
    setPerms((p) => {
      const has = (p[m] ?? []).includes(a);
      // Every action needs View; taking View away takes the rest.
      let next = has ? (p[m] ?? []).filter((x) => x !== a) : [...new Set([...(p[m] ?? []), a, 'view' as Action])];
      if (has && a === 'view') next = [];
      return { ...p, [m]: ALL_ACTIONS.filter((x) => next.includes(x)) };
    });
  const toggleFine = (id: string) => {
    const current = fine ?? Object.values(FINE_ACTIONS).flat().filter((f) => fineAllowed(draft, f!.id)).map((f) => f!.id);
    setFine(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const grants = accessOf(state).grants.filter((g) => holders.some((h) => h.id === g.userId) && isLive(g));
  const lock = holdsIt ? 'You hold this role, so someone else must change it.' : !managesAll(state, user) ? 'Only someone who manages every branch can change roles.' : '';

  return (
    <div className="min-w-0 space-y-6">
      <SCard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-bold text-[#8A919A]">{role.custom ? 'Custom role' : `${role.level} level`}</p>
            <h2 className="mt-0.5 text-[20px] font-bold text-[#1B2A4E]">{role.name}</h2>
            <p className="mt-1 text-[13px] text-[#5C636B]">
              {holders.length ? `${holders.length} ${holders.length === 1 ? 'person holds' : 'people hold'} it: ${holders.slice(0, 4).map((h) => h.name).join(', ')}${holders.length > 4 ? ` and ${holders.length - 4} more` : ''}.` : 'Nobody holds it yet.'}
            </p>
          </div>
          <button type="button" onClick={() => setDup(true)} disabled={!managesAll(state, user)} className={btnGhost}><Copy className="h-4 w-4" />Duplicate role</button>
        </div>
        <div className="mt-5 rounded-[14px] bg-[#F4F6FA] p-4">
          <p className="text-[11.5px] font-bold text-[#8A919A]">In plain words</p>
          <p className="mt-1 text-[14.5px] font-semibold text-[#1B2A4E]" aria-live="polite">{plainSummary(draft)}</p>
        </div>
        {lock && <p className="mt-3 flex items-center gap-2 text-[12.5px] font-semibold text-[#5C636B]"><Lock className="h-3.5 w-3.5" />{lock}</p>}
      </SCard>

      <SCard title="Scope">
        <div role="radiogroup" aria-label="Scope" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SCOPES.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={scope === s} disabled={!canEdit} onClick={() => setScope(s)} className={`flex h-11 items-center gap-2.5 rounded-[12px] border px-3 text-left text-[13px] font-semibold transition-colors disabled:cursor-not-allowed ${scope === s ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white' : 'border-[#D3D8E0] bg-white text-[#1B2A4E] hover:border-[#AEB6C3] hover:bg-[#F7F8FB] disabled:opacity-60'}`}>
              <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${scope === s ? 'border-[#A6CE39]' : 'border-[#AEB6C3]'}`}>{scope === s && <span className="h-1.5 w-1.5 rounded-full bg-[#A6CE39]" />}</span>
              {SCOPE_LABELS[s]}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[12.5px] text-[#5C636B]">The usual reach when someone is given this role. Each person's assignment can name the branches.</p>
      </SCard>

      <SCard title="Permissions">
        <div className="relative overflow-x-auto">
          <table className="gf-table w-full min-w-[720px] text-left text-[13px]">
            <caption className="sr-only">Permissions for {role.name}. Expand a module for finer actions.</caption>
            <thead className="text-[11.5px] font-bold text-[#8A919A]">
              <tr>
                <th scope="col" className="py-2 pr-3">Module</th>
                {ALL_ACTIONS.map((a) => <th key={a} scope="col" className="px-1 py-2 text-center">{ACTION_LABELS[a]}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DDE5]">
              {MODULES.map((m) => {
                const fineList = FINE_ACTIONS[m] ?? [];
                const isOpen = open.includes(m);
                return (
                  <Fragment key={m}>
                    <tr>
                      <th scope="row" className="py-2.5 pr-3 font-semibold text-[#1B2A4E]">
                        {fineList.length ? (
                          <button type="button" aria-expanded={isOpen} onClick={() => setOpen((o) => (isOpen ? o.filter((x) => x !== m) : [...o, m]))} className="inline-flex items-center gap-1 hover:underline">
                            {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}{MODULE_LABELS[m]}
                          </button>
                        ) : (
                          <span className="pl-5">{MODULE_LABELS[m]}</span>
                        )}
                      </th>
                      {ALL_ACTIONS.map((a) => (
                        <td key={a} className="px-1 py-2.5 text-center">
                          {MODULE_ACTIONS[m].includes(a) ? (
                            <input type="checkbox" checked={(perms[m] ?? []).includes(a)} disabled={!canEdit} onChange={() => toggle(m, a)} aria-label={`${MODULE_LABELS[m]}: ${ACTION_LABELS[a]}`} className="h-4 w-4 accent-[#1B2A4E]" />
                          ) : (
                            <span className="text-[#C3CCD9]" aria-hidden="true">–</span>
                          )}
                        </td>
                      ))}
                    </tr>
                    {isOpen && fineList.map((f) => {
                      const base = (perms[m] ?? []).includes(f.needs);
                      return (
                        <tr key={f.id} className="bg-[#FAFBFC]">
                          <td colSpan={8} className="py-2 pr-3 pl-10">
                            <label className={`inline-flex items-center gap-2 text-[13px] ${base ? 'text-[#363F48]' : 'text-[#8A919A]'}`}>
                              <input type="checkbox" checked={fineAllowed(draft, f.id)} disabled={!canEdit || !base} onChange={() => toggleFine(f.id)} className="h-4 w-4 accent-[#1B2A4E]" />
                              {f.label}
                              {!base && <span className="text-[12px]">(needs {ACTION_LABELS[f.needs]})</span>}
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {canEdit && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            {dirty && <span className="mr-auto text-[12.5px] font-semibold text-[#945B12]">Unsaved changes</span>}
            <button type="button" onClick={reset} disabled={!dirty} className={btnGhost}>Discard</button>
            <button type="button" onClick={() => setSaving(true)} disabled={!dirty} className={btnDark}>Save role</button>
          </div>
        )}
      </SCard>

      <SCard title={<span className="inline-flex items-center gap-2"><KeyRound className="h-4 w-4" />Sensitive access</span>} action={<button type="button" onClick={() => setGranting(true)} className={btnGhost}>Grant to a person</button>}>
        <p className="text-[13px] text-[#5C636B]">
          {Object.values(SENSITIVE_LABELS).join(', ')} are never part of a role and are never copied when a role is duplicated. Each is granted to a named person with a reason, an approver and an optional end date.
        </p>
        {grants.length ? (
          <ul className="mt-4 divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]">
            {grants.map((g) => (
              <li key={g.id} className="flex flex-wrap justify-between gap-2 px-3 py-2.5 text-[13px]">
                <span><span className="font-semibold text-[#1B2A4E]">{accessOf(state).users.find((u) => u.id === g.userId)?.name}</span> · {SENSITIVE_LABELS[g.resource]} · {g.scope === 'all' ? 'Every branch' : scopeName(g.scope)}</span>
                <span className="text-[12.5px] text-[#5C636B]">Approved by {g.approvedBy}{g.end ? ` · until ${fmt(g.end)}` : ''}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[13px] text-[#363F48]">Nobody holding this role has sensitive access.</p>
        )}
      </SCard>

      <BranchVariation role={role} initialBranch={params.get('branch') as BranchId | null} />

      {saving && <SaveRoleModal draft={draft} onClose={() => setSaving(false)} />}
      {dup && (
        <DuplicateModal
          role={role}
          onClose={() => setDup(false)}
          onDone={(id) => { setDup(false); onDuplicated(id); }}
          save={(name) => store.duplicateRole(role.id, name, actor).id}
        />
      )}
      {granting && <GrantModal userIds={holders.map((h) => h.id)} onClose={() => setGranting(false)} />}
    </div>
  );
}

function SaveRoleModal({ draft, onClose }: { draft: RoleDef; onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const before = roleOf(state, draft.id)!;
  const added: string[] = [];
  const removed: string[] = [];
  MODULES.forEach((m) => {
    (draft.permissions[m] ?? []).filter((a) => !(before.permissions[m] ?? []).includes(a)).forEach((a) => added.push(`${MODULE_LABELS[m]}: ${ACTION_LABELS[a]}`));
    (before.permissions[m] ?? []).filter((a) => !(draft.permissions[m] ?? []).includes(a)).forEach((a) => removed.push(`${MODULE_LABELS[m]}: ${ACTION_LABELS[a]}`));
  });
  const holders = holdersOf(state, draft.id);
  const save = () => {
    try {
      store.saveRole(draft, reason, actor);
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save the role.');
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Save ${draft.name}`}
      description={`Takes effect straight away for ${holders.length} ${holders.length === 1 ? 'person' : 'people'}.`}
      size="md"
      eyebrow="Roles and access"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="button" onClick={save} disabled={!reason.trim()} className={btnPrimary}>Save role</button>
        </div>
      }
    >
      <div className="space-y-4 text-[13px]">
        {added.length > 0 && <p><strong className="text-[#246E4C]">Adds:</strong> {added.join(', ')}</p>}
        {removed.length > 0 && <p><strong className="text-[#A42E27]">Removes:</strong> {removed.join(', ')}</p>}
        {draft.defaultScope !== before.defaultScope && <p><strong className="text-[#1B2A4E]">Scope:</strong> {SCOPE_LABELS[before.defaultScope]} → {SCOPE_LABELS[draft.defaultScope]}</p>}
        <p className="rounded-[12px] bg-[#F4F6FA] p-3 text-[#363F48]">{plainSummary(draft)}</p>
        <label className="block">
          <span className="font-bold text-[#1B2A4E]">Reason</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className={`${controlBase} mt-2 h-auto w-full py-2`} />
        </label>
        {error && <p className="font-semibold text-[#A42E27]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}

function DuplicateModal({ role, onClose, onDone, save }: { role: RoleDef; onClose: () => void; onDone: (id: string) => void; save: (name: string) => string }) {
  const [name, setName] = useState(`${role.name} (copy)`);
  const [error, setError] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      title={`Duplicate ${role.name}`}
      description="Copies the permissions and scope. Sensitive access is never copied."
      size="sm"
      eyebrow="Roles and access"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => {
              try {
                onDone(save(name));
              } catch (e) {
                setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not duplicate.');
              }
            }}
            className={btnPrimary}
          >
            Duplicate
          </button>
        </div>
      }
    >
      <label className="block">
        <span className="text-[13px] font-bold text-[#1B2A4E]">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={`${controlBase} mt-2 w-full`} />
      </label>
      {error && <p className="mt-3 text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
    </Modal>
  );
}

/* ---------------- branch variation ---------------- */

function BranchVariation({ role, initialBranch }: { role: RoleDef; initialBranch: BranchId | null }) {
  const { state, store, actor, user } = useSettings();
  const [branch, setBranch] = useState<BranchId>(initialBranch ?? 'ahodwo');
  const removedKey = JSON.stringify(accessOf(state).narrow[narrowKey(branch, role.id)] ?? {});
  const initial = useMemo(() => {
    const removed = JSON.parse(removedKey) as Partial<Record<Module, Action[]>>;
    return Object.fromEntries(MODULES.map((m) => [m, (role.permissions[m] ?? []).filter((a) => !(removed[m] ?? []).includes(a))])) as Record<Module, Action[]>;
  }, [role, removedKey]);
  const [allowed, setAllowed] = useState(initial);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setAllowed(initial); setReason(''); setError(''); }, [initial]);
  const mods = MODULES.filter((m) => (role.permissions[m] ?? []).length);
  const canEdit = can(state, user, 'edit', 'settings', branch).allowed && !user.assignments.some((a) => a.roleId === role.id && isLive(a));
  const dirty = JSON.stringify(allowed) !== JSON.stringify(initial);
  const narrowed = BRANCH_REGISTRY.filter((b) => accessOf(state).narrow[narrowKey(b.id, role.id)]);

  const save = () => {
    setError('');
    try {
      store.setBranchRole(branch, role.id, allowed, reason, actor);
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
    }
  };

  return (
    <SCard title="Branch variation" id="branch-variation">
      <p className="text-[13px] text-[#5C636B]">A branch may take actions away from this role for its own people. Only HQ can add to a role.{narrowed.length ? ` Narrowed in ${narrowed.map((b) => b.name).join(', ')}.` : ''}</p>
      <label className="mt-4 block w-64 max-w-full">
        <span className="text-[13px] font-bold text-[#1B2A4E]">Branch</span>
        <select value={branch} onChange={(e) => setBranch(e.target.value as BranchId)} className={`${controlBase} mt-2 w-full`}>
          {BRANCH_REGISTRY.map((b) => <option key={b.id} value={b.id}>{b.name}{accessOf(state).narrow[narrowKey(b.id, role.id)] ? ' (narrowed)' : ''}</option>)}
        </select>
      </label>
      {mods.length === 0 ? (
        <p className="mt-4 text-[13px] text-[#363F48]">This role has no actions to narrow.</p>
      ) : (
        <ul className="mt-4 divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]">
          {mods.map((m) => (
            <li key={m} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 text-[13px]">
              <span className="w-40 font-semibold text-[#1B2A4E]">{MODULE_LABELS[m]}</span>
              {(role.permissions[m] ?? []).map((a) => (
                <label key={a} className="inline-flex items-center gap-1.5 text-[#363F48]">
                  <input
                    type="checkbox"
                    checked={allowed[m].includes(a)}
                    disabled={!canEdit}
                    onChange={() => setAllowed((x) => ({ ...x, [m]: x[m].includes(a) ? x[m].filter((y) => y !== a) : ALL_ACTIONS.filter((y) => y === a || x[m].includes(y)) }))}
                    aria-label={`${MODULE_LABELS[m]}: ${ACTION_LABELS[a]} in ${scopeName(branch)}`}
                    className="h-4 w-4 accent-[#1B2A4E]"
                  />
                  {ACTION_LABELS[a]}
                </label>
              ))}
            </li>
          ))}
        </ul>
      )}
      {dirty && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="block min-w-[240px] flex-1">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Reason</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlBase} mt-2 w-full`} />
          </label>
          <button type="button" onClick={() => setAllowed(initial)} className={btnGhost}>Discard</button>
          <button type="button" onClick={save} disabled={!reason.trim()} className={btnDark}>Save for {scopeName(branch)}</button>
        </div>
      )}
      {!canEdit && <p className="mt-3 text-[12.5px] text-[#5C636B]">You cannot change this role in {scopeName(branch)}.</p>}
      {error && <p className="mt-3 text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
    </SCard>
  );
}

/* ---------------- tools ---------------- */

function CompareModal({ first, onClose }: { first: string; onClose: () => void }) {
  const { state } = useSettings();
  const roles = accessOf(state).roles;
  const [a, setA] = useState(first);
  const [b, setB] = useState(roles.find((r) => r.id !== first && r.level === roleOf(state, first)?.level)?.id ?? roles[0].id);
  const ra = roleOf(state, a)!;
  const rb = roleOf(state, b)!;
  const mods = MODULES.filter((m) => (ra.permissions[m] ?? []).length || (rb.permissions[m] ?? []).length);
  const cell = (r: RoleDef, other: RoleDef, m: Module) => {
    const mine = r.permissions[m] ?? [];
    const theirs = other.permissions[m] ?? [];
    if (!mine.length) return <span className="text-[#8A919A]">None</span>;
    return mine.map((x) => <span key={x} className={`mr-1 mb-1 inline-block rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${theirs.includes(x) ? 'bg-[#F2F4F8] text-[#363F48]' : 'bg-[#F1F8E0] text-[#1B2A4E] ring-1 ring-[#A6CE39]'}`}>{ACTION_LABELS[x]}{theirs.includes(x) ? '' : <span className="sr-only"> (only this role)</span>}</span>);
  };
  return (
    <Modal open onClose={onClose} title="Compare roles" description="Actions only one role has are outlined." size="lg" eyebrow="Roles and access">
      <div className="grid gap-4 sm:grid-cols-2">
        {[{ v: a, set: setA, l: 'First role' }, { v: b, set: setB, l: 'Second role' }].map((x) => (
          <label key={x.l} className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">{x.l}</span>
            <select value={x.v} onChange={(e) => x.set(e.target.value)} className={`${controlBase} mt-2 w-full`}>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="gf-table w-full min-w-[520px] text-left text-[13px]">
          <thead className="text-[11.5px] font-bold text-[#8A919A]">
            <tr><th scope="col" className="py-2 pr-3">Module</th><th scope="col" className="py-2 pr-3">{ra.name}</th><th scope="col" className="py-2">{rb.name}</th></tr>
          </thead>
          <tbody className="divide-y divide-[#D8DDE5]">
            <tr><th scope="row" className="py-2.5 pr-3 font-semibold text-[#1B2A4E]">Scope</th><td className="py-2.5 pr-3">{SCOPE_LABELS[ra.defaultScope]}</td><td className="py-2.5">{SCOPE_LABELS[rb.defaultScope]}</td></tr>
            {mods.map((m) => (
              <tr key={m}><th scope="row" className="py-2.5 pr-3 font-semibold text-[#1B2A4E]">{MODULE_LABELS[m]}</th><td className="py-2.5 pr-3">{cell(ra, rb, m)}</td><td className="py-2.5">{cell(rb, ra, m)}</td></tr>
            ))}
            <tr><th scope="row" className="py-2.5 pr-3 align-top font-semibold text-[#1B2A4E]">In plain words</th><td className="py-2.5 pr-3 align-top text-[#363F48]">{plainSummary(ra)}</td><td className="py-2.5 align-top text-[#363F48]">{plainSummary(rb)}</td></tr>
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

const AREAS: { id: Resource; label: string }[] = [
  ...MODULES.map((m) => ({ id: m as Resource, label: MODULE_LABELS[m] })),
  ...(Object.keys(SENSITIVE_LABELS) as SensitiveResource[]).map((r) => ({ id: r as Resource, label: `${SENSITIVE_LABELS[r]} (sensitive)` })),
];

function WhyModal({ initialUser, onClose }: { initialUser?: string; onClose: () => void }) {
  const { state } = useSettings();
  const users = accessOf(state).users;
  const [userId, setUserId] = useState(initialUser ?? 'u-owusu-k');
  const [action, setAction] = useState<Action>('view');
  const [area, setArea] = useState<Resource>('finance.individual');
  const [scope, setScope] = useState<ScopeId>('ahodwo');
  const u = users.find((x) => x.id === userId)!;
  const d = can(state, u, action, area, scope);
  const grant = d.via?.grantId ? accessOf(state).grants.find((g) => g.id === d.via!.grantId) : undefined;
  const module = area.split('.')[0] as Module;
  const roleLines = u.assignments.map((a) => ({ a, role: roleOf(state, a.roleId), live: isLive(a) }));
  const label = 'text-[13px] font-bold text-[#1B2A4E]';

  return (
    <Modal open onClose={onClose} title="Why can this person see this?" description="Shows the role, scope and grant behind an access, or what stops it." size="lg" eyebrow="Roles and access">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className={label}>Person</span>
          <select value={userId} onChange={(e) => setUserId(e.target.value)} className={`${controlBase} mt-2 w-full`}>{users.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </label>
        <label className="block"><span className={label}>Can they</span>
          <select value={action} onChange={(e) => setAction(e.target.value as Action)} className={`${controlBase} mt-2 w-full`}>{ALL_ACTIONS.map((a) => <option key={a} value={a}>{ACTION_LABELS[a]}</option>)}</select>
        </label>
        <label className="block"><span className={label}>This</span>
          <select value={area} onChange={(e) => setArea(e.target.value as Resource)} className={`${controlBase} mt-2 w-full`}>{AREAS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
        </label>
        <label className="block"><span className={label}>In</span>
          <select value={scope} onChange={(e) => setScope(e.target.value as ScopeId)} className={`${controlBase} mt-2 w-full`}>
            <option value="church">The whole church</option>
            {BRANCH_REGISTRY.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </div>

      <div className={`mt-5 rounded-[14px] border p-4 ${d.allowed ? 'border-[#BFE0CC] bg-[#F1FAF4]' : 'border-[#F3C9C5] bg-[#FFF5F4]'}`} role="status">
        <p className={`flex items-center gap-2 text-[15px] font-bold ${d.allowed ? 'text-[#246E4C]' : 'text-[#A42E27]'}`}>
          {d.allowed ? <CircleCheck className="h-5 w-5" /> : <CircleX className="h-5 w-5" />}
          {d.allowed ? 'Yes' : 'No'}: {u.name} {d.allowed ? 'can' : 'cannot'} {ACTION_LABELS[action].toLowerCase()} {AREAS.find((x) => x.id === area)?.label.toLowerCase()} in {scopeName(scope)}.
        </p>
        <p className="mt-2 text-[13px] text-[#363F48]">
          {d.allowed && d.via
            ? `Because of the ${roleOf(state, d.via.roleId)?.name} role, scope ${SCOPE_LABELS[d.via.scope].toLowerCase()}.${grant ? ` Sensitive access granted for ${grant.scope === 'all' ? 'every branch' : scopeName(grant.scope)}: "${grant.reason}", approved by ${grant.approvedBy}${grant.end ? `, until ${fmt(grant.end)}` : ''}.` : ''}`
            : DENIAL_TEXT[d.reason!]}
        </p>
      </div>

      <p className="mt-5 text-[12px] font-bold text-[#8A919A]">Their roles</p>
      <ul className="mt-1 gf-list divide-y divide-[#D8DDE5] text-[13px]">
        {roleLines.map(({ a, role, live }, i) => {
          const acts = scope === 'church' ? role?.permissions[module] ?? [] : actionsIn(state, { ...u, assignments: [a] }, scope)[module] ?? [];
          return (
            <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
              <span><span className="font-semibold text-[#1B2A4E]">{role?.name}</span> · {assignmentWhere(a)}{live ? '' : ' · not current'}</span>
              <span className="text-[#5C636B]">{MODULE_LABELS[module]}: {acts.length ? acts.map((x) => ACTION_LABELS[x]).join(', ') : 'nothing'}</span>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

function PreviewUserModal({ onClose }: { onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const users = accessOf(state).users;
  const [userId, setUserId] = useState('');
  const [scope, setScope] = useState<ScopeId>('ahodwo');
  const u = users.find((x) => x.id === userId);
  const start = (id: string) => {
    setUserId(id);
    const who = users.find((x) => x.id === id);
    if (who) store.logPreview(who.name, scope, actor);
  };
  return (
    <Modal open onClose={onClose} title="Preview as" description="See what a person can do. Read only, and logged in Change history." size="lg" eyebrow="Roles and access">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="text-[13px] font-bold text-[#1B2A4E]">Person</span>
          <select value={userId} onChange={(e) => start(e.target.value)} className={`${controlBase} mt-2 w-full`}>
            <option value="">Choose a person</option>
            {users.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.title}</option>)}
          </select>
        </label>
        <label className="block"><span className="text-[13px] font-bold text-[#1B2A4E]">Branch</span>
          <select value={scope} onChange={(e) => setScope(e.target.value as ScopeId)} className={`${controlBase} mt-2 w-full`}>
            {BRANCH_REGISTRY.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </div>
      {u && (
        <>
          <p className="mt-5 flex items-center gap-2 rounded-[12px] bg-[#1B2A4E] px-4 py-3 text-[13px] font-semibold text-white" role="status">
            <Eye className="h-4 w-4 text-[#A6CE39]" />
            Previewing as {u.name} in {scopeName(scope)}. Read only. Sensitive content is never shown in a preview.
          </p>
          {u.status === 'Suspended' && <p className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-[#A42E27]"><AlertTriangle className="h-4 w-4" />Suspended: they cannot sign in at all.</p>}
          <ul className="mt-4 gf-list divide-y divide-[#D8DDE5] text-[13px]">
            {MODULES.map((m) => {
              const acts = ALL_ACTIONS.filter((a) => can(state, u, a, m, scope).allowed);
              return (
                <li key={m} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="font-semibold text-[#1B2A4E]">{MODULE_LABELS[m]}</span>
                  <span className={acts.length ? 'text-[#363F48]' : 'text-[#8A919A]'}>{acts.length ? acts.map((a) => ACTION_LABELS[a]).join(', ') : can(state, u, 'view', m, scope).reason === 'feature-off' ? 'Switched off here' : 'No access'}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Modal>
  );
}
