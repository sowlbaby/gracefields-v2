import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  AkRecord, Known, attention, nextSteps, sendAt, chooseSession, contactTarget, countVisit, dedupeKnown, duplicates, missingOf, recordable, returning, similarName, emptyDraft, familyDraft, firstInvalidPage, formatPhone, isRegular, loadDraft, localPhone, matchPhone,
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
    assert.equal(pageErrors({ ...d, ageGroup: 'youth' }, 2).guardian, 'err.youthPhone');
    assert.equal(pageErrors({ ...d, ageGroup: 'youth', guardianPhone: '050 118 2290' }, 2).guardian, undefined);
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
    assert.deepEqual(attention(rows), { waiting: 2, toCheck: 0, repeats: 0, noOwner: 1, pastor: 1, smsFailed: 1 });
    assert.ok(rows.every((r) => r.sample));
    assert.equal(rows.filter((r) => r.parentKey === 's-asare-kwame').length, 3, 'a family of 4');
    assert.ok(rows.some((r) => r.noPhone) && rows.some((r) => r.ageGroup === 'youth') && rows.some((r) => r.member));
    assert.ok(rows.filter((r) => r.ageGroup === 'child').every((r) => r.sms === 'none' && r.contact === 'no'));
  });
});

const known = (id: string) => KNOWN.find((k) => k.id === id)!;

describe('Akwaaba returning visitor (AK4)', () => {
  it('shows the visit number and when they last came; 3 visits in 8 weeks makes a regular visitor', () => {
    const kojo = returning(known('k-frimpong-kojo'), DAY);
    assert.deepEqual(kojo, { visit: 3, last: '2026-12-13', regular: true });
    const yaa = returning(known('k-yeboah'), DAY);
    assert.equal(yaa.visit, 2);
    assert.equal(yaa.regular, false);
  });

  it('asks once, only for what is missing', () => {
    assert.deepEqual(missingOf(known('k-frimpong-kojo')), { area: true, whatsapp: true });
    assert.deepEqual(missingOf(known('k-frimpong-abena')), { area: false, whatsapp: false });
  });

  it('a member is offered check in and never gets a visitor record (check 10)', () => {
    const m = matchPhone('024 330 7712', KNOWN);
    assert.equal(m[0].kind, 'member');
    assert.equal(recordable(m).length, 0);
  });

  it('someone already recorded today is not counted again, even at a second session (check 3)', () => {
    const today: Known = { ...known('k-frimpong-abena'), hereToday: true, visits: 2 };
    assert.equal(recordable([today]).length, 0);
    assert.equal(returning(today, DAY).visit, 2);
  });

  it('a visitor from another branch keeps the home branch', () => {
    assert.equal(known('k-yeboah').branch, 'Branch 3');
    assert.equal(recordable([known('k-yeboah')]).length, 1);
  });

  it('one row per person when the same person is on today’s list and on file', () => {
    const a = known('k-frimpong-abena');
    assert.equal(dedupeKnown([{ ...a, id: 'today', hereToday: true }, a]).length, 1);
  });
});

describe('Akwaaba duplicates (F8)', () => {
  it('recognises the same name typed differently, but not a shared first name alone', () => {
    assert.ok(similarName('Ama Serwaa', 'Ama Serwah'));
    assert.ok(similarName('Serwaa Ama', 'Ama Serwaa'));
    assert.ok(similarName('Mrs. Abena Frimpong', 'abena frimpong'));
    assert.ok(!similarName('Ama Serwaa', 'Ama Owusu'));
    assert.ok(!similarName('Ama', 'Ama Serwaa'));
  });

  it('same phone and similar name: ask; same phone, different name: family; similar name only: review', () => {
    const base = { phone: '020 555 0101', noPhone: false };
    assert.deepEqual(duplicates({ ...base, first: 'Abena', last: 'Frimpon' }, KNOWN).ask.map((k) => k.first), ['Abena']);
    const fam = duplicates({ ...base, first: 'Esi', last: 'Frimpong' }, KNOWN);
    assert.equal(fam.ask.length, 0);
    assert.deepEqual(fam.family.map((k) => k.first), ['Abena', 'Kojo']);
    const rev = duplicates({ phone: '', noPhone: true, first: 'Yaa', last: 'Yeboa' }, KNOWN);
    assert.deepEqual(rev.review.map((k) => k.name), ['Yaa Yeboah']);
  });
});

