import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, Inbox, MapPin, Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { GroupsHeroCard } from '../components/groups/GroupsHeroCard';
import { themeOf, GroupCover, GroupIconBadge, GroupTypePill, MemberAvatar, scheduleLabel } from '../components/groups/groupUi';
import { EmptyState, Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useGroups } from '../context/GroupsContext';
import { usePeople } from '../context/PeopleContext';
import { Group, GroupRequest, GroupType } from '../data/groupsData';
import { useGroupTypesHere, useSettingValue } from '../settings/useProcessRules';

const STATUS_STYLE: Record<GroupRequest['status'], string> = {
  Pending: 'bg-[#F0A23B]/15 text-[#945B12]',
  Approved: 'bg-[#3BA776]/12 text-[#246E4C]',
  Declined: 'bg-[#E5534B]/12 text-[#A42E27]',
};

export function JoinRequestsPage() {
  const navigate = useNavigate();
  const { groups, requestJoin, decideRequest } = useGroups();
  const { people } = usePeople();
  const { role, roleId } = useAuthRole();
  const canReview = roleId !== 'member';
  const groupTypes = useGroupTypesHere();
  const joinApproval = useSettingValue<boolean>('groups.joinApproval');
  const oneHomecell = useSettingValue<boolean>('groups.oneHomecell');

  const [mode, setMode] = useState<'browse' | 'review'>('browse');
  const [type, setType] = useState<GroupType | 'All'>('All');
  const [query, setQuery] = useState('');
  const [forPerson, setForPerson] = useState('me');
  const [asking, setAsking] = useState<Group | null>(null);
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Who the request is for: the signed in person, or someone an admin is helping.
  const directoryMe = people.find((p) => p.fullName === role.personaName);
  const other = people.find((p) => p.id === forPerson);
  const requester = other ? { name: other.fullName, phone: other.phone } : { name: role.personaName, phone: directoryMe?.phone ?? '024 000 0000' };

  const open = groups.filter((g) => g.status !== 'Closed');
  const q = query.trim().toLowerCase();
  const shown = open.filter((g) => (type === 'All' || g.type === type) && (!q || g.name.toLowerCase().includes(q) || g.locality.toLowerCase().includes(q)));
  const counts = useMemo(() => Object.fromEntries(groupTypes.map((t) => [t, open.filter((g) => g.type === t).length])), [open, groupTypes]);

  const myRequests = groups
    .flatMap((g) => g.requests.filter((r) => r.name === requester.name && r.kind !== 'Leave').map((r) => ({ g, r })))
    .sort((a, b) => (a.r.status === 'Pending' ? -1 : 0) - (b.r.status === 'Pending' ? -1 : 0));
  const myHomecell = groups.find((g) => g.type === 'Homecell' && g.status !== 'Closed' && g.members.some((m) => m.name === requester.name));

  // Leaders review their own groups; pastors and admins see every group.
  const reviewable = roleId === 'leader' ? groups.filter((g) => g.leaders.some((l) => l.name === role.personaName && !l.end)) : groups;
  const pending = reviewable.flatMap((g) => g.requests.filter((r) => r.status === 'Pending').map((r) => ({ g, r })));

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };

  const submit = () => {
    if (!asking) return;
    const transferFrom = oneHomecell && asking.type === 'Homecell' && myHomecell && myHomecell.id !== asking.id ? myHomecell.name : undefined;
    const reqId = requestJoin(asking.id, { ...requester, note: note.trim() || (transferFrom ? `Moving from ${transferFrom}.` : 'I would like to join.'), otherGroup: transferFrom });
    // Without join approval (Settings > Groups) the request is accepted straight away.
    if (!joinApproval) decideRequest(asking.id, reqId, true, 'Automatic (no approval needed)');
    showToast(joinApproval ? `${transferFrom ? 'Transfer' : 'Join'} request sent to ${asking.name} · the leader will review it` : `${requester.name} joined ${asking.name}`);
    setAsking(null);
    setNote('');
  };

  const cardState = (g: Group) => {
    if (g.members.some((m) => m.name === requester.name)) return 'member' as const;
    const latest = g.requests.find((r) => r.name === requester.name && r.kind !== 'Leave');
    return latest?.status ?? ('none' as const);
  };

  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard
        title="Join requests"
        subtitle={canReview ? 'Browse groups, request on behalf of a member, and review pending requests' : joinApproval ? 'Find a group and ask to join. The leader approves your request.' : 'Find a group and join it straight away.'}
        hideStandardActions
      />

      {canReview && (
        <div className="inline-flex gap-1 rounded-full bg-white p-1.5 ring-1 ring-[#E6EAF2]" role="tablist" aria-label="Join requests view">
          {(
            [
              ['browse', 'Browse groups'],
              ['review', 'Review requests'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${mode === id ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:bg-[#F2F4F8]'}`}
            >
              {label}
              {id === 'review' && pending.length > 0 && (
                <span className="rounded-full bg-[#F0A23B] px-1.5 text-[11px] tabular-nums text-[#1B2A4E]">{pending.length}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {mode === 'review' && canReview ? (
        <section className="gf-card p-4 sm:p-6">
          <header className="mb-4 flex items-center justify-between">
            <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">Pending across {roleId === 'leader' ? 'your groups' : 'all groups'}</h3>
            <span className="text-[12px] font-semibold text-[#8A919A]">{pending.length}</span>
          </header>
          {pending.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <ShieldCheck className="h-9 w-9 text-[#A6CE39]" />
              <p className="text-[14px] font-bold text-[#1B2A4E]">All caught up</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {pending.map(({ g, r }) => (
                <li key={r.id} className="flex flex-col gap-3 rounded-[16px] border border-[#E6EAF2] p-4 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <MemberAvatar name={r.name} initials={r.initials} size={42} />
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-bold text-[#1B2A4E]">
                        {r.name}{' '}
                        <span className="font-semibold text-[#5C636B]">
                          · {r.kind} {r.kind === 'Leave' ? '' : 'to'}{' '}
                        </span>
                        <button type="button" onClick={() => navigate(`/groups/${g.id}?tab=requests`)} className="font-bold text-[#2B4373] hover:underline">
                          {g.name}
                        </button>
                      </p>
                      <p className="text-[12px] text-[#5C636B]">
                        {r.phone} · {r.requestedAt}
                        {r.otherGroup && ` · from ${r.otherGroup}`}
                      </p>
                      {r.note && <p className="mt-1.5 text-[12.5px] text-[#363F48]">“{r.note}”</p>}
                    </div>
                  </div>
                  <div className="flex gap-2 sm:pl-[54px] lg:pl-0">
                    <button
                      type="button"
                      onClick={() => {
                        decideRequest(g.id, r.id, true, role.personaName);
                        showToast(`${r.name} ${r.kind === 'Leave' ? 'has left' : 'joined'} ${g.name} · ${r.kind === 'Leave' ? 'leave' : 'join'} date 23 Dec 2026`);
                      }}
                      className="min-h-[42px] flex-1 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] lg:flex-none"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        decideRequest(g.id, r.id, false, role.personaName);
                        showToast(`${r.kind} request declined · ${r.name}`);
                      }}
                      className="min-h-[42px] flex-1 rounded-full border border-[#DDE0E6] bg-white px-6 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB] lg:flex-none"
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <>
          <div className="gf-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Group type">
            {(['All', ...groupTypes.filter((t) => counts[t])]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={type === t}
                onClick={() => setType(t)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold ${
                  type === t ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#1B2A4E] ring-1 ring-[#E6EAF2] hover:bg-[#F7F8FB]'
                }`}
              >
                {t !== 'All' && <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: themeOf(t).cover }} />}
                {t === 'All' ? 'All' : themeOf(t).plural}
                <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${type === t ? 'bg-white/20' : 'bg-[#F2F4F8]'}`}>{t === 'All' ? open.length : counts[t]}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] sm:flex-row sm:items-center">
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search groups or localities"
                aria-label="Search groups"
                className="h-11 w-full rounded-[14px] bg-[#F2F4F8] pr-4 pl-11 text-[13px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]"
              />
            </label>
            {canReview && (
              <label className="flex items-center gap-2 pl-2 text-[12.5px] font-semibold text-[#5C636B]">
                Requesting for
                <select
                  aria-label="Requesting for"
                  value={forPerson}
                  onChange={(e) => setForPerson(e.target.value)}
                  className="h-11 min-w-0 rounded-[14px] bg-[#F2F4F8] px-3 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]"
                >
                  <option value="me">Myself ({role.personaName})</option>
                  {people
                    .filter((p) => !p.categories.includes('Child') && p.fullName !== role.personaName)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-8">
              {shown.length === 0 ? (
                <EmptyState icon={<Users className="h-6 w-6" />} title="No groups match" description="Try another type or search." />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {shown.map((g) => {
                    const state = cardState(g);
                    const full = g.memberCount >= g.capacity;
                    return (
                      <article key={g.id} className="gf-card flex flex-col overflow-hidden p-0">
                        <GroupCover id={g.id} type={g.type} accent={g.accent} className="h-14" />
                        <div className="flex flex-1 flex-col px-4 pb-4">
                          <div className="-mt-7 flex items-end gap-3">
                            <span className="relative">
                              <GroupIconBadge type={g.type} icon={g.icon} accent={g.accent} size={52} />
                            </span>
                            <GroupTypePill type={g.type} className="mb-1" />
                          </div>
                          <h3 className="mt-2 text-[15.5px] font-bold text-[#1B2A4E]">{g.name}</h3>
                          <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[#5C636B]">{g.description}</p>
                          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#5C636B]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-[#2B4373]" />
                              {scheduleLabel(g)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#2B4373]" />
                              {g.onlineLink ? 'Online' : g.locality}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5 text-[#2B4373]" />
                              {g.memberCount} members
                            </span>
                          </p>
                          <div className="mt-auto pt-4">
                            {state === 'member' ? (
                              <span className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#3BA776]/10 text-[13px] font-bold text-[#246E4C]">
                                <CheckCircle2 className="h-4 w-4" />
                                {other ? `${other.fullName.split(' ')[0]} is a member` : "You're a member"}
                              </span>
                            ) : state === 'Pending' ? (
                              <span className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#F0A23B]/15 text-[13px] font-bold text-[#945B12]">
                                <Clock className="h-4 w-4" />
                                Pending approval
                              </span>
                            ) : g.status === 'Paused' ? (
                              <span className="flex min-h-[44px] items-center justify-center rounded-full bg-[#F2F4F8] text-[13px] font-bold text-[#8A919A]">Paused for now</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setAsking(g)}
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#1B2A4E] text-[13px] font-bold text-white hover:bg-[#2B4373]"
                              >
                                <UserPlus className="h-4 w-4" />
                                {state === 'Declined' ? 'Ask again' : full ? 'Request to join (waiting list)' : 'Request to join'}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <aside className="gf-card h-fit p-5 sm:p-6 xl:col-span-4">
              <header className="mb-1 flex items-center gap-2">
                <Inbox className="h-4 w-4 text-[#2B4373]" />
                <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">{other ? `${other.fullName}'s requests` : 'My requests'}</h3>
              </header>
              <p className="mb-4 text-[12px] text-[#5C636B]">Status updates as soon as a leader approves or declines.</p>
              {myRequests.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#8A919A]">No requests yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {myRequests.map(({ g, r }) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-[14px] bg-[#F7F8FB] p-3">
                      <GroupIconBadge type={g.type} icon={g.icon} accent={g.accent} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-[#1B2A4E]">{g.name}</span>
                        <span className="block text-[11.5px] text-[#5C636B]">
                          {r.kind} · {r.requestedAt}
                          {r.decidedBy && ` · ${r.decidedBy}`}
                        </span>
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[r.status]}`}>{r.status}</span>
                    </li>
                  ))}
                </ul>
              )}
              {myHomecell && (
                <p className="mt-4 rounded-[12px] bg-[#F1F8E0] p-3 text-[12px] text-[#4A6114]">
                  {other ? `${other.fullName} is` : "You're"} in <strong>{myHomecell.name}</strong>. Asking to join another Homecell sends a transfer request.
                </p>
              )}
            </aside>
          </div>
        </>
      )}

      {asking && (
        <Modal
          open
          onClose={() => setAsking(null)}
          title={`Join ${asking.name}`}
          description={`${scheduleLabel(asking)} · ${asking.onlineLink ? 'Online' : asking.locality}`}
          icon={<UserPlus className="h-5 w-5" />}
          footer={
            <>
              <button
                type="button"
                onClick={() => setAsking(null)}
                className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]"
              >
                Cancel
              </button>
              <button type="button" onClick={submit} className="min-h-[44px] rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]">
                Send request
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <p className="text-[13px] text-[#363F48]">
              Requesting as <strong>{requester.name}</strong> ({requester.phone}). The group leader reviews requests and you'll see the result under{' '}
              {other ? 'their' : 'My'} requests.
            </p>
            {asking.type === 'Homecell' && myHomecell && myHomecell.id !== asking.id && (
              <div role="alert" className="flex gap-3 rounded-[14px] border border-[#F0A23B]/40 bg-[#FDF5E8] p-4 text-[12.5px] text-[#945B12]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  <strong>One Homecell per person.</strong> {other ? `${other.fullName} is` : "You're"} in {myHomecell.name}, so this goes as a transfer request.
                  When it's approved, membership of {myHomecell.name} ends with a leave date.
                </p>
              </div>
            )}
            <label className="block">
              <span className="text-[12px] font-bold text-[#5C636B]">Message to the leader (optional)</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="A line about yourself, or why this group"
                className="mt-1.5 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 py-3 text-[13.5px] outline-none focus:border-[#A6CE39] focus:bg-white"
              />
            </label>
          </div>
        </Modal>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
