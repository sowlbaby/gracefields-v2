import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { DemoUser } from '../../settings/types';
import { allChats, answerDirect, approveWider, canOpen, canPost, canStartDirect, ChatCtx, chatsFor, createCustom, dmId, guardiansOf, leave, membersOf, moderatorRemove, pausePerson, post, requestWider, reviewWindow, setBlock, setMemberMessages, setReadOnly, startDirect } from '../chat';
import { getDirectory } from '../directory';
import { sampleChat } from '../sample';

const users = USER_BY_ID as Record<string, DemoUser>;
const dir = getDirectory();
const NOON = '2026-12-23T12:00:00Z';
const ctx = (over: Partial<ChatCtx> = {}): ChatCtx => ({ dir, users, now: NOON, store: sampleChat(), safeguardingLead: 'Mrs. Joyce Badu', ...over });
const chatOf = (id: string, c = ctx()) => allChats(dir, c.store).find((x) => x.id === id)!;
const kofi = dir.personOfUser['u-agyemang'];
const yaw = 'u:u-adjei-y';
const cell = dir.groups.find((g) => g.id === 'ag-ahodwo-hc-9')!;
const teen = dir.all.find((r) => r.age !== null && r.age >= 13 && r.age < 18 && r.branchId === 'ahodwo' && !guardiansOf(r.key, dir).includes(yaw))!;

