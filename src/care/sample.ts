import { CareConfig, CareStore, PrayerRequest } from './types';

/**
 * Sample data. Invented names and short, gentle examples; never real church cases.
 * Covers all four privacy levels, an anonymous request, one private to another pastor,
 * a hospital visit, a bereavement with reminders, welfare above the branch limit,
 * a carer on leave, a reassigned case and a safeguarding record with no detail.
 */

export const CARE_TODAY = '2026-12-25T09:00:00.000Z';

export const SAMPLE_CARE_CONFIG: CareConfig = {
  prayerTeam: { ahodwo: ['u-danso'], 'branch-3': [] },
  safeguardingLeadId: 'u-badu',
  safeguardingDeputyId: 'u-darko',
  emergencyPastorIds: ['u-mensah-d', 'u-darko'],
  welfareBranchLimit: 200000,
  mediaIds: ['u-tetteh'],
};

const req = (r: Omit<PrayerRequest, 'kind' | 'helperIds' | 'consent' | 'nameInMeetings' | 'wantsContact' | 'urgent' | 'activity'> & Partial<PrayerRequest>): PrayerRequest => ({
  kind: 'prayer',
  helperIds: [],
  activity: [],
  acceptedAt: r.ownerId ? r.createdAt : undefined,
  consent: [],
  nameInMeetings: true,
  wantsContact: true,
  urgent: false,
  ...r,
});

