import { isLive } from '../settings/access';
import { BRANCH_IDS, scopeName } from '../settings/branches';
import { BranchId, DemoUser } from '../settings/types';
import { keyOf } from './announcements';
import { Directory } from './directory';
import { localTime, looksPrivate, PRIVATE_NUDGE } from './rules';
import { Recipient } from './types';

/**
 * Chat (comms spec Part 3): church and branch channels, group chats, leaders chats and
 * leader to team chats. Membership is worked out from the group records every time, so a
 * person removed from a group loses the chat at once.
 * The under 18 rules are locked in every branch: Settings cannot change them.
 * SERVER: chats, chat_members (derived), messages, reads, reports. Messages are private to the
 * chat; they are not end to end encrypted, and nobody browses chats freely.
 */

export type ChatKind = 'church' | 'branch' | 'group' | 'team' | 'leaders';
export type PostPolicy = 'approved' | 'everyone' | 'leaders';
export const KIND_LABEL: Record<ChatKind, string> = { church: 'Church channel', branch: 'Branch channel', group: 'Group chat', team: 'Leader to team', leaders: 'Leaders chat' };

export interface Chat {
  id: string;
  kind: ChatKind;
  name: string;
  purpose: string;
  branchId?: BranchId;
  groupId?: string;
  /** For leaders chats that are not tied to one group. */
  leaderSet?: 'resident-pastors' | 'treasurers' | 'branch-hods';
  /** Official chats follow a group: people cannot leave while they are in it. */
  official: boolean;
  youth: boolean;
  defaultPolicy: PostPolicy;
}

export type FileKind = 'photo' | 'document' | 'voice';
export type CardKind = 'service' | 'event' | 'duty' | 'report' | 'announcement';
export type MessageStatus = 'Sending' | 'Sent' | 'Delivered' | 'Read' | 'Failed';

export interface ChatMessage {
  id: string;
  chatId: string;
  authorKey: string;
  authorName: string;
  at: string;
  text: string;
  file?: { kind: FileKind; name: string; sizeMb: number };
  card?: { kind: CardKind; title: string; path: string; ref?: string; keys?: string[] };
  replyTo?: string;
  reactions: Record<string, string[]>;
  mentions: string[];
  everyone?: boolean;
  important?: boolean;
  pinned?: boolean;
  editedAt?: string;
  removed?: 'author' | 'moderator';
  status: MessageStatus;
  readBy: string[];
}

export interface ChatReport {
  id: string;
  messageId: string;
  chatId: string;
  by: string;
  at: string;
  reason: string;
  about: 'child' | 'harm' | 'other';
  /** The branch moderator, or the safeguarding lead for anything about a child or harm. */
  to: string;
  toRole: 'Branch moderator' | 'Safeguarding lead';
}

export interface Concern {
  id: string;
  from: string;
  fromName: string;
  chatName: string;
  text: string;
  at: string;
  to: string;
}

export interface ChatTask {
  id: string;
  kind: 'follow-up' | 'event-reminder';
  from: string;
  text: string;
  at: string;
}

export interface GroupChange {
  groupId: string;
  key: string;
  change: 'added' | 'removed';
  at: string;
}

export interface SafeguardingAlert {
  id: string;
  chatId: string;
  at: string;
  to: string;
  text: string;
}

export interface ChatStore {
  messages: ChatMessage[];
  /** Last read time per person per chat. */
  reads: Record<string, Record<string, string>>;
  mutes: Record<string, Record<string, string>>;
  policies: Record<string, PostPolicy>;
  changes: GroupChange[];
  reports: ChatReport[];
  concerns: Concern[];
  tasks: ChatTask[];
  /** Last @everyone per chat. */
  everyone: Record<string, string>;
  /** People who have seen the privacy notice. */
  noticeSeen: string[];
  left: Record<string, string[]>;
  alerts: SafeguardingAlert[];
}

export const EMPTY_CHAT: ChatStore = { messages: [], reads: {}, mutes: {}, policies: {}, changes: [], reports: [], concerns: [], tasks: [], everyone: {}, noticeSeen: [], left: {}, alerts: [] };

