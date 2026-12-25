import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_BY_ID } from '../../settings/people';
import { SEED_STATE } from '../../settings/seed';
import { DemoUser } from '../../settings/types';
import { approveWording, AUTOMATIONS, birthdaySenders, birthdaysOn, isOn, proposeWording, runBirthdays, SEED_AUTOMATIONS, setOn, TEMPLATES } from '../automations';
import { getDirectory } from '../directory';
import { cancel, CommsLog, decide, Env, messageFor, optOutLink, record, releaseDue, send } from '../service';
import { commsSettings, EMPTY_COMMS } from '../store';
import { SendRequest } from '../types';

const users = USER_BY_ID as Record<string, DemoUser>;
const dir = getDirectory();
const NOON = '2026-12-23T12:00:00Z';
const settings = { ...commsSettings(SEED_STATE, EMPTY_COMMS), credit: 50000 };
const env = (log: CommsLog = { campaigns: [], deliveries: [] }, over: Partial<Env> = {}): Env => ({ users, dir, now: NOON, settings, log, consentOf: (k) => dir.consent.get(k), ...over });
let n = 0;
const req = (senderId: string, r: Partial<SendRequest>): SendRequest => ({ id: `s${++n}`, senderId, kind: 'general', purpose: 'service', channels: ['sms'], audience: { kind: 'group', groupId: 'ag-ahodwo-hc-9' }, body: 'Hi {first_name}, see you Sunday', ...r });

describe('new message', () => {
  it('fills fields per person, with a fallback for empty ones, and adds the opt out link to general SMS only', () => {
    const r = dir.all.find((x) => x.kind === 'member')!;
    const c = { body: 'Hi {first_name}, {service} is on {date} at {branch}.', kind: 'general' as const, fields: { service: 'Watch Night', date: '' }, fallback: { date: 'Thursday' } };
    const sms = messageFor(c, r, 'sms');
    assert.ok(sms.startsWith(`Hi ${r.firstName}, Watch Night is on Thursday at `));
    assert.ok(sms.endsWith(`Opt out: ${optOutLink(r.key)}`));
    assert.ok(!messageFor({ ...c, kind: 'urgent' }, r, 'sms').includes('Opt out'));
    assert.ok(!messageFor(c, r, 'email').includes('Opt out'));
  });

  it('a message to 501 people waits for approval along the Settings chain', () => {
    // 501 people who can all get an SMS: own phone number, consent, nothing paused.
    const phones = new Set<string>();
    const keys = dir.all.filter((r) => r.branchId === 'ahodwo' && dir.consent.get(r.key)!.sms.service && r.phone && !r.deceased && !r.paused && !phones.has(r.phone) && !!phones.add(r.phone)).slice(0, 501).map((r) => r.key);
    const res = send(req('u-osei', { audience: { kind: 'people', keys } }), env());
    assert.ok(res.ok, res.error);
    assert.equal(res.reached, 501);
    assert.equal(res.campaign!.status, 'Needs approval');
    assert.ok(res.deliveries.every((d) => d.status === 'Needs approval'));
    assert.equal(res.campaign!.approval!.steps[0].position, 'Resident Pastor');
    assert.ok(res.campaign!.approval!.steps[0].people.length > 0);
    const at500 = send(req('u-osei', { audience: { kind: 'people', keys: keys.slice(0, 500) } }), env());
    assert.equal(at500.campaign!.status, 'Sent');
  });

  it('approval: not the sender, only the named approver; the last approval sends it', () => {
    const res = send(req('u-osei', { audience: { kind: 'branch', branchId: 'ahodwo' } }), env());
    let log = record({ campaigns: [], deliveries: [] }, res);
    const id = res.campaign!.id;
    assert.equal(decide(log, id, users['u-osei'], 'Approved', env(log)).ok, false, 'own message');
    assert.equal(decide(log, id, users['u-darko'], 'Approved', env(log)).ok, false, 'other branch pastor');
    assert.equal(decide(log, id, users['u-mensah-d'], 'Rejected', env(log)).ok, false, 'reject needs a reason');
    const steps = res.campaign!.approval!.steps.filter((s) => !s.skipped);
    for (const s of steps) {
      const who = Object.values(users).find((u) => s.people.includes(u.name))!;
      const out = decide(log, id, who, 'Approved', env(log));
      assert.ok(out.ok, out.ok ? '' : out.error);
      log = out.log;
    }
    const c = log.campaigns.find((x) => x.id === id)!;
    assert.equal(c.status, 'Sent');
    assert.ok(log.deliveries.filter((d) => d.campaignId === id).every((d) => d.status === 'Sent' || d.status === 'Failed'));
  });

  it('scheduled sends go out once, at their time; they can be cancelled before', () => {
    const at = '2026-12-24T08:00:00Z';
    const res = send(req('u-adjei-y', { sendAt: at }), env());
    assert.equal(res.campaign!.status, 'Scheduled');
    let log = record({ campaigns: [], deliveries: [] }, res);
    assert.equal(releaseDue(log, env(log, { now: '2026-12-24T07:59:00Z' })), log);
    log = releaseDue(log, env(log, { now: at }));
    assert.equal(log.campaigns[0].status, 'Sent');
    const again = releaseDue(log, env(log, { now: '2026-12-24T09:00:00Z' }));
    assert.equal(again.deliveries.filter((d) => d.status === 'Sent').length, log.deliveries.filter((d) => d.status === 'Sent').length);
    const other = record({ campaigns: [], deliveries: [] }, send(req('u-adjei-y', { sendAt: at }), env()));
    assert.equal(cancel(other, other.campaigns[0].id, users['u-mensah-d']).ok, false, 'not the sender');
    const out = cancel(other, other.campaigns[0].id, users['u-adjei-y']);
    assert.ok(out.ok && out.log.campaigns[0].status === 'Cancelled');
    assert.equal(cancel(log, log.campaigns[0].id, users['u-adjei-y']).ok, false, 'already sent');
  });

  it('low credit blocks ordinary sends but keeps the reserve for urgent notices', () => {
    const low = env(undefined, { settings: { ...settings, credit: 305, reserveCredit: 300, testMode: false } });
    const r = send(req('u-adjei-y', {}), low);
    assert.equal(r.ok, false);
    assert.match(r.error!, /Not enough SMS credit/);
    assert.ok(r.reached > 0, 'the count is still shown');
    assert.ok(send(req('u-mensah-d', { kind: 'urgent', body: 'Service cancelled tonight because of flooding.' }), low).ok);
    const test = send(req('u-adjei-y', {}), env(undefined, { settings: { ...settings, credit: 305, reserveCredit: 300, testMode: true } }));
    assert.ok(test.ok && test.warnings.some((w) => /Not enough SMS credit/.test(w)), 'test mode warns only');
  });

  it('warns that an emoji makes each part shorter; sender ID is at most 11 characters', () => {
    assert.ok(send(req('u-adjei-y', { body: 'See you Sunday 🙏' }), env()).warnings.some((w) => /emoji/.test(w)));
    const long = env(undefined, { settings: { ...settings, senderId: () => 'GracefieldsChapel' } });
    assert.equal(send(req('u-adjei-y', {}), long).ok, false);
  });
});

