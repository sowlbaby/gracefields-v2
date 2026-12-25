import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BellOff, Check, CheckCheck, Clock, FileText, Hash, Image as ImageIcon, Info, Link2, Megaphone, Mic, MoreHorizontal, Paperclip, Pin, Search, Send, Shield, Users, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { buildViewer } from '../../analytics/access';
import { REPORT_MAP } from '../../analytics/reports';
import { getSetting } from '../../settings/resolver';
import { accessOf } from '../../settings/access';
import { DemoUser } from '../../settings/types';
import { getDirectory } from '../../comms/directory';
import { isCurrent, visibleTo } from '../../comms/announcements';
import {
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

type Filter = 'all' | 'unread' | 'groups' | 'leaders' | 'direct';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['unread', 'Unread'],
  ['groups', 'Groups'],
  ['leaders', 'Leaders'],
  ['direct', 'Direct'],
];
const EMOJI = ['👍', '🙏', '❤️', '🎉'];
const timeOf = (iso: string) => {
  const d = new Date(iso);
  const today = new Date().toISOString().slice(0, 10) === iso.slice(0, 10);
  return today ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });
};
const ghost = 'inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#D3D8E0] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50';
const ICON: Record<Chat['kind'], typeof Hash> = { church: Megaphone, branch: Megaphone, group: Users, team: Users, leaders: Shield };

