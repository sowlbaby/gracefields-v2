import { BRANCH_REGISTRY, BranchAccountRef, BranchRecord, BranchType, registerBranch } from './branches';
import { POSITIONS } from './people';
import { DEFAULT_TEMPLATES, TemplateDef } from './templates';
import { BranchId, Position, Snapshot } from './types';

/**
 * Branch records that admins edit in the workspace: profile, team positions, accounts,
 * and which template (and version) each branch was set up from. Kept beside the settings
 * values; maps to the branches, positions and branch_templates tables later.
 */

export type ProfileField = 'type' | 'address' | 'ghanaPost' | 'gps' | 'phone' | 'dateOpened' | 'capacity' | 'status';

export interface BranchProfilePatch extends Partial<Pick<BranchRecord, ProfileField>> {
  /** Template id; custom templates have generated ids. */
  template?: string;
  templateVersion?: number;
}

export interface PositionAssignment {
  holder: string | null;
  userId?: string;
  start?: string;
  end?: string;
  /** Someone covering during leave. */
  acting?: string;
}

export interface OrgState {
  profiles: Partial<Record<BranchId, BranchProfilePatch>>;
  /** Keyed `${branchId}|${title}`. */
  positions: Record<string, PositionAssignment>;
  accounts: Partial<Record<BranchId, BranchAccountRef[]>>;
  templates: TemplateDef[];
  /** Branches added in Settings (the nine seeded ones live in the registry). */
  added?: BranchRecord[];
}

export type WithOrg = Snapshot & { org?: OrgState };

export const BRANCH_TYPES: BranchType[] = ['Main', 'Branch', 'Church plant', 'International'];

/** Team positions shown on the organisation chart, top to bottom. */
export const TEAM_POSITIONS: { title: string; required: boolean; tier: number }[] = [
  { title: 'Resident Pastor', required: true, tier: 0 },
  { title: 'Associate Pastor', required: false, tier: 1 },
  { title: 'Church Secretary', required: true, tier: 1 },
  { title: 'Treasurer', required: true, tier: 1 },
  { title: 'Head of Ushering', required: false, tier: 2 },
  { title: 'Head of Media', required: false, tier: 2 },
  { title: 'Head of Music', required: false, tier: 2 },
  { title: 'Homecell coordinator', required: false, tier: 2 },
];

export const SEED_ORG: OrgState = {
  // Each branch records the template version it last reviewed. Branch 5 is still on
  // Standard branch version 1; version 2 is out.
  profiles: Object.fromEntries(
    BRANCH_REGISTRY.map((b) => [b.id, { templateVersion: b.id === 'branch-5' ? 1 : DEFAULT_TEMPLATES.find((t) => t.id === b.template)!.version }]),
  ),
  positions: {},
  accounts: {},
  templates: DEFAULT_TEMPLATES,
};

export const orgOf = (s: WithOrg): OrgState => s.org ?? SEED_ORG;
/** Puts branches added in Settings into the registry. Safe to call often. */
export const syncBranches = (s: WithOrg) => orgOf(s).added?.forEach(registerBranch);
export const posKey = (b: BranchId, title: string) => `${b}|${title}`;

export interface BranchView extends Omit<BranchRecord, 'template'> {
  /** A built in template id or one an admin created. */
  template: string;
  templateVersion: number;
}

/** The branch as the system uses it: registry record plus admin edits. */
export function branchView(s: WithOrg, id: BranchId): BranchView {
  syncBranches(s);
  const base = BRANCH_REGISTRY.find((b) => b.id === id)!;
  const org = orgOf(s);
  const patch = org.profiles[id] ?? {};
  const template = patch.template ?? base.template;
  return {
    ...base,
    ...patch,
    template,
    // States saved before templates existed fall back to the seeded version.
    templateVersion: patch.templateVersion ?? SEED_ORG.profiles[id]?.templateVersion ?? 1,
    accounts: org.accounts[id] ?? base.accounts,
  };
}

export const branchesOf = (s: WithOrg) => {
  syncBranches(s);
  return BRANCH_REGISTRY.map((b) => branchView(s, b.id));
};

/** Every position for every branch, with admin assignments applied. */
export function positionsOf(s: WithOrg): Position[] {
  syncBranches(s);
  const org = orgOf(s);
  const out: Position[] = [];
  BRANCH_REGISTRY.forEach((b) => {
    TEAM_POSITIONS.forEach((tp) => {
      const seeded = POSITIONS.find((p) => p.branchId === b.id && p.title === tp.title);
      const edit = org.positions[posKey(b.id, tp.title)];
      const pos: Position = seeded ? { ...seeded } : { branchId: b.id, title: tp.title, required: tp.required, holder: null };
      if (edit) Object.assign(pos, { holder: edit.holder, userId: edit.userId, start: edit.start });
      out.push(pos);
    });
  });
  return out;
}

export const positionDetail = (s: WithOrg, b: BranchId, title: string): PositionAssignment | undefined => orgOf(s).positions[posKey(b, title)];

export const residentPastorOf = (s: WithOrg, b: BranchId) => positionsOf(s).find((p) => p.branchId === b && p.title === 'Resident Pastor')?.holder ?? null;

export const templateById = (s: WithOrg, id: string) => orgOf(s).templates.find((t) => t.id === id);

/** A template update the branch has not reviewed yet. */
export function templateUpdate(s: WithOrg, id: BranchId): TemplateDef | null {
  const b = branchView(s, id);
  const t = templateById(s, b.template);
  return t && t.version > b.templateVersion ? t : null;
}