describe('automatic messages', () => {
  it('birthday: the old Mnotify job and the new greeting never both send', () => {
    let s = SEED_AUTOMATIONS;
    assert.deepEqual(birthdaySenders(s), ['Mnotify job']);
    const today = '2026-12-23';
    assert.equal(runBirthdays(s, today, env()).sent, 0, 'new one off while the old job runs');
    s = setOn(s, 'birthday', true);
    assert.equal(s.legacyBirthday, false);
    assert.deepEqual(birthdaySenders(s), ['Gracefields CMS']);
    assert.ok(birthdaysOn(dir, today).length > 0);
    const first = runBirthdays(s, today, env());
    assert.ok(first.sent > 0);
    const second = runBirthdays(s, today, env(first.log));
    assert.equal(second.log.deliveries.length, first.log.deliveries.length, 'the same day never sends twice');
    s = setOn(s, 'birthday', false);
    assert.deepEqual(birthdaySenders(s), [], 'switching off does not bring the old job back');
  });

  it('church-wide wording changes need someone else to approve, and make a new version', () => {
    const t = TEMPLATES[0];
    let s = proposeWording(SEED_AUTOMATIONS, t, 'Akwaaba {first_name}! Welcome to Gracefields.', 'Abena Osei', NOON);
    assert.equal(approveWording(s, t, 'Abena Osei').ok, false);
    const out = approveWording(s, t, 'Mrs. Joyce Badu');
    assert.ok(out.ok);
    s = out.state;
    assert.equal(s.wording[t.id].version, 2);
    assert.ok(AUTOMATIONS.every((a) => typeof isOn(a, s) === 'boolean'));
  });
});
