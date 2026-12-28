import { FEATURE_MAP, FEATURES } from './features';
import { SETTING_MAP } from './registry';
import { getSetting, isOpenToBranches } from './resolver';
import { BranchId, SettingValue, Snapshot } from './types';

/**
 * Branch templates (ST5): reusable starting setups. A template holds features, roles and rules.
 * Applying one never changes a branch silently: the admin accepts or skips each difference,
 * and template updates show as "Update available" on the branches that use them.
 */

export interface TemplateDef {
  id: string;
  name: string;
  description: string;
  version: number;
  /** Feature id to on or off. Features not listed are left as they are. */
  features: Record<string, boolean>;
  /** Setting key to value, for branch level rules. */
  rules: Record<string, SettingValue>;
  /** Roles this kind of branch uses (assigned in Roles and access). */
  roles: string[];
  currency?: string;
  timeZone?: string;
  builtIn: boolean;
  updatedAt: string;
  updatedBy: string;
}

/** Rule settings a template can carry: values branches are allowed to change. */
export const TEMPLATE_RULE_KEYS = [
  'followUp.firstContactHours',
  'followUp.attempts',
  'attendance.absentWorship',
  'attendance.absentSmallGroup',
  'targets.followUp',
  'targets.checkIn',
  'targets.activeMembers',
] as const;

const switchable = FEATURES.filter((f) => !f.alwaysOn && f.release === 'now');
const all = (on: boolean) => Object.fromEntries(switchable.map((f) => [f.id, on]));
const only = (ids: string[]) => Object.fromEntries(switchable.map((f) => [f.id, ids.includes(f.id)]));

const BRANCH_ROLES = ['resident-pastor', 'branch-admin', 'branch-treasurer', 'counter', 'hod', 'homecell-leader', 'akwaaba', 'akwaaba-lead', 'outreach-member', 'usher', 'service-manager', 'member'];

export const DEFAULT_TEMPLATES: TemplateDef[] = [
  {
    id: 'main',
    name: 'Main church',
    description: 'Everything on. For the main church where HQ also sits.',
    version: 1,
    features: all(true),
    rules: { 'followUp.firstContactHours': 72, 'attendance.absentWorship': 2 },
    roles: [...BRANCH_ROLES, 'associate-pastor', 'protons-coordinator', 'sherfields-coordinator', 'bible-teacher', 'event-coordinator'],
    builtIn: true,
    updatedAt: '2025-01-10T09:00:00Z',
    updatedBy: 'Mr. Nana Sarfo',
  },
  {
    id: 'standard',
    name: 'Standard branch',
    description: 'A settled branch with its own departments, Homecells and finance.',
    // Version 2 turned birthday messages on; Branch 5 is still on version 1.
    version: 2,
    features: { ...all(true), 'events.accommodation': false, 'communication.birthday': true },
    rules: { 'followUp.firstContactHours': 72, 'attendance.absentWorship': 2, 'targets.followUp': 85 },
    roles: [...BRANCH_ROLES, 'protons-coordinator', 'bible-teacher'],
    builtIn: true,
    updatedAt: '2026-11-02T10:00:00Z',
    updatedBy: 'Mrs. Joyce Badu',
  },
  {
    id: 'small',
    name: 'Small branch',
    description: 'People, attendance, visitors and basic finance.',
    version: 1,
    features: only(['visitors', 'visitors.qr', 'visitors.paper', 'attendance', 'attendance.usher', 'attendance.headcount', 'attendance.rollcall', 'finance', 'finance.sheets', 'finance.tithe', 'finance.weekly', 'communication', 'communication.bulk', 'communication.reminders']),
    rules: { 'followUp.firstContactHours': 96, 'attendance.absentWorship': 3 },
    roles: ['resident-pastor', 'branch-admin', 'branch-treasurer', 'counter', 'akwaaba', 'usher', 'member'],
    builtIn: true,
    updatedAt: '2025-01-10T09:00:00Z',
    updatedBy: 'Mr. Nana Sarfo',
  },
  {
    id: 'plant',
    name: 'Church plant',
    description: 'People and attendance only, while the plant finds its feet.',
    version: 1,
    features: only(['attendance', 'attendance.usher', 'attendance.headcount', 'visitors', 'visitors.paper']),
    rules: { 'followUp.firstContactHours': 96, 'attendance.absentWorship': 3, 'targets.activeMembers': 70 },
    roles: ['resident-pastor', 'branch-admin', 'usher', 'member'],
    builtIn: true,
    updatedAt: '2025-01-10T09:00:00Z',
    updatedBy: 'Mr. Nana Sarfo',
  },
  {
    id: 'international',
    name: 'International',
    description: 'A standard branch abroad with its own currency and time zone.',
    version: 1,
    features: { ...all(true), 'finance.transfers': false },
    rules: { 'followUp.firstContactHours': 72, 'attendance.absentWorship': 2 },
    roles: [...BRANCH_ROLES],
    currency: 'GBP',
    timeZone: 'Europe/London',
    builtIn: true,
    updatedAt: '2025-01-10T09:00:00Z',
    updatedBy: 'Mr. Nana Sarfo',
  },
];

export interface TemplateDiffRow {
  key: string;
  kind: 'feature' | 'rule';
  label: string;
  group: string;
  current: SettingValue;
  proposed: SettingValue;
}

/** What applying a template to a branch would change, one row per difference. */
export function templateDiff(state: Snapshot, t: TemplateDef, branchId: BranchId): TemplateDiffRow[] {
  const rows: TemplateDiffRow[] = [];
  Object.entries(t.features).forEach(([id, on]) => {
    const f = FEATURE_MAP[id];
    if (!f || f.alwaysOn || f.release !== 'now') return;
    // Compare the stored switch, not the effective value, so sub features are not hidden by their parent.
    const current = getSetting(state, `feature.${id}`, branchId).value === true;
    if (current !== on) rows.push({ key: `feature.${id}`, kind: 'feature', label: f.parent ? `${FEATURE_MAP[f.parent].name}: ${f.name}` : f.name, group: f.group, current, proposed: on });
  });
  Object.entries(t.rules).forEach(([key, value]) => {
    const def = SETTING_MAP[key];
    // Values HQ keeps locked are not the branch's to take from a template.
    if (!def || !isOpenToBranches(state, def)) return;
    const current = getSetting(state, key, branchId).value;
    if (JSON.stringify(current) !== JSON.stringify(value)) rows.push({ key, kind: 'rule', label: def.label, group: 'Rules', current, proposed: value });
  });
  return rows;
}

/** Features a template switches on, for "features on (n of 12)". */
export const templateFeatureCount = (t: TemplateDef, ids: string[]) => ids.filter((id) => t.features[id]).length;