describe('direct messages, duty and event chats, moderation', () => {
  it('an adult cannot start a direct message with someone under 18; a linked parent can', () => {
    const r = canStartDirect(yaw, teen.key, ctx());
    assert.ok(!r.ok && /under 18/.test(r.reason));
    assert.ok(!startDirect(yaw, teen.key, 'Hi', ctx()).ok);
    assert.deepEqual(canStartDirect(kofi, 'p:744', ctx()), { ok: true, needsAccept: false });
    const child = dir.all.find((x) => x.age !== null && x.age < 13)!;
    assert.match((canStartDirect(yaw, child.key, ctx()) as { reason: string }).reason, /under 13/);
    const unknown = dir.all.find((x) => x.age === null && x.kind === 'member')!;
    assert.match((canStartDirect(yaw, unknown.key, ctx()) as { reason: string }).reason, /birth date/);
  });

  it('members message their own leaders; other members only when they share a group and accept', () => {
    const myLeader = dir.groups.find((g) => g.members.includes(kofi))!.leaders[0];
    assert.deepEqual(canStartDirect(kofi, myLeader, ctx()), { ok: true, needsAccept: false });
    const stranger = dir.all.find((r) => r.kind === 'member' && (r.age ?? 0) >= 18 && !dir.groups.some((g) => [...g.members, ...g.leaders].includes(r.key) && [...g.members, ...g.leaders].includes(kofi)))!;
    assert.ok(!canStartDirect(kofi, stranger.key, ctx()).ok);
    const pending = sampleChat().dms.find((t) => t.to === kofi)!;
    assert.equal(pending.status, 'pending');
    const c = ctx();
    const chat = chatOf(pending.id, c);
    assert.match(canPost(chat, users['u-agyemang'], c).reason!, /Accept/);
    const accepted = ctx({ store: answerDirect(c.store, pending.id, kofi, true) });
    assert.ok(canPost(chatOf(pending.id, accepted), users['u-agyemang'], accepted).ok);
    const blocked = ctx({ store: setBlock(accepted.store, kofi, pending.from, true) });
    assert.ok(!canPost(chatOf(pending.id, blocked), users['u-agyemang'], blocked).ok);
    const off = ctx({ store: setMemberMessages(c.store, kofi, true) });
    assert.match((canStartDirect(pending.from, kofi, off) as { reason: string }).reason, /turned off/);
  });

  it('a homecell leader cannot open someone else’s direct message, and Super Admin cannot either', () => {
    const id = dmId(yaw, 'u:u-mensah-d');
    assert.ok(canOpen(id, users['u-adjei-y'], ctx()));
    assert.ok(!canOpen(id, users['u-sarfo'], ctx()));
    assert.ok(!canOpen(id, users['u-agyemang'], ctx()));
    assert.ok(!chatsFor(users['u-sarfo'], ctx()).some((c) => c.chat.kind === 'direct'));
  });

  it('duty chats hold the people rostered and close 2 days after the service; event chats close 7 days after', () => {
    const duty = chatOf('ch-d-ahodwo-2026-12-27');
    const list = membersOf(duty, ctx());
    assert.ok(list.members.length > 5);
    assert.ok(canPost(duty, users['u-tetteh'], ctx()).ok);
    assert.match(canPost(duty, users['u-tetteh'], ctx({ now: '2026-12-30T08:00:00Z' })).reason!, /closed/);
    const old = chatOf('ch-d-ahodwo-2026-12-20');
    assert.match(canPost(old, users['u-tetteh'], ctx()).reason!, /closed/);
    const ev = chatOf('ch-e-ae-carols-ahodwo-2026');
    assert.ok(canPost(ev, users['u-mensah-d'], ctx()).ok);
    assert.match(canPost(ev, users['u-mensah-d'], ctx({ now: '2026-12-26T08:00:00Z' })).reason!, /closed/);
  });

  it('custom groups need two admins and stay inside the leader’s own audience; people can leave them', () => {
    const others = cell.members.filter((k) => (dir.byKey.get(k)?.age ?? 0) >= 18).slice(0, 3);
    assert.ok(!createCustom({ name: 'Prayer walk', purpose: '', members: others, admins: [] }, yaw, users['u-adjei-y'], ctx()).ok);
    const stranger = dir.all.find((r) => r.branchId === 'branch-3' && (r.age ?? 0) >= 18 && r.kind === 'member')!;
    assert.match((createCustom({ name: 'Prayer walk', purpose: '', members: [stranger.key], admins: [others[0]] }, yaw, users['u-adjei-y'], ctx()) as { error: string }).error, /outside/);
    const ok = createCustom({ name: 'Prayer walk', purpose: '', members: others.slice(1), admins: [others[0]] }, yaw, users['u-adjei-y'], ctx());
    assert.ok(ok.ok);
    const c = ctx({ store: ok.store });
    const chat = chatOf(ok.id, c);
    assert.equal(membersOf(chat, c).members.filter((m) => m.role === 'Leader').length, 2);
    assert.ok(leave(c.store, chat, others[1]).ok);
    assert.ok(!createCustom({ name: 'x', purpose: '', members: [], admins: [cell.leaders[0]] }, kofi, users['u-agyemang'], ctx()).ok, 'members cannot create');
  });

  it('admins remove a message, pause a person or make the chat read only; each is logged', () => {
    const c = ctx();
    const chat = chatOf('ch-g-ag-ahodwo-hc-9', c);
    const list = membersOf(chat, c);
    const admin = list.members.find((m) => m.key === yaw)!;
    const member = list.members.find((m) => m.role === 'Member')!;
    const m = c.store.messages.find((x) => x.chatId === chat.id)!;
    const r1 = moderatorRemove(c.store, chat, m.id, admin, NOON);
    assert.ok(r1.ok && r1.store.messages.find((x) => x.id === m.id)!.removed === 'moderator');
    assert.ok(!moderatorRemove(c.store, chat, m.id, member, NOON).ok);
    const r2 = pausePerson(c.store, chat, kofi, admin, true, NOON);
    assert.ok(r2.ok);
    const r3 = setReadOnly(c.store, chat, admin, true, NOON);
    assert.ok(r3.ok);
    const fake = { ...users['u-agyemang'], id: 'u-mod-test' };
    const d = { ...dir, personOfUser: { ...dir.personOfUser, 'u-mod-test': member.key } };
    assert.match(canPost(chat, fake, { ...ctx({ store: r3.store }), dir: d }).reason!, /read only/);
    assert.ok(canPost(chat, users['u-adjei-y'], ctx({ store: r3.store })).ok, 'admins still post');
    assert.equal(r3.store.modLog.length, 1);
  });

  it('a moderator sees only the reported message and 10 either side; wider access needs a reason, a second approver and a log entry', () => {
    let store = sampleChat();
    const chat = chatOf('ch-g-ag-ahodwo-hc-9');
    for (let i = 0; i < 30; i++) {
      const p = post(chat, users['u-adjei-y'], { id: `bulk-${i}`, text: `Note ${i}` }, ctx({ store, now: new Date(Date.parse('2026-12-22T00:00:00Z') + i * 60000).toISOString() }));
      assert.ok(p.ok);
      store = p.store;
    }
    const target = store.messages.find((m) => m.id === 'bulk-15')!;
    const rep = { id: 'rp-test', messageId: target.id, chatId: chat.id, by: kofi, at: NOON, reason: 'x', about: 'other' as const, to: 'Abena Osei', toRole: 'Branch moderator' as const };
    store = { ...store, reports: [...store.reports, rep] };
    const w = reviewWindow(store, rep, 'Abena Osei');
    assert.equal(w.messages.length, 21);
    assert.ok(!w.wider);
    assert.ok(!requestWider(store, rep, 'Abena Osei', 'short', NOON).ok);
    assert.ok(!requestWider(store, rep, 'Mrs. Joyce Badu', 'Need to see the whole exchange', NOON).ok, 'not the moderator');
    const asked = requestWider(store, rep, 'Abena Osei', 'Need to see the whole exchange', NOON);
    assert.ok(asked.ok);
    const req = asked.store.wider[0];
    assert.equal(reviewWindow(asked.store, rep, 'Abena Osei').messages.length, 21, 'not yet approved');
    assert.ok(!approveWider(asked.store, req.id, users['u-osei'], NOON).ok, 'same person');
    const ok = approveWider(asked.store, req.id, users['u-asante'], NOON);
    assert.ok(ok.ok);
    assert.ok(reviewWindow(ok.store, rep, 'Abena Osei').messages.length > 21);
    assert.equal(ok.store.modLog.filter((l) => /wider access/.test(l.action)).length, 2);
  });
});
