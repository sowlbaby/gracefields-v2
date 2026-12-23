import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock, Globe, Layers, MapPin, MessageSquare, Pencil, UserPlus } from 'lucide-react';
import { AddMembersModal } from '../components/groups/AddMembersModal';
import {
  AttendanceTab,
  LeadersTab,
  MembersTab,
  OverviewTab,
  Phase2Tab,
  RequestsTab,
  RosterTab,
  SettingsTab,
  TabProps,
} from '../components/groups/GroupDetailTabs';
import { GroupsHeroCard, heroGhostButtonClass } from '../components/groups/GroupsHeroCard';
import { MessageGroupModal } from '../components/groups/MessageGroupModal';
import { AvatarStack, GroupCover, GroupIconBadge, GroupStatusPill, GroupTypePill, MemberAvatar, scheduleLabel } from '../components/groups/groupUi';
import { EmptyState } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useGroups } from '../context/GroupsContext';

type TabId = 'overview' | 'members' | 'leaders' | 'attendance' | 'requests' | 'roster' | 'activity' | 'reports' | 'settings';

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getGroup, addMembers } = useGroups();
  const { role, roleId } = useAuthRole();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [startNew, setStartNew] = useState(() => params.get('take') === '1');
  const [toast, setToast] = useState<string | null>(null);

  const group = getGroup(id);
  // Members can view their groups; everyone else with group access can manage them.
  const canManage = roleId !== 'member';

  if (!group) {
    return (
      <div className="space-y-6 pb-10">
        <GroupsHeroCard title="Group not found" subtitle="It may have been removed or the link is wrong" />
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="No such group"
          description="Go back to the groups list to find it."
          action={
            <button
              type="button"
              onClick={() => navigate('/groups')}
              className="min-h-[44px] rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white"
            >
              All groups
            </button>
          }
        />
      </div>
    );
  }

  const pending = group.requests.filter((r) => r.status === 'Pending').length;
  const tabs: { id: TabId; label: string; count?: number; tag?: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'members', label: 'Members', count: group.memberCount },
    { id: 'leaders', label: 'Leaders' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'requests', label: 'Requests', count: pending },
    ...(group.type === 'Department' ? [{ id: 'roster' as TabId, label: 'Roster' }] : []),
    { id: 'activity', label: 'Activity', tag: 'Phase 2' },
    { id: 'reports', label: 'Reports', tag: 'Phase 2' },
    { id: 'settings', label: 'Settings' },
  ];
  const requested = params.get('tab') as TabId | null;
  const tab: TabId = tabs.some((t) => t.id === requested) ? requested! : 'overview';
  const setTab = (t: string) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };

  const tabProps: TabProps = { group, canManage, by: role.personaName, toast: showToast };
  const leader = group.leaders.find((l) => l.role === 'Leader' && !l.end);

  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard
        title={group.name}
        subtitle={`${group.branch} · ${scheduleLabel(group)} · ${group.onlineLink ? 'Online' : group.locality}`}
        status={group.status !== 'Active' ? <GroupStatusPill status={group.status} /> : undefined}
        hideStandardActions
        overlapBelow
        extraActions={
          <>
            <button type="button" onClick={() => navigate('/groups')} className={heroGhostButtonClass}>
              <ArrowLeft className="h-4 w-4" />
              Groups
            </button>
            <button type="button" onClick={() => setMessaging(true)} className={heroGhostButtonClass}>
              <MessageSquare className="h-4 w-4" />
              Message group
            </button>
            {canManage && (
              <>
                <button type="button" onClick={() => setAdding(true)} className={heroGhostButtonClass}>
                  <UserPlus className="h-4 w-4" />
                  Add member
                </button>
                <button type="button" onClick={() => navigate(`/groups/${group.id}/edit`)} className={heroGhostButtonClass}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={group.status !== 'Active'}
                  onClick={() => {
                    setStartNew(true);
                    setTab('attendance');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F] disabled:opacity-50"
                >
                  <CalendarCheck className="h-4 w-4" strokeWidth={2.4} />
                  Take attendance
                </button>
              </>
            )}
          </>
        }
      />

      {/* Identity card in the group type colour, overlapping the hero */}
      <section className="relative z-10 -mt-12 mx-1 overflow-hidden rounded-[22px] border border-[#DDE0E6] bg-white shadow-[0_14px_32px_rgba(27,42,78,0.12)] sm:mx-4">
        <GroupCover id={group.id} type={group.type} accent={group.accent} className="h-16" />
        <div className="flex flex-col gap-4 px-5 pb-5 lg:flex-row lg:items-end">
          <div className="-mt-8 flex min-w-0 flex-1 items-end gap-4">
            <GroupIconBadge type={group.type} icon={group.icon} accent={group.accent} size={68} />
            <div className="min-w-0 pb-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <GroupTypePill type={group.type} />
                <span className="rounded-full bg-[#F2F4F8] px-2.5 py-[5px] text-[11px] font-bold text-[#363F48]">{group.branch}</span>
                <GroupStatusPill status={group.status} />
              </div>
              <p className="mt-1.5 line-clamp-2 text-[13px] text-[#5C636B]">{group.description}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-[12.5px] text-[#5C636B]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#2B4373]" />
              {scheduleLabel(group)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {group.onlineLink ? <Globe className="h-4 w-4 text-[#2B4373]" /> : <MapPin className="h-4 w-4 text-[#2B4373]" />}
              {group.onlineLink ? 'Online' : group.locality}
            </span>
            {leader && (
              <span className="inline-flex items-center gap-2">
                <MemberAvatar name={leader.name} initials={leader.initials} size={28} />
                <span className="font-semibold text-[#1B2A4E]">{leader.name}</span>
              </span>
            )}
            <AvatarStack people={group.members.filter((m) => m.id !== leader?.memberId)} total={Math.max(0, group.memberCount - 1)} size={28} />
          </div>
        </div>
      </section>

      {/* Group tabs */}
      <div className="gf-no-scrollbar overflow-x-auto">
        <div className="inline-flex gap-1 rounded-full bg-white p-1.5 ring-1 ring-[#E6EAF2]" role="tablist" aria-label="Group sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-bold transition-colors ${
                tab === t.id ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:bg-[#F2F4F8]'
              }`}
            >
              {t.label}
              {!!t.count && (
                <span
                  className={`rounded-full px-1.5 text-[11px] tabular-nums ${
                    t.id === 'requests' ? 'bg-[#F0A23B] text-[#1B2A4E]' : tab === t.id ? 'bg-white/20' : 'bg-[#F2F4F8]'
                  }`}
                >
                  {t.count}
                </span>
              )}
              {t.tag && <span className={`text-[10px] font-bold ${tab === t.id ? 'text-[#A6CE39]' : 'text-[#945B12]'}`}>{t.tag}</span>}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <OverviewTab {...tabProps} onTab={setTab} />}
      {tab === 'members' && <MembersTab {...tabProps} onAdd={() => setAdding(true)} />}
      {tab === 'leaders' && <LeadersTab {...tabProps} />}
      {tab === 'attendance' && (
        <AttendanceTab
          key={startNew ? 'new' : 'list'} {...tabProps} startNew={startNew} onStarted={() => {
            setStartNew(false);
            if (params.get('take')) setTab('attendance');
          }}
        />
      )}
      {tab === 'requests' && <RequestsTab {...tabProps} />}
      {tab === 'roster' && <RosterTab {...tabProps} />}
      {tab === 'activity' && (
        <Phase2Tab title="Activity" description="Programmes, events and an activity log for this group will live here." />
      )}
      {tab === 'reports' && (
        <Phase2Tab title="Reports" description="Periodic report submission with status (monthly department reports, homecell returns)." />
      )}
      {tab === 'settings' && <SettingsTab key={group.id + group.status} {...tabProps} />}

      <AddMembersModal
        group={adding ? group : null}
        onClose={() => setAdding(false)}
        onAdd={(people) => {
          addMembers(group.id, people, role.personaName);
          showToast(`${people.length === 1 ? people[0].name : `${people.length} people`} added to ${group.name}`);
        }}
      />
      <MessageGroupModal group={messaging ? group : null} onClose={() => setMessaging(false)} onSent={showToast} />

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
