import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { qrSlot, qrToken } from '../../data/attendanceData';
import { cardCode, enqueue, flush, nearVenue, sessionById, stateOf, todaysSessions, VENUE, Waiting } from '../checkin';

const ctx = (over = {}) => ({ memberBranch: 'Ahodwo (Main)', done: new Set<string>(), waiting: new Set<string>(), ...over });

describe('member check in', () => {
  it('Bible study and the main service are separate check ins (check 6)', () => {
    const today = todaysSessions();
    const bible = today.find((s) => s.part === 'bible')!;
    const main = today.find((s) => s.id === 'svc-mid-2312')!;
    assert.ok(bible && main && bible.id !== main.id && bible.serviceId === main.serviceId);
    assert.equal(stateOf(main, ctx({ done: new Set([bible.id]) })), 'open');
  });

  it('gives every state: open, closed, already, waiting, wrong branch, expired code, none', () => {
    const main = sessionById('svc-mid-2312')!;
    assert.equal(stateOf(main, ctx()), 'open');
    assert.equal(stateOf(main, ctx({ done: new Set([main.id]) })), 'already');
    assert.equal(stateOf(main, ctx({ waiting: new Set([main.id]) })), 'waiting');
    assert.equal(stateOf(main, ctx({ memberBranch: 'Branch 3' })), 'wrong-branch');
    assert.equal(stateOf(sessionById('svc-gem-2312'), ctx()), 'closed');
    assert.equal(stateOf(undefined, ctx()), 'none');
    const now = Date.now();
    assert.equal(stateOf(main, ctx({ token: qrToken(main.serviceId, qrSlot(now)), now })), 'open');
    assert.equal(stateOf(main, ctx({ token: qrToken(main.serviceId, qrSlot(now) - 5), now })), 'expired');
  });

  it('location: near the venue passes, across town does not', () => {
    assert.ok(nearVenue({ lat: VENUE.lat + 0.001, lng: VENUE.lng }));
    assert.ok(!nearVenue({ lat: 6.6735, lng: -1.5605 }));
  });

  it('an offline check in is saved once and counted once after reconnecting (check 5)', () => {
    const w = (id: string): Waiting => ({ id, sessionId: 'svc-mid-2312', userId: 'u-agyemang', at: '2026-12-23T15:40:00Z' });
    let q = enqueue([], w('a'));
    q = enqueue(q, w('b'));
    assert.equal(q.length, 1);
    const offline = flush(q, () => 'offline');
    assert.equal(offline.left.length, 1);
    const seen = new Set<string>();
    const counted: string[] = [];
    const send = (x: Waiting) => {
      const key = `${x.sessionId}:${x.userId}`;
      if (!seen.has(key)) counted.push(key);
      seen.add(key);
      return { ok: true } as const;
    };
    const r = flush([...offline.left, ...offline.left], send);
    assert.equal(r.left.length, 0);
    assert.equal(counted.length, 1);
    const refused = flush(q, () => ({ ok: false, why: 'Check in had closed.' }));
    assert.equal(refused.refused[0].why, 'Check in had closed.');
  });

  it('My card code changes each minute and holds no personal details', () => {
    const a = cardCode('u-agyemang', 100);
    assert.notEqual(a, cardCode('u-agyemang', 101));
    assert.notEqual(a, cardCode('u-m-abena', 100));
    assert.doesNotMatch(a, /Kofi|Agyemang|0552|GFC-AH/);
  });
});