export const PRIVACY_NOTICE = 'Messages are private to this chat. If a message is reported, a moderator may review it.';
export const EDIT_MINUTES = 15;
export const MAX_FILE_MB = 10;
const FILE_TYPES = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|webp|heic|m4a|mp3|ogg|webm)$/i;
/** Locked: youth chats close from 9:00 PM to 7:00 AM. */
export const YOUTH_QUIET = { start: '21:00', end: '07:00' };
const MEMBER_JOINED = '2026-01-01T00:00:00Z';

export interface ChatCtx {
  dir: Directory;
  users: Record<string, DemoUser>;
  now: string;
  store: ChatStore;
  safeguardingLead: string;
}

const hash = (k: string) => {
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};
/** Sample: most 13 to 17 year olds have a parent's or guardian's consent recorded. */
export const guardianConsent = (key: string) => hash(`guardian-${key}`) < 0.85;

const liveRoles = (u: DemoUser | undefined) => (u && u.status === 'Active' ? u.assignments.filter((a) => isLive(a)).map((a) => a.roleId) : []);
const CHURCH_POSTERS = ['general-overseer', 'head-admin'];
const BRANCH_POSTERS = ['resident-pastor', 'branch-admin', 'associate-pastor'];

/** Every chat in the church. Who may open each is worked out separately. */
export function allChats(dir: Directory): Chat[] {
  const out: Chat[] = [{ id: 'ch-church', kind: 'church', name: 'Gracefields Chapel', purpose: 'News for the whole church. Only approved people post; everyone can react.', official: true, youth: false, defaultPolicy: 'approved' }];
  for (const b of BRANCH_IDS) out.push({ id: `ch-b-${b}`, kind: 'branch', name: scopeName(b), purpose: `News for ${scopeName(b)}. Only approved people post; everyone can react.`, branchId: b, official: true, youth: false, defaultPolicy: 'approved' });
  for (const g of dir.groups) {
    const team = g.kind === 'Department';
    out.push({ id: `ch-g-${g.id}`, kind: team ? 'team' : 'group', name: g.name, purpose: `${g.kind} chat for ${g.name}, ${scopeName(g.branchId)}. People join and leave with the group.`, branchId: g.branchId, groupId: g.id, official: true, youth: /youth|teen/i.test(g.name), defaultPolicy: team ? 'leaders' : 'everyone' });
    if (g.leaders.length >= 2) out.push({ id: `ch-gl-${g.id}`, kind: 'leaders', name: `${g.name} leaders`, purpose: `The leaders of ${g.name}.`, branchId: g.branchId, groupId: g.id, official: true, youth: false, defaultPolicy: 'everyone' });
  }
  out.push({ id: 'ch-l-pastors', kind: 'leaders', name: 'Resident Pastors', purpose: 'All Resident Pastors, with the General Overseer and Head of Administration.', leaderSet: 'resident-pastors', official: true, youth: false, defaultPolicy: 'everyone' });
  out.push({ id: 'ch-l-treasurers', kind: 'leaders', name: 'Treasurers', purpose: 'Branch treasurers and the HQ treasury.', leaderSet: 'treasurers', official: true, youth: false, defaultPolicy: 'everyone' });
  for (const b of BRANCH_IDS) out.push({ id: `ch-l-hods-${b}`, kind: 'leaders', name: `Heads of department, ${scopeName(b)}`, purpose: `All HODs in ${scopeName(b)}.`, branchId: b, leaderSet: 'branch-hods', official: true, youth: false, defaultPolicy: 'everyone' });
  return out;
}

export interface Member {
  key: string;
  name: string;
  role: 'Leader' | 'Member' | 'Poster';
  joinedAt: string;
}

export interface MemberList {
  members: Member[];
  /** People in the group who are not in the chat, and why. */
  left: { under13: number; noConsent: number; unknownAge: number; minorAdultChat: number };
}

