import { USER_BY_ID } from '../settings/people';
import { DemoUser } from '../settings/types';
import { getDirectory } from './directory';
import { CommsLog, CommsSettings, record, send } from './service';
import { SendRequest } from './types';
import { Announcement, AnnouncementInput, announcementPath, submit } from './announcements';
import { SEED_STATE } from '../settings/seed';
import { ChatMessage, ChatStore, dmId, EMPTY_CHAT } from './chat';

/**
 * Sample data: a few sends made through the service in December, so History has something to
 * show. Invented people and test numbers only.
 */
const SAMPLE: { at: string; req: Omit<SendRequest, 'id'> }[] = [
  { at: '2026-12-06T09:00:00Z', req: { senderId: 'u-adjei-y', kind: 'general', purpose: 'service', channels: ['sms'], audience: { kind: 'group', groupId: 'ag-ahodwo-hc-9' }, body: 'Hi {first_name}, homecell meets Thursday 6:30 PM at the Nhyiaeso house. See you there.' } },
  { at: '2026-12-13T10:30:00Z', req: { senderId: 'u-mensah-d', kind: 'task', purpose: 'service', channels: ['sms', 'email'], audience: { kind: 'group', groupId: 'ag-ahodwo-media' }, subject: 'Christmas service setup', body: 'Dear {first_name}, Media team setup for the Christmas service is Thursday 24 Dec, 4 PM.' } },
  { at: '2026-12-18T08:15:00Z', req: { senderId: 'u-darko', kind: 'general', purpose: 'events', channels: ['sms'], audience: { kind: 'branch', branchId: 'branch-3' }, body: 'Branch 3 Carols Night is Sunday 20 Dec, 6 PM. Bring a friend!' } },
  { at: '2026-12-21T19:45:00Z', req: { senderId: 'u-owusu-k', kind: 'task', purpose: 'giving', channels: ['email'], audience: { kind: 'finance-team' }, subject: 'Week 51 report', body: 'The Ahodwo weekly report for week 51 is ready for review.' } },
  { at: '2026-12-20T16:00:00Z', req: { senderId: 'u-frimpong-e', kind: 'task', purpose: 'events', channels: ['sms', 'email'], audience: { kind: 'branch', branchId: 'branch-6' }, subject: 'Carols Night parking', body: 'Dear {first_name}, for Carols Night please park at the Tafo market lot. Ushers will guide you.' } },
  { at: '2026-12-22T22:10:00Z', req: { senderId: 'u-osei', kind: 'general', purpose: 'service', channels: ['sms'], audience: { kind: 'group', groupId: 'ag-ahodwo-choir' }, body: 'Choir rehearsal moves to Wednesday 7 PM this week.' } },
];

export function sampleLog(settings: CommsSettings): CommsLog {
  let log: CommsLog = { campaigns: [], deliveries: [] };
  const dir = getDirectory();
  SAMPLE.forEach(({ at, req }, k) => {
    const res = send({ ...req, id: `sample-${k + 1}` }, { users: USER_BY_ID as Record<string, DemoUser>, dir, now: at, settings, log, consentOf: (key) => dir.consent.get(key) });
    log = record(log, res);
  });
  return log;
}

