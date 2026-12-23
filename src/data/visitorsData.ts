export type VisitorStage = 'new' | 'in_progress' | 'completed';

export interface VisitorContactLog {
  id: string;
  date: string;
  channel: 'Call' | 'WhatsApp' | 'Visit' | 'In church';
  outcome: string;
  note: string;
  by: string;
}

export interface VisitorTask {
  id: string;
  fullName: string;
  initials: string;
  phone: string;
  branchId: string;
  branchName: string;
  locality: string;
  visitsCount: number;
  heardHow: 'Invited by member' | 'Walk-in' | 'Social media' | 'Outreach';
  invitedBy?: string;
  owner: string;
  stage: VisitorStage;
  slaStatus: 'Overdue' | 'Due today' | 'On track' | 'Closed';
  firstVisitDate: string;
  consent: boolean;
  prayerRequest?: string;
  contacts: VisitorContactLog[];
}

export const OUTCOME_OPTIONS = [
  'Reached',
  'Not reachable',
  'Wrong number',
  'Prayer needed',
  'Interested in membership',
  'Attends another church',
  'Not interested',
];

export const INITIAL_VISITORS: VisitorTask[] = [
  {
    id: 'v-1',
    fullName: 'Kwame Mensah',
    initials: 'KM',
    phone: '055 219 4012',
    branchId: 'branch-2',
    branchName: 'Branch 2',
    locality: 'Ayeduase',
    visitsCount: 1,
    heardHow: 'Invited by member',
    invitedBy: 'Kofi Agyemang',
    owner: 'Efua Mensah',
    stage: 'new',
    slaStatus: 'Overdue',
    firstVisitDate: '13 Dec 2026',
    consent: true,
    prayerRequest: 'Guidance for final year exams',
    contacts: [],
  },
  {
    id: 'v-2',
    fullName: 'Maame Yaa Asante',
    initials: 'MY',
    phone: '024 612 9084',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    locality: 'Nhyiaeso',
    visitsCount: 2,
    heardHow: 'Social media',
    owner: 'Sis. Lydia Osei',
    stage: 'in_progress',
    slaStatus: 'Due today',
    firstVisitDate: '13 Dec 2026',
    consent: true,
    contacts: [
      {
        id: 'c-1',
        date: '14 Dec 2026',
        channel: 'WhatsApp',
        outcome: 'Reached',
        note: 'Enjoyed Multiplied Grace service and promised to visit again.',
        by: 'Sis. Lydia Osei',
      },
    ],
  },
  {
    id: 'v-3',
    fullName: 'Daniel Ofori',
    initials: 'DO',
    phone: '020 778 4410',
    branchId: 'ahodwo',
    branchName: 'Ahodwo (Main)',
    locality: 'Danyame',
    visitsCount: 1,
    heardHow: 'Walk-in',
    owner: 'Bro. Evans Amoah',
    stage: 'new',
    slaStatus: 'On track',
    firstVisitDate: '20 Dec 2026',
    consent: true,
    contacts: [],
  },
  {
    id: 'v-4',
    fullName: 'Mercy Frimpong',
    initials: 'MF',
    phone: '054 889 1205',
    branchId: 'branch-1',
    branchName: 'Branch 1',
    locality: 'Santasi',
    visitsCount: 2,
    heardHow: 'Outreach',
    owner: 'Efua Mensah',
    stage: 'in_progress',
    slaStatus: 'On track',
    firstVisitDate: '06 Dec 2026',
    consent: true,
    prayerRequest: 'Family thanksgiving',
    contacts: [
      {
        id: 'c-2',
        date: '07 Dec 2026',
        channel: 'Call',
        outcome: 'Reached',
        note: 'Warm conversation; invited to Santasi Cell 2.',
        by: 'Efua Mensah',
      },
      {
        id: 'c-3',
        date: '14 Dec 2026',
        channel: 'Visit',
        outcome: 'Interested in membership',
        note: 'Visited at home with deacon; ready for New Members Class.',
        by: 'Efua Mensah',
      },
    ],
  },
  {
    id: 'v-5',
    fullName: 'Samuel Adjei',
    initials: 'SA',
    phone: '027 510 3389',
    branchId: 'branch-3',
    branchName: 'Branch 3',
    locality: 'Asokwa',
    visitsCount: 3,
    heardHow: 'Invited by member',
    invitedBy: 'Abena Serwaa',
    owner: 'Bro. Richard Darko',
    stage: 'completed',
    slaStatus: 'Closed',
    firstVisitDate: '22 Nov 2026',
    consent: true,
    contacts: [
      {
        id: 'c-4',
        date: '23 Nov 2026',
        channel: 'Call',
        outcome: 'Reached',
        note: 'Welcome call completed.',
        by: 'Bro. Richard Darko',
      },
      {
        id: 'c-5',
        date: '30 Nov 2026',
        channel: 'WhatsApp',
        outcome: 'Reached',
        note: 'Confirmed second visit.',
        by: 'Bro. Richard Darko',
      },
      {
        id: 'c-6',
        date: '08 Dec 2026',
        channel: 'In church',
        outcome: 'Interested in membership',
        note: 'Enrolled in New Members Class cohort.',
        by: 'Abena Serwaa',
      },
    ],
  },
  {
    id: 'v-6',
    fullName: 'Esther Owusu',
    initials: 'EO',
    phone: '050 932 6147',
    branchId: 'branch-4',
    branchName: 'Branch 4',
    locality: 'Daban',
    visitsCount: 1,
    heardHow: 'Walk-in',
    owner: 'Sis. Janet Asare',
    stage: 'in_progress',
    slaStatus: 'Overdue',
    firstVisitDate: '06 Dec 2026',
    consent: true,
    contacts: [
      {
        id: 'c-7',
        date: '08 Dec 2026',
        channel: 'Call',
        outcome: 'Not reachable',
        note: 'Phone switched off; follow up via WhatsApp.',
        by: 'Sis. Janet Asare',
      },
    ],
  },
];