export function sampleCare(): CareStore {
  return {
    requests: [
      req({ id: 'pr-101', ref: 'PR-0101', branchId: 'ahodwo', personId: 'p-ama-serwaa', personName: 'Ama Serwaa', category: 'Health', text: 'Strength for my mother as she recovers at home.', privacy: 'team', special: true, source: 'Member portal', ownerId: 'u-nkansah', helperIds: ['u-danso'], status: 'Praying', nextStep: 'Call on Monday', nextDate: '2026-12-28', createdAt: '2026-12-20T10:00:00.000Z' }),
      req({ id: 'pr-102', ref: 'PR-0102', branchId: 'ahodwo', personId: 'p-kojo-antwi', personName: 'Kojo Antwi', category: 'Career', text: 'Guidance as I start a new job in January.', privacy: 'pastors', source: 'Service', ownerId: 'u-mensah-d', status: 'Open', nextStep: 'Needs a call', nextDate: '2026-12-24', createdAt: '2026-12-21T09:30:00.000Z' }),
      req({ id: 'pr-103', ref: 'PR-0103', branchId: 'ahodwo', personId: 'p-efua-larbi', personName: 'Efua Larbi', category: 'Family', text: 'Peace at home this season.', privacy: 'private', sentTo: 'u-nkansah', ownerId: 'u-nkansah', source: 'Pastor', status: 'Open', nextStep: 'Visit after Christmas', nextDate: '2026-12-29', createdAt: '2026-12-22T15:00:00.000Z' }),
      req({ id: 'pr-104', ref: 'PR-0104', branchId: 'ahodwo', category: 'Spiritual', text: 'Pray that I find my way back to God.', privacy: 'anonymous', source: 'Member portal', wantsContact: false, nameInMeetings: false, status: 'Open', createdAt: '2026-12-23T20:15:00.000Z' }),
      req({ id: 'pr-105', ref: 'PR-0105', branchId: 'ahodwo', personId: 'p-akua-frempong', personName: 'Akua Frempong', category: 'Finance', text: 'Provision for school fees next term.', privacy: 'team', source: 'Visitor form', nameInMeetings: false, special: true, status: 'Open', createdAt: '2026-12-18T11:00:00.000Z' }),
      req({ id: 'pr-106', ref: 'PR-0106', branchId: 'ahodwo', personId: 'p-kwabena-tawiah', personName: 'Kwabena Tawiah', category: 'Health', text: 'Healing after a short stay in hospital.', privacy: 'pastors', source: 'Ministry head', submittedBy: 'u-tetteh', ownerId: 'u-ampong', status: 'Followed up', nextStep: 'Check in by phone', nextDate: '2027-01-02', createdAt: '2026-12-15T08:00:00.000Z' }),
      req({ id: 'pr-107', ref: 'PR-0107', branchId: 'branch-3', personId: 'p-adjoa-sakyi', personName: 'Adjoa Sakyi', category: 'Family', text: 'Safe travel for my children coming home.', privacy: 'team', source: 'Member portal', ownerId: 'u-darko', status: 'Praying', nextStep: 'Call next week', nextDate: '2026-12-31', createdAt: '2026-12-19T12:00:00.000Z' }),
      req({ id: 'pr-109', ref: 'PR-0109', branchId: 'ahodwo', personId: 'p-yaw-darko', personName: 'Yaw Darko', category: 'Health', text: 'Courage before an operation next week.', privacy: 'pastors', source: 'Pastor', urgent: true, contactBy: 'Call', ownerId: 'u-mensah-d', acceptedAt: undefined, status: 'Open', nextStep: 'Accept or pass on', createdAt: '2026-12-24T17:00:00.000Z' }),
      req({ id: 'pr-110', ref: 'PR-0110', branchId: 'ahodwo', personId: 'p-abena-quarshie', personName: 'Abena Quarshie', category: 'Family', text: 'A safe delivery for my daughter.', privacy: 'pastors', source: 'Service', contactBy: 'Visit', status: 'Open', createdAt: '2026-12-24T11:30:00.000Z' }),
      req({ id: 'pr-111', ref: 'PR-0111', branchId: 'ahodwo', personId: 'p-esi-ofori', personName: 'Esi Ofori', category: 'Health', text: 'Healing after a week in hospital with malaria.', privacy: 'team', source: 'Member portal', ownerId: 'u-mensah-d', status: 'Answered', createdAt: '2026-11-02T10:00:00.000Z' }),
      req({ id: 'pr-108', ref: 'PR-0108', branchId: 'ahodwo', personId: 'm-0412', personName: 'Kofi Agyemang', category: 'Career', text: 'Wisdom for my final exams.', privacy: 'team', source: 'Member portal', ownerId: 'u-mensah-d', status: 'Answered', consent: [{ at: '2026-12-10T10:00:00.000Z', what: 'Agreed the prayer team may pray for this by first name', recordedBy: 'u-agyemang' }], createdAt: '2026-11-20T10:00:00.000Z' }),
    ],
    cases: [
      { kind: 'case', id: 'cc-201', ref: 'CC-0201', branchId: 'ahodwo', personName: 'Maame Esi Arthur', type: 'Hospital visit', privacy: 'pastors', leadId: 'u-nkansah', supportIds: ['u-boadu'], seniorIds: [], urgent: false, status: 'Active', nextStep: 'Visit with Deacon Boadu', nextDate: '2026-12-29', createdAt: '2026-12-16T09:00:00.000Z', details: { hospital: 'Komfo Anokye Hospital', ward: 'Ward B', visitingHours: '3 PM to 5 PM', permissionToVisit: true, permissionToShare: false } },
      { kind: 'case', id: 'cc-202', ref: 'CC-0202', branchId: 'ahodwo', personName: 'Asamoah household', type: 'Bereavement', privacy: 'pastors', leadId: 'u-mensah-d', supportIds: [], seniorIds: [], urgent: false, status: 'Active', nextStep: 'Funeral planning visit', nextDate: '2026-12-27', reminders: [{ label: '1 week', date: '2026-12-29' }, { label: '1 month', date: '2027-01-22' }, { label: '3 months', date: '2027-03-22' }, { label: '1 year', date: '2027-12-22' }], createdAt: '2026-12-22T07:00:00.000Z', details: { deceasedName: 'Mr. Kofi Asamoah', relationship: 'Husband and father', familyContact: 'Mrs. Ama Asamoah', dateOfDeath: '2026-12-22', funeralDate: '2027-01-16' } },
      { kind: 'case', id: 'cc-203', ref: 'CC-0203', branchId: 'ahodwo', personName: 'Akosua Nimo', type: 'Welfare', privacy: 'pastors', leadId: 'u-mensah-d', supportIds: [], seniorIds: [], urgent: true, status: 'Waiting', nextStep: 'Waiting for HQ approval', createdAt: '2026-12-19T10:00:00.000Z' },
      { kind: 'case', id: 'cc-204', ref: 'CC-0204', branchId: 'ahodwo', personName: 'Nii Armah', type: 'Counselling', privacy: 'private', leadId: 'u-mensah-d', previousLeadId: 'u-nkansah', supportIds: [], seniorIds: [], urgent: false, status: 'Active', nextStep: 'Second session', nextDate: '2027-01-05', createdAt: '2026-12-01T10:00:00.000Z', details: { consentToNotes: true, limitsExplained: true, sessionsPlanned: 4 }, history: [{ at: '2026-12-10T10:00:00.000Z', by: 'u-nkansah', action: 'Handed over to Rev. Daniel Mensah' }] },
    ],
    notes: [
      { id: 'cn-1', caseId: 'cc-201', at: '2026-12-20T16:00:00.000Z', authorId: 'u-nkansah', type: 'Fact', text: 'Visited with Deacon Boadu. Family present.' },
      { id: 'cn-2', caseId: 'cc-202', at: '2026-12-22T12:00:00.000Z', authorId: 'u-mensah-d', type: 'Action agreed', text: 'Church choir will support the funeral service.' },
    ],
    journal: [
      { kind: 'journal', id: 'jn-1', ownerId: 'u-mensah-d', personName: 'Kojo Antwi', note: 'Encourage him about the new job.', prayToday: true, createdAt: '2026-12-21T19:00:00.000Z' },
      { kind: 'journal', id: 'jn-2', ownerId: 'u-mensah-d', note: 'Plan January fasting week.', remindOn: '2027-01-03', prayToday: false, createdAt: '2026-12-23T19:00:00.000Z' },
      { kind: 'journal', id: 'jn-3', ownerId: 'u-nkansah', personName: 'Efua Larbi', note: 'Remember her at morning prayer.', prayToday: true, createdAt: '2026-12-22T18:00:00.000Z' },
    ],
    safeguarding: [
      { kind: 'safeguarding', id: 'sg-301', ref: 'SG-0301', branchId: 'ahodwo', reportedBy: 'u-mensah-d', recipientId: 'u-badu', namedUserIds: ['u-boadu'], status: 'Open', createdAt: '2026-12-21T13:00:00.000Z', decisions: [], reports: [] },
    ],
    welfare: [
      { kind: 'welfare', id: 'wf-401', ref: 'WEL-2026-041', branchId: 'ahodwo', caseId: 'cc-203', need: 'Rent', amount: 250000, level: 'hq', requestedBy: 'u-mensah-d', recipientPersonId: 'p-akosua-nimo', relativePersonIds: ['p-kwame-nimo'], status: 'Review', createdAt: '2026-12-19T11:00:00.000Z', recipientName: 'Akosua Nimo', reason: 'Two months of rent owed after losing her job.', urgency: 'This week', consent: true, payee: 'Akosua Nimo', method: 'MoMo', confidentialPayee: true, pastSupport: 'None before', history: [{ at: '2026-12-19T11:00:00.000Z', by: 'u-mensah-d', action: 'Requested. Above the branch limit, so it goes to HQ.' }] },
      { kind: 'welfare', id: 'wf-402', ref: 'WEL-2026-042', branchId: 'ahodwo', need: 'School', amount: 80000, level: 'branch', requestedBy: 'u-nkansah', recipientName: 'Yaw Boateng', relativePersonIds: [], status: 'Approved', createdAt: '2026-12-18T09:00:00.000Z', reason: 'School fees for the new term; his father is ill.', urgency: 'This month', consent: true, payee: 'Yaa Asantewaa Girls SHS', method: 'Bank transfer', approvedBy: 'u-mensah-d', approvedAt: '2026-12-20T10:00:00.000Z', history: [{ at: '2026-12-18T09:00:00.000Z', by: 'u-nkansah', action: 'Requested' }, { at: '2026-12-20T10:00:00.000Z', by: 'u-mensah-d', action: 'Approved' }] },
    ],
    grants: [
      // Pastor Nkansah is away; Minister Ampong covers the hospital visit until she returns.
      { id: 'gr-1', recordId: 'cc-201', userId: 'u-ampong', kind: 'cover', why: 'Cover while Pastor Nkansah is away', from: '2026-12-24T00:00:00.000Z', until: '2027-01-10T00:00:00.000Z', by: 'u-nkansah' },
      // The family asked for the General Overseer to visit.
      { id: 'gr-2', recordId: 'cc-202', userId: 'u-asante', kind: 'overseer', why: 'The family asked for the General Overseer to visit', from: '2026-12-23T00:00:00.000Z', until: '2027-01-31T00:00:00.000Z', by: 'u-mensah-d' },
    ],
    away: [{ userId: 'u-nkansah', from: '2026-12-24', to: '2027-01-10', coverId: 'u-ampong' }],
    specialSessions: [],
    alerts: [],
    sessions: [{ id: 'ss-1', caseId: 'cc-204', date: '2026-12-15', place: 'Church office', present: 'Nii Armah, Rev. Mensah', nextDate: '2027-01-05', by: 'u-nkansah' }],
    actions: [{ id: 'ac-1', caseId: 'cc-202', text: 'Ask the choir leader about the funeral songs', ownerId: 'u-mensah-d', due: '2026-12-28', done: false }],
    referrals: [],
    visits: [
      { id: 'vs-1', caseId: 'cc-201', branchId: 'ahodwo', personName: 'Maame Esi Arthur', kind: 'Hospital', place: 'Komfo Anokye Hospital, Ward B', when: '2026-12-29T15:00:00.000Z', carerIds: ['u-nkansah', 'u-boadu'], purpose: 'Pray and encourage', vulnerable: false, createdBy: 'u-nkansah' },
      { id: 'vs-2', caseId: 'cc-202', branchId: 'ahodwo', personName: 'Asamoah household', kind: 'Bereavement', place: 'Family home, Ahodwo', address: 'House 14, Daban Road', when: '2026-12-27T16:00:00.000Z', carerIds: ['u-mensah-d'], purpose: 'Funeral planning', vulnerable: false, createdBy: 'u-mensah-d' },
    ],
    testimonies: [
      { id: 'ts-1', requestId: 'pr-111', branchId: 'ahodwo', text: 'God carried me through a hard week in hospital. I am well and back at work.', where: ['Sunday service', 'Newsletter'], withName: false, until: '2027-03-31', status: 'Approved', recordedBy: 'u-mensah-d', at: '2026-11-20T10:00:00.000Z', approvedBy: 'u-nkansah', approvedAt: '2026-11-21T09:00:00.000Z' },
    ],
    recordRequests: [],
    prayerLists: [{ id: 'pl-1', name: 'GEM · January', kind: 'GEM', branchId: 'ahodwo', createdBy: 'u-mensah-d', items: ['pr-101'], expiresOn: '2027-01-31', createdAt: '2026-12-20T09:00:00.000Z' }],
  };
}