/** Sample announcements: published, pinned, waiting for approval, scheduled, a draft and one expired. */
const SAMPLE_NEWS: { at: string; by: string; input: AnnouncementInput; draft?: boolean; read?: number }[] = [
  { at: '2026-12-20T09:00:00Z', by: 'u-asante', read: 0.58, input: { title: 'Watch Night service on 31 December', body: 'Join us at every branch from 9 PM on Thursday 31 December as we cross into 2027 together. Come with your family.', audience: { kind: 'church' }, pinned: true, important: true, link: 'service', expiresAt: '2027-01-01T06:00:00Z' } },
  { at: '2026-12-21T12:00:00Z', by: 'u-darko', read: 0.71, input: { title: 'Thank you for Carols Night', body: 'Over 400 people joined us on Sunday. Thank you to the choir, ushers and media team.', audience: { kind: 'branch', branchId: 'branch-3' }, expiresAt: '2027-01-04T00:00:00Z' } },
  { at: '2026-12-22T18:00:00Z', by: 'u-adjei-y', read: 0.4, input: { title: 'Homecell break over Christmas', body: 'We will not meet on 24 or 31 December. We start again on Thursday 7 January.', audience: { kind: 'group', groupId: 'ag-ahodwo-hc-9' }, confirm: true, expiresAt: '2027-01-08T00:00:00Z' } },
  { at: '2026-12-10T09:00:00Z', by: 'u-mensah-d', read: 0.82, input: { title: 'Carols rehearsal times', body: 'Rehearsals run every evening this week from 6 PM.', audience: { kind: 'branch', branchId: 'ahodwo' }, expiresAt: '2026-12-20T00:00:00Z' } },
  { at: '2026-12-23T10:00:00Z', by: 'u-asante', input: { title: 'January fasting and prayer', body: 'Our 21 days of fasting and prayer begin on Sunday 3 January. Prayer guides will be in the app.', audience: { kind: 'church' }, publishAt: '2027-01-01T06:00:00Z', link: 'form' } },
  { at: '2026-12-23T15:30:00Z', by: 'u-osei', input: { title: 'New Year thanksgiving offering', body: 'On Sunday 3 January we bring our thanksgiving offering for 2026. Envelopes are at the welcome desk.', audience: { kind: 'branch', branchId: 'ahodwo' }, link: 'give' } },
  { at: '2026-12-24T08:00:00Z', by: 'u-osei', draft: true, input: { title: 'Choir robes collection', body: 'Choir members, please collect your new robes from the office after service.', audience: { kind: 'group', groupId: 'ag-ahodwo-choir' } } },
];

export function sampleAnnouncements(settings: CommsSettings): Announcement[] {
  const dir = getDirectory();
  const users = USER_BY_ID as Record<string, DemoUser>;
  const out: Announcement[] = [];
  SAMPLE_NEWS.forEach(({ at, by, input, draft, read }, k) => {
    const env = { users, dir, now: at, settings: { ...settings, testMode: true }, log: { campaigns: [], deliveries: [] }, consentOf: (key: string) => dir.consent.get(key) };
    const res = submit(input, users[by], env, { draft, id: `an-sample-${k + 1}`, path: announcementPath(SEED_STATE) });
    if (res.ok) out.push({ ...res.announcement, sampleRead: read });
  });
  return out;
}

