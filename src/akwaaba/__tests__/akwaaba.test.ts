import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  AkRecord, attention, chooseSession, countVisit, emptyDraft, familyDraft, firstInvalidPage, formatPhone, isRegular, loadDraft, localPhone, matchPhone,
  openSessions, pageErrors, phoneComplete, pickOwner, resultLines, saveDraft, sendOrder, smsFor, todayLine, welcomeSms,
} from '../core';
import { AK_BRANCH, AK_SESSIONS, KNOWN, OUTREACH, OUTREACH_LEAD, sampleRecords } from '../sample';
import { en, t } from '../i18n';

// A small localStorage for node, so the draft rules can be checked.
const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const DAY = '2026-12-27';
const rec = (over: Partial<AkRecord> = {}): AkRecord => ({ ...sampleRecords(DAY)[0], key: 'x', sample: false, ...over });

describe('Akwaaba phone numbers', () => {
  it('accepts 024 000 0000 and +233 forms as the same number', () => {
    assert.equal(localPhone('024 000 0001'), '0240000001');
    assert.equal(localPhone('+233 24 000 0001'), '0240000001');
    assert.equal(localPhone('233240000001'), '0240000001');
    assert.equal(formatPhone('+233240000001'), '024 000 0001');
    assert.ok(phoneComplete('+233 24 000 0001'));
    assert.ok(!phoneComplete('024 000 00'));
  });

  it('a shared number shows everyone on it, and nobody is merged', () => {
    const m = matchPhone('+233 20 555 0101', KNOWN);
    assert.deepEqual(m.map((k) => k.first), ['Abena', 'Kojo']);
    assert.equal(matchPhone('020 555 01', KNOWN).length, 0, 'only a complete number is looked up');
  });

  it('a member’s number is recognised as a member, not a returning visitor', () => {
    assert.equal(matchPhone('024 330 7712', KNOWN)[0].kind, 'member');
  });
});

describe('Akwaaba register', () => {
  beforeEach(() => mem.clear());

  it('nothing is chosen for the visitor: the contact answer starts empty and is required', () => {
    const d = emptyDraft();
    assert.equal(d.contact, '');
    assert.deepEqual(d.channels, []);
    assert.equal(d.introduce, false);
    assert.equal(pageErrors(d, 3).contact, 'err.contact');
    assert.equal(pageErrors({ ...d, contact: 'no' }, 3).contact, undefined, 'No is allowed');
    assert.equal(pageErrors({ ...d, contact: 'yes' }, 3).contact, 'err.channels');
  });

  it('requires name and phone, unless "No phone"', () => {
    const d = emptyDraft();
    assert.equal(pageErrors(d, 1).phone, 'err.phone');
    assert.equal(pageErrors({ ...d, noPhone: true }, 1).phone, undefined);
    assert.equal(pageErrors(d, 2).first, 'err.first');
    assert.equal(firstInvalidPage({ ...d, phone: '0244111222', first: 'Ama', contact: 'no' }), null);
    assert.equal(firstInvalidPage({ ...d, phone: '0244111222', contact: 'no' }), 2);
  });

  it('under 13 only through a parent; 13 to 17 need a parent’s number', () => {
    const d = { ...emptyDraft(), first: 'Yaw' };
    assert.equal(pageErrors({ ...d, ageGroup: 'child' }, 2).age, 'err.child');
    assert.equal(pageErrors({ ...d, ageGroup: 'child', parentKey: 'p1' }, 2).age, undefined);
    assert.equal(pageErrors({ ...d, ageGroup: 'child', parentKey: 'p1' }, 3).contact, undefined, 'a child is never asked about contact');
    assert.equal(pageErrors({ ...d, ageGroup: 'youth', noPhone: true }, 2).age, 'err.youthPhone');
  });

  it('Add family member keeps phone, area and how they heard, and links to the first person', () => {
    const f = familyDraft({ phone: '024 411 1222', noPhone: false, area: 'Bantama', source: 'Friend or family', invitedBy: 'Deacon Kwame Osei' }, 'p1');
    assert.equal(f.page, 2);
    assert.equal(f.phone, '024 411 1222');
    assert.equal(f.area, 'Bantama');
    assert.equal(f.source, 'Friend or family');
    assert.equal(f.parentKey, 'p1');
    assert.equal(f.first, '');
    assert.equal(f.contact, '');
  });

  it('typed details survive a reload the same day, and not the next day', () => {
    const d = { ...emptyDraft(), page: 2 as const, phone: '0244111222', first: 'Ama' };
    saveDraft(d, new Date(`${DAY}T09:00:00Z`));
    assert.equal(loadDraft(new Date(`${DAY}T09:05:00Z`))?.first, 'Ama');
    assert.equal(loadDraft(new Date(`${DAY}T09:05:00Z`))?.page, 2);
    assert.equal(loadDraft(new Date('2026-12-28T09:00:00Z')), null);
  });

  it('every error is plain words in the wording file', () => {
    for (const k of ['err.phone', 'err.first', 'err.contact', 'err.channels', 'err.child', 'err.youthPhone'] as const) assert.ok(en[k].length > 10);
    assert.equal(t('done.welcome', { name: 'Ama' }), 'Welcome, Ama.');
  });
});