describe('Akwaaba young people (F7)', () => {
  it('nobody under 18 is given a direct contact task (check 11)', () => {
    for (const r of sampleRecords(DAY).filter((x) => x.ageGroup !== 'adult')) assert.notEqual(contactTarget(r), 'visitor', r.first);
    assert.equal(contactTarget({ contact: 'yes', ageGroup: 'youth', guardianPhone: '050 118 2290' }), 'parent');
    assert.equal(contactTarget({ contact: 'yes', ageGroup: 'youth' }), 'none');
    assert.equal(contactTarget({ contact: 'no', ageGroup: 'adult' }), 'none');
    assert.equal(contactTarget({ contact: 'yes', ageGroup: 'adult' }), 'visitor');
  });

  it('the result tells a young person that we contact their parent or guardian', () => {
    const r = rec({ ageGroup: 'youth', guardianPhone: '050 118 2290', owner: 'Kofi Boateng', status: 'sent', sms: 'none', contact: 'yes' });
    assert.deepEqual(resultLines({ record: r, mode: 'new' }), ['Kofi from Outreach will contact your parent or guardian.']);
  });
});

const RULES = { firstContactHours: 72, attempts: 3, escalateTo: 'Outreach lead', escalateThen: 'Resident Pastor' };
const local = (h: number, m = 0, d = 27) => new Date(2026, 11, d, h, m).toISOString();

describe('Akwaaba after save (Part 4)', () => {
  it('a first time visitor gets an owner, a task due in 72 hours with a first call inside 48, and 3 contacts (F1, F3)', () => {
    const s = nextSteps(rec({ at: local(9), owner: 'Kofi Boateng', contact: 'yes', channels: ['call'], sms: 'none' }), RULES);
    assert.equal(s.owner, 'Kofi Boateng');
    assert.equal(s.task?.attempts, 3);
    assert.equal(s.task?.callBy, local(9, 0, 29));
    assert.equal(s.task?.dueAt, local(9, 0, 30));
    assert.deepEqual(s.task?.chain, ['Kofi Boateng', 'Outreach lead', 'Resident Pastor']);
    assert.equal(s.task?.to, 'visitor');
  });

  it('a visitor who says No gets no message and no call task (check 4, F5)', () => {
    const r = rec({ contact: 'no', channels: [], sms: smsFor({ contact: 'no', channels: [], ageGroup: 'adult', noPhone: false }, '10:00', { start: '21:00', end: '07:00' }) });
    const s = nextSteps(r, RULES);
    assert.equal(s.task, undefined);
    assert.equal(s.message.state, 'none');
  });

  it('no visitor is left without an owner (check 5)', () => {
    for (const area of ['', 'Kaase', 'Nowhere', 'Santasi']) assert.ok(pickOwner(area, OUTREACH, {}, OUTREACH_LEAD));
    assert.equal(nextSteps(rec({ owner: '' }), RULES).task?.chain[0], 'Outreach lead', 'until the server picks, the lead holds it');
  });

  it('a young person is followed up through the parent and never gets a message (check 11, F7)', () => {
    const youth = rec({ ageGroup: 'youth', guardianPhone: '050 118 2290', contact: 'yes', channels: ['sms'] });
    assert.equal(smsFor(youth, '10:00', { start: '21:00', end: '07:00' }), 'none');
    assert.equal(nextSteps(youth, RULES).task?.to, 'parent');
    assert.equal(nextSteps(rec({ ageGroup: 'child', parentKey: 'p', contact: 'no', channels: [] }), RULES).task, undefined);
  });

  it('no phone: nothing to ask unless there is an inviter, and then only through them if they agree (F6)', () => {
    const d = { ...emptyDraft(), noPhone: true, first: 'Nana' };
    assert.equal(pageErrors(d, 3).contact, undefined);
    assert.equal(pageErrors({ ...d, invitedBy: 'Sis. Akua Danso' }, 3).contact, 'err.contact');
    const s = nextSteps(rec({ noPhone: true, phone: '', contact: 'yes', channels: [], viaInviter: true, invitedBy: 'Sis. Akua Danso' }), RULES);
    assert.equal(s.task?.to, 'inviter');
  });

  it('quiet hours move the welcome message to 7:00 AM; one message, on the first visit only (F10)', () => {
    const q = { start: '21:00', end: '07:00' };
    assert.equal(sendAt(local(22, 30), q), local(7, 0, 28), 'a late night service sends next morning');
    assert.equal(sendAt(local(5, 15), q), local(7, 0, 27), 'an early morning one waits until 7');
    assert.equal(sendAt(local(10), q), local(10));
    assert.equal(nextSteps(rec({ visit: 2, sms: 'queued' }), RULES).message.state, 'none');
  });

  it('a third visit offers the regular visitor steps with a homecell by area (F4)', () => {
    const s = nextSteps(rec({ visit: 3 }), RULES, { regular: true, homecell: 'Santasi Homecell' });
    assert.deepEqual(s.pathway, ['Sherfields told', 'Offer New Members Class', 'Homecell: Santasi Homecell']);
  });

  it('a failed welcome message marks the number to be checked in the sample', () => {
    const failed = sampleRecords(DAY).filter((r) => r.sms === 'failed');
    assert.equal(failed.length, 1);
    assert.ok(failed.every((r) => r.checkNumber));
  });
});
