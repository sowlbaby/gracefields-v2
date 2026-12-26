import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Clock, LogOut, MapPin, MessageCircle, Search, User, UserPlus } from 'lucide-react';
import { useGroups } from '../../context/GroupsContext';
import { Group } from '../../data/groupsData';
import { useMemberAccount, useChatOn } from '../../member/useMemberApp';
import { MemberAccount } from '../../member/accounts';
import { showPhone } from '../../member/signin';
import { useGroupTypesHere, useSettingValue } from '../../settings/useProcessRules';
import { ErrorText, Note, Primary, Secondary, TextButton, card, field, label } from '../../components/member/memberUi';
import { nextMeeting } from './HomeTab';
import { time12 } from './ServicesTab';

/** Groups the person is in: by the sample account, by membership, or as a leader. */
export function myGroupsOf(groups: Group[], a: MemberAccount): Group[] {
  return groups.filter((g) => g.status !== 'Closed' && ((a.groupIds ?? []).includes(g.id) || g.members.some((m) => m.name === a.fullName) || g.leaders.some((l) => l.name === a.fullName && !l.end)));
}

const STATUS: Record<string, string> = { Pending: 'Pending', Approved: 'Approved', Declined: 'Not approved' };

/** M4. My groups, find a group, ask to join, leave or move. */
export function GroupsTab() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const chatOn = useChatOn();
  const { groups, requestJoin, requestLeave, decideRequest } = useGroups();
  const types = useGroupTypesHere();
  const joinApproval = useSettingValue<boolean>('groups.joinApproval');
  const oneHomecell = useSettingValue<boolean>('groups.oneHomecell');
  const [view, setView] = useState<'mine' | 'find'>('mine');
  const [type, setType] = useState('');
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  const [asking, setAsking] = useState<{ g: Group; kind: 'join' | 'leave' } | null>(null);
  const [why, setWhy] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const mine = myGroupsOf(groups, a);
  const myHomecell = mine.find((g) => g.type === 'Homecell');
  const requests = groups.flatMap((g) => g.requests.filter((r) => r.name === a.fullName).map((r) => ({ g, r })));
  const pendingFor = (g: Group) => g.requests.find((r) => r.name === a.fullName && r.status === 'Pending');
  const open = groups.filter((g) => g.status === 'Active' && !mine.includes(g) && (g.type === 'Homecell' || g.type === 'Ministry' || g.type === 'Department' || g.type === 'Prayer' || g.type === 'Class'));
  const areas = [...new Set(open.map((g) => g.locality))].sort();
  const words = q.trim().toLowerCase();
  const found = open.filter((g) => (!type || g.type === type) && (!area || g.locality === area) && (!words || `${g.name} ${g.locality} ${g.description}`.toLowerCase().includes(words)));
  const leaderOf = (g: Group) => g.leaders.find((l) => l.role === 'Leader' && !l.end) ?? g.leaders.find((l) => !l.end);
  const moving = (g: Group) => oneHomecell && g.type === 'Homecell' && myHomecell && myHomecell.id !== g.id;

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!asking) return;
    const { g, kind } = asking;
    if (kind === 'leave') {
      if (!why.trim()) return setError('Tell the leader why, in a few words.');
      requestLeave(g.id, { name: a.fullName, phone: showPhone(a.phone), note: why.trim() });
      setNote(`Your leader will see your request to leave ${g.name}.`);
    } else {
      const from = moving(g) ? myHomecell!.name : undefined;
      const id = requestJoin(g.id, { name: a.fullName, phone: showPhone(a.phone), note: why.trim() || (from ? `Moving from ${from}.` : 'I would like to join.'), otherGroup: from });
      if (!joinApproval) decideRequest(g.id, id, true, 'Automatic (no approval needed)');
      setNote(joinApproval ? `Request sent to ${g.name}. The leader will reply.` : `You have joined ${g.name}.`);
    }
    setAsking(null);
    setWhy('');
    setError('');
  };

  const groupCard = (g: Group, isMine: boolean) => {
    const leader = leaderOf(g);
    const pending = pendingFor(g);
    return (
      <li key={g.id} className={`${card} p-4`} data-group={g.id}>
        <p className="text-[13px] font-bold uppercase tracking-wide text-[#5C636B]">{g.type}</p>
        <h3 className="text-[18px] font-bold text-[#1B2A4E]">{g.name}</h3>
        {leader && <p className="flex items-center gap-2 text-[15px] text-[#363F48]"><User className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />Led by {leader.name}</p>}
        <p className="flex items-center gap-2 text-[15px] text-[#363F48]"><Clock className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />{isMine ? `Next: ${nextMeeting(g.day)} · ` : `${g.day} · `}{time12(g.time)}</p>
        <p className="flex items-center gap-2 text-[15px] text-[#363F48]"><MapPin className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />{g.locality}</p>
        {pending ? (
          <p className="mt-2 rounded-[12px] bg-[#FFF4E5] px-3 py-2 text-[15px] font-semibold text-[#8A4B00]" data-group-pending>{pending.kind === 'Leave' ? 'Request to leave sent' : 'Request sent'}. Pending.</p>
        ) : isMine ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {chatOn && <Secondary onClick={() => navigate('/mobile/member?tab=chat')} data-group-chat><MessageCircle className="h-5 w-5" aria-hidden="true" />Open chat</Secondary>}
            {!g.leaders.some((l) => l.name === a.fullName && !l.end) && <Secondary onClick={() => setAsking({ g, kind: 'leave' })} data-group-leave><LogOut className="h-5 w-5" aria-hidden="true" />Ask to leave</Secondary>}
          </div>
        ) : (
          <Primary className="mt-3" onClick={() => setAsking({ g, kind: 'join' })} data-group-join>
            {moving(g) ? <ArrowLeftRight className="h-5 w-5" aria-hidden="true" /> : <UserPlus className="h-5 w-5" aria-hidden="true" />}
            {moving(g) ? 'Ask to move here' : 'Request to join'}
          </Primary>
        )}
        {asking?.g.id === g.id && (
          <form onSubmit={send} className="mt-3 space-y-3" noValidate data-group-form>
            {asking.kind === 'join' && moving(g) && <p className="rounded-[12px] bg-[#E8ECF5] px-3 py-2 text-[15px] text-[#1B2A4E]" data-one-homecell>You can be in one Homecell. If approved, {g.name} replaces {myHomecell!.name}.</p>}
            <div>
              <label htmlFor="grp-why" className={label}>{asking.kind === 'leave' ? 'Why are you leaving?' : 'A note for the leader (optional)'}</label>
              <input id="grp-why" value={why} onChange={(e) => setWhy(e.target.value)} className={field} />
            </div>
            <ErrorText>{error}</ErrorText>
            <Primary type="submit" data-group-send>{asking.kind === 'leave' ? 'Send request to leave' : 'Send request'}</Primary>
            <Secondary onClick={() => setAsking(null)}>Cancel</Secondary>
          </form>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4" data-member-groups>
      <div role="tablist" aria-label="Groups" className="grid grid-cols-2 gap-1 rounded-full border border-[#DDE0E6] bg-white p-1">
        {(
          [
            ['mine', 'My groups'],
            ['find', 'Find a group'],
          ] as const
        ).map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`min-h-[44px] rounded-full text-[16px] font-bold ${view === id ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E]'}`} data-groups-view={id}>{l}</button>
        ))}
      </div>
      {note && <Note>{note}</Note>}

      {view === 'mine' ? (
        <>
          <ul className="space-y-3">{mine.map((g) => groupCard(g, true))}</ul>
          {!mine.length && (
            <div className={`${card} space-y-3 p-5`} data-empty>
              <p className="text-[16px] text-[#5C636B]">You are not in a group yet.</p>
              <TextButton className="-ml-3" onClick={() => setView('find')}>Find a group</TextButton>
            </div>
          )}
          {requests.length > 0 && (
            <section className={`${card} p-4`} aria-label="My requests" data-group-requests>
              <h2 className="text-[18px] font-bold text-[#1B2A4E]">My requests</h2>
              <ul className="mt-1 divide-y divide-[#E3E7EE]">
                {requests.map(({ g, r }) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-[16px] text-[#1B2A4E]">{r.kind === 'Leave' ? 'Leave' : r.kind === 'Transfer' ? 'Move to' : 'Join'} {g.name}</span>
                    <span className="text-[15px] font-bold text-[#5C636B]" data-request-status={r.status}>{STATUS[r.status]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <>
          <div className="relative">
            <label htmlFor="grp-q" className="sr-only">Search groups</label>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5C636B]" aria-hidden="true" />
            <input id="grp-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search groups" className={`${field} pl-12`} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="grp-type" className={label}>Type</label>
              <select id="grp-type" value={type} onChange={(e) => setType(e.target.value)} className={field}>
                <option value="">All types</option>
                {types.filter((t) => open.some((g) => g.type === t)).map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="grp-area" className={label}>Area</label>
              <select id="grp-area" value={area} onChange={(e) => setArea(e.target.value)} className={field}>
                <option value="">All areas</option>
                {areas.map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
          </div>
          <ul className="space-y-3">{found.map((g) => groupCard(g, false))}</ul>
          {!found.length && <p className={`${card} p-5 text-[16px] text-[#5C636B]`} data-empty>No groups match. Try another type or area.</p>}
        </>
      )}
    </div>
  );
}
