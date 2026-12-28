import { APPROVER_POSITIONS, holdersOf } from '../../settings/approvals';
import { branchesOf, positionDetail, positionsOf, TEAM_POSITIONS } from '../../settings/org';
import type { BranchId } from '../../settings/types';
import type { OrgLevel, OrgNode } from './Organogram';

type State = Parameters<typeof positionsOf>[0] & Parameters<typeof holdersOf>[0];

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '');

/** The whole church: General Overseer, the church office, then each branch's Resident Pastor. */
export function churchOrg(state: State, openBranch?: (id: BranchId) => void): { top: OrgNode; levels: OrgLevel[] } {
  const holder = (id: string) => holdersOf(state, id as never)[0] ?? null;
  const office = APPROVER_POSITIONS.filter((p) => p.level === 'Church' && !['general-overseer', 'go-office', 'super-admin'].includes(p.id));
  const branches = branchesOf(state).filter((b) => b.status === 'Active');
  const positions = positionsOf(state);
  return {
    top: { key: 'go', title: 'General Overseer', name: holder('general-overseer'), required: true, sub: 'Whole church' },
    levels: [
      {
        label: 'Church office',
        cols: 'sm:grid-cols-3',
        nodes: office.map((p) => ({ key: p.id, title: p.label, name: holder(p.id), required: true, sub: 'Headquarters' })),
      },
      {
        label: `Branches · ${branches.length}`,
        cols: 'sm:grid-cols-2 lg:grid-cols-3',
        nodes: branches.map((b) => ({
          key: b.id,
          title: 'Resident Pastor',
          name: positions.find((p) => p.branchId === b.id && p.title === 'Resident Pastor')?.holder ?? null,
          required: true,
          sub: b.name,
          onOpen: openBranch ? () => openBranch(b.id) : undefined,
          openLabel: openBranch ? `See ${b.name}'s organogram` : undefined,
        })),
      },
    ],
  };
}

/** One branch: the Resident Pastor, the branch office, then heads of department. */
export function branchOrg(
  state: State,
  id: BranchId,
  onPosition?: (title: string, filled: boolean) => void,
): { top: OrgNode; levels: OrgLevel[] } {
  const positions = positionsOf(state).filter((p) => p.branchId === id);
  const node = (title: string): OrgNode => {
    const p = positions.find((x) => x.title === title);
    const detail = positionDetail(state, id, title);
    const since = p?.start ? `Since ${fmt(p.start)}` : '';
    const acting = detail?.acting ? `Acting: ${detail.acting}` : '';
    return {
      key: title,
      title,
      name: p?.holder ?? null,
      required: TEAM_POSITIONS.find((t) => t.title === title)?.required,
      sub: [since, acting].filter(Boolean).join(' · ') || undefined,
      onOpen: onPosition ? () => onPosition(title, Boolean(p?.holder)) : undefined,
      openLabel: onPosition ? `${p?.holder ? 'Change' : 'Assign'} ${title}` : undefined,
    };
  };
  const tier = (n: number) => TEAM_POSITIONS.filter((t) => t.tier === n).map((t) => node(t.title));
  return {
    top: tier(0)[0],
    levels: [
      { label: 'Branch office', cols: 'sm:grid-cols-3', nodes: tier(1) },
      { label: 'Heads of department', cols: 'sm:grid-cols-2 xl:grid-cols-4', nodes: tier(2) },
    ],
  };
}
