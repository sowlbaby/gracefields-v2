import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Phone, Search, Sparkles, X } from 'lucide-react';
import { GroupsHeroCard } from '../components/groups/GroupsHeroCard';
import { MemberAvatar } from '../components/groups/groupUi';
import { toTelHref } from '../components/people/personVisuals';
import { EmptyState } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useGroups } from '../context/GroupsContext';
import { usePeople } from '../context/PeopleContext';
import { BRANCH_OPTIONS, initialsOf } from '../data/groupsData';

/** Skill chips and the recorded skills each one covers. */
const SKILL_CATEGORIES: Record<string, string[]> = {
  Music: ['Vocals', 'Drums', 'Keys', 'Choir Direction', 'Guitar'],
  Media: ['Sound', 'Livestream', 'Graphics', 'Video Editing', 'Photography', 'Design'],
  Teaching: ['Teaching', 'Preaching', 'Mentoring'],
  Accounting: ['Accounting', 'Admin'],
  IT: ['IT Support', 'Web', 'Data Entry'],
  Driving: ['Driving', 'Logistics'],
  Care: ['Counselling', 'First Aid', 'Hospitality', 'Customer Care', 'Follow up', 'Prayer'],
  Events: ['Protocol', 'Event Planning'],
  Building: ['Carpentry', 'Electrical', 'Project Management'],
};
const CHIPS = Object.keys(SKILL_CATEGORIES);
const categoryOf = (skill: string) => CHIPS.find((c) => SKILL_CATEGORIES[c].includes(skill));

/** Skills implied by serving in a group, for people known only from group rosters. */
const GROUP_SKILLS: Record<string, string[]> = {
  'grp-praise': ['Vocals', 'Keys', 'Drums', 'Guitar'],
  'grp-media': ['Sound', 'Livestream', 'Video Editing', 'Photography'],
  'grp-ushers': ['Hospitality', 'Customer Care'],
  'grp-protocol': ['Protocol', 'Event Planning'],
  'grp-akwaaba': ['Follow up', 'Hospitality'],
  'grp-finance-comm': ['Accounting', 'Admin'],
  'grp-building': ['Project Management', 'Electrical', 'Carpentry'],
  'grp-foundation': ['Teaching'],
  'grp-baptism': ['Teaching'],
  'grp-prayer-warriors': ['Prayer', 'Counselling'],
  'grp-youth': ['Mentoring', 'IT Support', 'Web'],
};
const EXTRA = ['Driving', 'Data Entry', 'First Aid', 'IT Support', 'Design'];

interface SkillPerson {
  key: string;
  name: string;
  phone: string;
  branch: string;
  skills: string[];
  groups: string[];
  profileId?: string;
}

// Who may search members by skill: everyone except members and the treasurer.
const PERMITTED = ['leadership', 'pastor', 'admin', 'leader', 'assimilation'];

