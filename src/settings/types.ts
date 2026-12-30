/**
 * Settings engine types. Everything here mirrors the suggested tables in the spec
 * (settings, setting_overrides, setting_versions, features, roles, role_assignments,
 * sensitive_grants, audit_log) so the mock store can later be swapped for an API.
 */

export type BranchId = 'ahodwo' | `branch-${number}`;
/** 'church' is the church default; 'hq' is HQ Central (finance settings only). */
export type ScopeId = 'church' | 'hq' | BranchId;

export type SettingValue = number | boolean | string | string[];

export type SettingType = 'number' | 'boolean' | 'text' | 'select' | 'list' | 'time';

/** Simple edits save straight away; high impact edits go through draft, review and publish. */
export type Risk = 'simple' | 'high';

export type Release = 'now' | 'phase2' | 'phase3';

export type PageId =
  | 'overview'
  | 'branches'
  | 'templates'
  | 'roles'
  | 'users'
  | 'positions'
  | 'approvals'
  | 'pathway'
  | 'follow-up'
  | 'activity'
  | 'people'
  | 'attendance'
  | 'groups'
  | 'services'
  | 'prayer'
  | 'finance'
  | 'communication'
  | 'portal'
  | 'profile'
  | 'words'
  | 'targets'
  | 'integrations'
  | 'security'
  | 'privacy'
  | 'import'
  | 'history'
  | 'appearance'
  | 'features';

export interface UsedIn {
  label: string;
  path: string;
}

export interface SettingDef {
  key: string;
  page: PageId;
  /** Card heading on its page (max 6 fields per card). */
  card: string;
  label: string;
  /** One line of help shown under the label. */
  help: string;
  type: SettingType;
  default: SettingValue;
  options?: string[];
  min?: number;
  max?: number;
  unit?: string;
  /** Which scopes can hold a value. 'hq' is only used by finance settings. */
  scopes: ('church' | 'branch' | 'hq')[];
  /** Initial value of HQ's "Allow branches to change" toggle. */
  openToBranches: boolean;
  /** Edited by a custom panel on its page instead of a generic row. */
  custom?: boolean;
  /** Locked for every branch, always (security, privacy, confidentiality). */
  alwaysLocked?: boolean;
  risk: Risk;
  release: Release;
  /** Build phase in which a screen starts reading this value. Until then it is shown read only. */
  wiredIn: number;
  usedIn: UsedIn[];
  keywords?: string[];
  /** Part 7: a decision the church has not made yet; the default is temporary. */
  toConfirm?: { owner: string; note: string };
  /** The server must enforce the same rule; the interface check is display only. */
  serverEnforced?: boolean;
  /** A change must be published by someone other than the person who drafted it (payment details). */
  secondApprover?: boolean;
}

export type SettingSource = 'church' | 'inherited' | 'customised' | 'locked';

export interface ResolvedSetting {
  value: SettingValue;
  source: SettingSource;
  /** What the church default is, for "From church" and "Reset to church". */
  churchValue: SettingValue;
}

/* ---------------- features ---------------- */

export type FeatureGroup = 'People' | 'Ministry' | 'Finance' | 'Engagement';

export interface FeatureDef {
  id: string;
  name: string;
  group: FeatureGroup;
  description: string;
  icon: string;
  /** Sub features belong to a parent; the parent must be on for them to work. */
  parent?: string;
  alwaysOn?: boolean;
  release: Release;
  /** Other features this one cannot run without. */
  requires?: string[];
  /** Who uses it, in plain words. */
  usedBy: string;
  /** Sidebar items hidden for a branch when the feature is off. */
  navIds?: string[];
  defaultOn: boolean;
}

/* ---------------- roles, users, grants ---------------- */

export type RoleLevel = 'Church' | 'Branch' | 'Ministry' | 'Member';

export type Module =
  | 'people'
  | 'visitors'
  | 'assimilation'
  | 'attendance'
  | 'groups'
  | 'services'
  | 'events'
  | 'prayer'
  | 'care'
  | 'finance'
  | 'communication'
  | 'reports'
  | 'settings'
  | 'portal';

export type Action = 'view' | 'create' | 'edit' | 'submit' | 'approve' | 'archive' | 'export';

export type ScopeKind = 'all' | 'selected' | 'own-branch' | 'own-groups' | 'assigned' | 'own-record';

export interface RoleDef {
  id: string;
  name: string;
  level: RoleLevel;
  defaultScope: ScopeKind;
  permissions: Partial<Record<Module, Action[]>>;
  summary: string;
  /** Finer actions (for example 'finance.reverse'). Missing means every finer action the base actions allow. */
  fine?: string[];
  /** Made by an admin (duplicate or new), not part of the built in catalogue. */
  custom?: boolean;
}

export interface RoleAssignment {
  roleId: string;
  scope: ScopeKind;
  /** Home branch for own-branch, own-groups, assigned and own-record scopes. */
  branchId?: BranchId | 'hq';
  /** For the 'selected' scope. */
  branches?: (BranchId | 'hq')[];
  groupIds?: string[];
  start: string;
  end?: string;
}

export interface DemoUser {
  id: string;
  name: string;
  initials: string;
  title: string;
  assignments: RoleAssignment[];
  twoFactor: boolean;
  status: 'Active' | 'Invited' | 'Suspended';
  lastActive: string;
  personId?: string;
  /** Email or phone the invite went to. */
  contact?: string;
}

export type SensitiveResource =
  | 'prayer.private'
  | 'care.cases'
  | 'finance.individual'
  | 'people.addresses'
  | 'children.records'
  | 'people.medical';

export interface SensitiveGrant {
  id: string;
  userId: string;
  resource: SensitiveResource;
  scope: 'all' | BranchId | 'hq';
  reason: string;
  approvedBy: string;
  start: string;
  end?: string;
}

export interface Position {
  branchId: BranchId;
  title: string;
  required: boolean;
  holder: string | null;
  userId?: string;
  start?: string;
}

/* ---------------- store records ---------------- */

export interface Change {
  key: string;
  scope: ScopeId;
  /** undefined means "no value at this level" (inherit or registry default). */
  from: SettingValue | undefined;
  to: SettingValue | undefined;
}

export interface Draft extends Change {
  id: string;
  by: string;
  at: string;
}

export interface Snapshot {
  church: Record<string, SettingValue>;
  branch: Partial<Record<ScopeId, Record<string, SettingValue>>>;
  open: Record<string, boolean>;
}

export interface Version {
  id: string;
  n: number;
  at: string;
  effectiveAt: string;
  status: 'live' | 'scheduled';
  by: string;
  reason: string;
  kind: 'save' | 'publish' | 'restore';
  changes: Change[];
  /** Full state after this version, so Restore can bring it back as a new version. */
  snapshot: Snapshot;
}

export interface AuditEntry {
  id: string;
  at: string;
  by: string;
  what: string;
  scope: ScopeId;
  from?: string;
  to?: string;
  reason?: string;
  device: string;
  versionId?: string;
  /** For edits outside the registry: the changed store slices as they were before, so the edit can be undone. */
  undo?: Partial<Record<'org' | 'access' | 'approvals' | 'processes' | 'system', unknown>>;
}
