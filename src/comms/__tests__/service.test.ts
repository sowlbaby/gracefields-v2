import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { DemoUser } from '../../settings/types';
import { reachable, resolveAudience } from '../audience';
import { getDirectory } from '../directory';
import { noticesFor } from '../notifications';
import { inQuietHours, localTime, smsParts } from '../rules';
import { CommsLog, Env, record, send } from '../service';
import { NEUTRAL_TEXT, SendRequest } from '../types';
import { DEFAULT_PREFS, Prefs } from '../preferences';
import { consentWith } from '../store';

const users = USER_BY_ID as Record<string, DemoUser>;
const dir = getDirectory();
const NOON = '2026-12-23T12:00:00Z';
const env = (log: CommsLog = { campaigns: [], deliveries: [] }, over: Partial<Env> = {}): Env => ({
  users,
  dir,
  now: NOON,
  settings: { quietStart: '21:00', quietEnd: '07:00', bulkApproval: 500, weeklyLimit: 3, testMode: true, smsConnected: true, timeZone: () => 'Africa/Accra' },
  log,
  consentOf: (k) => dir.consent.get(k),
  ...over,
});
let n = 0;
const req = (senderId: string, r: Partial<SendRequest>): SendRequest => ({ id: `t${++n}`, senderId, kind: 'general', purpose: 'service', channels: ['sms'], audience: { kind: 'church' }, body: 'Hello {first_name}', ...r });
const myCell = 'ag-ahodwo-hc-9';

describe('audience limits', () => {
  it('a Homecell leader reaches their own cell only, even with a changed request', () => {
    const leader = users['u-adjei-y'];
    const ok = send(req('u-adjei-y', { audience: { kind: 'group', groupId: myCell } }), env());
    assert.ok(ok.ok, ok.error);
    const cell = dir.groups.find((g) => g.id === myCell)!;
    assert.ok(ok.reached + Object.values(ok.excluded).reduce((a, b) => a + b, 0) === new Set([...cell.members, ...cell.leaders]).size);
    for (const a of [{ kind: 'church' }, { kind: 'branch', branchId: 'ahodwo' }, { kind: 'group', groupId: 'ag-ahodwo-hc-1' }] as const) assert.equal(send(req('u-adjei-y', { audience: a }), env()).ok, false, a.kind);
    const outsider = dir.all.find((r) => r.branchId === 'branch-3')!.key;
    const forged = send(req('u-adjei-y', { audience: { kind: 'people', keys: [...cell.members, outsider] } }), env());
    assert.equal(forged.ok, false);
    assert.equal(forged.deliveries.length, 0);
    assert.ok([...reachable(leader, dir, users)].every((k) => dir.byKey.get(k)!.groups.includes(myCell)));
  });

  it('a Resident Pastor reaches their own branch; the General Overseer the whole church', () => {
    assert.ok(send(req('u-mensah-d', { audience: { kind: 'branch', branchId: 'ahodwo' } }), env()).ok);
    assert.equal(send(req('u-mensah-d', { audience: { kind: 'branch', branchId: 'branch-3' } }), env()).ok, false);
    assert.equal(send(req('u-mensah-d', { audience: { kind: 'church' } }), env()).ok, false);
    const go = resolveAudience({ kind: 'church' }, users['u-asante'], dir, users);
    assert.ok(go.ok && go.recipients.length > 5000);
  });

  it('a branch treasurer reaches their finance team and HQ treasury only', () => {
    const r = resolveAudience({ kind: 'finance-team' }, users['u-owusu-k'], dir, users);
    assert.ok(r.ok);
    const names = r.recipients.map((x) => x.userId);
    assert.ok(names.includes('u-adjei-k') && names.includes('u-nyarko') && names.includes('u-ampofo'));
    assert.ok(!names.includes('u-frimpong-a'), 'another branch treasurer');
  });

  it('members send in the app only, to their own groups', () => {
    const me = dir.personOfUser['u-agyemang'];
    const group = dir.byKey.get(me)!.groups[0];
    assert.equal(send(req('u-agyemang', { audience: { kind: 'group', groupId: group } }), env()).ok, false);
    assert.ok(send(req('u-agyemang', { channels: ['in-app'], audience: { kind: 'group', groupId: group } }), env()).ok);
  });
});

