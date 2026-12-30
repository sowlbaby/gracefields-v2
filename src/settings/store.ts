import { FEATURE_MAP } from './features';
import { SETTING_MAP } from './registry';
import { dependents, isFeatureOn, isOpenToBranches, missingRequirements, scopeAllowed } from './resolver';
import { BRANCH_IDS, BRANCH_REGISTRY, BranchRecord, nextBranchId, registerBranch, scopeName } from './branches';
import { BranchAccountRef } from './branches';
import { BranchProfilePatch, branchView, OrgState, orgOf, posKey, PositionAssignment, ProfileField } from './org';
import { goLiveChecks } from './issues';
import { TemplateDef } from './templates';
import { ACTION_LABELS, AccessState, accessOf, assignProblems, canReviewAccess, DEMO_TODAY, managesAll, grantProblems, isLive, MODULE_ACTIONS, narrowKey, quarterOf, reviewKey, roleOf, SENSITIVE_LABELS, superAdmins, userOf } from './access';
import { ApprovalsState, approvalsOf, ChainDef, chainKey, chainProblems, positionLabel } from './approvals';
import { MODULE_LABELS, MODULES } from './roles';
import { bandProblems, memberNoProblems } from './modules';
import { LOCKED_STAGE, OutcomeDef, processesOf, ProcessesState, StageDetail } from './processes';
import { CONFIG_FORMAT, ConfigFile, DataRequestStatus, IntegrationId, keyProblem, SystemState, systemOf } from './system';
import type { AssimStageId } from '../data/assimilationData';
import { Action, DemoUser, Module, RoleAssignment, RoleDef, SensitiveGrant } from './types';
import { AuditEntry, BranchId, Change, Draft, ScopeId, SettingDef, SettingValue, Snapshot, Version } from './types';

/**
 * Settings service layer. While we use mock data the store lives in the browser; every
 * method here maps to one API call later (PUT /settings, POST /settings/publish, ...).
 * The server must repeat the validation below; client checks are display only.
 */

export interface StoreState extends Snapshot {
  /** Bumped on every write. Drafts remember the value they started from to detect conflicts. */
  rev: number;
  versions: Version[];
  audit: AuditEntry[];
  drafts: Draft[];
  /** Branch profiles, positions, accounts and templates. Missing in states saved before Phase 2. */
  org?: OrgState;
  /** Roles, users, grants and access reviews. Missing in states saved before Phase 3. */
  access?: AccessState;
  /** Approval chains. Missing in states saved before Phase 4. */
  approvals?: ApprovalsState;
  /** Pathway stage details, follow up outcomes and exemption reasons. Missing in states saved before Phase 5. */
  processes?: ProcessesState;
  /** Integrations, consent versions, data requests, devices and the export log. Missing before Phase 7. */
  system?: SystemState;
}

export interface Actor {
  name: string;
  device: string;
  /** The signed in user. Access rules (no self changes, no granting what you lack) check against them. */
  userId?: string;
}

/** "Added Finance: approve. Removed People: view." */
export function permissionDiff(a: Partial<Record<Module, Action[]>>, b: Partial<Record<Module, Action[]>>): string {
  const added: string[] = [];
  const removed: string[] = [];
  MODULES.forEach((m) => {
    const was = a[m] ?? [];
    const now = b[m] ?? [];
    const plus = now.filter((x) => !was.includes(x));
    const minus = was.filter((x) => !now.includes(x));
    if (plus.length) added.push(`${MODULE_LABELS[m]}: ${plus.map((x) => ACTION_LABELS[x].toLowerCase()).join(', ')}`);
    if (minus.length) removed.push(`${MODULE_LABELS[m]}: ${minus.map((x) => ACTION_LABELS[x].toLowerCase()).join(', ')}`);
  });
  return [added.length ? `Added ${added.join('; ')}` : '', removed.length ? `Removed ${removed.join('; ')}` : ''].filter(Boolean).join('. ');
}

export class ConflictError extends Error {
  constructor(public conflicts: { draft: Draft; current: SettingValue | undefined }[]) {
    super('Someone published a newer value');
  }
}

export class ValidationError extends Error {
  constructor(public problems: string[]) {
    super(problems.join(' '));
  }
}

/* ---------------- helpers ---------------- */

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;
const same = (a: SettingValue | undefined, b: SettingValue | undefined) => JSON.stringify(a) === JSON.stringify(b);
export const snapshotOf = (s: Snapshot): Snapshot => clone({ church: s.church, branch: s.branch, open: s.open });

/** The value stored at exactly this level (undefined: nothing stored, so it inherits). */
export function rawAt(s: Snapshot, key: string, scope: ScopeId): SettingValue | undefined {
  return scope === 'church' ? s.church[key] : s.branch[scope]?.[key];
}

function writeRaw(s: Snapshot, key: string, scope: ScopeId, value: SettingValue | undefined) {
  if (scope === 'church') {
    if (value === undefined) delete s.church[key];
    else s.church[key] = value;
    return;
  }
  const bucket = { ...(s.branch[scope] ?? {}) };
  if (value === undefined) delete bucket[key];
  else bucket[key] = value;
  s.branch[scope] = bucket;
}

export function formatValue(v: SettingValue | undefined, def?: SettingDef): string {
  if (v === undefined) return def ? `${formatValue(def.default, def)} (default)` : '—';
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'string' && v.startsWith('data:image')) return 'Uploaded image';
  const text = typeof v === 'number' && v >= 10000 ? v.toLocaleString('en-GB') : String(v);
  if (!def?.unit) return text;
  return def.unit.startsWith('%') ? `${text}${def.unit}` : `${text} ${def.unit}`;
}

/** Extra checks for settings whose values have a shape of their own. */
const KEY_RULES: Record<string, (v: SettingValue) => string[]> = {
  'people.ageBands': (v) => bandProblems(v as string[]),
  'people.memberNoFormat': (v) => memberNoProblems(String(v)),
};

export function validateValue(def: SettingDef, v: SettingValue): string | null {
  if (def.type === 'number') {
    if (typeof v !== 'number' || Number.isNaN(v)) return `${def.label} must be a number.`;
    if (def.min !== undefined && v < def.min) return `${def.label} must be at least ${def.min}.`;
    if (def.max !== undefined && v > def.max) return `${def.label} must be ${def.max} or less.`;
  }
  if (def.type === 'list' && (!Array.isArray(v) || v.length === 0)) return `${def.label} needs at least one item.`;
  if (def.type === 'list' && new Set((v as string[]).map((x) => x.trim().toLowerCase())).size !== (v as string[]).length) return `${def.label} has the same item twice.`;
  if (def.type === 'select' && def.options && !def.options.includes(String(v))) return `${def.label} must be one of the listed options.`;
  if (def.type === 'time' && !/^\d{2}:\d{2}$/.test(String(v))) return `${def.label} must be a time like 21:00.`;
  if (def.type === 'text' && String(v).trim() === '') return `${def.label} cannot be empty.`;
  const own = KEY_RULES[def.key]?.(v);
  if (own?.length) return own[0];
  return null;
}