/** Sample conversations in a few chats. Invented people; nothing private. */
export function sampleChat(): ChatStore {
  const dir = getDirectory();
  const g = (id: string) => dir.groups.find((x) => x.id === id)!;
  const name = (k: string) => dir.byKey.get(k)?.name ?? 'Member';
  const cell = g('ag-ahodwo-hc-9');
  const youth = g('ag-ahodwo-youth');
  const media = g('ag-ahodwo-media');
  const adult = (ks: string[], n: number) => ks.filter((k) => (dir.byKey.get(k)?.age ?? 0) >= 18)[n] ?? ks[0];
  const kofi = dir.personOfUser['u-agyemang'];
  const kcell = g(dir.byKey.get(kofi)!.groups.find((x) => x.startsWith('ag-ahodwo-hc-'))!);
  const mate = kcell.members.find((k) => k !== kofi && !kcell.leaders.includes(k) && (dir.byKey.get(k)?.age ?? 0) >= 18)!;
  const rows: [string, string, string, string, Partial<ChatMessage>?][] = [
    ['ch-church', 'u:u-asante', '2026-12-20T09:00:00Z', 'Grace and peace, church family. Watch Night is on Thursday 31 December from 9 PM at every branch. Come expecting!', { pinned: true, important: true }],
    ['ch-church', 'u:u-badu', '2026-12-23T10:00:00Z', 'Offices close from 25 to 28 December. Merry Christmas from the administration team.'],
    ['ch-b-ahodwo', 'u:u-mensah-d', '2026-12-22T08:30:00Z', 'Christmas Day service is at 8:30 AM. One service only this Friday.', { important: true }],
    ['ch-b-ahodwo', 'u:u-osei', '2026-12-23T12:15:00Z', 'Christmas service programme', { card: { kind: 'service', title: 'Christmas Day service · Fri 25 Dec, 8:30 AM', path: '/services' } }],
    ['ch-g-ag-ahodwo-hc-9', 'u:u-adjei-y', '2026-12-21T18:00:00Z', 'Good evening family. No meeting on Thursday 24th. We meet again on 7 January.'],
    ['ch-g-ag-ahodwo-hc-9', adult(cell.members, 1), '2026-12-21T18:20:00Z', 'Thank you. Merry Christmas everyone!'],
    [`ch-g-${kcell.id}`, kcell.leaders[0], '2026-12-21T19:00:00Z', 'Our last meeting of the year was a blessing. We start again on Thursday 7 January.'],
    [`ch-g-${kcell.id}`, kofi, '2026-12-21T19:10:00Z', 'Thank you. Merry Christmas everyone!'],
    ['ch-g-ag-ahodwo-hc-9', adult(cell.members, 2), '2026-12-22T07:45:00Z', 'Amen. See you all in January.'],
    ['ch-g-ag-ahodwo-media', 'u:u-tetteh', '2026-12-22T16:00:00Z', 'Setup for the Christmas service is Thursday 4 PM. @everyone please confirm in the app.', { everyone: true }],
    ['ch-g-ag-ahodwo-media', 'u:u-tetteh', '2026-12-22T16:05:00Z', 'Christmas duty roster', { card: { kind: 'duty', title: 'Media duty · Fri 25 Dec', path: '/services', keys: media.members.slice(0, 6) } }],
    ['ch-g-ag-ahodwo-youth', adult(youth.leaders, 0), '2026-12-19T17:00:00Z', 'Youth carols night was amazing. Thank you all for coming!'],
    ['ch-l-pastors', 'u:u-darko', '2026-12-21T20:00:00Z', 'Carols Night at Branch 3 had over 400 people. Thank you for praying with us.'],
    ['ch-l-pastors', 'u:u-mensah-d', '2026-12-22T06:30:00Z', 'Praise God! Ahodwo is ready for Christmas Day.'],
    ['ch-l-treasurers', 'u:u-adjei-k', '2026-12-21T09:00:00Z', 'Please submit week 51 reports by Tuesday. Thank you.'],
    ['ch-d-ahodwo-2026-12-27', 'u:u-tetteh', '2026-12-23T18:00:00Z', 'Sunday 27th team: please arrive by 7:30 AM for the briefing.'],
    ['ch-e-ae-carols-ahodwo-2026', 'u:u-mensah-d', '2026-12-19T10:00:00Z', 'Thank you to everyone who came to Carols Night. Photos are in the shared files.'],
    [dmId('u:u-adjei-y', 'u:u-mensah-d'), 'u:u-adjei-y', '2026-12-22T19:00:00Z', 'Pastor, two new families joined our cell this month. Can we plan a visit in January?'],
    [dmId('u:u-adjei-y', 'u:u-mensah-d'), 'u:u-mensah-d', '2026-12-22T19:30:00Z', 'Praise God. Yes, let us plan for the second week of January.'],
    [dmId(mate, kofi), mate, '2026-12-23T08:00:00Z', 'Hello Joseph, are you joining the cell visit to the hospital in January?'],
    ['ch-g-ag-ahodwo-hc-9', adult(cell.members, 3), '2026-12-22T21:10:00Z', 'Whoever parked behind my car on Sunday should learn some manners.'],
  ];
  const messages: ChatMessage[] = rows.map(([chatId, authorKey, at, text, extra], i) => ({ id: `cm-sample-${i + 1}`, chatId, authorKey, authorName: authorKey.startsWith('u:') ? (USER_BY_ID as Record<string, DemoUser>)[authorKey.slice(2)]?.name ?? 'Staff' : name(authorKey), at, text, reactions: i === 0 ? { '🙏': ['p:3', 'p:8', 'p:12'], '❤️': ['p:5'] } : {}, mentions: [], status: 'Delivered', readBy: [], ...extra }));
  const rude = messages.find((m) => m.text.startsWith('Whoever parked'))!;
  return {
    ...EMPTY_CHAT,
    messages,
    dms: [
      { id: dmId('u:u-adjei-y', 'u:u-mensah-d'), from: 'u:u-adjei-y', to: 'u:u-mensah-d', at: '2026-12-22T19:00:00Z', status: 'accepted' },
      { id: dmId(mate, kofi), from: mate, to: kofi, at: '2026-12-23T08:00:00Z', status: 'pending' },
    ],
    reports: [{ id: `rp-${rude.id}-sample`, messageId: rude.id, chatId: rude.chatId, by: adult(cell.members, 1), at: '2026-12-23T07:00:00Z', reason: 'Unkind message in the cell chat', about: 'other', to: 'Abena Osei', toRole: 'Branch moderator' }],
  };
}
