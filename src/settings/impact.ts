import { branchIdFromName, scopeName } from './branches';
import { FEATURE_MAP, subFeatures } from './features';
import { isFeatureOn } from './resolver';
import { ScopeId } from './types';

/**
 * What turning a feature off would touch, worked out from live records before anything is saved.
 * Turning a feature off hides it and stops new records; nothing here is deleted.
 */

interface GroupLike {
  branch: string;
  type: string;
  status?: string;
  leaders: { name: string; end?: string }[];
}

export interface TaskLike {
  id: string;
  name: string;
  branch: string;
  assignedTo: string;
  homecellHandedOff?: boolean;
  closedOutcome?: string;
}

export interface FeatureImpact {
  groups: number;
  leaders: number;
  /** Open work that would lose its screen; each needs a new owner before the change is saved. */
  tasks: TaskLike[];
  lines: string[];
}

/** Group types each feature controls. */
const GROUP_TYPES: Record<string, string[] | 'all'> = {
  groups: 'all',
  'groups.homecells': ['Homecell'],
  'groups.departments': ['Department'],
  'groups.ministries': ['Ministry'],
  'groups.prayer': ['Prayer'],
  'groups.committees': ['Committee'],
  'services.bibleStudy': ['Bible study', 'Class'],
};

/** The feature that controls a group type, if any (Homecell → groups.homecells). */
export const groupTypeFeature = (type: string) => Object.entries(GROUP_TYPES).find(([, t]) => t !== 'all' && t.includes(type))?.[0];

/** Is a group shown? Hidden when Groups or its type's feature is off in the group's own branch. Its data is kept. */
export function groupShown(state: Parameters<typeof isFeatureOn>[0], g: { branch: string; type: string }): boolean {
  const b = branchIdFromName(g.branch);
  const scope: ScopeId = b && b !== 'hq' ? b : 'church';
  const feat = groupTypeFeature(g.type);
  return isFeatureOn(state, 'groups', scope) && (!feat || isFeatureOn(state, feat, scope));
}

const inScope = (branch: string, scope: ScopeId) => scope === 'church' || branchIdFromName(branch) === scope;

export function featureImpact(featureId: string, scope: ScopeId, groups: GroupLike[], tasks: TaskLike[]): FeatureImpact {
  const f = FEATURE_MAP[featureId];
  const where = scope === 'church' ? 'every branch that uses the church default' : scopeName(scope);
  const types = GROUP_TYPES[featureId];
  const hit = types ? groups.filter((g) => inScope(g.branch, scope) && (types === 'all' || types.includes(g.type))) : [];
  const leaders = new Set(hit.flatMap((g) => g.leaders.filter((l) => !l.end).map((l) => l.name))).size;

  const open = tasks.filter((t) => inScope(t.branch, scope) && !t.closedOutcome);
  const lost =
    featureId === 'visitors'
      ? open
      : featureId === 'groups' || featureId === 'groups.homecells' || featureId === 'visitors.handoff'
        ? open.filter((t) => t.homecellHandedOff)
        : [];

  const lines: string[] = [];
  if (hit.length) {
    lines.push(`${leaders} ${leaders === 1 ? 'leader loses' : 'leaders lose'} ${f.name} in ${where}.`);
    lines.push(`${hit.length} ${hit.length === 1 ? 'group is' : 'groups are'} hidden, not deleted.`);
  }
  if (lost.length) lines.push(`${lost.length} open ${lost.length === 1 ? 'task needs' : 'tasks need'} a new owner.`);
  const subs = subFeatures(featureId).filter((x) => x.release === 'now');
  if (subs.length) lines.push(`${subs.map((x) => x.name).join(', ')} also stop.`);
  lines.push(`${f.name} leaves the menu and forms for ${where}. Records are kept and come back when it is turned on again.`);
  return { groups: hit.length, leaders, tasks: lost, lines };
}