/** Feature dependencies, checked against the state as it would be after publishing. */
export function dependencyProblems(after: Snapshot, changes: Change[]): string[] {
  const problems: string[] = [];
  for (const c of changes) {
    if (!c.key.startsWith('feature.')) continue;
    const id = c.key.slice('feature.'.length);
    // A church default also reaches every branch that inherits it.
    const scopes: ScopeId[] = c.scope === 'church' ? ['church', ...BRANCH_IDS.filter((b) => rawAt(after, c.key, b) === undefined)] : [c.scope];
    for (const sc of scopes) {
      const name = FEATURE_MAP[id]?.name ?? id;
      if (isFeatureOn(after, id, sc) || rawAt(after, c.key, c.scope) === true) {
        const missing = missingRequirements(after, id, sc).map((m) => FEATURE_MAP[m]?.name ?? m);
        if (missing.length) problems.push(`${name} needs ${missing.join(' and ')} in ${scopeName(sc)}.`);
      } else {
        const broken = dependents(after, id, sc).map((m) => FEATURE_MAP[m]?.name ?? m);
        if (broken.length) problems.push(`${broken.join(' and ')} cannot run without ${name} in ${scopeName(sc)}.`);
      }
    }
  }
  return [...new Set(problems)];
}

const PROFILE_LABELS: Record<ProfileField, string> = {
  type: 'Type',
  address: 'Address',
  ghanaPost: 'GhanaPost address',
  gps: 'GPS',
  phone: 'Phone',
  dateOpened: 'Date opened',
  capacity: 'Capacity',
  status: 'Status',
};

/* ---------------- store ---------------- */

const STAGE_FIELD: Record<keyof StageDetail, string> = { owner: 'owner', rule: 'completion rule', message: 'message', nextAction: 'next action' };

export type Listener = (s: StoreState) => void;

type SliceKey = 'org' | 'access' | 'approvals' | 'processes' | 'system';
/** The slices an edit changed, as they were before it. `null` means the slice was still the seed. */
export type UndoPoint = Partial<Record<SliceKey, unknown>>;
const UNDO_KEEP = 30;
const SLICE_LABEL: Record<SliceKey, string> = { org: 'branch details and teams', access: 'roles, users and grants', approvals: 'approval chains', processes: 'pathway, outcomes and exemptions', system: 'integrations, consent and data requests' };

