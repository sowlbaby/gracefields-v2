import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BellOff, Calendar, Check, CheckCheck, ClipboardList, Clock, FileText, Hash, Image as ImageIcon, Info, Link2, Lock, Megaphone, Mic, MoreHorizontal, Paperclip, Pin, Plus, Search, Send, Shield, User, Users, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { buildViewer } from '../../analytics/access';
import { REPORT_MAP } from '../../analytics/reports';
import { getSetting } from '../../settings/resolver';
import { accessOf } from '../../settings/access';
import { DemoUser } from '../../settings/types';
import { getDirectory } from '../../comms/directory';
import { isCurrent, visibleTo } from '../../comms/announcements';
import {
  allChats as allChatsOf,
  answerDirect,
  approveWider,
  canModerate,
  createCustom,
  customOptions,
  directOptions,
  moderatorRemove,
  otherName,
  pausePerson,
  reportsFor,
  requestWider,
  reviewWindow,
  setBlock,
  setMemberMessages,
  setReadOnly,
  startDirect,
  canOpenCard,
  canPost,
  Chat,
  ChatCtx,
  ChatMessage,
  chatsFor,
  edit,
  EDIT_MINUTES,
  firstLink,
  isMuted,
  KIND_LABEL,
  leave,
  markRead,
  Member,
  MemberList,
  mute,
  MuteFor,
  pin,
  policyOf,
  post,
  PRIVACY_NOTICE,
  react,
  readInfo,
  removeOwn,
  report,
  setPolicy,
  tellPastor,
  turnInto,
  unreadCount,
  viewerKey,
  visibleMessages,
  youthAlerts,
  youthStatus,
} from '../../comms/chat';
import { readComms, useComms } from '../../comms/store';
import { getMember } from '../../member/session';
import { MEMBER_ACCOUNTS } from '../../member/accounts';
import { useCompact } from './compact';
import { useLowData } from '../../member/lowData';

type Filter = 'all' | 'unread' | 'groups' | 'leaders' | 'direct';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['unread', 'Unread'],
  ['groups', 'Groups'],
  ['leaders', 'Leaders'],
  ['direct', 'Direct'],
];
const EMOJI = ['👍', '🙏', '❤️', '🎉'];
/** Phone chat (T7): a label above the first message of each day. */
const dayLabel = (iso: string) => {
  const day = iso.slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  return day === today ? 'Today' : day === yesterday ? 'Yesterday' : new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Accra' });
};
const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Accra' }).toUpperCase();
const timeOf = (iso: string) => {
  const d = new Date(iso);
  const today = new Date().toISOString().slice(0, 10) === iso.slice(0, 10);
  return today ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });
};
const ghost = 'inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#D3D8E0] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50';
const ICON: Record<Chat['kind'], typeof Hash> = { church: Megaphone, branch: Megaphone, group: Users, team: Users, leaders: Shield, duty: ClipboardList, event: Calendar, direct: User, custom: Users };
const titleOf = (chat: Chat, me: string, dir: ReturnType<typeof getDirectory>) => (chat.kind === 'direct' ? otherName(chat, me, dir) : chat.name);
const closed = (chat: Chat) => !!chat.closesAt && new Date().toISOString() > chat.closesAt;

function useChat() {
  const { state, user: staffUser } = useSettings();
  // In the member app, chat runs as the person signed in, so their own age and groups decide what they see.
  const compact = useCompact();
  const signedIn = compact ? getMember().session?.userId : undefined;
  const account = signedIn && signedIn !== staffUser.id ? MEMBER_ACCOUNTS.find((a) => a.userId === signedIn) : undefined;
  const user = useMemo<DemoUser>(() => (account ? { ...staffUser, id: account.userId, name: account.fullName, assignments: [] } : staffUser), [account, staffUser]);
  const { store, write } = useComms();
  const dir = getDirectory();
  const allUsers = useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
  const ctx = (now = new Date().toISOString()): ChatCtx => ({ dir, users: allUsers, now, store: readComms().chat, safeguardingLead: String(getSetting(state, 'comm.safeguardingLead').value) });
  const save = (chat: ReturnType<typeof readComms>['chat']) => write({ ...readComms(), chat });
  return { state, user, store: store.chat, dir, ctx, save, users: allUsers };
}