describe('Akwaaba service choice', () => {
  it('one open session is picked for the usher; with two, the usher chooses once', () => {
    const open = openSessions(AK_SESSIONS, AK_BRANCH);
    assert.equal(open.length, 2);
    assert.equal(chooseSession(open, null), null);
    assert.equal(chooseSession(open, 'ak-sun-main')?.name, 'Main service');
    assert.equal(chooseSession([open[0]], null)?.id, 'ak-sun-bible');
    assert.equal(openSessions(AK_SESSIONS, 'Branch 3').length, 0, 'own branch only');
  });
});

describe('Akwaaba owner, visits and messages', () => {
  it('owner by area, then fewest open tasks, skipping people who are away; else the Outreach lead', () => {
    assert.equal(pickOwner('Santasi', OUTREACH, {}, OUTREACH_LEAD), 'Kofi Boateng');
    assert.equal(pickOwner('Asokwa', OUTREACH, { 'Abena Kyei': 9 }, OUTREACH_LEAD), 'Abena Kyei', 'Samuel is away');
    assert.equal(pickOwner('Kaase', OUTREACH, {}, OUTREACH_LEAD), OUTREACH_LEAD, 'only Samuel covers Kaase and he is away');
    assert.equal(pickOwner('', OUTREACH, {}, OUTREACH_LEAD), OUTREACH_LEAD, 'never without an owner');
    const two = [{ name: 'A', areas: ['Tafo'] }, { name: 'B', areas: ['Tafo'] }];
    assert.equal(pickOwner('Tafo', two, { A: 3, B: 1 }, OUTREACH_LEAD), 'B');
  });

  it('a visit counts once a day; 3 visits in 8 weeks make a regular visitor', () => {
    assert.deepEqual(countVisit([DAY], DAY), [DAY]);
    assert.deepEqual(countVisit(['2026-12-20'], DAY), ['2026-12-20', DAY]);
    assert.ok(isRegular(['2026-12-06', '2026-12-20', DAY], DAY));
    assert.ok(!isRegular(['2026-09-01', '2026-12-20', DAY], DAY), 'the first visit is older than 8 weeks');
  });

  it('No contact means no message; children are never messaged; quiet hours hold it', () => {
    const q = { start: '21:00', end: '07:00' };
    assert.equal(smsFor({ contact: 'no', channels: [], ageGroup: 'adult', noPhone: false }, '10:00', q), 'none');
    assert.equal(smsFor({ contact: 'yes', channels: ['call'], ageGroup: 'adult', noPhone: false }, '10:00', q), 'none');
    assert.equal(smsFor({ contact: 'yes', channels: ['sms'], ageGroup: 'child', noPhone: false }, '10:00', q), 'none');
    assert.equal(smsFor({ contact: 'yes', channels: ['sms'], ageGroup: 'adult', noPhone: false }, '10:00', q), 'queued');
    assert.equal(smsFor({ contact: 'yes', channels: ['whatsapp'], ageGroup: 'adult', noPhone: false }, '22:30', q), 'held');
    assert.match(welcomeSms('Ama', 'Ahodwo', '032 202 4400'), /^Akwaaba, Ama! .*Ahodwo\. .*Call 032 202 4400 for any help\.$/);
  });
});

describe('Akwaaba offline and result', () => {
  it('waiting records go oldest first, by registration time; sample records stay put', () => {
    const rows = [rec({ key: 'b', at: `${DAY}T09:10:00`, status: 'waiting' }), rec({ key: 'a', at: `${DAY}T09:01:00`, status: 'waiting' }), rec({ key: 'c', status: 'sent' }), rec({ key: 's', status: 'waiting', sample: true })];
    assert.deepEqual(sendOrder(rows).map((r) => r.key), ['a', 'b']);
  });

  it('offline never claims a message was sent', () => {
    const lines = resultLines({ record: rec({ status: 'waiting', sms: 'queued', owner: '' }), mode: 'new' });
    assert.deepEqual(lines, ['Saved on this phone. Waiting to send.']);
  });

  it('online names the owner and the welcome message; No contact says so', () => {
    assert.deepEqual(resultLines({ record: rec({ status: 'sent', owner: 'Kofi Boateng', sms: 'queued' }), mode: 'new' }), ['Kofi from Outreach will contact you.', 'A welcome message is on its way.']);
    assert.deepEqual(resultLines({ record: rec({ status: 'sent', contact: 'no', channels: [], sms: 'none' }), mode: 'new' }), ['Recorded. We will not contact you.']);
  });

  it('the sample day matches the brief', () => {
    const rows = sampleRecords(DAY);
    assert.equal(rows.length, 12);
    assert.equal(todayLine(rows.map((r) => ({ visitCount: r.visit }))), '12 visitors today. 9 first time, 3 returning.');
    assert.deepEqual(attention(rows), { waiting: 2, noOwner: 1, pastor: 1, smsFailed: 1 });
    assert.ok(rows.every((r) => r.sample));
    assert.equal(rows.filter((r) => r.parentKey === 's-asare-kwame').length, 3, 'a family of 4');
    assert.ok(rows.some((r) => r.noPhone) && rows.some((r) => r.ageGroup === 'youth') && rows.some((r) => r.member));
    assert.ok(rows.filter((r) => r.ageGroup === 'child').every((r) => r.sms === 'none' && r.contact === 'no'));
  });
});
