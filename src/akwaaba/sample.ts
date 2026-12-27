import type { AkRecord, AkSession, Known, OutreachPerson } from './core';

/**
 * Sample data for Akwaaba: one open Sunday with Bible study and the main service, 6 ushers, 4 Outreach
 * people and the 12 visitors of the spec. Every screen that shows it says "Sample data".
 */

export const AK_BRANCH = 'Ahodwo (Main)';
export const AK_BRANCH_SHORT = 'Ahodwo';
export const AK_BRANCH_PHONE = '032 202 4400';
export const OUTREACH_LEAD = 'Efua Mensah';
/** Today's pastor on duty, who is told when a visitor would like to see a pastor. SERVER: from the roster. */
export const PASTOR_ON_DUTY = 'Rev. Daniel Mensah';
/** Staff PIN to leave the tablet desk. SERVER: each lead's own PIN, checked on the server. */
export const DESK_PIN = '2468';
export const CHURCH_NAME = 'Gracefields Chapel';

/** Both open at once, so the usher is asked once which one they are welcoming for. */
export const AK_SESSIONS: AkSession[] = [
  { id: 'ak-sun-bible', name: 'Bible study', start: '08:00', closes: '09:15', branch: AK_BRANCH, status: 'Open' },
  { id: 'ak-sun-main', name: 'Main service', start: '09:00', closes: '12:00', branch: AK_BRANCH, status: 'Open' },
];
export const AK_NEXT = { name: 'Midweek service', day: 'Wednesday', start: '16:00' };

/** Preview switch for the "no service open" state: localStorage gf_akwaaba_closed = 1. */
export function sampleSessions(): AkSession[] {
  try {
    if (localStorage.getItem('gf_akwaaba_closed') === '1') return AK_SESSIONS.map((s) => ({ ...s, status: 'Closed' }));
  } catch {
    /* default sample */
  }
  return AK_SESSIONS;
}

export const USHERS = [
  { name: 'Efua Mensah', post: 'Registration desk', from: '08:15', to: '11:00', lead: true },
  { name: 'Akua Danso', post: 'Main door', from: '08:30', to: '11:00' },
  { name: 'Kojo Antwi', post: 'Seating', from: '08:30', to: '10:30' },
  { name: 'Adwoa Pokua', post: 'Registration desk', from: '08:00', to: '12:00' },
  { name: 'Yaw Mintah', post: 'Car park', from: '08:00', to: '10:00' },
  { name: 'Esther Boateng', post: "Children's area", from: '08:45', to: '12:00' },
];
/** Ushers not on duty today who can step in. SERVER: the Services roster reserve list. */
export const RESERVES = ['Bro. Kwesi Ampofo', 'Sis. Linda Owusu', 'Bro. Michael Tetteh'];
export const DRESS_NOTE = 'White top, navy trousers or skirt, and your Akwaaba sash.';

export const OUTREACH: OutreachPerson[] = [
  { name: 'Kofi Boateng', areas: ['Santasi', 'Nhyiaeso', 'Kwadaso'] },
  { name: 'Grace Twum', areas: ['Bantama', 'Suame', 'Tafo'] },
  { name: 'Abena Kyei', areas: ['Ahodwo', 'Atonsu', 'Asokwa'] },
  { name: 'Samuel Osei', areas: ['Asokwa', 'Kaase'], away: true },
];

/** People this phone can recognise by number besides today's list. Names only, never their records. */
export const KNOWN: Known[] = [
  // One shared phone: a brother and sister who both came before. Kojo has no area yet, so it is asked once.
  { id: 'k-frimpong-abena', first: 'Abena', name: 'Abena Frimpong', phone: '020 555 0101', kind: 'visitor', visits: 1, hereToday: false, visitDays: ['2026-11-29'], area: 'Tafo', whatsapp: '020 555 0101' },
  { id: 'k-frimpong-kojo', first: 'Kojo', name: 'Kojo Frimpong', phone: '020 555 0101', kind: 'visitor', visits: 2, hereToday: false, visitDays: ['2026-11-15', '2026-12-13'] },
  // From another branch: the visit is recorded here and she stays a Branch 3 visitor.
  { id: 'k-yeboah', first: 'Yaa', name: 'Yaa Yeboah', phone: '026 410 5566', kind: 'visitor', visits: 1, hereToday: false, visitDays: ['2026-12-08'], area: 'Suame', whatsapp: '026 410 5566', branch: 'Branch 3' },
  { id: 'k-darko', first: 'Isaac', name: 'Isaac Darko', phone: '024 330 7712', kind: 'member', visits: 0, hereToday: false },
  { id: 'k-appiah', first: 'Comfort', name: 'Comfort Appiah', phone: '024 881 4420', kind: 'member', visits: 0, hereToday: false },
];

/** Events an usher can pick when someone came from one (F9). */
export const AK_EVENTS = ['Youth Camp 2026', 'Easter Convention', 'Street outreach, Santasi'];

/** Members an usher can pick for "Who invited you?": name only. */
export const INVITERS = ['Deacon Kwame Osei', 'Sis. Akua Danso', 'Bro. Yaw Adjei', 'Mrs. Joyce Badu', 'Elder Kwadwo Mensah', 'Sis. Abena Agyemang', 'Bro. Kofi Owusu', 'Mrs. Grace Ampofo'];