export function ChatPage() {
  const { state, user, store, dir, ctx, save } = useChat();
  const me = viewerKey(user, dir);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  // In the member portal the list and the conversation take turns, as on a phone.
  const compact = useCompact();
  const wide = (cls: string) => (compact ? '' : cls);
  const moderator = canModerate(user, String(getSetting(state, 'comm.safeguardingLead').value));
  const waiting = reportsFor(store, user.name).length;
  const list = useMemo(() => chatsFor(user, { dir, users: ctx().users, store }), [user, dir, store]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = new Date().toISOString();

  useEffect(() => {
    const next = youthAlerts(ctx());
    if (next !== readComms().chat) save(next);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lastOf = (c: Chat) => store.messages.filter((m) => m.chatId === c.id).sort((a, b) => b.at.localeCompare(a.at))[0];
  const rows = list
    .filter(({ chat }) => (filter === 'groups' ? ['group', 'team', 'duty', 'event', 'custom'].includes(chat.kind) : filter === 'leaders' ? chat.kind === 'leaders' : filter === 'direct' ? chat.kind === 'direct' : filter === 'unread' ? unreadCount(chat, me, store) > 0 : true))
    .filter(({ chat }) => !q.trim() || titleOf(chat, me, dir).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => {
      const pa = a.chat.kind === 'church' || a.chat.kind === 'branch' ? 1 : 0;
      const pb = b.chat.kind === 'church' || b.chat.kind === 'branch' ? 1 : 0;
      return pb - pa || Number(closed(a.chat)) - Number(closed(b.chat)) || (lastOf(b.chat)?.at ?? '').localeCompare(lastOf(a.chat)?.at ?? '');
    });
  const phoneFilters = FILTERS.filter(([f]) => (list.some(({ chat }) => chat.kind === 'leaders') ? f !== 'unread' : f !== 'leaders'));
  const open = list.find((x) => x.chat.id === openId);
  // Removed from the group while the chat was open: access ends at once.
  const lost = openId && !open;
  const alerts = store.alerts.filter((a) => a.to === user.name);

  return (
    <div className="space-y-4">
      {alerts.length > 0 && (
        <div className="space-y-2" data-safeguarding-alerts>
          {alerts.map((a) => (
            <p key={a.id} role="alert" className="flex items-start gap-2 rounded-[12px] bg-[#FDECEA] px-3 py-2 text-[13px] font-semibold text-[#A23B2C]">
              <Shield className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Safeguarding: {a.text}
            </p>
          ))}
        </div>
      )}
      <div className={`flex overflow-hidden bg-white ${compact ? '-mx-4 -my-4 h-[calc(100dvh-56px-var(--p-bar)-var(--p-safe-top)-var(--p-safe-bottom))] lg:mx-0 lg:my-0 lg:h-[600px] lg:rounded-2xl lg:border lg:border-[#D3D8E0]' : 'h-[calc(100dvh-330px)] min-h-[520px] rounded-2xl border border-[#D3D8E0]'}`} data-chat>
        <aside className={`${openId || creating ? `hidden ${wide('lg:flex')}` : 'flex'} w-full shrink-0 flex-col border-r border-[#E3E7EE] ${wide('lg:w-[320px]')}`} aria-label="Conversations">
          {compact ? (
            // Member app (T7): search and New on one row, then up to 4 chips on one line.
            <div className="space-y-3 border-b border-p-line px-4 pb-3 pt-4">
              <div className="flex gap-2">
                <label className="relative block flex-1">
                  <span className="sr-only">Search chats</span>
                  <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" className="h-12 w-full rounded-full border border-p-field bg-p-card pl-12 pr-4 text-p-body text-p-navy placeholder:text-p-quiet focus:outline-none focus-visible:ring-2 focus-visible:ring-p-navy" />
                </label>
                <button type="button" onClick={() => setCreating(true)} aria-label="New chat" className="p-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-p-navy text-p-lemon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-chat-new>
                  <Plus className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Filter chats">
                {phoneFilters.map(([f, l]) => (
                  <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={`inline-flex h-11 shrink-0 items-center rounded-full px-4 text-p-label font-bold ${filter === f ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          ) : (
          <div className="space-y-2 border-b border-[#E3E7EE] p-3">
            <div className="flex gap-2">
              <button type="button" onClick={() => setCreating(true)} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E]" data-chat-new>
                <Plus className="h-4 w-4" aria-hidden="true" /> New
              </button>
              {moderator && (
                <button type="button" onClick={() => navigate('/communication/chat/moderation')} className={ghost} data-chat-moderation-link>
                  <Shield className="h-4 w-4" aria-hidden="true" /> Moderation{waiting ? ` · ${waiting}` : ''}
                </button>
              )}
            </div>
            <label className="relative block">
              <span className="sr-only">Search chats</span>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" className="h-11 w-full rounded-full border border-[#D3D8E0] pl-9 pr-3 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
            </label>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter chats">
              {FILTERS.map(([f, l]) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={`inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[12.5px] font-bold ${filter === f ? 'bg-[#1B2A4E] text-white' : 'bg-[#F4F6FA] text-[#363F48]'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          )}
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-chat-list>
            {!rows.length && <li className={compact ? 'p-4 text-p-body text-p-quiet' : 'p-4 text-[13px] text-[#5C636B]'}>{filter === 'direct' ? 'No direct messages yet. Use New to start one.' : 'No chats here.'}</li>}
            {rows.map(({ chat, members }) => {
              const last = lastOf(chat);
              const unread = unreadCount(chat, me, store);
              const Icon = ICON[chat.kind];
              return (
                <li key={chat.id}>
                  <button type="button" onClick={() => { setOpenId(chat.id); setDetails(false); }} aria-current={chat.id === openId ? 'true' : undefined} className={compact ? 'p-press flex min-h-[76px] w-full items-center gap-3 border-b border-p-line px-4 py-3 text-left' : `flex min-h-[64px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-[#F7F8FB] ${chat.id === openId ? 'bg-[#F1F8E0]' : ''}`} data-chat-row={chat.id}>
                    <span className={`flex ${compact ? 'h-12 w-12' : 'h-10 w-10'} shrink-0 items-center justify-center rounded-full ${chat.kind === 'leaders' ? 'bg-[#2B4373] text-white' : chat.kind === 'church' || chat.kind === 'branch' ? 'bg-[#1B2A4E] text-[#A6CE39]' : 'bg-[#E8ECF5] text-[#2B4373]'}`}>
                      <Icon className={compact ? 'h-6 w-6' : 'h-4.5 w-4.5'} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate font-bold ${compact ? 'text-p-body text-p-navy' : 'text-[13.5px] text-[#1B2A4E]'}`}>{titleOf(chat, me, dir)}</span>
                        <span className={`shrink-0 ${compact ? 'text-p-label text-p-quiet' : 'text-[11px] text-[#8A919A]'}`}>{last ? timeOf(last.at) : ''}</span>
                      </span>
                      <span className={`flex items-center justify-between gap-2 ${compact ? 'mt-0.5' : ''}`}>
                        <span className={`truncate ${compact ? 'text-p-label text-p-quiet' : 'text-[12.5px] text-[#5C636B]'}`}>{last ? (last.removed ? 'Message removed' : `${last.authorName.split(' ').slice(-1)[0]}: ${last.text || last.file?.name || last.card?.title}`) : `${members.members.length.toLocaleString('en-GH')} members`}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          {closed(chat) && <Lock className="h-3.5 w-3.5 text-[#8A919A]" aria-label="Closed" />}
                          {chat.kind === 'direct' && store.dms.some((t) => t.id === chat.id && t.status === 'pending' && t.to === me) && <span className="rounded-full bg-[#FFF6E5] px-1.5 text-[10.5px] font-bold text-[#8A5A00]">Request</span>}
                          {isMuted(store, chat.id, me, now) && <BellOff className="h-3.5 w-3.5 text-[#8A919A]" aria-label="Muted" />}
                          {unread > 0 && <span className={`rounded-full bg-[#A6CE39] text-center font-bold text-[#1B2A4E] ${compact ? 'min-w-6 px-2 text-p-label' : 'min-w-[20px] px-1.5 text-[11px]'}`}>{unread}</span>}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
        <section className={`${openId || creating ? 'flex' : `hidden ${wide('lg:flex')}`} min-w-0 flex-1 flex-col`} aria-label="Conversation">
          {lost ? (
            <div className="m-auto max-w-[360px] p-6 text-center" data-chat-lost>
              <p className="text-[15px] font-bold text-[#1B2A4E]">You are no longer in this chat.</p>
              <p className="mt-1 text-[13px] text-[#5C636B]">You were removed from the group, so the chat closed.</p>
              <button type="button" onClick={() => setOpenId(null)} className={`${ghost} mt-3`}>
                Back to chats
              </button>
            </div>
          ) : creating ? (
            <NewChat
              onCancel={() => setCreating(false)}
              onOpen={(id) => {
                setCreating(false);
                setOpenId(id);
              }}
            />
          ) : open ? (
            <Conversation key={open.chat.id} chat={open.chat} members={open.members} me={open.me} details={details} setDetails={setDetails} onBack={() => setOpenId(null)} state={state} />
          ) : (
            <div className="m-auto p-6 text-center text-[13.5px] text-[#5C636B]">Choose a chat.</div>
          )}
        </section>
      </div>
    </div>
  );
}

function Status({ m, info, onNavy }: { m: ChatMessage; info: { count: number; names?: string[] }; onNavy?: boolean }) {
  if (m.status === 'Failed') return null;
  const read = info.count > 0;
  const Icon = m.status === 'Sending' ? Clock : read || m.status === 'Delivered' ? CheckCheck : Check;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] ${onNavy ? 'text-p-on-navy-quiet' : 'text-[#5C636B]'}`} data-msg-status>
      <Icon className={`h-3.5 w-3.5 ${read ? (onNavy ? 'text-p-lemon' : 'text-[#2F7D4F]') : ''}`} aria-hidden="true" />
      {read ? `Read by ${info.count}` : m.status}
      {info.names && info.names.length > 0 && <span title={info.names.join(', ')}>: {info.names.slice(0, 3).join(', ')}{info.names.length > 3 ? '…' : ''}</span>}
    </span>
  );
}

function Conversation({ chat, members, me, details, setDetails, onBack, state }: { chat: Chat; members: MemberList; me: Member; details: boolean; setDetails: (v: boolean) => void; onBack: () => void; state: ReturnType<typeof useSettings>['state'] }) {
  const { user, store, dir, ctx, save } = useChat();
  const compact = useCompact();
  // Low data mode: the link stays in the text, without a preview.
  const lowData = useLowData().on;
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [important, setImportant] = useState(false);
  const [file, setFile] = useState<ChatMessage['file']>();
  const [card, setCard] = useState<ChatMessage['card']>();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [nudge, setNudge] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [reporting, setReporting] = useState<{ id: string; reason: string; about: 'child' | 'harm' | 'other' } | null>(null);
  const [find, setFind] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const can = canPost(chat, user, ctx(), members);
  const thread = chat.kind === 'direct' ? store.dms.find((t) => t.id === chat.id) : undefined;
  const leader = me.role !== 'Member';
  const youth = youthStatus(chat, members, dir);
  const messages = visibleMessages(chat, me, store).filter((m) => !find || m.text.toLowerCase().includes(find.toLowerCase()));
  const viewer = useMemo(() => buildViewer(state, user), [state, user]);
  const canReport = (id: string) => !!REPORT_MAP[id] && viewer.tabs[REPORT_MAP[id].tab];

  useEffect(() => {
    save(markRead(readComms().chat, chat.id, me.key, new Date().toISOString()));
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [chat.id, me.key, store.messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = (r: { ok: true; store: typeof store } | { ok: false; error: string }, okText?: string) => {
    if (!r.ok) return setNote({ ok: false, text: r.error });
    save(r.store);
    setNote(okText ? { ok: true, text: okText } : null);
  };

  const send = (sendPrivateAnyway = false, id = `m-${Date.now()}-${me.key}`) => {
    const r = post(chat, user, { id, text, file, card, replyTo: replyTo?.id, important, sendPrivateAnyway, offline: typeof navigator !== 'undefined' && !navigator.onLine }, ctx());
    if (!r.ok) {
      if (r.nudge) return setNudge(true);
      return setNote({ ok: false, text: r.error });
    }
    save(r.store);
    setText('');
    setFile(undefined);
    setCard(undefined);
    setReplyTo(null);
    setImportant(false);
    setNudge(false);
    setNote(null);
  };
  const retry = (m: ChatMessage) => {
    const r = post(chat, user, { id: m.id, text: m.text, file: m.file, card: m.card, replyTo: m.replyTo, important: m.important, sendPrivateAnyway: true, offline: !navigator.onLine }, ctx());
    if (r.ok) save(r.store);
    else setNote({ ok: false, text: r.error });
  };

  const announcement = visibleTo(readComms().announcements, user, dir).find((a) => isCurrent(a, new Date().toISOString()));
  const CARDS: NonNullable<ChatMessage['card']>[] = [
    { kind: 'service', title: 'Christmas Day service · Fri 25 Dec, 8:30 AM', path: '/services' },
    { kind: 'event', title: 'Watch Night · Thu 31 Dec, 9 PM', path: '/services/events' },
    { kind: 'duty', title: 'My duty · Sun 27 Dec', path: '/services', keys: [me.key] },
    { kind: 'report', title: 'Monday branch summary', path: '/analytics/reports/open/monday-summary', ref: 'monday-summary' },
    ...(announcement ? [{ kind: 'announcement' as const, title: announcement.title, path: '/communication/announcements' }] : []),
  ];

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Member app: navy, so it reads as one header with the page bar above (inner page header). */}
        <header className={compact ? 'flex items-center gap-2 bg-p-navy px-3 pb-3 text-p-on-navy' : 'flex items-center gap-2 border-b border-[#E3E7EE] px-3 py-2'}>
          <button type="button" onClick={onBack} aria-label="Back to chats" className={compact ? 'p-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-p-on-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-lemon' : 'flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA] lg:hidden'}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className={compact ? 'truncate text-p-lead font-bold text-p-on-navy' : 'truncate text-[15px] font-bold text-[#1B2A4E]'} data-chat-title>
              {titleOf(chat, me.key, dir)}
            </h2>
            <p className={compact ? 'truncate text-p-label text-p-on-navy-quiet' : 'truncate text-[12px] text-[#5C636B]'}>
              {KIND_LABEL[chat.kind]}
              {chat.youth ? ' · Youth' : ''}
              {chat.kind === 'direct' ? '' : ` · ${members.members.length.toLocaleString('en-GH')} members`}
              {closed(chat) ? ' · Closed' : store.readOnly.includes(chat.id) ? ' · Read only' : ''}
            </p>
          </div>
          <button type="button" aria-label="Search this chat" onClick={() => setFind(find === null ? '' : null)} className={`flex h-11 w-11 items-center justify-center rounded-full ${compact ? 'focus-visible:outline-2 focus-visible:outline-p-lemon' : 'hover:bg-[#F4F6FA]'}`}>
            <Search className={`h-5 w-5 ${compact ? 'text-p-on-navy' : 'text-[#2B4373]'}`} />
          </button>
          <button type="button" aria-label="Chat details" aria-expanded={details} onClick={() => setDetails(!details)} className={`flex h-11 w-11 items-center justify-center rounded-full ${compact ? 'focus-visible:outline-2 focus-visible:outline-p-lemon' : 'hover:bg-[#F4F6FA]'}`}>
            <Info className={`h-5 w-5 ${compact ? 'text-p-on-navy' : 'text-[#2B4373]'}`} />
          </button>
        </header>
        {find !== null && (
          <div className="border-b border-[#E3E7EE] p-2">
            <input autoFocus aria-label="Search messages" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search messages" className="h-11 w-full rounded-full border border-[#D3D8E0] px-4 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
          </div>
        )}
        {thread?.status === 'pending' && thread.to === me.key && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[#F2D9A6] bg-[#FFF6E5] px-3 py-2 text-[13px] font-semibold text-[#8A5A00]" data-dm-request>
            <span className="flex-1">{otherName(chat, me.key, dir)} wants to message you. You share a group.</span>
            <button type="button" onClick={() => save(answerDirect(readComms().chat, chat.id, me.key, false))} className={ghost}>
              Decline
            </button>
            <button type="button" onClick={() => save(answerDirect(readComms().chat, chat.id, me.key, true))} className="inline-flex h-11 items-center rounded-full bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E]">
              Accept
            </button>
          </div>
        )}
        {!store.noticeSeen.includes(me.key) && (
          <div className="flex items-start gap-2 border-b border-[#E3E7EE] bg-[#F3F6FC] px-3 py-2 text-[12.5px] text-[#1B2A4E]" data-privacy-notice>
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2B4373]" aria-hidden="true" />
            <span className="flex-1">{PRIVACY_NOTICE}</span>
            <button type="button" onClick={() => save({ ...readComms().chat, noticeSeen: [...readComms().chat.noticeSeen, me.key] })} className="inline-flex h-9 items-center rounded-full bg-white px-3 text-[12px] font-bold text-[#1B2A4E]">
              Got it
            </button>
          </div>
        )}
        {messages.some((m) => m.pinned && !m.removed) && (
          <div className="flex items-center gap-2 border-b border-[#E3E7EE] bg-[#FFFBF2] px-3 py-2 text-[12.5px] text-[#1B2A4E]">
            <Pin className="h-3.5 w-3.5 shrink-0 text-[#8A5A00]" aria-hidden="true" />
            <span className="truncate">{messages.filter((m) => m.pinned && !m.removed).at(-1)!.text}</span>
          </div>
        )}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F7F8FB] p-3" data-messages>
          {!messages.length && <p className="p-4 text-center text-[13px] text-[#5C636B]">{find ? 'No messages match.' : 'No messages yet.'}</p>}
          {messages.map((m, i) => {
            const mine = m.authorKey === me.key;
            // T7 on phones: own messages navy with white text, others white with a border, and a label for each day.
            const navy = compact && mine;
            const newDay = compact && (i === 0 || messages[i - 1].at.slice(0, 10) !== m.at.slice(0, 10));
            const info = readInfo(m, me, dir);
            const parent = m.replyTo ? store.messages.find((x) => x.id === m.replyTo) : undefined;
            const link = !m.removed && !lowData && firstLink(m.text);
            const canEdit = mine && !m.removed && Date.now() - Date.parse(m.at) < EDIT_MINUTES * 60000;
            return (
              <Fragment key={m.id}>
              {newDay && <p className="pt-1 text-center" data-day-label><span className="inline-block rounded-full bg-p-card px-3 py-1 text-p-label font-bold text-p-quiet">{dayLabel(m.at)}</span></p>}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`} data-message={m.id}>
                <div className={`relative max-w-[86%] px-3 py-2 ${compact ? (navy ? 'rounded-[18px] rounded-br-[6px] bg-p-navy' : 'rounded-[18px] rounded-bl-[6px] border border-p-line bg-p-card') : `rounded-[16px] sm:max-w-[70%] ${mine ? 'bg-[#E8F3CC]' : 'bg-white'} shadow-sm`}`} data-mine={mine ? 'yes' : 'no'}>
                  <div className="flex items-center gap-2">
                    <span className={`text-[12px] font-bold ${navy ? 'text-p-lemon' : 'text-[#2B4373]'}`}>{mine ? 'You' : m.authorName}</span>
                    {m.important && <span className="rounded-full bg-[#FFF6E5] px-2 text-[10.5px] font-bold text-[#8A5A00]">Important</span>}
                    {m.pinned && <Pin className="h-3 w-3 text-[#8A5A00]" aria-label="Pinned" />}
                    <span className={`ml-auto text-[11px] ${navy ? 'text-p-on-navy-quiet' : compact ? 'text-p-quiet' : 'text-[#8A919A]'}`}>{compact ? clock(m.at) : timeOf(m.at)}</span>
                  </div>
                  {parent && <p className="mt-1 truncate border-l-2 border-[#A6CE39] pl-2 text-[12px] text-[#5C636B]">{parent.removed ? 'Message removed' : `${parent.authorName}: ${parent.text}`}</p>}
                  {m.removed ? (
                    <p className={`mt-1 text-[13px] italic ${compact ? 'text-p-quiet' : 'text-[#8A919A]'}`}>{m.removed === 'moderator' ? 'Message removed by an admin' : 'Message removed'}</p>
                  ) : editing?.id === m.id ? (
                    <div className="mt-1 space-y-1">
                      <textarea aria-label="Edit message" value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} rows={2} className="w-full rounded-[10px] border border-[#D3D8E0] p-2 text-[13.5px]" />
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setEditing(null)} className="text-[12px] font-bold text-[#5C636B]">Cancel</button>
                        <button type="button" onClick={() => { apply(edit(readComms().chat, m.id, me.key, editing.text, new Date().toISOString())); setEditing(null); }} className="text-[12px] font-bold text-[#2B4373]">Save</button>
                      </div>
                    </div>
                  ) : (
                    m.text && (
                      <p className={`mt-1 whitespace-pre-wrap break-words ${compact ? 'text-p-body' : 'text-[13.5px]'} ${navy ? 'text-p-on-navy' : 'text-[#1B2A4E]'}`}>
                        {m.text.split(/(@\w+(?: [A-Z]\w+)?)/g).map((part, k) => (part.startsWith('@') ? <strong key={k} className="text-[#2B4373]">{part}</strong> : part))}
                        {m.editedAt && <span className={`ml-1 text-[11px] ${compact ? 'text-p-quiet' : 'text-[#8A919A]'}`}>Edited</span>}
                      </p>
                    )
                  )}
                  {link && (
                    <p className="mt-1.5 flex items-center gap-1.5 rounded-[10px] bg-[#F4F6FA] px-2 py-1.5 text-[12px] text-[#2B4373]" data-link-preview>
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> {link}
                    </p>
                  )}
                  {m.file && !m.removed && (
                    <p className="mt-1.5 flex items-center gap-1.5 rounded-[10px] bg-[#F4F6FA] px-2 py-1.5 text-[12px] font-semibold text-[#2B4373]">
                      {m.file.kind === 'photo' ? <ImageIcon className="h-3.5 w-3.5" /> : m.file.kind === 'voice' ? <Mic className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                      {m.file.name} · {m.file.sizeMb} MB
                    </p>
                  )}
                  {m.card && !m.removed && (
                    <div className="mt-1.5 rounded-[12px] border border-[#D3D8E0] bg-white p-2" data-share-card={m.card.kind}>
                      <p className={`text-[11px] font-bold uppercase tracking-wide ${compact ? 'text-p-quiet' : 'text-[#8A919A]'}`}>{m.card.kind}</p>
                      <p className="text-[13px] font-bold text-[#1B2A4E]">{m.card.title}</p>
                      {canOpenCard(m.card, me.key, canReport) ? (
                        <Link to={m.card.path} className="mt-1 inline-flex h-9 items-center text-[12.5px] font-bold text-[#2B4373] underline">
                          Open
                        </Link>
                      ) : (
                        <p className="mt-1 text-[12px] text-[#5C636B]">You do not have access to this.</p>
                      )}
                    </div>
                  )}
                  {Object.entries(m.reactions).some(([, ks]) => ks.length) && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {Object.entries(m.reactions).filter(([, ks]) => ks.length).map(([e, ks]) => (
                        <button key={e} type="button" onClick={() => save(react(readComms().chat, m.id, me.key, e))} aria-pressed={ks.includes(me.key)} className={`inline-flex h-7 items-center gap-1 rounded-full px-2 text-[12px] ${ks.includes(me.key) ? 'bg-[#A6CE39]/40' : 'bg-[#F4F6FA]'}`}>
                          {e} {ks.length}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-1 flex items-center justify-between gap-2">
                    {m.removed ? (
                      <span />
                    ) : mine && m.status === 'Failed' ? (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#A23B2C]" data-msg-failed>
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Failed
                        <button type="button" onClick={() => retry(m)} className="ml-1 underline">
                          Retry
                        </button>
                      </span>
                    ) : mine ? (
                      <Status m={m} info={info} onNavy={navy} />
                    ) : (
                      <span />
                    )}
                    {!m.removed && (
                      <button type="button" aria-label="Message actions" aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)} className={`flex h-8 w-8 items-center justify-center rounded-full ${navy ? 'text-p-on-navy-quiet hover:bg-p-blue' : 'text-[#5C636B] hover:bg-[#F4F6FA]'}`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {menu === m.id && (
                    <div className={`mt-1 flex flex-wrap gap-1 ${navy ? 'rounded-[12px] bg-p-card p-1.5' : 'border-t border-[#E3E7EE] pt-1.5'}`} role="menu" data-msg-menu>
                      {EMOJI.map((e) => (
                        <button key={e} type="button" role="menuitem" aria-label={`React ${e}`} onClick={() => { save(react(readComms().chat, m.id, me.key, e)); setMenu(null); }} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
                          {e}
                        </button>
                      ))}
                      {can.ok && <MenuItem onClick={() => { setReplyTo(m); setMenu(null); }}>Reply</MenuItem>}
                      {canEdit && <MenuItem onClick={() => { setEditing({ id: m.id, text: m.text }); setMenu(null); }}>Edit</MenuItem>}
                      {mine && <MenuItem onClick={() => { apply(removeOwn(readComms().chat, m.id, me.key)); setMenu(null); }}>Delete</MenuItem>}
                      {!mine && leader && chat.kind !== 'direct' && <MenuItem onClick={() => { apply(moderatorRemove(readComms().chat, chat, m.id, me, new Date().toISOString()), 'Message removed by an admin.'); setMenu(null); }}>Remove</MenuItem>}
                      {leader && <MenuItem onClick={() => { apply(pin(readComms().chat, chat, m.id, me)); setMenu(null); }}>{m.pinned ? 'Unpin' : 'Pin'}</MenuItem>}
                      {leader && <MenuItem onClick={() => { save(turnInto(readComms().chat, 'follow-up', m, me.key, new Date().toISOString())); setNote({ ok: true, text: 'Follow up task created.' }); setMenu(null); }}>Follow up task</MenuItem>}
                      {leader && <MenuItem onClick={() => { save(turnInto(readComms().chat, 'event-reminder', m, me.key, new Date().toISOString())); setNote({ ok: true, text: 'Event reminder created.' }); setMenu(null); }}>Event reminder</MenuItem>}
                      <MenuItem onClick={() => { save(tellPastor(readComms().chat, chat, m, me, ctx())); setNote({ ok: true, text: 'Sent privately to the pastor. Nothing was posted in the chat.' }); setMenu(null); }}>Tell a pastor</MenuItem>
                      {!mine && <MenuItem onClick={() => { setReporting({ id: m.id, reason: '', about: 'other' }); setMenu(null); }}>Report</MenuItem>}
                    </div>
                  )}
                  {reporting?.id === m.id && (
                    <div className="mt-2 space-y-2 rounded-[12px] border border-[#F2C4BE] bg-[#FDF2F0] p-2" data-report-form>
                      <label className="block text-[12px] font-bold text-[#363F48]">
                        What is wrong?
                        <input value={reporting.reason} onChange={(e) => setReporting({ ...reporting, reason: e.target.value })} className="mt-1 h-11 w-full rounded-[10px] border border-[#D3D8E0] bg-white px-2 text-[13px] font-normal" />
                      </label>
                      <label className="block text-[12px] font-bold text-[#363F48]">
                        Is it about
                        <select value={reporting.about} onChange={(e) => setReporting({ ...reporting, about: e.target.value as 'child' | 'harm' | 'other' })} className="mt-1 h-11 w-full rounded-[10px] border border-[#D3D8E0] bg-white px-2 text-[13px] font-normal">
                          <option value="other">Something else</option>
                          <option value="child">A child</option>
                          <option value="harm">Someone at risk of harm</option>
                        </select>
                      </label>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setReporting(null)} className={ghost}>Cancel</button>
                        <button
                          type="button"
                          onClick={() => {
                            const r = report(readComms().chat, chat, m.id, me.key, reporting.reason, reporting.about, ctx());
                            if (!r.ok) return setNote({ ok: false, text: r.error });
                            save(r.store);
                            setReporting(null);
                            setNote({ ok: true, text: `Reported to the ${r.report.toRole.toLowerCase()}, ${r.report.to}. Only the reported message and the 10 before and after can be reviewed.` });
                          }}
                          className="inline-flex h-11 items-center rounded-full bg-[#C0392B] px-4 text-[13px] font-bold text-white"
                        >
                          Report
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              </Fragment>
            );
          })}
          <div ref={bottom} />
        </div>
        {note && (
          <p role={note.ok ? 'status' : 'alert'} className={`border-t px-3 py-2 text-[12.5px] font-semibold ${note.ok ? 'border-[#E3E7EE] text-[#2B4373]' : 'border-[#F2C4BE] bg-[#FDF2F0] text-[#A23B2C]'}`} data-chat-note>
            {note.text}
          </p>
        )}
        {nudge && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#F2D9A6] bg-[#FFF6E5] px-3 py-2 text-[13px] font-semibold text-[#8A5A00]" role="alert" data-private-nudge>
            <span className="flex-1">This looks private. Send it to a pastor instead?</span>
            <button
              type="button"
              onClick={() => {
                save(tellPastor(readComms().chat, chat, { id: `draft-${Date.now()}`, chatId: chat.id, authorKey: me.key, authorName: me.name, at: new Date().toISOString(), text, reactions: {}, mentions: [], status: 'Sent', readBy: [] }, me, ctx()));
                setText('');
                setNudge(false);
                setNote({ ok: true, text: 'Sent privately to the pastor. Nothing was posted in the chat.' });
              }}
              className={ghost}
            >
              Tell a pastor instead
            </button>
            <button type="button" onClick={() => send(true)} className={ghost}>
              Send anyway
            </button>
          </div>
        )}
        <footer className="border-t border-[#E3E7EE] p-2">
          {!can.ok ? (
            <p className="flex items-center gap-2 px-2 py-2 text-[13px] text-[#5C636B]" data-cannot-post>
              {chat.youth && youth.paused ? <Shield className="h-4 w-4 text-[#A23B2C]" aria-hidden="true" /> : <Info className="h-4 w-4" aria-hidden="true" />}
              {can.reason}
            </p>
          ) : (
            <div className="space-y-2">
              {(replyTo || file || card) && (
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  {replyTo && <Chip onClear={() => setReplyTo(null)}>Replying to {replyTo.authorName}</Chip>}
                  {file && <Chip onClear={() => setFile(undefined)}>{file.name}</Chip>}
                  {card && <Chip onClear={() => setCard(undefined)}>Card: {card.title}</Chip>}
                </div>
              )}
              <div className="flex items-end gap-1.5">
                <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-[#F4F6FA]" aria-label="Attach a photo or document">
                  <Paperclip className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />
                  <input
                    type="file"
                    className="sr-only"
                    data-chat-file
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setFile({ kind: f.type.startsWith('image/') ? 'photo' : 'document', name: f.name, sizeMb: Math.round((f.size / 1048576) * 10) / 10 || 0.1 });
                      e.target.value = '';
                    }}
                  />
                </label>
                <button type="button" aria-label="Record a voice note" onClick={() => setFile({ kind: 'voice', name: 'Voice note 0:12.m4a', sizeMb: 0.2 })} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
                  <Mic className="h-5 w-5 text-[#2B4373]" />
                </button>
                <label className="sr-only" htmlFor="chat-card">Share a card</label>
                <select id="chat-card" value="" onChange={(e) => setCard(CARDS[Number(e.target.value)])} className="h-11 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-transparent text-center text-[18px] text-[#2B4373] hover:bg-[#F4F6FA]" title="Share a card">
                  <option value="">＋</option>
                  {CARDS.map((c, i) => (
                    <option key={i} value={i}>
                      {c.kind}: {c.title}
                    </option>
                  ))}
                </select>
                <label className="sr-only" htmlFor="chat-text">Message</label>
                <textarea id="chat-text" rows={1} value={text} onChange={(e) => { setText(e.target.value); setNudge(false); }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Message" className="max-h-32 min-h-[44px] flex-1 resize-none rounded-[22px] border border-[#D3D8E0] px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
                <button type="button" aria-label="Send" onClick={() => send()} disabled={!text.trim() && !file && !card} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E] disabled:opacity-50" data-chat-send>
                  <Send className="h-5 w-5" />
                </button>
              </div>
              {leader && (
                <label className="inline-flex min-h-[36px] items-center gap-2 px-2 text-[12px] font-semibold text-[#5C636B]">
                  <input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} className="h-4 w-4 accent-[#2B4373]" />
                  Mark as Important (leaders see who read it)
                </label>
              )}
            </div>
          )}
        </footer>
      </div>
      {details && <Details chat={chat} members={members} me={me} onClose={() => setDetails(false)} setNote={setNote} />}
    </div>
  );
}

const MenuItem = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button type="button" role="menuitem" onClick={onClick} className="inline-flex h-9 items-center rounded-full px-3 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F4F6FA]">
    {children}
  </button>
);

const Chip = ({ onClear, children }: { onClear: () => void; children: React.ReactNode }) => (
  <span className="inline-flex h-8 items-center gap-1 rounded-full bg-[#E8ECF5] pl-3 pr-1 font-semibold text-[#1B2A4E]">
    {children}
    <button type="button" aria-label="Remove" onClick={onClear} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white">
      <X className="h-3 w-3" />
    </button>
  </span>
);

/** C3: purpose, members and roles, files, pinned, mute, who can post, leave, report. */
function Details({ chat, members, me, onClose, setNote }: { chat: Chat; members: MemberList; me: Member; onClose: () => void; setNote: (n: { ok: boolean; text: string } | null) => void }) {
  const { store, dir, save, ctx } = useChat();
  const compact = useCompact();
  const leader = me.role !== 'Member';
  const now = new Date().toISOString();
  const msgs = visibleMessages(chat, me, store);
  const files = msgs.filter((m) => m.file && !m.removed);
  const pinned = msgs.filter((m) => m.pinned && !m.removed);
  const youth = youthStatus(chat, members, dir);
  const policy = policyOf(chat, store);
  const muted = store.mutes[me.key]?.[chat.id];
  const { left } = members;
  return (
    <aside className={`absolute inset-0 z-10 flex w-full flex-col overflow-y-auto border-l border-[#E3E7EE] bg-white ${compact ? '' : 'lg:static lg:w-[320px]'}`} aria-label="Chat details" data-chat-details>
      <div className="flex items-center justify-between border-b border-[#E3E7EE] px-3 py-2">
        <h3 className="text-[14px] font-bold text-[#1B2A4E]">Details</h3>
        <button type="button" aria-label="Close details" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="space-y-4 p-3 text-[13px]">
        <section>
          <p className="font-bold text-[#5C636B]">Purpose</p>
          <p className="text-[#1B2A4E]">{chat.purpose}</p>
          {chat.youth && <p className={`mt-1 font-semibold ${youth.paused ? 'text-[#A23B2C]' : 'text-[#2F7D4F]'}`} data-youth-status>{youth.adultLeaders} adult leader{youth.adultLeaders === 1 ? '' : 's'}{youth.paused ? '. Posting is paused until there are two.' : '. Closes 9:00 PM to 7:00 AM.'}</p>}
        </section>
        <section>
          <p className="font-bold text-[#5C636B]">Who can post</p>
          {(chat.kind === 'group' || chat.kind === 'team') && leader ? (
            <div className="mt-1 flex gap-1.5" role="radiogroup" aria-label="Who can post">
              {(['everyone', 'leaders'] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={policy === p} onClick={() => { const r = setPolicy(readComms().chat, chat, me, p); if (r.ok) save(r.store); }} className={`inline-flex h-9 items-center rounded-full px-3 text-[12.5px] font-bold ${policy === p ? 'bg-[#1B2A4E] text-white' : 'bg-[#F4F6FA] text-[#363F48]'}`}>
                  {p === 'everyone' ? 'Everyone' : 'Only leaders'}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[#1B2A4E]">{policy === 'approved' ? 'Approved people only. Everyone can react.' : policy === 'leaders' ? 'Only leaders' : 'Everyone'}</p>
          )}
        </section>
        {chat.kind === 'direct' && (
          <section className="space-y-2">
            <p className="font-bold text-[#5C636B]">This person</p>
            {(() => {
              const other = chat.pair!.find((k) => k !== me.key)!;
              const blocked = (store.blocks[me.key] ?? []).includes(other);
              return (
                <button type="button" onClick={() => { save(setBlock(readComms().chat, me.key, other, !blocked)); setNote({ ok: true, text: blocked ? 'Unblocked.' : 'Blocked. They cannot message you. Duty and safety messages still reach you.' }); }} className={ghost} data-block>
                  {blocked ? 'Unblock' : 'Block'}
                </button>
              );
            })()}
          </section>
        )}
        {leader && chat.kind !== 'direct' && chat.kind !== 'church' && chat.kind !== 'branch' && (
          <section>
            <label className="flex min-h-[44px] items-center justify-between gap-2 font-bold text-[#5C636B]">
              Read only
              <input type="checkbox" checked={store.readOnly.includes(chat.id)} onChange={(e) => { const r = setReadOnly(readComms().chat, chat, me, e.target.checked, now); if (r.ok) save(r.store); }} className="h-5 w-5 accent-[#2B4373]" data-read-only />
            </label>
            <p className="text-[12px] text-[#5C636B]">Only admins can post while this is on.</p>
          </section>
        )}
        <section>
          <label htmlFor="chat-mute" className="font-bold text-[#5C636B]">Mute</label>
          <select id="chat-mute" value={!muted ? 'off' : muted === 'always' ? 'always' : 'timed'} onChange={(e) => e.target.value !== 'timed' && save(mute(readComms().chat, chat.id, me.key, e.target.value as MuteFor, now))} className="mt-1 h-11 w-full rounded-[10px] border border-[#D3D8E0] px-2">
            <option value="off">Not muted</option>
            {muted && muted !== 'always' && <option value="timed">Muted until {timeOf(muted)}</option>}
            <option value="1h">For 1 hour</option>
            <option value="1d">For 1 day</option>
            <option value="always">Always</option>
          </select>
        </section>
        <section>
          <p className="font-bold text-[#5C636B]">Members · {members.members.length.toLocaleString('en-GH')}</p>
          <ul className="mt-1 max-h-[220px] space-y-0.5 overflow-y-auto" data-chat-members>
            {members.members.slice(0, 60).map((m) => (
              <li key={m.key} className="flex min-h-[36px] items-center justify-between gap-2">
                <span className="truncate text-[#1B2A4E]">{m.name}</span>
                <span className="flex items-center gap-1">
                  {m.role !== 'Member' && <span className="rounded-full bg-[#E8ECF5] px-2 text-[11px] font-bold text-[#2B4373]">{m.role}</span>}
                  {leader && m.role === 'Member' && chat.kind !== 'church' && chat.kind !== 'branch' && chat.kind !== 'direct' && (
                    <button type="button" onClick={() => { const on = !(store.pausedPeople[chat.id] ?? []).includes(m.key); const r = pausePerson(readComms().chat, chat, m.key, me, on, now); if (r.ok) save(r.store); setNote({ ok: true, text: on ? `${m.name} cannot post here until you let them.` : `${m.name} can post again.` }); }} className="text-[11.5px] font-bold text-[#2B4373] underline" data-pause={m.key}>
                      {(store.pausedPeople[chat.id] ?? []).includes(m.key) ? 'Let post' : 'Pause'}
                    </button>
                  )}
                  {leader && chat.groupId && m.role === 'Member' && (
                    <button type="button" onClick={() => { save({ ...readComms().chat, changes: [...readComms().chat.changes, { groupId: chat.groupId!, key: m.key, change: 'removed', at: new Date().toISOString() }] }); setNote({ ok: true, text: `${m.name} was removed from the group and lost the chat at once.` }); }} className="text-[11.5px] font-bold text-[#A23B2C] underline">
                      Remove from group
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {members.members.length > 60 && <p className="text-[12px] text-[#5C636B]">and {(members.members.length - 60).toLocaleString('en-GH')} more</p>}
          {left.under13 + left.noConsent + left.unknownAge + left.minorAdultChat > 0 && (
            <p className="mt-1 text-[12px] text-[#5C636B]" data-chat-left>
              Not in this chat:
              {left.under13 ? ` ${left.under13} under 13 (no login; message their parents)` : ''}
              {left.noConsent ? ` · ${left.noConsent} without a guardian’s consent` : ''}
              {left.unknownAge ? ` · ${left.unknownAge} with no confirmed birth date` : ''}
              {left.minorAdultChat ? ` · ${left.minorAdultChat} under 18 (youth chats only)` : ''}
            </p>
          )}
        </section>
        <section>
          <p className="font-bold text-[#5C636B]">Pinned</p>
          {pinned.length ? pinned.map((m) => <p key={m.id} className="truncate text-[#1B2A4E]">{m.text}</p>) : <p className="text-[#5C636B]">Nothing pinned.</p>}
        </section>
        <section>
          <p className="font-bold text-[#5C636B]">Shared files</p>
          {files.length ? files.map((m) => <p key={m.id} className="truncate text-[#1B2A4E]">{m.file!.name}</p>) : <p className="text-[#5C636B]">No files yet. Files never get a public link.</p>}
        </section>
        <section>
          <label className="flex min-h-[44px] items-center justify-between gap-2 font-bold text-[#5C636B]">
            Messages from members
            <input type="checkbox" checked={!store.memberMessagesOff.includes(me.key)} onChange={(e) => save(setMemberMessages(readComms().chat, me.key, !e.target.checked))} className="h-5 w-5 accent-[#2B4373]" data-member-messages />
          </label>
          <p className="text-[12px] text-[#5C636B]">Turn off to stop new direct messages from members. Your leaders can still reach you.</p>
        </section>
        <section className="flex flex-wrap gap-2 border-t border-[#E3E7EE] pt-3">
          <button type="button" onClick={() => { const r = leave(readComms().chat, chat, me.key); if (r.ok) save(r.store); setNote(r.ok ? { ok: true, text: 'You left the chat.' } : { ok: false, text: r.error }); }} className={ghost}>
            Leave
          </button>
          <button type="button" onClick={() => { const r = report(readComms().chat, chat, `chat:${chat.id}`, me.key, 'The chat as a whole', 'other', ctx()); if (r.ok) save(r.store); setNote(r.ok ? { ok: true, text: `Reported to the ${r.report.toRole.toLowerCase()}, ${r.report.to}.` } : { ok: false, text: r.error }); }} className={ghost}>
            Report chat
          </button>
        </section>
        <p className="text-[11.5px] text-[#8A919A]">{PRIVACY_NOTICE} Chats are not end to end encrypted.</p>
      </div>
    </aside>
  );
}

/** Start a direct message, or (for leaders) a custom group with at least two admins. */
function NewChat({ onCancel, onOpen }: { onCancel: () => void; onOpen: (id: string) => void }) {
  const { user, store, dir, ctx, save } = useChat();
  const compact = useCompact();
  const me = viewerKey(user, dir);
  const groupPeople = useMemo(() => customOptions(me, dir), [me, dir]);
  const people = useMemo(() => directOptions(me, { dir, store }), [me, dir, store]);
  const [mode, setMode] = useState<'direct' | 'group'>('direct');
  const [q, setQ] = useState('');
  const [to, setTo] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [admins, setAdmins] = useState<string[]>([]);
  const [error, setError] = useState('');
  const canGroup = groupPeople.length > 0;
  const shown = (mode === 'direct' ? people : groupPeople).filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);
  const target = people.find((p) => p.key === to);
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-new-chat>
      <header className="flex items-center gap-2 border-b border-[#E3E7EE] px-3 py-2">
        <button type="button" onClick={onCancel} aria-label="Back to chats" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h2 className="flex-1 text-[15px] font-bold text-[#1B2A4E]">New chat</h2>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-[13.5px]">
        {canGroup && (
          <div className="flex gap-1.5" role="tablist" aria-label="Kind of chat">
            {(['direct', 'group'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setQ(''); setError(''); }} className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-bold ${mode === m ? 'bg-[#1B2A4E] text-white' : 'bg-[#F4F6FA] text-[#363F48]'}`}>
                {m === 'direct' ? 'Direct message' : 'New group'}
              </button>
            ))}
          </div>
        )}
        {mode === 'group' && (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block font-bold text-[#363F48]">
              Group name
              <input id="nc-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-11 w-full rounded-[12px] border border-[#D3D8E0] px-3 font-normal" />
            </label>
            <label className="block font-bold text-[#363F48]">
              Purpose
              <input id="nc-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className="mt-1 h-11 w-full rounded-[12px] border border-[#D3D8E0] px-3 font-normal" />
            </label>
          </div>
        )}
        <label className="relative block">
          <span className="sr-only">Search people</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" aria-hidden="true" />
          <input id="nc-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className="h-11 w-full rounded-full border border-[#D3D8E0] pl-9 pr-3 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        </label>
        <p className="text-[12px] text-[#5C636B]">
          {mode === 'direct' ? 'Only people you are allowed to message are listed. Adults cannot message anyone under 18 except their own children.' : 'People from the groups you lead. Choose at least one more admin.'}
        </p>
        <ul className="max-h-[280px] space-y-0.5 overflow-y-auto rounded-[12px] border border-[#E3E7EE] p-1" data-nc-people>
          {!shown.length && <li className="p-2 text-[#5C636B]">Nobody matches.</li>}
          {shown.map((p) =>
            mode === 'direct' ? (
              <li key={p.key}>
                <button type="button" onClick={() => setTo(p.key)} aria-pressed={to === p.key} className={`flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2 text-left ${to === p.key ? 'bg-[#F1F8E0] font-bold' : 'hover:bg-[#F7F8FB]'}`}>
                  <span>{p.name}</span>
                  {people.find((x) => x.key === p.key)?.needsAccept && <span className="text-[11.5px] text-[#8A5A00]">Needs to accept</span>}
                </button>
              </li>
            ) : (
              <li key={p.key} className="flex min-h-[44px] items-center justify-between gap-2 px-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={picked.includes(p.key)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.key] : picked.filter((k) => k !== p.key))} className="h-4 w-4 accent-[#2B4373]" />
                  {p.name}
                </label>
                {picked.includes(p.key) && (
                  <label className="flex items-center gap-1 text-[12px] font-semibold text-[#5C636B]">
                    <input type="checkbox" checked={admins.includes(p.key)} onChange={(e) => setAdmins(e.target.checked ? [...admins, p.key] : admins.filter((k) => k !== p.key))} className="h-4 w-4 accent-[#2B4373]" aria-label={`Make ${p.name} an admin`} />
                    Admin
                  </label>
                )}
              </li>
            ),
          )}
        </ul>
        {mode === 'direct' && target && (
          <label className="block font-bold text-[#363F48]">
            First message to {target.name}
            <textarea id="nc-text" rows={2} value={text} onChange={(e) => setText(e.target.value)} className="mt-1 w-full rounded-[12px] border border-[#D3D8E0] p-3 font-normal" />
          </label>
        )}
        {error && <p role="alert" className="font-semibold text-[#A23B2C]">{error}</p>}
        <button
          type="button"
          data-nc-go
          disabled={mode === 'direct' ? !target || !text.trim() : !name.trim()}
          onClick={() => {
            const c = ctx();
            const r = mode === 'direct' ? startDirect(me, to!, text, c) : createCustom({ name, purpose, members: picked, admins }, me, user, c);
            if (!r.ok) return setError(r.error);
            save(r.store);
            onOpen(r.id);
          }}
          className="inline-flex h-11 items-center rounded-full bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] disabled:opacity-50"
        >
          {mode === 'direct' ? (target?.needsAccept ? 'Send request' : 'Start chat') : 'Create group'}
        </button>
      </div>
    </div>
  );
}

/** C4: reports to me, with only the reported message and 10 either side; wider access needs a second approver. */
export function ModerationPage() {
  const { state, user, store, dir, save, users } = useChat();
  const lead = String(getSetting(state, 'comm.safeguardingLead').value);
  const mine = reportsFor(store, user.name);
  const approver = user.assignments.some((a) => ['general-overseer', 'head-admin'].includes(a.roleId));
  const toApprove = store.wider.filter((w) => !w.approvedBy && w.by !== user.name);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const now = () => new Date().toISOString();
  const chatName = (id: string) => {
    const c = allChatsOf(dir, store).find((x) => x.id === id);
    return c ? (c.kind === 'direct' ? 'A direct message' : c.name) : 'A chat';
  };
  const admin: Member = { key: viewerKey(user, dir), name: user.name, role: 'Leader', joinedAt: '' };
  void users;
  return (
    <div className="space-y-4" data-moderation>
      <p className="rounded-[12px] bg-[#F3F6FC] px-3 py-2 text-[13px] text-[#1B2A4E]">
        Nobody, including Super Admin, can browse chats. You see only messages reported to you, with the 10 before and after. {user.name === lead ? 'You are the safeguarding lead: reports about a child or harm come to you.' : ''}
      </p>
      {note && (
        <p role={note.ok ? 'status' : 'alert'} className={`rounded-[12px] px-3 py-2 text-[13px] font-semibold ${note.ok ? 'bg-[#EEF6E0] text-[#2F5A12]' : 'bg-[#FDECEA] text-[#A23B2C]'}`}>
          {note.text}
        </p>
      )}
      <section className="rounded-2xl border border-[#D3D8E0] bg-white p-4">
        <h2 className="text-[15px] font-bold text-[#1B2A4E]">Reported to you</h2>
        {!mine.length && <p className="mt-1 text-[13px] text-[#5C636B]">Nothing reported to you.</p>}
        <div className="mt-3 space-y-4">
          {mine.map((r) => {
            const w = reviewWindow(store, r, user.name);
            const asked = store.wider.find((x) => x.reportId === r.id && x.by === user.name);
            const target = store.messages.find((m) => m.id === r.messageId);
            const chat = allChatsOf(dir, store).find((c) => c.id === r.chatId);
            return (
              <article key={r.id} className="rounded-[14px] border border-[#E3E7EE] p-3" data-mod-report={r.id}>
                <p className="text-[13px] font-bold text-[#1B2A4E]">
                  {chatName(r.chatId)} · {r.about === 'other' ? 'Reported message' : r.about === 'child' ? 'About a child' : 'Risk of harm'}
                </p>
                <p className="text-[12.5px] text-[#5C636B]">
                  “{r.reason}” · {new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' })}
                </p>
                <ol className="mt-2 max-h-[300px] space-y-1 overflow-y-auto rounded-[10px] bg-[#F7F8FB] p-2 text-[13px]" data-mod-window>
                  {w.messages.map((m) => (
                    <li key={m.id} className={`rounded-[8px] px-2 py-1 ${m.id === r.messageId ? 'bg-[#FFF6E5] font-semibold' : ''}`}>
                      <span className="text-[#2B4373]">{m.authorName}:</span> {m.removed ? <em className="text-[#8A919A]">Message removed</em> : m.text || m.file?.name || m.card?.title}
                    </li>
                  ))}
                </ol>
                <p className="mt-1 text-[11.5px] text-[#8A919A]">{w.wider ? 'Wider access approved: the whole chat is shown.' : `Showing ${w.messages.length} messages around the reported one.`}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {target && !target.removed && chat && (
                    <button type="button" onClick={() => { const x = moderatorRemove(readComms().chat, chat, target.id, admin, now()); if (x.ok) save(x.store); setNote({ ok: true, text: 'Message removed. It shows "Message removed by an admin".' }); }} className={ghost} data-mod-remove>
                      Remove message
                    </button>
                  )}
                  {target && chat && (
                    <button type="button" onClick={() => { const x = pausePerson(readComms().chat, chat, target.authorKey, admin, true, now()); if (x.ok) save(x.store); setNote({ ok: true, text: `${target.authorName} cannot post in this chat until an admin lets them.` }); }} className={ghost}>
                      Pause {target.authorName.split(' ')[0]}
                    </button>
                  )}
                </div>
                {!w.wider && (
                  <div className="mt-3 border-t border-[#E3E7EE] pt-3">
                    {asked ? (
                      <p className="text-[12.5px] font-semibold text-[#8A5A00]">Wider access asked. Waiting for a second approver.</p>
                    ) : (
                      <div className="flex flex-wrap items-end gap-2">
                        <label className="block min-w-[220px] flex-1 text-[12.5px] font-bold text-[#363F48]">
                          Need to see more? Give a reason
                          <input value={reasons[r.id] ?? ''} onChange={(e) => setReasons({ ...reasons, [r.id]: e.target.value })} className="mt-1 h-11 w-full rounded-[10px] border border-[#D3D8E0] px-2 text-[13px] font-normal" data-mod-reason />
                        </label>
                        <button type="button" onClick={() => { const x = requestWider(readComms().chat, r, user.name, reasons[r.id] ?? '', now()); if (!x.ok) return setNote({ ok: false, text: x.error }); save(x.store); setNote({ ok: true, text: 'Asked. The General Overseer or Head of Administration must approve. This is logged.' }); }} className={ghost} data-mod-ask>
                          Ask for wider access
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
      {approver && (
        <section className="rounded-2xl border border-[#D3D8E0] bg-white p-4">
          <h2 className="text-[15px] font-bold text-[#1B2A4E]">Wider access to approve</h2>
          {!toApprove.length && <p className="mt-1 text-[13px] text-[#5C636B]">Nothing waiting.</p>}
          {toApprove.map((w) => (
            <div key={w.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E3E7EE] p-3" data-mod-approve={w.id}>
              <p className="text-[13px] text-[#1B2A4E]">
                <strong>{w.by}</strong> wants to see more of {chatName(w.chatId).toLowerCase()}: “{w.reason}”
              </p>
              <button type="button" onClick={() => { const x = approveWider(readComms().chat, w.id, user, now()); if (!x.ok) return setNote({ ok: false, text: x.error }); save(x.store); setNote({ ok: true, text: 'Approved and logged.' }); }} className="inline-flex h-11 items-center rounded-full bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E]">
                Approve
              </button>
            </div>
          ))}
        </section>
      )}
      <section className="rounded-2xl border border-[#D3D8E0] bg-white p-4">
        <h2 className="text-[15px] font-bold text-[#1B2A4E]">Moderation log</h2>
        {!store.modLog.length ? (
          <p className="mt-1 text-[13px] text-[#5C636B]">No moderation actions yet.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-[13px]" data-mod-log>
            {[...store.modLog].reverse().slice(0, 30).map((l, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-[#F0F2F5] py-1">
                <span className="text-[#1B2A4E]">
                  {l.by}: {l.action} · {chatName(l.chatId)}
                </span>
                <span className="text-[#8A919A]">{new Date(l.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Link to="/communication/chat/all" className="inline-flex h-11 items-center text-[13px] font-bold text-[#2B4373] underline">
        Back to chats
      </Link>
    </div>
  );
}