describe('consent and safe sending', () => {
  it('opted out people get nothing, and reached plus excluded equals the audience', () => {
    const res = send(req('u-mensah-d', { audience: { kind: 'branch', branchId: 'ahodwo' }, kind: 'task' }), env());
    const sentTo = new Set(res.deliveries.map((d) => d.recipientKey));
    for (const k of sentTo) assert.ok(dir.consent.get(k)!.sms.service, k);
    assert.ok((res.excluded['opted-out'] ?? 0) > 0);
    const size = dir.all.filter((r) => r.branchId === 'ahodwo' && r.key !== 'u:u-mensah-d').length;
    assert.equal(res.reached + Object.values(res.excluded).reduce((a, b) => a + b, 0), size);
    assert.equal(sentTo.size, res.reached);
  });

  it('deceased and paused people are skipped; a shared phone gets one message', () => {
    const res = send(req('u-asante', { kind: 'task' }), env());
    const keys = new Set(res.deliveries.map((d) => d.recipientKey));
    assert.ok(dir.all.filter((r) => r.deceased || r.paused).every((r) => !keys.has(r.key)));
    const phones = res.deliveries.map((d) => dir.byKey.get(d.recipientKey)!.phone);
    assert.equal(new Set(phones).size, phones.length);
    assert.ok((res.excluded.duplicate ?? 0) > 0);
  });

  it('a retry with the same id never sends twice', () => {
    const r = req('u-adjei-y', { audience: { kind: 'group', groupId: myCell } });
    const first = send(r, env());
    const log = record({ campaigns: [], deliveries: [] }, first);
    const again = send(r, env(log));
    assert.equal(again.deliveries.length, 0);
    assert.equal(record(log, again).deliveries.length, first.deliveries.length);
  });

  it('more than 500 people waits for approval and nothing goes out', () => {
    const res = send(req('u-mensah-d', { audience: { kind: 'branch', branchId: 'ahodwo' } }), env());
    assert.ok(res.reached > 500);
    assert.equal(res.campaign!.status, 'Needs approval');
    assert.ok(res.deliveries.every((d) => d.status === 'Needs approval'));
  });

  it('quiet hours: 9 PM to 7 AM in Accra waits; urgent notices do not', () => {
    assert.ok(inQuietHours(localTime('2026-12-23T22:30:00Z', 'Africa/Accra'), '21:00', '07:00'));
    assert.ok(!inQuietHours(localTime('2026-12-23T07:00:00Z', 'Africa/Accra'), '21:00', '07:00'));
    assert.equal(localTime('2026-12-23T22:30:00Z', 'America/New_York'), '17:30');
    const night = env(undefined, { now: '2026-12-23T22:30:00Z' });
    const cell = { kind: 'group', groupId: myCell } as const;
    assert.ok(send(req('u-adjei-y', { audience: cell }), night).deliveries.every((d) => d.status === 'Waiting' && d.sendAt === '2026-12-24T07:00:00.000Z'));
    assert.ok(send(req('u-mensah-d', { kind: 'urgent', audience: cell }), night).deliveries.every((d) => d.status === 'Sent'));
    assert.equal(send(req('u-adjei-y', { kind: 'urgent', audience: cell }), night).ok, false, 'leaders cannot send urgent');
  });

  it('warns when people would pass 3 general messages a week', () => {
    let log: CommsLog = { campaigns: [], deliveries: [] };
    const cell = { kind: 'group', groupId: myCell } as const;
    for (let k = 0; k < 3; k++) log = record(log, send(req('u-adjei-y', { audience: cell }), env(log)));
    assert.ok(send(req('u-adjei-y', { audience: cell }), env(log)).warnings.some((w) => /more than 3/.test(w)));
  });
});