function staffWith(dir: Directory, users: Record<string, DemoUser>, roles: string[], branch?: BranchId): Recipient[] {
  return dir.all.filter((r) => r.kind === 'staff' && r.userId && liveRoles(users[r.userId]).length && users[r.userId].assignments.some((a) => isLive(a) && roles.includes(a.roleId) && (!branch || !a.branchId || a.branchId === branch)));
}

/** Members of a chat, now. Under 13s have no login; 13 to 17 only in youth chats, with consent. */
export function membersOf(chat: Chat, ctx: Pick<ChatCtx, 'dir' | 'users' | 'store'>): MemberList {
  const { dir, users, store } = ctx;
  const left = { under13: 0, noConsent: 0, unknownAge: 0, minorAdultChat: 0 };
  const out = new Map<string, Member>();
  const add = (r: Recipient | undefined, role: Member['role'], joinedAt = MEMBER_JOINED) => {
    if (!r || r.deceased || out.has(r.key)) return;
    if (r.age !== null && r.age < 13) return void left.under13++;
    if (r.age === null && chat.youth) return void left.unknownAge++;
    if (r.age !== null && r.age < 18) {
      if (!chat.youth) return void left.minorAdultChat++;
      if (!guardianConsent(r.key)) return void left.noConsent++;
    }
    out.set(r.key, { key: r.key, name: r.name, role, joinedAt });
  };
  const changes = store.changes.filter((c) => c.groupId === chat.groupId);
  const removed = (k: string) => {
    const last = changes.filter((c) => c.key === k).at(-1);
    return last?.change === 'removed';
  };
  if (chat.kind === 'church') {
    for (const r of staffWith(dir, users, CHURCH_POSTERS)) add(r, 'Poster');
    for (const r of dir.all) add(r, 'Member');
  } else if (chat.kind === 'branch') {
    for (const r of [...staffWith(dir, users, CHURCH_POSTERS), ...staffWith(dir, users, BRANCH_POSTERS, chat.branchId)]) add(r, 'Poster');
    for (const r of dir.all) if (r.branchId === chat.branchId) add(r, 'Member');
  } else if (chat.groupId && chat.kind !== 'leaders') {
    const g = dir.groups.find((x) => x.id === chat.groupId)!;
    const staffLeaders = dir.all.filter((r) => r.kind === 'staff' && r.groups.includes(g.id) && liveRoles(users[r.userId!]).length);
    for (const r of staffLeaders) add(r, 'Leader');
    for (const k of g.leaders) if (!removed(k)) add(dir.byKey.get(k), 'Leader');
    for (const k of g.members) if (!removed(k)) add(dir.byKey.get(k), 'Member');
    for (const c of changes) if (c.change === 'added' && !removed(c.key)) add(dir.byKey.get(c.key), 'Member', c.at);
  } else if (chat.groupId) {
    const g = dir.groups.find((x) => x.id === chat.groupId)!;
    for (const r of dir.all.filter((x) => x.kind === 'staff' && x.groups.includes(g.id))) add(r, 'Leader');
    for (const k of g.leaders) if (!removed(k)) add(dir.byKey.get(k), 'Leader');
  } else if (chat.leaderSet === 'resident-pastors') {
    for (const r of staffWith(dir, users, CHURCH_POSTERS)) add(r, 'Leader');
    for (const r of staffWith(dir, users, ['resident-pastor'])) add(r, 'Member');
  } else if (chat.leaderSet === 'treasurers') {
    for (const r of staffWith(dir, users, ['church-treasurer'])) add(r, 'Leader');
    for (const r of staffWith(dir, users, ['branch-treasurer', 'hq-finance'])) add(r, 'Member');
  } else if (chat.leaderSet === 'branch-hods') {
    for (const r of staffWith(dir, users, ['resident-pastor'], chat.branchId)) add(r, 'Leader');
    for (const r of staffWith(dir, users, ['hod'], chat.branchId)) add(r, 'Member');
    for (const g of dir.groups.filter((x) => x.kind === 'Department' && x.branchId === chat.branchId)) for (const k of g.leaders) add(dir.byKey.get(k), 'Member');
  }
  return { members: [...out.values()], left };
}

export const viewerKey = (user: DemoUser, dir: Directory) => keyOf(user, dir);