function useChat() {
  const { state, user } = useSettings();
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
  const list = useMemo(() => chatsFor(user, { dir, users: ctx().users, store }), [user, dir, store]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = new Date().toISOString();

  useEffect(() => {
    const next = youthAlerts(ctx());
    if (next !== readComms().chat) save(next);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lastOf = (c: Chat) => store.messages.filter((m) => m.chatId === c.id).sort((a, b) => b.at.localeCompare(a.at))[0];
  const rows = list
    .filter(({ chat }) => (filter === 'groups' ? chat.kind === 'group' || chat.kind === 'team' : filter === 'leaders' ? chat.kind === 'leaders' : filter === 'direct' ? false : filter === 'unread' ? unreadCount(chat, me, store) > 0 : true))
    .filter(({ chat }) => !q.trim() || chat.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => {
      const pa = a.chat.kind === 'church' || a.chat.kind === 'branch' ? 1 : 0;
      const pb = b.chat.kind === 'church' || b.chat.kind === 'branch' ? 1 : 0;
      return pb - pa || (lastOf(b.chat)?.at ?? '').localeCompare(lastOf(a.chat)?.at ?? '');
    });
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
      <div className="flex h-[calc(100dvh-330px)] min-h-[520px] overflow-hidden rounded-2xl border border-[#D3D8E0] bg-white" data-chat>
        <aside className={`${openId ? 'hidden lg:flex' : 'flex'} w-full shrink-0 flex-col border-r border-[#E3E7EE] lg:w-[320px]`} aria-label="Conversations">
          <div className="space-y-2 border-b border-[#E3E7EE] p-3">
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
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-chat-list>
            {filter === 'direct' && <li className="p-4 text-[13px] text-[#5C636B]">No direct messages yet.</li>}
            {!rows.length && filter !== 'direct' && <li className="p-4 text-[13px] text-[#5C636B]">No chats here.</li>}
            {rows.map(({ chat, members }) => {
              const last = lastOf(chat);
              const unread = unreadCount(chat, me, store);
              const Icon = ICON[chat.kind];
              return (
                <li key={chat.id}>
                  <button type="button" onClick={() => { setOpenId(chat.id); setDetails(false); }} aria-current={chat.id === openId ? 'true' : undefined} className={`flex min-h-[64px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-[#F7F8FB] ${chat.id === openId ? 'bg-[#F1F8E0]' : ''}`} data-chat-row={chat.id}>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${chat.kind === 'leaders' ? 'bg-[#2B4373] text-white' : chat.kind === 'church' || chat.kind === 'branch' ? 'bg-[#1B2A4E] text-[#A6CE39]' : 'bg-[#E8ECF5] text-[#2B4373]'}`}>
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{chat.name}</span>
                        <span className="shrink-0 text-[11px] text-[#8A919A]">{last ? timeOf(last.at) : ''}</span>
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12.5px] text-[#5C636B]">{last ? (last.removed ? 'Message removed' : `${last.authorName.split(' ').slice(-1)[0]}: ${last.text || last.file?.name || last.card?.title}`) : `${members.members.length.toLocaleString('en-GH')} members`}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          {isMuted(store, chat.id, me, now) && <BellOff className="h-3.5 w-3.5 text-[#8A919A]" aria-label="Muted" />}
                          {unread > 0 && <span className="min-w-[20px] rounded-full bg-[#A6CE39] px-1.5 text-center text-[11px] font-bold text-[#1B2A4E]">{unread}</span>}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
        <section className={`${openId ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col`} aria-label="Conversation">
          {lost ? (
            <div className="m-auto max-w-[360px] p-6 text-center" data-chat-lost>
              <p className="text-[15px] font-bold text-[#1B2A4E]">You are no longer in this chat.</p>
              <p className="mt-1 text-[13px] text-[#5C636B]">You were removed from the group, so the chat closed.</p>
              <button type="button" onClick={() => setOpenId(null)} className={`${ghost} mt-3`}>
                Back to chats
              </button>
            </div>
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

function Status({ m, info }: { m: ChatMessage; info: { count: number; names?: string[] } }) {
  if (m.status === 'Failed') return null;
  const read = info.count > 0;
  const Icon = m.status === 'Sending' ? Clock : read || m.status === 'Delivered' ? CheckCheck : Check;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-[#5C636B]" data-msg-status>
      <Icon className={`h-3.5 w-3.5 ${read ? 'text-[#2F7D4F]' : ''}`} aria-hidden="true" />
      {read ? `Read by ${info.count}` : m.status}
      {info.names && info.names.length > 0 && <span title={info.names.join(', ')}>: {info.names.slice(0, 3).join(', ')}{info.names.length > 3 ? '…' : ''}</span>}
    </span>
  );
}

function Conversation({ chat, members, me, details, setDetails, onBack, state }: { chat: Chat; members: MemberList; me: Member; details: boolean; setDetails: (v: boolean) => void; onBack: () => void; state: ReturnType<typeof useSettings>['state'] }) {
  const { user, store, dir, ctx, save } = useChat();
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
        <header className="flex items-center gap-2 border-b border-[#E3E7EE] px-3 py-2">
          <button type="button" onClick={onBack} aria-label="Back to chats" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA] lg:hidden">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-bold text-[#1B2A4E]" data-chat-title>
              {chat.name}
            </h2>
            <p className="truncate text-[12px] text-[#5C636B]">
              {KIND_LABEL[chat.kind]}
              {chat.youth ? ' · Youth' : ''} · {members.members.length.toLocaleString('en-GH')} members
            </p>
          </div>
          <button type="button" aria-label="Search this chat" onClick={() => setFind(find === null ? '' : null)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
            <Search className="h-5 w-5 text-[#2B4373]" />
          </button>
          <button type="button" aria-label="Chat details" aria-expanded={details} onClick={() => setDetails(!details)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
            <Info className="h-5 w-5 text-[#2B4373]" />
          </button>
        </header>
        {find !== null && (
          <div className="border-b border-[#E3E7EE] p-2">
            <input autoFocus aria-label="Search messages" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search messages" className="h-11 w-full rounded-full border border-[#D3D8E0] px-4 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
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
          {messages.map((m) => {
            const mine = m.authorKey === me.key;
            const info = readInfo(m, me, dir);
            const parent = m.replyTo ? store.messages.find((x) => x.id === m.replyTo) : undefined;
            const link = !m.removed && firstLink(m.text);
            const canEdit = mine && !m.removed && Date.now() - Date.parse(m.at) < EDIT_MINUTES * 60000;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`} data-message={m.id}>
                <div className={`relative max-w-[86%] rounded-[16px] px-3 py-2 sm:max-w-[70%] ${mine ? 'bg-[#E8F3CC]' : 'bg-white'} shadow-sm`}>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-bold text-[#2B4373]">{mine ? 'You' : m.authorName}</span>
                    {m.important && <span className="rounded-full bg-[#FFF6E5] px-2 text-[10.5px] font-bold text-[#8A5A00]">Important</span>}
                    {m.pinned && <Pin className="h-3 w-3 text-[#8A5A00]" aria-label="Pinned" />}
                    <span className="ml-auto text-[11px] text-[#8A919A]">{timeOf(m.at)}</span>
                  </div>
                  {parent && <p className="mt-1 truncate border-l-2 border-[#A6CE39] pl-2 text-[12px] text-[#5C636B]">{parent.removed ? 'Message removed' : `${parent.authorName}: ${parent.text}`}</p>}
                  {m.removed ? (
                    <p className="mt-1 text-[13px] italic text-[#8A919A]">Message removed</p>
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
                      <p className="mt-1 whitespace-pre-wrap break-words text-[13.5px] text-[#1B2A4E]">
                        {m.text.split(/(@\w+(?: [A-Z]\w+)?)/g).map((part, k) => (part.startsWith('@') ? <strong key={k} className="text-[#2B4373]">{part}</strong> : part))}
                        {m.editedAt && <span className="ml-1 text-[11px] text-[#8A919A]">Edited</span>}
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
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#8A919A]">{m.card.kind}</p>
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
                      <Status m={m} info={info} />
                    ) : (
                      <span />
                    )}
                    {!m.removed && (
                      <button type="button" aria-label="Message actions" aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)} className="flex h-8 w-8 items-center justify-center rounded-full text-[#5C636B] hover:bg-[#F4F6FA]">
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {menu === m.id && (
                    <div className="mt-1 flex flex-wrap gap-1 border-t border-[#E3E7EE] pt-1.5" role="menu" data-msg-menu>
                      {EMOJI.map((e) => (
                        <button key={e} type="button" role="menuitem" aria-label={`React ${e}`} onClick={() => { save(react(readComms().chat, m.id, me.key, e)); setMenu(null); }} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
                          {e}
                        </button>
                      ))}
                      {can.ok && <MenuItem onClick={() => { setReplyTo(m); setMenu(null); }}>Reply</MenuItem>}
                      {canEdit && <MenuItem onClick={() => { setEditing({ id: m.id, text: m.text }); setMenu(null); }}>Edit</MenuItem>}
                      {mine && <MenuItem onClick={() => { apply(removeOwn(readComms().chat, m.id, me.key)); setMenu(null); }}>Delete</MenuItem>}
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
    <aside className="absolute inset-0 z-10 flex w-full flex-col overflow-y-auto border-l border-[#E3E7EE] bg-white lg:static lg:w-[320px]" aria-label="Chat details" data-chat-details>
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