/** Today's 12 visitors: 9 first time, 3 returning. */
export function sampleRecords(day: string): AkRecord[] {
  const at = (hhmm: string) => `${day}T${hhmm}:00`;
  const base = { sessionId: 'ak-sun-main', title: '', whatsapp: '', invitedBy: '', introduce: false, prayer: false, sample: true, visit: 1, noPhone: false, addedBy: 'Akua Danso' } as const;
  return [
    // A family of 4 sharing one phone; the children are linked to their father. His welcome message failed.
    { ...base, key: 's-asare-kwame', at: at('08:41'), first: 'Kwame', last: 'Asare', phone: '024 411 1222', area: 'Bantama', ageGroup: 'adult', source: 'Friend or family', invitedBy: 'Deacon Kwame Osei', contact: 'yes', channels: ['call', 'whatsapp'], owner: 'Grace Twum', status: 'sent', sms: 'failed', checkNumber: true },
    { ...base, key: 's-asare-akosua', at: at('08:42'), first: 'Akosua', last: 'Asare', phone: '024 411 1222', area: 'Bantama', ageGroup: 'adult', source: 'Friend or family', invitedBy: 'Deacon Kwame Osei', contact: 'yes', channels: ['whatsapp'], owner: 'Grace Twum', status: 'sent', sms: 'none', parentKey: 's-asare-kwame' },
    { ...base, key: 's-asare-yaw', at: at('08:43'), first: 'Yaw', last: 'Asare', phone: '024 411 1222', area: 'Bantama', ageGroup: 'child', source: 'Friend or family', contact: 'no', channels: [], owner: 'Grace Twum', status: 'sent', sms: 'none', parentKey: 's-asare-kwame' },
    { ...base, key: 's-asare-esi', at: at('08:43'), first: 'Esi', last: 'Asare', phone: '024 411 1222', area: 'Bantama', ageGroup: 'child', source: 'Friend or family', contact: 'no', channels: [], owner: 'Grace Twum', status: 'sent', sms: 'none', parentKey: 's-asare-kwame' },
    // No phone, saved while the signal was down.
    { ...base, key: 's-boakye', at: at('08:50'), first: 'Nana Yaa', last: 'Boakye', phone: '', noPhone: true, area: 'Ahodwo', ageGroup: 'adult', source: 'Walked in', contact: 'no', channels: [], owner: '', status: 'waiting', sms: 'none' },
    // Said no to contact.
    { ...base, key: 's-agbeko', at: at('08:55'), first: 'Selorm', last: 'Agbeko', phone: '055 302 7781', area: 'Kaase', ageGroup: 'adult', source: 'Social media', contact: 'no', channels: [], owner: OUTREACH_LEAD, status: 'sent', sms: 'none' },
    // 15 years old: Outreach contacts her mother, never her, and no welcome message is sent.
    { ...base, key: 's-adomako', at: at('09:02'), first: 'Adjoa', last: 'Adomako', phone: '', noPhone: true, guardianName: 'Mrs. Comfort Adomako', guardianPhone: '050 118 2290', area: 'Santasi', ageGroup: 'youth', source: 'Event', contact: 'yes', channels: ['sms'], owner: 'Kofi Boateng', status: 'sent', sms: 'none', addedBy: 'Efua Mensah' },
    { ...base, key: 's-sarpong', at: at('09:06'), first: 'Afia', last: 'Sarpong', phone: '027 640 1188', area: 'Nhyiaeso', ageGroup: 'adult', source: 'Radio', contact: 'yes', channels: ['sms', 'whatsapp'], owner: '', status: 'waiting', sms: 'queued' },
    // Reached the server, but nobody could be given the visitor yet.
    { ...base, key: 's-quansah', at: at('09:10'), first: 'Ebo', last: 'Quansah', phone: '024 902 3341', area: 'Kokoben', ageGroup: 'adult', source: 'Flyer', contact: 'yes', channels: ['call'], owner: '', status: 'sent', sms: 'none' },
    // Returning.
    { ...base, key: 's-ofori', at: at('09:12'), first: 'Daniel', last: 'Ofori', phone: '024 412 1001', area: 'Nhyiaeso', ageGroup: 'adult', source: 'Walked in', contact: 'yes', channels: ['call', 'sms'], owner: 'Kofi Boateng', status: 'sent', sms: 'none', visit: 2, addedBy: 'Kojo Antwi' },
    { ...base, key: 's-serwaa', at: at('09:15'), first: 'Ama', last: 'Serwaa', phone: '054 218 4412', area: 'Santasi', ageGroup: 'adult', source: 'Friend or family', contact: 'yes', channels: ['whatsapp'], owner: 'Kofi Boateng', status: 'sent', sms: 'none', visit: 3, prayer: true, seePastor: true },
    // A member registered as a visitor by mistake: To check, never merged.
    { ...base, key: 's-darko', at: at('09:18'), first: 'Isaac', last: 'Darko', phone: '024 330 7712', area: 'Ahodwo', ageGroup: 'adult', source: 'Walked in', contact: 'yes', channels: ['call'], owner: 'Abena Kyei', status: 'check', sms: 'none', visit: 2, member: true },
  ];
}