/** Chats this person belongs to. Nobody, Super Admin included, can open others. */
export function chatsFor(user: DemoUser, ctx: Pick<ChatCtx, 'dir' | 'users' | 'store'>): { chat: Chat; members: MemberList; me: Member }[] {
  const me = viewerKey(user, ctx.dir);
  const out: { chat: Chat; members: MemberList; me: Member }[] = [];
  for (const chat of allChats(ctx.dir)) {
    // Quick check before working out the whole list.
    if (chat.groupId && chat.kind !== 'leaders') {
      const g = ctx.dir.groups.find((x) => x.id === chat.groupId)!;
      const r = ctx.dir.byKey.get(me);
      const maybe = g.members.includes(me) || g.leaders.includes(me) || r?.groups.includes(g.id) || ctx.store.changes.some((c) => c.groupId === g.id && c.key === me);
      if (!maybe) continue;
    }
    if (chat.kind === 'branch' && ctx.dir.byKey.get(me)?.branchId !== chat.branchId && !liveRoles(ctx.users[user.id]).some((x) => CHURCH_POSTERS.includes(x))) continue;
    const members = membersOf(chat, ctx);
    const mine = members.members.find((m) => m.key === me);
    if (mine && !(ctx.store.left[me] ?? []).includes(chat.id)) out.push({ chat, members, me: mine });
  }
  return out;
}

export function canOpen(chatId: string, user: DemoUser, ctx: Pick<ChatCtx, 'dir' | 'users' | 'store'>): boolean {
  const chat = allChats(ctx.dir).find((c) => c.id === chatId);
  if (!chat) return false;
  const me = viewerKey(user, ctx.dir);
  return membersOf(chat, ctx).members.some((m) => m.key === me) && !(ctx.store.left[me] ?? []).includes(chatId);
}

export const policyOf = (chat: Chat, store: ChatStore): PostPolicy => store.policies[chat.id] ?? chat.defaultPolicy;

/** Youth chats need two adult leaders; below that, posting pauses and the safeguarding lead is told. */
export function youthStatus(chat: Chat, list: MemberList, dir: Directory) {
  if (!chat.youth) return { paused: false, adultLeaders: 0 };
  const adultLeaders = list.members.filter((m) => m.role === 'Leader' && (dir.byKey.get(m.key)?.age ?? 0) >= 18).length;
  return { paused: adultLeaders < 2, adultLeaders };
}

/** Safeguarding alerts for youth chats that dropped below two adult leaders. Added once per chat. */
export function youthAlerts(ctx: ChatCtx): ChatStore {
  let store = ctx.store;
  for (const chat of allChats(ctx.dir).filter((c) => c.youth)) {
    const s = youthStatus(chat, membersOf(chat, ctx), ctx.dir);
    if (s.paused && !store.alerts.some((a) => a.chatId === chat.id)) store = { ...store, alerts: [...store.alerts, { id: `sg-${chat.id}`, chatId: chat.id, at: ctx.now, to: ctx.safeguardingLead, text: `${chat.name}, ${chat.branchId ? scopeName(chat.branchId) : ''} has ${s.adultLeaders} adult leader${s.adultLeaders === 1 ? '' : 's'}. Posting is paused until there are two.` }] };
  }
  return store;
}

export function canPost(chat: Chat, user: DemoUser, ctx: Pick<ChatCtx, 'dir' | 'users' | 'store' | 'now'>, list = membersOf(chat, ctx)): { ok: boolean; reason?: string; reactOnly?: boolean } {
  const me = list.members.find((m) => m.key === viewerKey(user, ctx.dir));
  if (!me) return { ok: false, reason: 'You are not in this chat.' };
  if (chat.youth) {
    if (youthStatus(chat, list, ctx.dir).paused) return { ok: false, reason: 'Posting is paused: a youth chat needs two adult leaders. The safeguarding lead has been told.' };
    const t = localTime(ctx.now, 'Africa/Accra');
    if (t >= YOUTH_QUIET.start || t < YOUTH_QUIET.end) return { ok: false, reason: 'Youth chats close from 9:00 PM to 7:00 AM.' };
  }
  const policy = policyOf(chat, ctx.store);
  if (policy === 'approved' && me.role !== 'Poster') return { ok: false, reactOnly: true, reason: 'Only approved people post here. You can react.' };
  if (policy === 'leaders' && me.role === 'Member') return { ok: false, reactOnly: true, reason: 'Only leaders post here. You can react.' };
  return { ok: true };
}

