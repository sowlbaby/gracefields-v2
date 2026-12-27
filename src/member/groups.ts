import { Group } from '../data/groupsData';
import { MemberAccount } from './accounts';

/** Groups the person is in: by the sample account, by membership, or as a leader. Home uses it too, so it lives outside the Groups screen. */
export function myGroupsOf(groups: Group[], a: MemberAccount): Group[] {
  return groups.filter((g) => g.status !== 'Closed' && ((a.groupIds ?? []).includes(g.id) || g.members.some((m) => m.name === a.fullName) || g.leaders.some((l) => l.name === a.fullName && !l.end)));
}
