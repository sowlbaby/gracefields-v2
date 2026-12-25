import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { SEED_STATE } from '../../settings/seed';
import { DemoUser } from '../../settings/types';
import { confirmRead, decideAnnouncement, isCurrent, keyOf, markRead, publishDue, remind, results, sendUrgent, submit, visibleTo } from '../announcements';
import { getDirectory } from '../directory';
import { Env } from '../service';
import { announcementPath, commsSettings, EMPTY_COMMS } from '../store';
import { sampleAnnouncements } from '../sample';

const users = USER_BY_ID as Record<string, DemoUser>;
const dir = getDirectory();
const NOON = '2026-12-23T12:00:00Z';
const settings = { ...commsSettings(SEED_STATE, EMPTY_COMMS), credit: 50000 };
const env = (over: Partial<Env> = {}): Env => ({ users, dir, now: NOON, settings, log: { campaigns: [], deliveries: [] }, consentOf: (k) => dir.consent.get(k), ...over });
const path = announcementPath(SEED_STATE);
const base = { title: 'Watch Night', body: 'Join us at 9 PM on Thursday.' };

describe('announcements', () => {
  it('group news goes straight out to the group only', () => {
    const r = submit({ ...base, audience: { kind: 'group', groupId: 'ag-ahodwo-hc-9' } }, users['u-adjei-y'], env(), { path });
    assert.ok(r.ok);
    assert.equal(r.announcement.status, 'Published');
    const group = dir.groups.find((g) => g.id === 'ag-ahodwo-hc-9')!;
    assert.ok(r.announcement.recipients.length > 0);
    assert.ok(r.announcement.recipients.every((k) => group.members.includes(k) || group.leaders.includes(k)));
  });

  it('a homecell leader cannot announce to the branch, even by changing the request', () => {
    const r = submit({ ...base, audience: { kind: 'branch', branchId: 'ahodwo' } }, users['u-adjei-y'], env(), { path });
    assert.ok(!r.ok);
  });

  it('branch news follows the Settings chain; the author cannot approve it; a reject needs a reason', () => {
    const r = submit({ ...base, audience: { kind: 'branch', branchId: 'ahodwo' } }, users['u-osei'], env(), { path });
    assert.ok(r.ok);
    const a = r.announcement;
    assert.equal(a.status, 'Needs approval');
    assert.equal(a.recipients.length, 0, 'nobody sees it yet');
    assert.equal(a.approval!.steps[a.approval!.at].position, 'Resident Pastor');
    assert.ok(!decideAnnouncement(a, users['u-osei'], 'Approved', env()).ok);
    assert.ok(!decideAnnouncement(a, users['u-mensah-d'], 'Rejected', env()).ok, 'reason needed');
    const ok = decideAnnouncement(a, users['u-mensah-d'], 'Approved', env());
    assert.ok(ok.ok);
    assert.equal(ok.announcement.status, 'Published');
    assert.ok(ok.announcement.recipients.length > 1000);
  });

  it('whole church news goes to the General Overseer', () => {
    const r = submit({ ...base, audience: { kind: 'church' } }, users['u-badu'], env(), { path });
    assert.ok(r.ok);
    assert.equal(r.announcement.approval!.steps[0].position, 'General Overseer');
  });

  it('checks title and message length, and expiry after publishing', () => {
    const u = users['u-adjei-y'];
    const g = { kind: 'group' as const, groupId: 'ag-ahodwo-hc-9' };
    assert.ok(!submit({ ...base, title: 'x'.repeat(61), audience: g }, u, env()).ok);
    assert.ok(!submit({ ...base, body: 'x'.repeat(401), audience: g }, u, env()).ok);
    assert.ok(!submit({ ...base, audience: g, publishAt: '2026-12-30T00:00:00Z', expiresAt: '2026-12-29T00:00:00Z' }, u, env()).ok);
  });

  it('scheduled news publishes when due and leaves at expiry', () => {
    const r = submit({ ...base, audience: { kind: 'group', groupId: 'ag-ahodwo-hc-9' }, publishAt: '2026-12-24T08:00:00Z', expiresAt: '2026-12-26T00:00:00Z' }, users['u-adjei-y'], env());
    assert.ok(r.ok);
    assert.equal(r.announcement.status, 'Scheduled');
    assert.equal(publishDue([r.announcement], env()).list[0].status, 'Scheduled');
    const due = publishDue([r.announcement], env({ now: '2026-12-24T09:00:00Z' })).list[0];
    assert.equal(due.status, 'Published');
    assert.ok(isCurrent(due, '2026-12-25T00:00:00Z'));
    assert.ok(!isCurrent(due, '2026-12-26T00:00:01Z'));
  });

  it('"also send by SMS" goes through the service: consent, opt out link and cost', () => {
    const r = submit({ ...base, audience: { kind: 'group', groupId: 'ag-ahodwo-hc-9' }, alsoSend: ['sms'] }, users['u-adjei-y'], env());
    assert.ok(r.ok && r.result);
    assert.equal(r.result!.campaign!.kind, 'general');
    assert.ok(r.result!.campaign!.credits > 0);
    assert.ok(r.result!.reached <= r.announcement.recipients.length, 'opted out people get no SMS');
  });

  it('results count reached, read, confirmed; one reminder only, to those who have not read', () => {
    const r = submit({ ...base, audience: { kind: 'group', groupId: 'ag-ahodwo-hc-9' }, confirm: true }, users['u-adjei-y'], env());
    assert.ok(r.ok);
    let a = r.announcement;
    const [k1, k2] = a.recipients;
    a = confirmRead(markRead(a, k1, NOON), k2, NOON);
    const res = results(a);
    assert.equal(res.read, 2);
    assert.equal(res.confirmed, 1);
    assert.equal(res.notRead, a.recipients.length - 2);
    // The reminder goes in the app and by push, so only people with the app get it.
    assert.ok(!remind(a, users['u-osei'], env()).ok, 'only the author');
    const once = remind(a, users['u-adjei-y'], env());
    assert.ok(once.ok);
    assert.ok(once.result.reached > 0 && once.result.reached <= res.notRead);
    assert.ok(!once.result.deliveries.some((d) => d.recipientKey === k1 || d.recipientKey === k2));
    assert.ok(!remind(once.announcement, users['u-adjei-y'], env()).ok, 'only one reminder');
  });

  it('urgent notice: approved roles only, typed confirmation, ignores quiet hours, push and SMS', () => {
    const night = env({ now: '2026-12-23T22:30:00Z' });
    const input = { title: 'Service cancelled tonight', body: 'Flooding at the venue. Stay safe.', audience: { kind: 'branch' as const, branchId: 'ahodwo' as const }, confirmation: 'SEND' };
    assert.ok(!sendUrgent(input, users['u-adjei-y'], night).ok);
    assert.ok(!sendUrgent({ ...input, confirmation: 'yes' }, users['u-mensah-d'], night).ok);
    const r = sendUrgent(input, users['u-mensah-d'], night);
    assert.ok(r.ok);
    assert.deepEqual(r.result.campaign!.channels, ['push', 'sms']);
    assert.equal(r.result.campaign!.kind, 'urgent');
    assert.ok(r.result.deliveries.every((d) => d.status !== 'Waiting'), 'no quiet hours wait');
  });

  it('the member sees news that reached them, not drafts or news awaiting approval', () => {
    const list = sampleAnnouncements(settings);
    const member = users['u-agyemang'];
    const seen = visibleTo(list, member, dir);
    assert.ok(seen.some((a) => a.title.startsWith('Watch Night')));
    assert.ok(!seen.some((a) => a.status === 'Draft' || a.status === 'Needs approval' || a.status === 'Scheduled'));
    assert.ok(seen.every((a) => a.recipients.includes(keyOf(member, dir))));
  });
});