describe('never send', () => {
  it('private topics send only the neutral line', () => {
    const res = send(req('u-mensah-d', { kind: 'task', topic: 'prayer', body: 'Pray for Ama, she is in hospital', audience: { kind: 'group', groupId: myCell } }), env());
    assert.equal(res.campaign!.body, NEUTRAL_TEXT);
    assert.ok(!JSON.stringify(res.deliveries).includes('hospital'), 'no content in the delivery log');
  });

  it('passwords are refused; essential messages come only from the system; login codes by SMS or email', () => {
    assert.equal(send(req('u-asante', { body: 'Your password: Grace2026' }), env()).ok, false);
    assert.equal(send(req('u-asante', { kind: 'essential' }), env()).ok, false);
    const me = dir.all.find((r) => r.userId === 'u-osei')!.key;
    const code: Partial<SendRequest> = { kind: 'essential', essential: 'login-code', audience: { kind: 'people', keys: [me] }, body: 'Your Gracefields code is 482913' };
    assert.ok(send(req('system', { ...code, channels: ['sms', 'email'] }), env()).ok);
    assert.equal(send(req('system', { ...code, channels: ['whatsapp'] }), env()).ok, false);
  });

  it('no SMS goes out while Mnotify is not connected', () => {
    const off = env(undefined, { settings: { ...env().settings, smsConnected: false } });
    const r = send(req('u-adjei-y', { audience: { kind: 'group', groupId: myCell } }), off);
    assert.equal(r.ok, false);
    const email = req('u-adjei-y', { channels: ['email'], subject: 'Homecell this week', audience: { kind: 'group', groupId: myCell } });
    assert.ok(send(email, off).ok);
    assert.ok(!send({ ...email, subject: '' }, off).ok, 'email needs a subject');
    assert.ok(!send(email, env(undefined, { settings: { ...env().settings, emailConnected: false } })).ok, 'email not connected');
  });

  it('test mode records sends without a real provider', () => {
    const res = send(req('u-adjei-y', { audience: { kind: 'group', groupId: myCell } }), env());
    assert.ok(res.campaign!.test && res.deliveries.every((d) => d.provider === 'test'));
  });
});

describe('notification centre and SMS parts', () => {
  it('members see no finance or approval items; private items are neutral', () => {
    const member = noticesFor(users['u-agyemang']);
    assert.ok(member.every((x) => !/finance|approval/i.test(x.title)));
    const pastor = noticesFor(users['u-mensah-d']);
    assert.ok(pastor.some((x) => x.private && x.title === NEUTRAL_TEXT && !x.detail));
    assert.ok(noticesFor(users['u-asante']).every((x) => !/GHS/.test(`${x.title} ${x.detail ?? ''}`)));
  });

  it('counts SMS parts, and an emoji shortens each part', () => {
    assert.deepEqual(smsParts('a'.repeat(160)), { parts: 1, unicode: false, chars: 160 });
    assert.equal(smsParts('a'.repeat(161)).parts, 2);
    assert.equal(smsParts(`${'a'.repeat(69)}🙏`).unicode, true);
    assert.equal(smsParts(`${'a'.repeat(70)}🙏`).parts, 2);
  });
});

describe('failed numbers', () => {
  it('a number that failed is left out of the next send as a wrong number', () => {
    let found = '';
    for (const g of dir.groups) {
      const bad = [...g.members, ...g.leaders].find((k) => dir.byKey.get(k)!.phoneBad && dir.consent.get(k)!.sms.service);
      if (bad) { found = g.id; break; }
    }
    assert.ok(found, 'a sample group has a bad number');
    const first = send(req('u-asante', { kind: 'task', audience: { kind: 'group', groupId: found } }), env());
    const failedKeys = first.deliveries.filter((d) => d.status === 'Failed').map((d) => d.recipientKey);
    assert.ok(failedKeys.length > 0);
    const next = send(req('u-asante', { kind: 'task', audience: { kind: 'group', groupId: found } }), env(record({ campaigns: [], deliveries: [] }, first)));
    assert.ok(!next.deliveries.some((d) => failedKeys.includes(d.recipientKey)));
    assert.ok((next.excluded['wrong-number'] ?? 0) >= failedKeys.length);
  });
});