const isLeader = (m?: Member) => m?.role === 'Leader' || m?.role === 'Poster';

export interface PostInput {
  id: string;
  text: string;
  file?: ChatMessage['file'];
  card?: ChatMessage['card'];
  replyTo?: string;
  important?: boolean;
  /** The sender saw the "looks private" nudge and chose to send anyway. */
  sendPrivateAnyway?: boolean;
  offline?: boolean;
}

export type PostResult = { ok: true; store: ChatStore; message: ChatMessage } | { ok: false; error: string; nudge?: boolean };

/** Post a message. The id comes from the device, so a retry after a lost connection never sends twice. */
export function post(chat: Chat, user: DemoUser, input: PostInput, ctx: ChatCtx): PostResult {
  const list = membersOf(chat, ctx);
  const can = canPost(chat, user, ctx, list);
  if (!can.ok) return { ok: false, error: can.reason! };
  const me = list.members.find((m) => m.key === viewerKey(user, ctx.dir))!;
  if (!input.text.trim() && !input.file && !input.card) return { ok: false, error: 'Write a message first.' };
  if (input.file) {
    if (input.file.sizeMb > MAX_FILE_MB) return { ok: false, error: `Files can be up to ${MAX_FILE_MB} MB.` };
    if (!FILE_TYPES.test(input.file.name)) return { ok: false, error: 'Send PDF, Office files, images or voice notes.' };
    if (/eicar|virus/i.test(input.file.name)) return { ok: false, error: 'This file failed the virus check and was not sent.' };
  }
  const everyone = /@everyone\b/i.test(input.text);
  if (everyone) {
    if (!isLeader(me)) return { ok: false, error: '@everyone is for leaders only.' };
    const last = ctx.store.everyone[chat.id];
    if (last && last.slice(0, 10) === ctx.now.slice(0, 10)) return { ok: false, error: '@everyone can be used once a day in each chat.' };
  }
  if (input.important && !isLeader(me)) return { ok: false, error: 'Only leaders mark messages as Important.' };
  if (looksPrivate(input.text) && !input.sendPrivateAnyway) return { ok: false, error: PRIVATE_NUDGE, nudge: true };
  const existing = ctx.store.messages.find((m) => m.id === input.id);
  if (existing && existing.status !== 'Failed') return { ok: true, store: ctx.store, message: existing };
  const names = new Map(list.members.map((m) => [m.name.toLowerCase(), m.key]));
  const mentions = [...input.text.matchAll(/@([A-Z][\w.]*(?: [A-Z][\w.]*)?)/g)].map((m) => names.get(m[1].toLowerCase())).filter((k): k is string => !!k);
  const message: ChatMessage = {
    id: input.id,
    chatId: chat.id,
    authorKey: me.key,
    authorName: me.name,
    at: ctx.now,
    text: input.text.trim(),
    file: input.file,
    card: input.card,
    replyTo: input.replyTo,
    reactions: existing?.reactions ?? {},
    mentions,
    everyone: everyone || undefined,
    important: input.important || undefined,
    status: input.offline ? 'Failed' : list.members.length > 1 ? 'Delivered' : 'Sent',
    readBy: [],
  };
  const messages = existing ? ctx.store.messages.map((m) => (m.id === input.id ? message : m)) : [...ctx.store.messages, message];
  return { ok: true, message, store: { ...ctx.store, messages, everyone: everyone && !input.offline ? { ...ctx.store.everyone, [chat.id]: ctx.now } : ctx.store.everyone } };
}

/** New members see messages from the day they joined. */
export function visibleMessages(chat: Chat, me: Member, store: ChatStore): ChatMessage[] {
  return store.messages.filter((m) => m.chatId === chat.id && m.at >= me.joinedAt).sort((a, b) => a.at.localeCompare(b.at));
}

