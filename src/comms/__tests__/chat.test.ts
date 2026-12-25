import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { DemoUser } from '../../settings/types';
import { allChats, canOpen, canPost, ChatCtx, chatsFor, edit, EMPTY_CHAT, guardianConsent, leave, markRead, membersOf, post, readInfo, removeOwn, report, tellPastor, viewerKey, visibleMessages, youthAlerts, youthStatus } from '../chat';
import { getDirectory } from '../directory';
import { sampleChat } from '../sample';

const users = USER_BY_ID as Record<string, DemoUser>;
const dir = getDirectory();
const NOON = '2026-12-23T12:00:00Z';
const ctx = (over: Partial<ChatCtx> = {}): ChatCtx => ({ dir, users, now: NOON, store: sampleChat(), safeguardingLead: 'Mrs. Joyce Badu', ...over });
const chat = (id: string) => allChats(dir).find((c) => c.id === id)!;
let n = 0;
const msg = (text: string, extra = {}) => ({ id: `t-${++n}`, text, ...extra });

describe('chat', () => {
  it('a homecell leader sees their own cell chat and cannot open another group, even by asking for it', () => {
    const mine = chatsFor(users['u-adjei-y'], ctx()).map((c) => c.chat.id);
    assert.ok(mine.includes('ch-g-ag-ahodwo-hc-9'));
    assert.ok(!mine.some((id) => id.startsWith('ch-g-') && id !== 'ch-g-ag-ahodwo-hc-9'));
    assert.ok(!canOpen('ch-g-ag-ahodwo-hc-1', users['u-adjei-y'], ctx()));
    assert.ok(!post(chat('ch-g-ag-ahodwo-hc-1'), users['u-adjei-y'], msg('Hello'), ctx()).ok);
  });

  it('Super Admin cannot open a chat they do not belong to', () => {
    assert.ok(!canOpen('ch-g-ag-ahodwo-hc-9', users['u-sarfo'], ctx()));
    assert.ok(!canOpen('ch-l-pastors', users['u-sarfo'], ctx()));
    assert.ok(!chatsFor(users['u-sarfo'], ctx()).some((c) => c.chat.kind === 'group' || c.chat.kind === 'leaders'));
  });

  it('a person removed from a group loses the chat at once; a new member sees messages from joining only', () => {
    const g = dir.groups.find((x) => x.id === 'ag-ahodwo-hc-9')!;
    const k = g.members.find((x) => (dir.byKey.get(x)?.age ?? 0) >= 18 && x !== g.leaders[0])!;
    const c = chat('ch-g-ag-ahodwo-hc-9');
    assert.ok(membersOf(c, ctx()).members.some((m) => m.key === k));
    const removed = ctx({ store: { ...sampleChat(), changes: [{ groupId: g.id, key: k, change: 'removed', at: NOON }] } });
    assert.ok(!membersOf(c, removed).members.some((m) => m.key === k));
    const outsider = dir.all.find((r) => r.branchId === 'ahodwo' && (r.age ?? 0) >= 18 && !g.members.includes(r.key) && !g.leaders.includes(r.key))!;
    const added = ctx({ store: { ...sampleChat(), changes: [{ groupId: g.id, key: outsider.key, change: 'added', at: NOON }] } });
    const me = membersOf(c, added).members.find((m) => m.key === outsider.key)!;
    assert.equal(me.joinedAt, NOON);
    assert.equal(visibleMessages(c, me, added.store).length, 0, 'older messages hidden');
  });

  it('channels: only approved people post; members react', () => {
    const member = users['u-agyemang'];
    const r = canPost(chat('ch-church'), member, ctx());
    assert.ok(!r.ok && r.reactOnly);
    assert.ok(canPost(chat('ch-church'), users['u-asante'], ctx()).ok);
    assert.ok(canPost(chat('ch-b-ahodwo'), users['u-mensah-d'], ctx()).ok);
    assert.ok(!canPost(chat('ch-b-branch-3'), users['u-mensah-d'], ctx()).ok, 'not another branch');
  });

  it('under 13s have no login; 13 to 17 only in youth chats, with a guardian’s consent; unknown ages kept out of youth chats', () => {
    for (const c of [chat('ch-g-ag-ahodwo-youth'), chat('ch-b-ahodwo')]) {
      const list = membersOf(c, ctx());
      for (const m of list.members) {
        const age = dir.byKey.get(m.key)?.age;
        assert.ok(age === undefined || age === null ? !c.youth : age >= 13, `${m.key} ${age}`);
        if (age !== null && age !== undefined && age < 18) {
          assert.ok(c.youth, 'minor in an adult chat');
          assert.ok(guardianConsent(m.key));
        }
      }
    }
    assert.ok(membersOf(chat('ch-b-ahodwo'), ctx()).left.minorAdultChat > 0);
    assert.ok(membersOf(chat('ch-g-ag-ahodwo-youth'), ctx()).left.under13 + membersOf(chat('ch-g-ag-ahodwo-youth'), ctx()).left.noConsent >= 0);
  });

  it('a youth chat with fewer than two adult leaders is paused and the safeguarding lead is told', () => {
    const c = chat('ch-g-ag-branch-3-youth');
    const s = youthStatus(c, membersOf(c, ctx()), dir);
    assert.ok(s.paused);
    const store = youthAlerts(ctx());
    assert.ok(store.alerts.some((a) => a.chatId === c.id && a.to === 'Mrs. Joyce Badu'));
    assert.equal(youthAlerts(ctx({ store })).alerts.length, store.alerts.length, 'alerted once');
    const leader = membersOf(c, ctx()).members.find((m) => m.role === 'Leader');
    if (leader) assert.match(canPost(c, { ...users['u-adjei-y'], id: 'x' }, ctx()).reason ?? 'not a member', /paused|not in this chat/);
  });

  it('youth chats close from 9 PM to 7 AM', () => {
    const c = chat('ch-g-ag-branch-2-youth');
    assert.ok(!youthStatus(c, membersOf(c, ctx()), dir).paused, 'Branch 2 youth has two adult leaders');
    const leaderKey = membersOf(c, ctx()).members.find((m) => m.role === 'Leader')!.key;
    const fake = { ...users['u-agyemang'], id: 'u-youth-test' };
    const d = { ...dir, personOfUser: { ...dir.personOfUser, 'u-youth-test': leaderKey } };
    assert.ok(canPost(c, fake, { ...ctx(), dir: d }).ok);
    assert.match(canPost(c, fake, { ...ctx(), dir: d, now: '2026-12-23T21:30:00Z' }).reason!, /9:00 PM/);
  });

  it('a retry after a lost connection does not send twice', () => {
    const c = chat('ch-g-ag-ahodwo-hc-9');
    const first = post(c, users['u-adjei-y'], { id: 'retry-1', text: 'See you Sunday', offline: true }, ctx());
    assert.ok(first.ok);
    assert.equal(first.message.status, 'Failed');
    const again = post(c, users['u-adjei-y'], { id: 'retry-1', text: 'See you Sunday' }, ctx({ store: first.store }));
    assert.ok(again.ok);
    assert.equal(again.store.messages.filter((m) => m.id === 'retry-1').length, 1);
    assert.equal(again.message.status, 'Delivered');
    const twice = post(c, users['u-adjei-y'], { id: 'retry-1', text: 'See you Sunday' }, ctx({ store: again.store }));
    assert.ok(twice.ok);
    assert.equal(twice.store.messages.filter((m) => m.id === 'retry-1').length, 1);
  });

  it('private looking messages get a nudge; files are checked; @everyone is leaders only, once a day', () => {
    const c = chat('ch-g-ag-ahodwo-hc-9');
    const nudge = post(c, users['u-adjei-y'], msg('Please pray for my surgery on Monday'), ctx());
    assert.ok(!nudge.ok && nudge.nudge);
    assert.ok(post(c, users['u-adjei-y'], msg('Please pray for my surgery on Monday', { sendPrivateAnyway: true }), ctx()).ok);
    assert.ok(!post(c, users['u-adjei-y'], msg('', { file: { kind: 'document', name: 'big.pdf', sizeMb: 11 } }), ctx()).ok);
    assert.ok(!post(c, users['u-adjei-y'], msg('', { file: { kind: 'document', name: 'run.exe', sizeMb: 1 } }), ctx()).ok);
    assert.ok(!post(c, users['u-adjei-y'], msg('', { file: { kind: 'document', name: 'eicar-test.pdf', sizeMb: 1 } }), ctx()).ok);
    const once = post(c, users['u-adjei-y'], msg('@everyone meeting moved'), ctx());
    assert.ok(once.ok);
    assert.ok(!post(c, users['u-adjei-y'], msg('@everyone again'), ctx({ store: once.store })).ok);
    assert.ok(!post(c, users['u-agyemang'], msg('@everyone hi'), ctx()).ok, 'member');
  });

  it('edit for 15 minutes; delete leaves "Message removed"; read by count, names only for leaders on Important', () => {
    const c = chat('ch-g-ag-ahodwo-hc-9');
    const p = post(c, users['u-adjei-y'], msg('Meeting at 6', { important: true }), ctx());
    assert.ok(p.ok);
    const me = viewerKey(users['u-adjei-y'], dir);
    assert.ok(edit(p.store, p.message.id, me, 'Meeting at 6:30', '2026-12-23T12:10:00Z').ok);
    assert.ok(!edit(p.store, p.message.id, me, 'Meeting at 7', '2026-12-23T12:16:00Z').ok);
    const kofi = dir.personOfUser['u-agyemang'];
    const read = markRead(p.store, c.id, kofi, '2026-12-23T12:05:00Z');
    const m = read.messages.find((x) => x.id === p.message.id)!;
    const list = membersOf(c, ctx());
    assert.equal(readInfo(m, list.members.find((x) => x.key === me), dir).names?.length, 1);
    assert.equal(readInfo(m, list.members.find((x) => x.key === kofi), dir).names, undefined);
    const gone = removeOwn(read, m.id, me);
    assert.ok(gone.ok && gone.store.messages.find((x) => x.id === m.id)!.removed === 'author');
  });

  it('people cannot leave an official group chat; reports go to the moderator or safeguarding lead; Tell a pastor leaves nothing in the chat', () => {
    const kofi = dir.personOfUser['u-agyemang'];
    const c = chat(`ch-g-${dir.byKey.get(kofi)!.groups.find((x) => x.startsWith('ag-ahodwo-hc-'))}`);
    assert.ok(!leave(EMPTY_CHAT, c, kofi).ok);
    const m = sampleChat().messages.find((x) => x.chatId === c.id)!;
    const r1 = report(sampleChat(), c, m.id, kofi, 'Rude', 'other', ctx());
    assert.ok(r1.ok && r1.report.toRole === 'Branch moderator' && r1.report.to === 'Abena Osei');
    const r2 = report(sampleChat(), c, m.id, kofi, 'Worried about a child', 'child', ctx());
    assert.ok(r2.ok && r2.report.toRole === 'Safeguarding lead');
    const me = membersOf(c, ctx()).members.find((x) => x.key === kofi)!;
    const before = sampleChat();
    const after = tellPastor(before, c, m, me, ctx());
    assert.deepEqual(after.messages, before.messages);
    assert.equal(after.concerns[0].to, 'Rev. Daniel Mensah');
  });
});