describe('my preferences in the service', () => {
  it('own quiet hours hold a message; a daily summary holds general push; push off skips push; own opt out removes them', () => {
    const cell = dir.groups.find((g) => g.id === myCell)!;
    const k = cell.members.find((x) => dir.byKey.get(x)?.hasApp && dir.consent.get(x)?.sms.service && dir.consent.get(x)?.push.service && (dir.byKey.get(x)?.age ?? 0) >= 18)!;
    const one = (prefs: object, channels: SendRequest['channels'], kind: SendRequest['kind'] = 'general') =>
      send(req('u-adjei-y', { kind, channels, audience: { kind: 'people', keys: [k] } }), env(undefined, { prefsOf: (x) => (x === k ? ({ ...DEFAULT_PREFS, push: 'on', ...prefs } as Prefs) : undefined) }));
    const quiet = one({ quiet: { start: '11:00', end: '13:00' } }, ['sms']);
    assert.ok(quiet.ok);
    assert.equal(quiet.deliveries[0].status, 'Waiting');
    assert.equal(one({}, ['sms']).deliveries[0].status !== 'Waiting', true);
    const summary = one({ dailySummary: true, summaryTime: '18:00' }, ['push']);
    assert.equal(summary.deliveries[0].status, 'Waiting');
    assert.match(summary.deliveries[0].sendAt!, /T18:00/);
    const off = one({ push: 'off' }, ['push']);
    assert.equal(off.excluded['no-app'], 1);
    const c = JSON.parse(JSON.stringify(dir.consent.get(k)));
    c.sms.service = false;
    const optedOut = send(req('u-adjei-y', { audience: { kind: 'people', keys: [k] } }), env(undefined, { consentOf: consentWith([], { [k]: { ...DEFAULT_PREFS, consent: c } }) }));
    assert.equal(optedOut.excluded['opted-out'], 1);
  });
});

describe('nothing private leaves the app', () => {
  it('delivery logs hold no message text; private topics send only the neutral line in SMS, email subjects and push', () => {
    const body = 'Prayer for Ama Mensah: surgery at Komfo Anokye on Monday';
    const r = send(req('u-mensah-d', { topic: 'prayer', kind: 'task', channels: ['sms', 'email', 'push'], subject: 'Prayer for Ama', body, audience: { kind: 'branch', branchId: 'ahodwo' } }), env());
    assert.ok(r.ok, r.error);
    const logged = JSON.stringify(r.deliveries);
    for (const word of ['Ama', 'surgery', 'Komfo', 'Prayer']) assert.ok(!logged.includes(word), `log holds "${word}"`);
    assert.equal(r.campaign!.body, NEUTRAL_TEXT);
    assert.notEqual(r.campaign!.subject, 'Prayer for Ama');
    const general = send(req('u-mensah-d', { body: 'Choir practice moved to 5 PM', audience: { kind: 'branch', branchId: 'ahodwo' } }), env());
    assert.ok(!JSON.stringify(general.deliveries).includes('Choir practice'), 'general text kept out of the delivery log too');
  });
});

describe('pastoral information never goes by email or SMS', () => {
  it('for every role and every private topic, only the neutral line is sent', () => {
    let tried = 0;
    for (const u of Object.values(users)) {
      for (const topic of ['prayer', 'pastoral', 'welfare', 'safeguarding', 'giving'] as const) {
        const r = send(req(u.id, { kind: 'task', topic, channels: ['email', 'sms'], subject: 'Visit to Ama at home', body: 'Ama is unwell and asked for a visit', audience: { kind: 'people', keys: [...reachable(u, dir, users)].slice(0, 3) } }), env());
        if (!r.ok) continue;
        tried++;
        assert.equal(r.campaign!.body, NEUTRAL_TEXT, `${u.id} ${topic}`);
        assert.ok(!/Ama/.test(r.campaign!.subject ?? ''), `${u.id} ${topic} subject`);
      }
    }
    assert.ok(tried > 20, `only ${tried} sends tried`);
  });
});