export function SkillsPage() {
  const navigate = useNavigate();
  const { people } = usePeople();
  const { groups } = useGroups();
  const { roleId } = useAuthRole();
  const [chips, setChips] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [branch, setBranch] = useState('All');

  const directory = useMemo<SkillPerson[]>(() => {
    const groupsOf = (name: string) => groups.filter((g) => g.status !== 'Closed' && g.members.some((m) => m.name === name));
    const fromPeople = people
      .filter((p) => !p.categories.includes('Child'))
      .map((p) => ({ key: p.id, name: p.fullName, phone: p.phone, branch: p.branchName, skills: p.skills, groups: groupsOf(p.fullName).map((g) => g.name), profileId: p.id }));
    const seen = new Set(fromPeople.map((p) => p.name));
    const fromRosters: SkillPerson[] = [];
    groups.forEach((g) =>
      g.members.forEach((m, i) => {
        if (seen.has(m.name)) return;
        seen.add(m.name);
        const mine = groupsOf(m.name);
        const implied = [...new Set(mine.flatMap((x) => (GROUP_SKILLS[x.id] ?? []).filter((_, k) => (m.name.length + k) % 2 === 0)))];
        const extra = (m.name.length + i) % 3 === 0 ? [EXTRA[m.name.length % EXTRA.length]] : [];
        const skills = [...new Set([...implied, ...extra])];
        if (skills.length) fromRosters.push({ key: m.id, name: m.name, phone: m.phone, branch: g.branch === 'Church wide' ? 'Ahodwo (Main)' : g.branch, skills, groups: mine.map((x) => x.name) });
      }),
    );
    return [...fromPeople.filter((p) => p.skills.length), ...fromRosters];
  }, [people, groups]);

  if (!PERMITTED.includes(roleId)) {
    return (
      <div className="space-y-6 pb-10">
        <GroupsHeroCard title="Skills directory" subtitle="Find members by skill for recruitment" status={<Phase2 />} hideStandardActions />
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="Not available for your role"
          description="Members' skills are visible to pastors, admins, assimilation staff and group leaders only."
        />
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const results = directory.filter(
    (p) =>
      (branch === 'All' || p.branch === branch) &&
      (chips.length === 0 || p.skills.some((s) => chips.includes(categoryOf(s) ?? ''))) &&
      (!q || p.name.toLowerCase().includes(q) || p.skills.some((s) => s.toLowerCase().includes(q))),
  );
  const chipCount = (c: string) => directory.filter((p) => p.skills.some((s) => categoryOf(s) === c)).length;
  const toggle = (c: string) => setChips((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));

  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard
        title="Skills directory"
        subtitle="Find members by skill when recruiting for a department or event"
        status={<Phase2 />}
        tooltip="Skills come from each person's profile. People known only from group rosters show the skills their group implies."
        hideStandardActions
      />

      <div className="space-y-3 rounded-[20px] bg-white p-3 ring-1 ring-[#E6EAF2]">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a name or a skill, e.g. drums"
              aria-label="Search skills"
              className="h-11 w-full rounded-[14px] bg-[#F2F4F8] pr-4 pl-11 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]"
            />
          </label>
          <select
            aria-label="Branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="h-11 rounded-[14px] bg-[#F2F4F8] px-3 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]"
          >
            <option value="All">All branches</option>
            {BRANCH_OPTIONS.filter((b) => b !== 'Church wide').map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Skills">
          {CHIPS.map((c) => {
            const on = chips.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                  on ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#1B2A4E] hover:bg-[#E6EAF2]'
                }`}
              >
                {c}
                <span className={`text-[11px] tabular-nums ${on ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{chipCount(c)}</span>
              </button>
            );
          })}
          {chips.length > 0 && (
            <button type="button" onClick={() => setChips([])} className="inline-flex min-h-[38px] items-center gap-1 px-2 text-[12.5px] font-bold text-[#2B4373]">
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <p className="px-1 text-[12px] font-semibold text-[#8A919A]">
        {results.length} {results.length === 1 ? 'person' : 'people'}
        {chips.length > 0 && ` with ${chips.join(' or ')} skills`}
      </p>

      {results.length === 0 ? (
        <EmptyState icon={<Sparkles className="h-6 w-6" />} title="No one matches" description="Try fewer skill chips, another branch or a different word." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((p) => (
            <li key={p.key} className="gf-card flex flex-col gap-3 p-4">
              <div className="flex items-center gap-3">
                <MemberAvatar name={p.name} initials={initialsOf(p.name)} size={42} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{p.name}</p>
                  <p className="truncate text-[11.5px] text-[#5C636B]">
                    {p.branch}
                    {p.groups.length > 0 && ` · ${p.groups.slice(0, 2).join(', ')}${p.groups.length > 2 ? ` +${p.groups.length - 2}` : ''}`}
                  </p>
                </div>
                <a
                  href={toTelHref(p.phone)}
                  aria-label={`Call ${p.name}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DDE0E6] text-[#1B2A4E] hover:bg-[#F7F8FB]"
                >
                  <Phone className="h-4 w-4" />
                </a>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {p.skills.map((s) => {
                  const hit = chips.includes(categoryOf(s) ?? '') || (q.length > 1 && s.toLowerCase().includes(q));
                  return (
                    <span key={s} className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${hit ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>
                      {s}
                    </span>
                  );
                })}
              </div>
              {p.profileId && (
                <button
                  type="button"
                  onClick={() => navigate(`/people/${p.profileId}`)}
                  className="mt-auto self-start text-[12.5px] font-bold text-[#2B4373] hover:underline"
                >
                  View profile
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Phase2() {
  return <span className="rounded-full bg-[#F0A23B] px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E]">Phase 2</span>;
}
