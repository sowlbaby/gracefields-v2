import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { DemoUser } from '../../settings/types';
import { canStartDirect, ChatCtx, chatsFor, directOptions } from '../chat';
import { appKey, getDirectory } from '../directory';
import { sampleChat } from '../sample';
import { MEMBER_ACCOUNTS } from '../../member/accounts';

const users = USER_BY_ID as Record<string, DemoUser>;
const dir = getDirectory();
const ctx = (): ChatCtx => ({ dir, users, now: '2026-12-23T12:00:00Z', store: sampleChat(), safeguardingLead: 'Mrs. Joyce Badu' });
/** How the member app signs a person in to chat: their own account, no staff roles. */
const asApp = (userId: string): DemoUser => {
  const a = MEMBER_ACCOUNTS.find((x) => x.userId === userId)!;
  return { ...users['u-agyemang'], id: a.userId, name: a.fullName, assignments: [] };
};
const nana = appKey('u-m-nana');
const father = appKey('u-m-yawadjei');
const abena = appKey('u-m-abena');

describe('member app people in chat', () => {
  it('each app sign in has their own age and is not added to audiences', () => {
    assert.equal(dir.byKey.get(nana)?.age, 16);
    assert.equal(dir.personOfUser['u-m-nana'], nana);
    assert.ok(!dir.all.some((r) => r.key.startsWith('a:')));
  });

  it('a 16 year old sees the youth chat only, never adult group chats or channels', () => {
    const ids = chatsFor(asApp('u-m-nana'), { dir, users, store: sampleChat() }).map((x) => x.chat);
    assert.ok(ids.some((c) => c.groupId === 'ag-ahodwo-youth'));
    assert.ok(ids.every((c) => c.youth || c.kind === 'direct'), ids.map((c) => c.id).join(','));
  });

  it('an adult cannot start a direct message with her; her own parent can', () => {
    const r = canStartDirect(abena, nana, ctx());
    assert.ok(!r.ok && /under 18/.test(r.reason));
    assert.deepEqual(canStartDirect(father, nana, ctx()), { ok: true, needsAccept: false });
    assert.deepEqual(directOptions(nana, ctx()).map((o) => o.key), [father]);
    assert.ok(directOptions(father, ctx()).some((o) => o.key === nana));
  });

  it('an adult app sign in joins their own homecell chat and the branch channel', () => {
    const ids = chatsFor(asApp('u-m-abena'), { dir, users, store: sampleChat() }).map((x) => x.chat.id);
    assert.ok(ids.includes('ch-g-ag-ahodwo-hc-2') && ids.includes('ch-b-ahodwo'), ids.join(','));
    assert.ok(!ids.includes('ch-g-ag-ahodwo-hc-9'));
  });
});