export function createSettingsStore(initial: StoreState, onChange?: Listener) {
  let state = clone(initial);
  const listeners = new Set<Listener>();
  // Edits outside the registry keep the part of the store they changed, as it was before, so
  // history can undo them. Collected during one operation and attached when it finishes.
  let before: UndoPoint = {};
  let opLog: string[] = [];
  const emit = () => {
    if (opLog.length && Object.keys(before).length) {
      const undo = clone(before);
      let kept = 0;
      state = {
        ...state,
        audit: state.audit.map((a) => {
          const withUndo = opLog.includes(a.id) ? { ...a, undo } : a;
          // Only the most recent entries keep their undo data, to bound storage.
          if (!withUndo.undo) return withUndo;
          kept += 1;
          return kept > UNDO_KEEP ? { ...withUndo, undo: undefined } : withUndo;
        }),
      };
    }
    before = {};
    opLog = [];
    onChange?.(state);
    listeners.forEach((l) => l(state));
  };
  const nowIso = () => new Date().toISOString();

  function record(changes: Change[], meta: { reason: string; kind: Version['kind']; actor: Actor; effectiveAt?: string }): Version {
    const at = nowIso();
    const effectiveAt = meta.effectiveAt ?? at;
    const scheduled = effectiveAt > at;
    const n = (state.versions[0]?.n ?? 0) + 1;
    const after = snapshotOf(state);
    if (scheduled) changes.forEach((c) => writeRaw(after, c.key, c.scope, c.to));
    const version: Version = { id: `v${n}`, n, at, effectiveAt, status: scheduled ? 'scheduled' : 'live', by: meta.actor.name, reason: meta.reason, kind: meta.kind, changes, snapshot: after };
    const entries: AuditEntry[] = changes.map((c) => ({
      id: uid('a'),
      at,
      by: meta.actor.name,
      what: SETTING_MAP[c.key]?.label ?? c.key,
      scope: c.scope,
      from: formatValue(c.from, SETTING_MAP[c.key]),
      to: c.to === undefined ? 'Reset to church' : formatValue(c.to, SETTING_MAP[c.key]),
      reason: meta.reason,
      device: meta.actor.device,
      versionId: version.id,
    }));
    state = { ...state, rev: state.rev + 1, versions: [version, ...state.versions], audit: [...entries, ...state.audit] };
    return version;
  }

  function writeSlice<K extends SliceKey>(k: K, value: StoreState[K]) {
    if (!(k in before)) before[k] = state[k] === undefined ? null : clone(state[k]);
    state = { ...state, rev: state.rev + 1, [k]: value };
  }

  function writeOrg(org: OrgState) {
    writeSlice('org', org);
  }

  /** History entry for edits that are not registry settings (profile, team, accounts, templates). */
  function log(what: string, scope: ScopeId, from: string, to: string, reason: string, actor: Actor) {
    const entry: AuditEntry = { id: uid('a'), at: nowIso(), by: actor.name, what, scope, from: from || '—', to, reason, device: actor.device };
    state = { ...state, audit: [entry, ...state.audit] };
    opLog.push(entry.id);
  }

  function writeAccess(access: AccessState) {
    writeSlice('access', access);
  }

  function updateUser(id: string, f: (u: DemoUser) => DemoUser) {
    const acc = accessOf(state);
    writeAccess({ ...acc, users: acc.users.map((u) => (u.id === id ? f(u) : u)) });
  }

  const actorUser = (actor: Actor) => (actor.userId ? userOf(state, actor.userId) : undefined);

  function checkAssignment(target: DemoUser | null, a: RoleAssignment, actor: Actor) {
    if (!a.start) throw new ValidationError(['A start date is required.']);
    if (a.end && a.end < a.start) throw new ValidationError(['The end date must be after the start date.']);
    if ((a.scope === 'own-branch' || a.scope === 'own-groups' || a.scope === 'assigned' || a.scope === 'own-record') && !a.branchId) throw new ValidationError(['Choose the branch.']);
    if (a.scope === 'selected' && !(a.branches ?? []).length) throw new ValidationError(['Choose at least one branch.']);
    const problems = assignProblems(state, actorUser(actor), target, a.roleId, a);
    if (problems.length) throw new ValidationError(problems);
  }

  function checkWritable(def: SettingDef, scope: ScopeId) {
    if (!scopeAllowed(def, scope)) throw new ValidationError([`${def.label} cannot be set for ${scopeName(scope)}.`]);
    if (scope !== 'church' && scope !== 'hq' && !isOpenToBranches(state, def)) throw new ValidationError([`${def.label} is set by HQ.`]);
  }

  const api = {
    get: () => state,
    subscribe(l: Listener) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    /** Replace state, e.g. when another tab published (two admins at once). */
    replace(next: StoreState) {
      state = clone(next);
      listeners.forEach((l) => l(state));
    },

    /**
     * Change one value. Simple settings save straight away (still versioned and logged).
     * High impact settings become a draft for Review changes > Publish.
     * `to: undefined` resets a branch to the church default.
     */
    stage(key: string, scope: ScopeId, to: SettingValue | undefined, actor: Actor): 'saved' | 'drafted' | 'unchanged' {
      const def = SETTING_MAP[key];
      if (!def) throw new ValidationError([`Unknown setting ${key}.`]);
      checkWritable(def, scope);
      if (to !== undefined) {
        const err = validateValue(def, to);
        if (err) throw new ValidationError([err]);
      }
      const from = rawAt(state, key, scope);
      const others = state.drafts.filter((d) => !(d.key === key && d.scope === scope));
      if (same(from, to)) {
        if (others.length !== state.drafts.length) {
          state = { ...state, drafts: others };
          emit();
        }
        return 'unchanged';
      }
      if (def.risk === 'simple') {
        state = { ...state, church: { ...state.church }, branch: { ...state.branch } };
        writeRaw(state, key, scope, to);
        record([{ key, scope, from, to }], { reason: 'Saved', kind: 'save', actor });
        state = { ...state, drafts: others };
        emit();
        return 'saved';
      }
      const draft: Draft = { id: uid('d'), key, scope, from, to, by: actor.name, at: nowIso() };
      state = { ...state, drafts: [...others, draft] };
      emit();
      return 'drafted';
    },

    /** HQ's "Allow branches to change" toggle. */
    setOpen(key: string, open: boolean, actor: Actor) {
      const def = SETTING_MAP[key];
      if (!def || def.alwaysLocked) throw new ValidationError([`${def?.label ?? key} is always locked.`]);
      const was = isOpenToBranches(state, def);
      if (was === open) return;
      state = { ...state, open: { ...state.open, [key]: open } };
      const v = record([], { reason: open ? 'Allowed branches to change' : 'Locked for branches', kind: 'save', actor });
      const entry: AuditEntry = { id: uid('a'), at: v.at, by: actor.name, what: `${def.label}: allow branches to change`, scope: 'church', from: was ? 'Allowed' : 'Locked', to: open ? 'Allowed' : 'Locked', reason: v.reason, device: actor.device, versionId: v.id };
      state = { ...state, audit: [entry, ...state.audit] };
      emit();
    },

    /* ---- branch records (simple saves, each logged) ---- */

    saveProfile(branchId: BranchId, patch: Partial<Pick<BranchProfilePatch, ProfileField>>, actor: Actor) {
      const before = branchView(state, branchId);
      const changed = (Object.keys(patch) as ProfileField[]).filter((k) => patch[k] !== undefined && String(patch[k]) !== String(before[k]));
      if (!changed.length) return 0;
      changed.forEach((k) => {
        if (k === 'capacity' && (!Number.isFinite(patch.capacity) || (patch.capacity ?? 0) < 0)) throw new ValidationError(['Capacity must be a number of seats.']);
        if (k !== 'capacity' && String(patch[k]).trim() === '') throw new ValidationError([`${PROFILE_LABELS[k]} cannot be empty.`]);
      });
      const org = orgOf(state);
      const next = { ...(org.profiles[branchId] ?? {}) };
      changed.forEach((k) => Object.assign(next, { [k]: patch[k] }));
      writeOrg({ ...org, profiles: { ...org.profiles, [branchId]: next } });
      changed.forEach((k) => log(`Profile: ${PROFILE_LABELS[k]}`, branchId, String(before[k]), String(patch[k]), 'Saved', actor));
      emit();
      return changed.length;
    },

    /**
     * Add a branch (flow F1). It starts as "Setting up" on the chosen template and can be resumed any
     * time; it goes live only once goLiveChecks pass. SERVER: create the branch and its ledger.
     */
    addBranch(d: Pick<BranchRecord, 'name' | 'code' | 'type' | 'location' | 'phone' | 'dateOpened'> & { template: string }, actor: Actor): BranchId {
      const name = d.name.trim();
      const code = d.code.trim().toUpperCase();
      const errors: string[] = [];
      if (!name) errors.push('Enter the branch name.');
      if (!/^[A-Z0-9]{2,4}$/.test(code)) errors.push('The code is 2 to 4 letters or numbers, like B9.');
      if (BRANCH_REGISTRY.some((b) => branchView(state, b.id).name.toLowerCase() === name.toLowerCase())) errors.push('Another branch already has that name.');
      if (BRANCH_REGISTRY.some((b) => b.code === code)) errors.push('Another branch already uses that code.');
      if (!d.location.trim()) errors.push('Enter where the branch meets.');
      const org = orgOf(state);
      const t = org.templates.find((x) => x.id === d.template);
      if (!t) errors.push('Choose a template.');
      if (errors.length) throw new ValidationError(errors);
      const id = nextBranchId();
      const rec: BranchRecord = {
        id, code, name, type: d.type, status: 'Setting up', template: (['main', 'standard', 'small', 'plant', 'international'].includes(d.template) ? d.template : 'standard') as BranchRecord['template'],
        location: d.location.trim(), address: '', ghanaPost: '', gps: '', phone: d.phone.trim(), dateOpened: d.dateOpened, zone: '', capacity: 0, members: 0, accounts: [],
      };
      registerBranch(rec);
      writeOrg({ ...org, added: [...(org.added ?? []), rec], profiles: { ...org.profiles, [id]: { template: t!.id, templateVersion: 0 } } });
      log('Branch added', id, '', `${name} (${code}), setting up on ${t!.name}`, 'New branch', actor);
      emit();
      return id;
    },

    /** Take a new branch live. Blocked until it has a Resident Pastor, an Admin and approval chains that can run. */
    goLive(branchId: BranchId, actor: Actor) {
      const b = branchView(state, branchId);
      if (b.status !== 'Setting up') return;
      const failing = goLiveChecks(state, branchId).filter((c) => !c.ok);
      if (failing.length) throw new ValidationError(failing.map((c) => `${c.label}: not yet.`));
      const org = orgOf(state);
      writeOrg({ ...org, profiles: { ...org.profiles, [branchId]: { ...(org.profiles[branchId] ?? {}), status: 'Active' } } });
      log('Branch status', branchId, 'Setting up', 'Active', 'Went live', actor);
      emit();
    },

    /** Deactivate or reactivate. Data is kept; the branch stops taking new records. */
    setBranchStatus(branchId: BranchId, status: 'Active' | 'Inactive', reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const before = branchView(state, branchId);
      if (before.type === 'Main' && status === 'Inactive') throw new ValidationError(['The main church cannot be deactivated.']);
      if (before.status === 'Setting up') throw new ValidationError(['A branch being set up goes live from its workspace once the checks pass.']);
      if (before.status === status) return;
      const org = orgOf(state);
      writeOrg({ ...org, profiles: { ...org.profiles, [branchId]: { ...(org.profiles[branchId] ?? {}), status } } });
      log('Branch status', branchId, before.status, status, reason.trim(), actor);
      emit();
    },

    assignPosition(branchId: BranchId, title: string, a: PositionAssignment, actor: Actor, current: string | null) {
      if (a.holder !== null && !a.holder.trim()) throw new ValidationError(['Choose a person for the position.']);
      if (a.holder && !a.start) throw new ValidationError(['A start date is required.']);
      if (a.start && a.end && a.end < a.start) throw new ValidationError(['The end date must be after the start date.']);
      const org = orgOf(state);
      writeOrg({ ...org, positions: { ...org.positions, [posKey(branchId, title)]: a } });
      log(title, branchId, current ?? 'Vacant', a.holder ? `${a.holder}${a.acting ? ` (acting: ${a.acting})` : ''}` : 'Vacant', a.holder ? `Appointed from ${a.start}${a.end ? ` to ${a.end}` : ''}` : 'Appointment ended', actor);
      emit();
    },

    addAccount(branchId: BranchId, acc: BranchAccountRef, actor: Actor) {
      if (!/^\d{4}$/.test(acc.last4)) throw new ValidationError(['Enter the last 4 digits of the account only.']);
      if (!acc.provider.trim() || !acc.name.trim()) throw new ValidationError(['Provider and account name are required.']);
      const org = orgOf(state);
      const list = [...branchView(state, branchId).accounts, acc];
      writeOrg({ ...org, accounts: { ...org.accounts, [branchId]: list } });
      log('Accounts', branchId, '', `${acc.provider} •••• ${acc.last4}`, 'Account added', actor);
      emit();
    },

    removeAccount(branchId: BranchId, last4: string, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const org = orgOf(state);
      const list = branchView(state, branchId).accounts;
      const gone = list.find((x) => x.last4 === last4);
      if (!gone) return;
      writeOrg({ ...org, accounts: { ...org.accounts, [branchId]: list.filter((x) => x !== gone) } });
      log('Accounts', branchId, `${gone.provider} •••• ${gone.last4}`, 'Removed', reason.trim(), actor);
      emit();
    },

    /** Create or update a template. Updates bump the version; branches are never changed silently. */
    saveTemplate(t: Omit<TemplateDef, 'version' | 'updatedAt' | 'updatedBy'>, reason: string, actor: Actor): TemplateDef {
      if (!t.name.trim()) throw new ValidationError(['The template needs a name.']);
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const org = orgOf(state);
      const prev = org.templates.find((x) => x.id === t.id);
      if (org.templates.some((x) => x.id !== t.id && x.name.trim().toLowerCase() === t.name.trim().toLowerCase())) throw new ValidationError(['Another template already has that name.']);
      const saved: TemplateDef = { ...t, name: t.name.trim(), version: (prev?.version ?? 0) + 1, updatedAt: nowIso(), updatedBy: actor.name };
      writeOrg({ ...org, templates: prev ? org.templates.map((x) => (x.id === t.id ? saved : x)) : [...org.templates, saved] });
      log(`Template: ${saved.name}`, 'church', prev ? `Version ${prev.version}` : '', `Version ${saved.version}`, reason.trim(), actor);
      emit();
      return saved;
    },

    /** Record that a branch reviewed a template (version), after accepting or skipping each change. */
    markTemplate(branchId: BranchId, templateId: string, version: number, summary: string, actor: Actor) {
      const org = orgOf(state);
      const before = branchView(state, branchId);
      const name = org.templates.find((x) => x.id === templateId)?.name ?? templateId;
      writeOrg({ ...org, profiles: { ...org.profiles, [branchId]: { ...(org.profiles[branchId] ?? {}), template: templateId, templateVersion: version } } });
      const was = org.templates.find((x) => x.id === before.template)?.name ?? before.template;
      log('Template', branchId, `${was} v${before.templateVersion}`, `${name} v${version}`, summary, actor);
      emit();
    },

    /* ---- roles and access (ST6, ST6B) ---- */

    /** Save a role's permissions, scope and finer actions. Nobody can change a role they hold. */
    saveRole(role: RoleDef, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      if (!role.name.trim()) throw new ValidationError(['The role needs a name.']);
      const acc = accessOf(state);
      const prev = acc.roles.find((r) => r.id === role.id);
      if (acc.roles.some((r) => r.id !== role.id && r.name.trim().toLowerCase() === role.name.trim().toLowerCase())) throw new ValidationError(['Another role already has that name.']);
      const me = actorUser(actor);
      if (me && me.assignments.some((a) => a.roleId === role.id && isLive(a))) throw new ValidationError(['You hold this role, so someone else must change it.']);
      if (me) {
        if (!managesAll(state, me)) throw new ValidationError(['Only someone who manages every branch can change roles.']);
        const mine = (m: Module) => [...new Set(me.assignments.filter((a) => isLive(a)).flatMap((a) => roleOf(state, a.roleId)?.permissions[m] ?? []))];
        const widened = MODULES.flatMap((m) => (role.permissions[m] ?? []).filter((x) => !(prev?.permissions[m] ?? []).includes(x) && (x === 'approve' || m === 'settings') && !mine(m).includes(x)).map((x) => `${MODULE_LABELS[m]}: ${ACTION_LABELS[x].toLowerCase()}`));
        if (widened.length) throw new ValidationError([`You cannot give ${widened.join(', ')} because you do not have it.`]);
      }
      // Keep only actions that apply to each module; drop empty modules.
      const permissions = Object.fromEntries(MODULES.map((m) => [m, (role.permissions[m] ?? []).filter((x) => MODULE_ACTIONS[m].includes(x))]).filter(([, v]) => (v as Action[]).length)) as RoleDef['permissions'];
      const saved: RoleDef = { ...role, name: role.name.trim(), permissions };
      writeAccess({ ...acc, roles: prev ? acc.roles.map((r) => (r.id === role.id ? saved : r)) : [...acc.roles, saved] });
      const diff = prev ? permissionDiff(prev.permissions, permissions) : 'Created';
      const scopeNote = prev && prev.defaultScope !== saved.defaultScope ? `Scope ${prev.defaultScope} → ${saved.defaultScope}` : '';
      const fineNote = prev && JSON.stringify(prev.fine ?? null) !== JSON.stringify(saved.fine ?? null) ? 'Finer actions changed' : '';
      log(`Role: ${saved.name}`, 'church', prev ? 'Previous permissions' : '', [diff, scopeNote, fineNote].filter(Boolean).join('. ') || 'No permission change', reason.trim(), actor);
      emit();
      return saved;
    },

    /** Copy a role's permissions. Sensitive access belongs to people, so nothing sensitive is copied. */
    duplicateRole(id: string, name: string, actor: Actor): RoleDef {
      const src = roleOf(state, id);
      if (!src) throw new ValidationError(['Role not found.']);
      const copy: RoleDef = { ...clone(src), id: uid('role'), name, custom: true, summary: `Copy of ${src.name}.` };
      return api.saveRole(copy, `Duplicated from ${src.name}`, actor);
    },

    /** A branch narrows a role. Only HQ can widen one, so actions outside the church role are refused. */
    setBranchRole(branchId: BranchId, roleId: string, allowed: Partial<Record<Module, Action[]>>, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const role = roleOf(state, roleId);
      if (!role) throw new ValidationError(['Role not found.']);
      const removed: Partial<Record<Module, Action[]>> = {};
      MODULES.forEach((m) => {
        const base = role.permissions[m] ?? [];
        const want = allowed[m] ?? [];
        if (want.some((x) => !base.includes(x))) throw new ValidationError(['Only HQ can widen a role. A branch can only take actions away.']);
        const gone = base.filter((x) => !want.includes(x));
        if (gone.length) removed[m] = gone;
      });
      const acc = accessOf(state);
      const before = acc.narrow[narrowKey(branchId, roleId)] ?? {};
      const narrow = { ...acc.narrow };
      if (Object.keys(removed).length) narrow[narrowKey(branchId, roleId)] = removed;
      else delete narrow[narrowKey(branchId, roleId)];
      writeAccess({ ...acc, narrow });
      const fmt = (r: Partial<Record<Module, Action[]>>) => MODULES.filter((m) => r[m]?.length).map((m) => `${MODULE_LABELS[m]}: ${r[m]!.map((x) => ACTION_LABELS[x].toLowerCase()).join(', ')}`).join('; ') || 'Same as church';
      log(`Role in branch: ${role.name}`, branchId, `Without ${fmt(before)}`, Object.keys(removed).length ? `Without ${fmt(removed)}` : 'Same as church', reason.trim(), actor);
      emit();
    },

    /** Invite a person to sign in with one role. */
    inviteUser(u: { name: string; title: string; personId?: string; contact: string; assignment: RoleAssignment }, actor: Actor): DemoUser {
      const acc = accessOf(state);
      if (!u.name.trim()) throw new ValidationError(['Choose a person.']);
      if (!u.contact.trim()) throw new ValidationError(['Enter the email or phone number for the invite.']);
      if (u.personId && acc.users.some((x) => x.personId === u.personId)) throw new ValidationError([`${u.name} can already sign in.`]);
      checkAssignment(null, u.assignment, actor);
      const initials = u.name.replace(/^(Rev\.|Mr\.|Mrs\.|Ms\.|Bro\.|Sis\.|Dr\.)\s*/, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
      const user: DemoUser = { id: uid('u'), name: u.name.trim(), initials, title: u.title, personId: u.personId, contact: u.contact.trim(), assignments: [u.assignment], twoFactor: false, status: 'Invited', lastActive: '' };
      writeAccess({ ...acc, users: [...acc.users, user] });
      log(`User: ${user.name}`, scopeOfAssignment(u.assignment), '', `Invited as ${roleOf(state, u.assignment.roleId)?.name}`, `Invite sent to ${user.contact}`, actor);
      emit();
      return user;
    },

    addAssignment(userId: string, a: RoleAssignment, actor: Actor) {
      const target = userOf(state, userId);
      if (!target) throw new ValidationError(['User not found.']);
      checkAssignment(target, a, actor);
      if (target.assignments.some((x) => x.roleId === a.roleId && isLive(x) && x.scope === a.scope && x.branchId === a.branchId)) throw new ValidationError(['They already hold this role there.']);
      updateUser(userId, (u) => ({ ...u, assignments: [...u.assignments, a] }));
      log(`User: ${target.name}`, scopeOfAssignment(a), '', `${roleOf(state, a.roleId)?.name} from ${a.start}${a.end ? ` to ${a.end}` : ''}`, 'Role added', actor);
      emit();
    },

    /** End one role on a date (today ends it now). */
    endAssignment(userId: string, index: number, end: string, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const target = userOf(state, userId);
      const a = target?.assignments[index];
      if (!target || !a) throw new ValidationError(['Role not found.']);
      if (actor.userId === userId) throw new ValidationError(['Nobody can change their own roles.']);
      if (end < a.start) throw new ValidationError(['The end date must be on or after the start date.']);
      if (a.roleId === 'super-admin' && !superAdmins(state, userId).length) throw new ValidationError(['This is the last Super Admin, so the role cannot be ended.']);
      const until = end === DEMO_TODAY ? addDays(end, -1) : end;
      updateUser(userId, (u) => ({ ...u, assignments: u.assignments.map((x, i) => (i === index ? { ...x, end: until < x.start ? x.start : until } : x)) }));
      log(`User: ${target.name}`, scopeOfAssignment(a), roleOf(state, a.roleId)?.name ?? a.roleId, end === DEMO_TODAY ? 'Ended today' : `Ends ${end}`, reason.trim(), actor);
      emit();
    },

    setUserStatus(userId: string, status: 'Active' | 'Suspended', reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const target = userOf(state, userId);
      if (!target) throw new ValidationError(['User not found.']);
      if (actor.userId === userId) throw new ValidationError(['Nobody can suspend themselves.']);
      if (status === 'Suspended' && target.assignments.some((a) => a.roleId === 'super-admin' && isLive(a)) && !superAdmins(state, userId).length) throw new ValidationError(['This is the last Super Admin, so they cannot be suspended.']);
      if (target.status === status) return;
      updateUser(userId, (u) => ({ ...u, status }));
      log(`User: ${target.name}`, 'church', target.status, status, reason.trim(), actor);
      emit();
    },

    /** Preview as is read only, but who looked at whose view is still logged. */
    logPreview(targetName: string, scope: ScopeId, actor: Actor) {
      log('Preview as', scope, '', targetName, 'Read only preview', actor);
      emit();
    },

    signOutEverywhere(userId: string, actor: Actor) {
      const target = userOf(state, userId);
      if (!target) return;
      log(`User: ${target.name}`, 'church', '', 'Signed out on every device', 'Sessions ended', actor);
      emit();
    },

    /** New sign in link; two factor has to be set up again. */
    resetAccess(userId: string, actor: Actor) {
      const target = userOf(state, userId);
      if (!target) return;
      if (actor.userId === userId) throw new ValidationError(['Use your own profile to reset your sign in.']);
      updateUser(userId, (u) => ({ ...u, twoFactor: false }));
      log(`User: ${target.name}`, 'church', target.twoFactor ? 'Two factor on' : 'Two factor off', 'New sign in link sent; two factor to set up again', 'Access reset', actor);
      emit();
    },

    grantSensitive(g: Omit<SensitiveGrant, 'id'>, actor: Actor): SensitiveGrant {
      const problems = grantProblems(state, actorUser(actor), g);
      if (g.end && g.end < g.start) problems.push('The end date must be after the start date.');
      if (problems.length) throw new ValidationError(problems);
      const acc = accessOf(state);
      const grant: SensitiveGrant = { ...g, reason: g.reason.trim(), id: uid('sg') };
      writeAccess({ ...acc, grants: [...acc.grants, grant] });
      log(`Sensitive access: ${userOf(state, g.userId)?.name}`, g.scope === 'all' ? 'church' : g.scope, '', `${SENSITIVE_LABELS[g.resource]}${g.end ? ` until ${g.end}` : ''}, approved by ${g.approvedBy}`, grant.reason, actor);
      emit();
      return grant;
    },

    revokeGrant(id: string, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const acc = accessOf(state);
      const g = acc.grants.find((x) => x.id === id);
      if (!g) return;
      writeAccess({ ...acc, grants: acc.grants.map((x) => (x.id === id ? { ...x, end: addDays(DEMO_TODAY, -1) } : x)) });
      log(`Sensitive access: ${userOf(state, g.userId)?.name}`, g.scope === 'all' ? 'church' : g.scope, SENSITIVE_LABELS[g.resource], 'Revoked', reason.trim(), actor);
      emit();
    },

    /** Quarterly access review. Removing ends the person's roles in that branch today. */
    reviewAccess(userId: string, branchId: BranchId, decision: 'kept' | 'removed', actor: Actor, quarter = quarterOf()) {
      const target = userOf(state, userId);
      if (!target) throw new ValidationError(['User not found.']);
      if (actor.userId === userId) throw new ValidationError(['Someone else must review your access.']);
      const reviewer = actorUser(actor);
      if (reviewer && !canReviewAccess(state, reviewer, branchId)) throw new ValidationError([`You do not review access for ${scopeName(branchId)}.`]);
      if (decision === 'removed') {
        target.assignments.forEach((a, i) => {
          if (isLive(a) && a.scope !== 'all' && (a.branchId === branchId || (a.branches ?? []).includes(branchId))) api.endAssignment(userId, i, DEMO_TODAY, `Access review ${quarter}`, actor);
        });
      }
      const acc = accessOf(state);
      writeAccess({ ...acc, reviews: { ...acc.reviews, [reviewKey(quarter, userId, branchId)]: { decision, by: actor.name, at: nowIso() } } });
      log(`Access review ${quarter}: ${target.name}`, branchId, '', decision === 'kept' ? 'Access confirmed' : 'Access removed', 'Quarterly review', actor);
      emit();
    },

    /* ---- approval chains (ST7) ---- */

    /** Publish a chain for the church default or one branch. Blocked while it has problems. */
    publishChain(chain: ChainDef, scope: 'church' | BranchId, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required to publish.']);
      if (scope !== 'church' && chain.churchOnly) throw new ValidationError([`${chain.name} is set by HQ for the whole church.`]);
      const problems = chainProblems(state, chain, scope);
      if (problems.length) throw new ValidationError(problems);
      const ap = approvalsOf(state);
      const before = scope === 'church' ? ap.chains.find((c) => c.id === chain.id) : ap.branch[chainKey(scope, chain.id)] ?? ap.chains.find((c) => c.id === chain.id);
      const next: ApprovalsState = scope === 'church' ? { ...ap, chains: ap.chains.map((c) => (c.id === chain.id ? clone(chain) : c)) } : { ...ap, branch: { ...ap.branch, [chainKey(scope, chain.id)]: clone(chain) } };
      writeSlice('approvals', next);
      log(`Approvals: ${chain.name}`, scope, before ? describeChain(before) : '', describeChain(chain), reason.trim(), actor);
      emit();
    },

    /* ---- pathway, follow up outcomes, exemption reasons (church wide, each change logged) ---- */

    saveStage(id: AssimStageId, label: string, patch: Partial<StageDetail>, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const pr = processesOf(state);
      const before = pr.stages[id];
      if (id === LOCKED_STAGE && patch.rule !== undefined && patch.rule !== before.rule) throw new ValidationError(['Passing out is the gate to membership. Its rule is locked.']);
      const next = { ...before, ...patch };
      const problems: string[] = [];
      if (!next.owner.trim()) problems.push('Choose an owner ministry.');
      if (!next.nextAction.trim()) problems.push('Write the next action.');
      if (problems.length) throw new ValidationError(problems);
      const fields = (Object.keys(patch) as (keyof StageDetail)[]).filter((k) => patch[k] !== before[k]);
      if (!fields.length) return;
      writeSlice('processes', { ...pr, stages: { ...pr.stages, [id]: next } });
      fields.forEach((k) => log(`Pathway: ${label} ${STAGE_FIELD[k]}`, 'church', before[k] || 'None', next[k] || 'None', reason.trim(), actor));
      emit();
    },

    saveOutcomes(outcomes: OutcomeDef[], reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const live = outcomes.filter((o) => !o.archived);
      const problems: string[] = [];
      const names = outcomes.map((o) => o.name.trim().toLowerCase());
      if (names.some((n) => !n)) problems.push('Every outcome needs a name.');
      if (new Set(names).size !== names.length) problems.push('Two outcomes have the same name.');
      if (!live.some((o) => o.closes)) problems.push('At least one outcome must close a task.');
      if (live.some((o) => o.closes && o.unreachable)) problems.push('An outcome cannot both close a task and count as unreachable.');
      if (problems.length) throw new ValidationError(problems);
      const pr = processesOf(state);
      const describe = (l: OutcomeDef[]) => l.filter((o) => !o.archived).map((o) => `${o.name}${o.closes ? ' (closes)' : o.unreachable ? ' (unreachable)' : ''}`).join(', ');
      writeSlice('processes', { ...pr, outcomes: outcomes.map((o) => ({ ...o, name: o.name.trim() })) });
      log('Follow up outcomes', 'church', describe(pr.outcomes), describe(outcomes), reason.trim(), actor);
      emit();
    },

    saveExemptions(list: { name: string; archived?: boolean }[], reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const names = list.map((e) => e.name.trim().toLowerCase());
      const problems: string[] = [];
      if (names.some((n) => !n)) problems.push('Every reason needs a name.');
      if (new Set(names).size !== names.length) problems.push('Two reasons have the same name.');
      if (!list.some((e) => !e.archived)) problems.push('Keep at least one reason.');
      if (problems.length) throw new ValidationError(problems);
      const pr = processesOf(state);
      const describe = (l: { name: string; archived?: boolean }[]) => l.filter((e) => !e.archived).map((e) => e.name).join(', ');
      writeSlice('processes', { ...pr, exemptions: list.map((e) => ({ ...e, name: e.name.trim() })) });
      log('Exemption reasons', 'church', describe(pr.exemptions), describe(list), reason.trim(), actor);
      emit();
    },

    /* ---------------- system (ST13) ---------------- */

    /** The key goes to the server; only its last four characters come back. */
    connectIntegration(id: IntegrationId, key: string, actor: Actor) {
      const sys = systemOf(state);
      const it = sys.integrations.find((i) => i.id === id);
      if (!it) throw new ValidationError(['Unknown integration.']);
      if (it.release !== 'now') throw new ValidationError([`${it.name} comes in a later release.`]);
      const problem = keyProblem(key);
      if (problem) throw new ValidationError([problem]);
      const hint = key.trim().slice(-4).toUpperCase();
      writeSlice('system', { ...sys, integrations: sys.integrations.map((i) => (i.id === id ? { ...i, connected: true, keyHint: hint, lastSync: nowIso(), lastTest: undefined } : i)) });
      log(`${it.name} connection`, 'church', it.connected ? `Key ending ${it.keyHint}` : 'Not connected', `Key ending ${hint}`, it.connected ? 'Key replaced' : 'Connected', actor);
      emit();
    },

    disconnectIntegration(id: IntegrationId, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const sys = systemOf(state);
      const it = sys.integrations.find((i) => i.id === id)!;
      writeSlice('system', { ...sys, integrations: sys.integrations.map((i) => (i.id === id ? { ...i, connected: false, keyHint: undefined, lastTest: undefined } : i)) });
      log(`${it.name} connection`, 'church', `Key ending ${it.keyHint}`, 'Not connected', reason.trim(), actor);
      emit();
    },

    /** Not a change, so it is not logged; the result shows on the card. */
    testIntegration(id: IntegrationId) {
      const sys = systemOf(state);
      const it = sys.integrations.find((i) => i.id === id)!;
      const at = nowIso();
      const lastTest = it.connected ? { at, ok: true, message: id === 'mnotify' ? 'Connected. 18,420 SMS credits left.' : 'Connected. The account can create meetings.' } : { at, ok: false, message: 'Not connected. Add a key first.' };
      state = { ...state, system: { ...sys, integrations: sys.integrations.map((i) => (i.id === id ? { ...i, lastTest, lastSync: it.connected ? at : i.lastSync } : i)) } };
      emit();
      return lastTest;
    },

    /** A new consent text is a new version; forms show the latest and records keep the version they agreed to. */
    publishConsent(text: string, reason: string, actor: Actor) {
      const sys = systemOf(state);
      const clean = text.trim();
      const problems: string[] = [];
      if (clean.length < 40) problems.push('The consent text is too short to explain how phone numbers are used.');
      if (clean === sys.consent[0]?.text) problems.push('The text has not changed.');
      if (!reason.trim()) problems.push('A reason is required.');
      if (problems.length) throw new ValidationError(problems);
      const n = (sys.consent[0]?.n ?? 0) + 1;
      writeSlice('system', { ...sys, consent: [{ n, text: clean, at: nowIso(), by: actor.name, reason: reason.trim() }, ...sys.consent] });
      log('Consent text', 'church', `Version ${n - 1}`, `Version ${n}`, reason.trim(), actor);
      emit();
    },

    setDataRequest(id: string, status: DataRequestStatus, note: string, actor: Actor) {
      const sys = systemOf(state);
      const r = sys.requests.find((x) => x.id === id);
      if (!r) throw new ValidationError(['Request not found.']);
      if (status === 'Refused' && !note.trim()) throw new ValidationError(['Say why the request is refused. The person is told.']);
      writeSlice('system', { ...sys, requests: sys.requests.map((x) => (x.id === id ? { ...x, status, note: note.trim() || x.note } : x)) });
      log(`Data request: ${r.person} (${r.kind})`, 'church', r.status, status, note.trim() || status, actor);
      emit();
    },

    signOutDevice(id: string, actor: Actor) {
      const sys = systemOf(state);
      const d = sys.devices.find((x) => x.id === id);
      if (!d) return;
      writeSlice('system', { ...sys, devices: sys.devices.filter((x) => x.id !== id) });
      log(`Signed out ${d.user}`, 'church', d.device, 'Signed out', 'Active devices', actor);
      emit();
    },

    /** Opening a sensitive record is recorded for the Data Steward. Not a change, so not in history. */
    logSensitiveView(what: string, record: string, actor: Actor) {
      const sys = systemOf(state);
      state = { ...state, system: { ...sys, views: [{ id: uid('sv'), at: nowIso(), by: actor.name, what, record }, ...sys.views].slice(0, 200) } };
      emit();
    },

    /** Exports are views, not changes: they go to the export log, not to history. */
    logExport(what: string, rows: number, actor: Actor) {
      const sys = systemOf(state);
      state = { ...state, system: { ...sys, exports: [{ id: uid('ex'), at: nowIso(), by: actor.name, what, rows }, ...sys.exports] } };
      emit();
    },

    /** The settings values, branch overrides and branch locks, as a file that can be restored. */
    exportConfig(): ConfigFile {
      return { format: CONFIG_FORMAT, version: 1, exportedAt: nowIso(), church: clone(state.church), branch: clone(state.branch) as ConfigFile['branch'], open: clone(state.open) };
    },

    /** Restore a configuration file as a new version. Every value is checked first; nothing changes if one fails. */
    restoreConfig(file: unknown, reason: string, actor: Actor): Version {
      const f = file as Partial<ConfigFile> | null;
      if (!f || f.format !== CONFIG_FORMAT || f.version !== 1 || typeof f.church !== 'object' || typeof f.branch !== 'object' || typeof f.open !== 'object') {
        throw new ValidationError(['This is not a Gracefields settings file.']);
      }
      if (!reason.trim()) throw new ValidationError(['A reason is required to restore.']);
      const problems: string[] = [];
      const check = (vals: Record<string, unknown>, sc: ScopeId) =>
        Object.entries(vals).forEach(([k, v]) => {
          const def = SETTING_MAP[k];
          if (!def) return problems.push(`Unknown setting ${k}.`);
          if (sc !== 'church' && !scopeAllowed(def, sc)) return problems.push(`${def.label} cannot differ in ${scopeName(sc)}.`);
          const err = validateValue(def, v as SettingValue);
          if (err) problems.push(sc === 'church' ? err : `${scopeName(sc)}: ${err}`);
        });
      check(f.church!, 'church');
      Object.entries(f.branch!).forEach(([sc, vals]) => {
        if (!BRANCH_IDS.includes(sc as BranchId) && sc !== 'hq') problems.push(`Unknown branch ${sc}.`);
        else check(vals ?? {}, sc as ScopeId);
      });
      if (problems.length) throw new ValidationError([...new Set(problems)].slice(0, 6));
      const snap: Snapshot = { church: f.church as Snapshot['church'], branch: f.branch as Snapshot['branch'], open: f.open as Snapshot['open'] };
      const changes: Change[] = [];
      const scopes = new Set<ScopeId>(['church', ...(Object.keys(state.branch) as ScopeId[]), ...(Object.keys(snap.branch) as ScopeId[])]);
      scopes.forEach((sc) => {
        const keys = new Set([...Object.keys(sc === 'church' ? state.church : state.branch[sc] ?? {}), ...Object.keys(sc === 'church' ? snap.church : snap.branch[sc] ?? {})]);
        keys.forEach((k) => {
          const from = rawAt(state, k, sc);
          const to = rawAt(snap, k, sc);
          if (!same(from, to)) changes.push({ key: k, scope: sc, from, to });
        });
      });
      if (!changes.length && JSON.stringify(state.open) === JSON.stringify(snap.open)) throw new ValidationError(['The file matches the current settings. Nothing to restore.']);
      state = { ...state, church: clone(snap.church), branch: clone(snap.branch), open: clone(snap.open) };
      const v = record(changes, { reason: `Restored from a settings file: ${reason.trim()}`, kind: 'restore', actor });
      emit();
      return v;
    },

    /** A branch goes back to the church default chain. */
    resetChain(branchId: BranchId, chainId: string, reason: string, actor: Actor) {
      if (!reason.trim()) throw new ValidationError(['A reason is required.']);
      const ap = approvalsOf(state);
      const own = ap.branch[chainKey(branchId, chainId)];
      if (!own) return;
      const branch = { ...ap.branch };
      delete branch[chainKey(branchId, chainId)];
      writeSlice('approvals', { ...ap, branch });
      log(`Approvals: ${own.name}`, branchId, describeChain(own), 'Church default', reason.trim(), actor);
      emit();
    },

    discard(draftIds?: string[]) {
      state = { ...state, drafts: draftIds ? state.drafts.filter((d) => !draftIds.includes(d.id)) : [] };
      emit();
    },

    /** What publishing these drafts would do, without doing it (for the review panel). */
    preview(draftIds: string[]) {
      const drafts = state.drafts.filter((d) => draftIds.includes(d.id));
      const after = snapshotOf(state);
      drafts.forEach((d) => writeRaw(after, d.key, d.scope, d.to));
      const problems = dependencyProblems(after, drafts);
      return { drafts, after, problems };
    },

    /** `simulated`: the publisher has seen the activity status simulation (required for activity rule changes). */
    publish(opts: { draftIds: string[]; reason: string; actor: Actor; effectiveAt?: string; simulated?: boolean }): Version {
      const reason = opts.reason.trim();
      if (!reason) throw new ValidationError(['A reason is required to publish.']);
      const drafts = state.drafts.filter((d) => opts.draftIds.includes(d.id));
      if (drafts.length === 0) throw new ValidationError(['Nothing to publish.']);
      const own = drafts.filter((d) => SETTING_MAP[d.key]?.secondApprover && d.by === opts.actor.name);
      if (own.length) throw new ValidationError(own.map((d) => `${SETTING_MAP[d.key].label}: another person must approve your change.`));
      if (!opts.simulated && drafts.some((d) => d.key.startsWith('activity.'))) throw new ValidationError(['Review the activity status simulation before publishing.']);
      // Two admins at once: if the stored value moved since the draft was made, stop and show the newer one.
      const conflicts = drafts.filter((d) => !same(rawAt(state, d.key, d.scope), d.from)).map((d) => ({ draft: d, current: rawAt(state, d.key, d.scope) }));
      if (conflicts.length) throw new ConflictError(conflicts);
      const { after, problems } = api.preview(opts.draftIds);
      if (problems.length) throw new ValidationError(problems);
      const changes: Change[] = drafts.map(({ key, scope, from, to }) => ({ key, scope, from, to }));
      const scheduled = !!opts.effectiveAt && opts.effectiveAt > nowIso();
      if (!scheduled) {
        state = { ...state, church: after.church, branch: after.branch };
      }
      const v = record(changes, { reason, kind: 'publish', actor: opts.actor, effectiveAt: opts.effectiveAt });
      state = { ...state, drafts: state.drafts.filter((d) => !opts.draftIds.includes(d.id)) };
      emit();
      return v;
    },

    /** Apply scheduled versions whose date has come. */
    applyDue(now = nowIso()) {
      const due = state.versions.filter((v) => v.status === 'scheduled' && v.effectiveAt <= now);
      if (!due.length) return;
      const next = snapshotOf(state);
      [...due].reverse().forEach((v) => v.changes.forEach((c) => writeRaw(next, c.key, c.scope, c.to)));
      state = {
        ...state,
        church: next.church,
        branch: next.branch,
        rev: state.rev + 1,
        versions: state.versions.map((v) => (due.includes(v) ? { ...v, status: 'live' as const } : v)),
      };
      emit();
    },

    /** Restore creates a new version with the old values. History is never deleted. */
    restore(versionId: string, reason: string, actor: Actor): Version {
      const target = state.versions.find((v) => v.id === versionId);
      if (!target) throw new ValidationError(['Version not found.']);
      if (!reason.trim()) throw new ValidationError(['A reason is required to restore.']);
      const snap = target.snapshot;
      const changes: Change[] = [];
      const scopes = new Set<ScopeId>(['church', ...(Object.keys(state.branch) as ScopeId[]), ...(Object.keys(snap.branch) as ScopeId[])]);
      scopes.forEach((sc) => {
        const keys = new Set([...Object.keys(sc === 'church' ? state.church : state.branch[sc] ?? {}), ...Object.keys(sc === 'church' ? snap.church : snap.branch[sc] ?? {})]);
        keys.forEach((k) => {
          const from = rawAt(state, k, sc);
          const to = rawAt(snap, k, sc);
          if (!same(from, to)) changes.push({ key: k, scope: sc, from, to });
        });
      });
      state = { ...state, church: clone(snap.church), branch: clone(snap.branch), open: clone(snap.open) };
      const v = record(changes, { reason: `Restored version ${target.n}: ${reason.trim()}`, kind: 'restore', actor });
      emit();
      return v;
    },

    /** Undo an edit outside the registry: its slices go back to how they were before it, logged as a new entry. */
    undo(entryId: string, reason: string, actor: Actor) {
      const entry = state.audit.find((a) => a.id === entryId);
      if (!entry?.undo) throw new ValidationError(['This change can no longer be undone here. Restore an earlier version instead.']);
      if (!reason.trim()) throw new ValidationError(['A reason is required to undo.']);
      const slices = Object.keys(entry.undo) as SliceKey[];
      slices.forEach((k) => writeSlice(k, (entry.undo![k] ?? undefined) as never));
      log(`Undid: ${entry.what}`, entry.scope, entry.to ?? '', entry.from ?? '', reason.trim(), actor);
      emit();
    },

    /** Later entries that touched the same slices, which an undo would also take back. */
    undoAlsoReverts(entryId: string): { areas: string[]; later: AuditEntry[] } {
      const i = state.audit.findIndex((a) => a.id === entryId);
      const entry = state.audit[i];
      if (!entry?.undo) return { areas: [], later: [] };
      const keys = Object.keys(entry.undo) as SliceKey[];
      const later = state.audit.slice(0, i).filter((a) => a.undo && keys.some((k) => k in a.undo!) && !a.versionId);
      return { areas: keys.map((k) => SLICE_LABEL[k]), later };
    },
  };
  return api;
}

export type SettingsStore = ReturnType<typeof createSettingsStore>;

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const scopeOfAssignment = (a: RoleAssignment): ScopeId => (a.scope === 'all' || a.scope === 'selected' || !a.branchId ? 'church' : a.branchId);

/** One line for history: "Resident Pastor > Head of Administration > General Overseer (if amount above 5,000)". */
export function describeChain(c: ChainDef): string {
  const names = c.steps.map((x) => `${positionLabel(x.position)}${x.condition ? ` (if ${x.condition.field} above ${x.condition.above.toLocaleString('en-GB')})` : ''}`);
  return `${names.join(c.order === 'parallel' ? ' + ' : ' > ')}`;
}

/** Branches inheriting vs customising a key (for "see which branches inherit" in reviews). */
export function inheritanceSplit(s: Snapshot, key: string, branches: ScopeId[]) {
  const customised = branches.filter((b) => rawAt(s, key, b) !== undefined);
  return { customised, inheriting: branches.filter((b) => !customised.includes(b)) };
}