export function markRead(store: ChatStore, chatId: string, key: string, now: string): ChatStore {
  const reads = { ...store.reads, [key]: { ...(store.reads[key] ?? {}), [chatId]: now } };
  let changed = false;
  const messages = store.messages.map((m) => {
    if (m.chatId !== chatId || m.authorKey === key || m.readBy.includes(key) || m.at > now) return m;
    changed = true;
    return { ...m, readBy: [...m.readBy, key], status: m.status === 'Failed' ? m.status : ('Read' as const) };
  });
  return { ...store, reads, messages: changed ? messages : store.messages };
}

export const unreadCount = (chat: Chat, key: string, store: ChatStore) => {
  const last = store.reads[key]?.[chat.id] ?? MEMBER_JOINED;
  return store.messages.filter((m) => m.chatId === chat.id && m.authorKey !== key && m.at > last && !m.removed).length;
};

/** "Read by 12". Names only for leaders, and only on messages marked Important. */
export function readInfo(m: ChatMessage, viewer: Member | undefined, dir: Directory): { count: number; names?: string[] } {
  return { count: m.readBy.length, names: m.important && isLeader(viewer) ? m.readBy.map((k) => dir.byKey.get(k)?.name ?? 'Someone') : undefined };
}

export function edit(store: ChatStore, id: string, key: string, text: string, now: string): { ok: true; store: ChatStore } | { ok: false; error: string } {
  const m = store.messages.find((x) => x.id === id);
  if (!m || m.authorKey !== key) return { ok: false, error: 'You can edit only your own messages.' };
  if (m.removed) return { ok: false, error: 'This message was removed.' };
  if (Date.parse(now) - Date.parse(m.at) > EDIT_MINUTES * 60000) return { ok: false, error: `Messages can be edited for ${EDIT_MINUTES} minutes.` };
  if (!text.trim()) return { ok: false, error: 'Write something, or delete the message.' };
  return { ok: true, store: { ...store, messages: store.messages.map((x) => (x.id === id ? { ...x, text: text.trim(), editedAt: now } : x)) } };
}

/** Delete leaves "Message removed" in its place. */
export function removeOwn(store: ChatStore, id: string, key: string): { ok: true; store: ChatStore } | { ok: false; error: string } {
  const m = store.messages.find((x) => x.id === id);
  if (!m || m.authorKey !== key) return { ok: false, error: 'You can delete only your own messages.' };
  return { ok: true, store: { ...store, messages: store.messages.map((x) => (x.id === id ? { ...x, text: '', file: undefined, card: undefined, removed: 'author', pinned: false } : x)) } };
}

export function react(store: ChatStore, id: string, key: string, emoji: string): ChatStore {
  return {
    ...store,
    messages: store.messages.map((m) => {
      if (m.id !== id || m.removed) return m;
      const has = (m.reactions[emoji] ?? []).includes(key);
      return { ...m, reactions: { ...m.reactions, [emoji]: has ? m.reactions[emoji].filter((k) => k !== key) : [...(m.reactions[emoji] ?? []), key] } };
    }),
  };
}

export function pin(store: ChatStore, chat: Chat, id: string, me: Member | undefined): { ok: true; store: ChatStore } | { ok: false; error: string } {
  if (!isLeader(me)) return { ok: false, error: 'Only leaders pin messages.' };
  return { ok: true, store: { ...store, messages: store.messages.map((m) => (m.chatId === chat.id && m.id === id ? { ...m, pinned: !m.pinned } : m)) } };
}

export function setPolicy(store: ChatStore, chat: Chat, me: Member | undefined, policy: PostPolicy): { ok: true; store: ChatStore } | { ok: false; error: string } {
  if (!isLeader(me)) return { ok: false, error: 'Only leaders choose who can post.' };
  if (chat.kind === 'church' || chat.kind === 'branch') return { ok: false, error: 'Channels are for approved people only.' };
  return { ok: true, store: { ...store, policies: { ...store.policies, [chat.id]: policy } } };
}

export type MuteFor = '1h' | '1d' | 'always' | 'off';
export function mute(store: ChatStore, chatId: string, key: string, f: MuteFor, now: string): ChatStore {
  const until = f === 'off' ? undefined : f === 'always' ? 'always' : new Date(Date.parse(now) + (f === '1h' ? 3600e3 : 864e5)).toISOString();
  const mine = { ...(store.mutes[key] ?? {}) };
  if (until) mine[chatId] = until;
  else delete mine[chatId];
  return { ...store, mutes: { ...store.mutes, [key]: mine } };
}
export const isMuted = (store: ChatStore, chatId: string, key: string, now: string) => {
  const u = store.mutes[key]?.[chatId];
  return !!u && (u === 'always' || u > now);
};

/** People cannot leave an official group chat while they are in the group. They can mute it. */
export function leave(store: ChatStore, chat: Chat, key: string): { ok: true; store: ChatStore } | { ok: false; error: string } {
  if (chat.official) return { ok: false, error: 'You cannot leave an official chat while you are in the group. You can mute it.' };
  return { ok: true, store: { ...store, left: { ...store.left, [key]: [...(store.left[key] ?? []), chat.id] } } };
}

/** Reports go to the branch moderator; anything about a child or harm goes to the safeguarding lead. */
export function report(store: ChatStore, chat: Chat, id: string, by: string, reason: string, about: ChatReport['about'], ctx: Pick<ChatCtx, 'dir' | 'users' | 'safeguardingLead' | 'now'>): { ok: true; store: ChatStore; report: ChatReport } | { ok: false; error: string } {
  if (!reason.trim()) return { ok: false, error: 'Say what is wrong.' };
  if (store.reports.some((r) => r.messageId === id && r.by === by)) return { ok: false, error: 'You already reported this message.' };
  const safeguarding = about === 'child' || about === 'harm';
  const moderator = Object.values(ctx.users).find((u) => u.assignments.some((a) => isLive(a) && a.roleId === 'branch-admin' && a.branchId === (chat.branchId ?? 'ahodwo')))?.name ?? 'Mrs. Joyce Badu';
  const r: ChatReport = { id: `rp-${id}-${by}`, messageId: id, chatId: chat.id, by, at: ctx.now, reason: reason.trim(), about, to: safeguarding ? ctx.safeguardingLead : moderator, toRole: safeguarding ? 'Safeguarding lead' : 'Branch moderator' };
  return { ok: true, store: { ...store, reports: [...store.reports, r] }, report: r };
}

/** "Tell a pastor": the concern goes privately to the branch's Resident Pastor and leaves nothing in the chat. */
export function tellPastor(store: ChatStore, chat: Chat, m: ChatMessage, from: Member, ctx: Pick<ChatCtx, 'users' | 'now'>): ChatStore {
  const pastor = Object.values(ctx.users).find((u) => u.assignments.some((a) => isLive(a) && a.roleId === 'resident-pastor' && a.branchId === (chat.branchId ?? 'ahodwo')))?.name ?? 'Rev. Daniel Mensah';
  return { ...store, concerns: [...store.concerns, { id: `cn-${m.id}-${from.key}`, from: from.key, fromName: from.name, chatName: chat.name, text: m.text, at: ctx.now, to: pastor }] };
}

export function turnInto(store: ChatStore, kind: ChatTask['kind'], m: ChatMessage, from: string, now: string): ChatStore {
  return { ...store, tasks: [...store.tasks, { id: `tk-${kind}-${m.id}`, kind, from, text: m.text, at: now }] };
}

export function firstLink(text: string): string | null {
  const m = text.match(/\b(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(\/\S*)?/i);
  return m && /\./.test(m[1]) && !/^\d/.test(m[1]) ? m[1].toLowerCase() : null;
}

/** A shared card opens only for people with access. */
export function canOpenCard(card: NonNullable<ChatMessage['card']>, me: string, canReport: (id: string) => boolean): boolean {
  if (card.kind === 'duty') return (card.keys ?? []).includes(me);
  if (card.kind === 'report') return canReport(card.ref ?? '');
  return true;
}
