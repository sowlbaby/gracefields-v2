import { UserRoleId } from '../types';
import { BranchId, DemoUser, Position, SensitiveGrant } from './types';

/**
 * Demo users with branch-scoped role assignments (approved in Phase 0).
 * The 13 preview personas are kept as users; LEGACY_USER maps each one across
 * until the top bar switches to picking a user (Phase 3).
 */

export const DEMO_USERS: DemoUser[] = [
  { id: 'u-asante', name: 'Rev. Kwabena Asante', initials: 'KA', title: 'General Overseer', assignments: [{ roleId: 'general-overseer', scope: 'all', start: '2010-08-22' }], twoFactor: true, status: 'Active', lastActive: '2026-12-24T08:10:00Z' },
  { id: 'u-badu', name: 'Mrs. Joyce Badu', initials: 'JB', title: 'Head of Administration', assignments: [{ roleId: 'head-admin', scope: 'all', start: '2018-03-01' }], twoFactor: true, status: 'Active', lastActive: '2026-12-24T07:42:00Z' },
  { id: 'u-sarfo', name: 'Mr. Nana Sarfo', initials: 'NS', title: 'Super Admin · IT', assignments: [{ roleId: 'super-admin', scope: 'all', start: '2024-01-08' }], twoFactor: true, status: 'Active', lastActive: '2026-12-23T16:20:00Z' },
  { id: 'u-adjei-k', name: 'Mr. Kwame Adjei', initials: 'KA', title: 'Church Treasurer · HQ Treasury', assignments: [{ roleId: 'church-treasurer', scope: 'all', start: '2019-01-01' }], twoFactor: true, status: 'Active', lastActive: '2026-12-24T09:05:00Z' },
  { id: 'u-nyarko', name: 'Ms. Abena Nyarko', initials: 'AN', title: 'HQ Finance Officer', assignments: [{ roleId: 'hq-finance', scope: 'selected', branches: ['hq'], branchId: 'hq', start: '2021-06-01' }], twoFactor: true, status: 'Active', lastActive: '2026-12-23T17:30:00Z' },
  { id: 'u-quaye', name: 'Mr. Joseph Quaye', initials: 'JQ', title: 'GEM Oversight Accountant', assignments: [{ roleId: 'gem-accountant', scope: 'all', start: '2022-01-10' }], twoFactor: true, status: 'Active', lastActive: '2026-12-20T11:00:00Z' },
  { id: 'u-addo', name: 'Ms. Esther Addo', initials: 'EA', title: 'Data Steward', assignments: [{ roleId: 'data-steward', scope: 'all', start: '2025-02-03' }], twoFactor: false, status: 'Active', lastActive: '2026-12-22T14:45:00Z' },

  { id: 'u-mensah-d', name: 'Rev. Daniel Mensah', initials: 'DM', title: 'Resident Pastor · Ahodwo', assignments: [{ roleId: 'resident-pastor', scope: 'own-branch', branchId: 'ahodwo', start: '2019-01-14' }], twoFactor: true, status: 'Active', lastActive: '2026-12-24T06:55:00Z' },
  { id: 'u-darko', name: 'Rev. Eunice Darko', initials: 'ED', title: 'Resident Pastor · Branch 3', assignments: [{ roleId: 'resident-pastor', scope: 'own-branch', branchId: 'branch-3', start: '2017-09-03' }], twoFactor: true, status: 'Active', lastActive: '2026-12-23T19:10:00Z' },
  { id: 'u-appiah', name: 'Rev. Joseph Appiah', initials: 'JA', title: 'Resident Pastor · Branch 4', assignments: [{ roleId: 'resident-pastor', scope: 'own-branch', branchId: 'branch-4', start: '2019-01-20' }], twoFactor: false, status: 'Active', lastActive: '2026-12-21T10:00:00Z' },
  { id: 'u-frimpong-e', name: 'Rev. Ebenezer Frimpong', initials: 'EF', title: 'Resident Pastor · Branch 6', assignments: [{ roleId: 'resident-pastor', scope: 'own-branch', branchId: 'branch-6', start: '2023-03-12' }], twoFactor: true, status: 'Active', lastActive: '2026-12-22T08:30:00Z' },
  { id: 'u-nkansah', name: 'Rev. Comfort Nkansah', initials: 'CN', title: 'Associate Pastor · Ahodwo', assignments: [{ roleId: 'associate-pastor', scope: 'own-branch', branchId: 'ahodwo', start: '2021-01-10' }], twoFactor: true, status: 'Active', lastActive: '2026-12-24T18:00:00Z' },
  { id: 'u-ampong', name: 'Minister Kwesi Ampong', initials: 'KA', title: 'Minister · Ahodwo', assignments: [{ roleId: 'minister', scope: 'own-branch', branchId: 'ahodwo', start: '2022-05-01' }], twoFactor: false, status: 'Active', lastActive: '2026-12-24T12:00:00Z' },
  { id: 'u-boadu', name: 'Deacon Yaw Boadu', initials: 'YB', title: 'Deacon · Ahodwo', assignments: [{ roleId: 'deacon', scope: 'own-branch', branchId: 'ahodwo', start: '2020-09-06' }], twoFactor: false, status: 'Active', lastActive: '2026-12-23T10:00:00Z' },
  { id: 'u-danso', name: 'Sis. Akua Danso', initials: 'AD', title: 'Usher · Prayer team · Ahodwo', assignments: [{ roleId: 'usher', scope: 'own-branch', branchId: 'ahodwo', start: '2021-03-14' }], twoFactor: false, status: 'Active', lastActive: '2026-12-22T09:00:00Z' },
  { id: 'u-osei', name: 'Abena Osei', initials: 'AO', title: 'Church Secretary · Ahodwo', assignments: [{ roleId: 'branch-admin', scope: 'own-branch', branchId: 'ahodwo', start: '2021-04-01' }], twoFactor: false, status: 'Active', lastActive: '2026-12-24T08:40:00Z' },
  { id: 'u-ofori-m', name: 'Michael Ofori', initials: 'MO', title: 'Church Secretary · Branch 3', assignments: [{ roleId: 'branch-admin', scope: 'own-branch', branchId: 'branch-3', start: '2020-02-01' }], twoFactor: false, status: 'Active', lastActive: '2026-12-23T12:15:00Z' },

  { id: 'u-owusu-k', name: 'Mr. Kofi Owusu', initials: 'KO', title: 'Branch Treasurer · Ahodwo (Main)', assignments: [{ roleId: 'branch-treasurer', scope: 'own-branch', branchId: 'ahodwo', start: '2020-02-10' }], twoFactor: true, status: 'Active', lastActive: '2026-12-24T09:20:00Z' },
  { id: 'u-frimpong-a', name: 'Mrs. Akosua Frimpong', initials: 'AF', title: 'Branch Treasurer · Branch 3', assignments: [{ roleId: 'branch-treasurer', scope: 'own-branch', branchId: 'branch-3', start: '2022-01-03' }], twoFactor: true, status: 'Active', lastActive: '2026-12-23T18:05:00Z' },
  { id: 'u-nyarko-l', name: 'Mrs. Linda Nyarko', initials: 'LN', title: 'Branch Treasurer · Branch 5', assignments: [{ roleId: 'branch-treasurer', scope: 'own-branch', branchId: 'branch-5', start: '2021-05-17' }], twoFactor: false, status: 'Active', lastActive: '2026-12-22T15:40:00Z' },
  { id: 'u-amponsah', name: 'Mrs. Gifty Amponsah', initials: 'GA', title: 'Branch Treasurer · Branch 1', assignments: [{ roleId: 'branch-treasurer', scope: 'own-branch', branchId: 'branch-1', start: '2019-08-05' }], twoFactor: true, status: 'Active', lastActive: '2026-12-23T09:00:00Z' },
  { id: 'u-ampofo', name: 'Mrs. Esi Ampofo', initials: 'EA', title: 'Counter · Ahodwo (Main)', assignments: [{ roleId: 'counter', scope: 'own-branch', branchId: 'ahodwo', start: '2023-01-15' }], twoFactor: false, status: 'Active', lastActive: '2026-12-22T13:00:00Z' },

  { id: 'u-kusi', name: 'Bro. Kweku Kusi', initials: 'KK', title: 'Service Manager · Ahodwo (Main)', assignments: [{ roleId: 'service-manager', scope: 'own-branch', branchId: 'ahodwo', start: '2024-06-02' }], twoFactor: false, status: 'Active', lastActive: '2026-12-23T16:05:00Z' },
  { id: 'u-tetteh', name: 'Bro. Richard Tetteh', initials: 'RT', title: 'Head of Media · Ahodwo', assignments: [{ roleId: 'hod', scope: 'own-groups', branchId: 'ahodwo', groupIds: ['g-media'], start: '2022-09-01' }], twoFactor: false, status: 'Active', lastActive: '2026-12-23T20:30:00Z' },
  { id: 'u-adjei-y', name: 'Yaw Adjei', initials: 'YA', title: 'Homecell Leader · Nhyiaeso Cell 3', assignments: [{ roleId: 'homecell-leader', scope: 'own-groups', branchId: 'ahodwo', groupIds: ['hc-nhyiaeso-3'], start: '2023-06-01' }], twoFactor: false, status: 'Active', lastActive: '2026-12-21T19:00:00Z' },
  { id: 'u-mensah-e', name: 'Efua Mensah', initials: 'EM', title: 'Akwaaba & Outreach Lead · Ahodwo', assignments: [{ roleId: 'outreach-lead', scope: 'own-branch', branchId: 'ahodwo', start: '2022-03-01' }, { roleId: 'akwaaba-lead', scope: 'own-branch', branchId: 'ahodwo', start: '2022-03-01' }], twoFactor: false, status: 'Active', lastActive: '2026-12-24T07:00:00Z' },
  { id: 'u-boateng-k', name: 'Kofi Boateng', initials: 'KB', title: 'Outreach member · Ahodwo', assignments: [{ roleId: 'outreach-member', scope: 'assigned', branchId: 'ahodwo', start: '2024-02-01' }], twoFactor: false, status: 'Active', lastActive: '2026-12-22T18:00:00Z' },
  { id: 'u-agyemang', name: 'Kofi Agyemang', initials: 'KA', title: 'Member · GFC-AH-2023-0412', personId: 'm-0412', assignments: [{ roleId: 'member', scope: 'own-record', branchId: 'ahodwo', start: '2023-04-30' }], twoFactor: false, status: 'Active', lastActive: '2026-12-20T09:30:00Z' },
];

export const USER_BY_ID: Record<string, DemoUser> = Object.fromEntries(DEMO_USERS.map((u) => [u.id, u]));

/** Preview persona to demo user, until Phase 3 switches the top bar to users. */
export const LEGACY_USER: Record<UserRoleId, string> = {
  leadership: 'u-asante',
  pastor: 'u-mensah-d',
  admin: 'u-osei',
  'head-admin': 'u-badu',
  'gem-accountant': 'u-quaye',
  hod: 'u-tetteh',
  'church-treasurer': 'u-adjei-k',
  'hq-finance': 'u-nyarko',
  treasurer: 'u-owusu-k',
  counter: 'u-ampofo',
  leader: 'u-adjei-y',
  assimilation: 'u-mensah-e',
  member: 'u-agyemang',
  minister: 'u-ampong',
  'service-manager': 'u-kusi',
};

/** Named, reasoned grants. Never part of a role; never copied when a role is duplicated. */
export const SENSITIVE_GRANTS: SensitiveGrant[] = [
  { id: 'sg-1', userId: 'u-mensah-d', resource: 'prayer.private', scope: 'ahodwo', reason: 'Resident Pastor handles private requests for Ahodwo', approvedBy: 'Rev. Kwabena Asante', start: '2025-01-01' },
  { id: 'sg-2', userId: 'u-darko', resource: 'prayer.private', scope: 'branch-3', reason: 'Resident Pastor handles private requests for Branch 3', approvedBy: 'Rev. Kwabena Asante', start: '2025-01-01' },
  { id: 'sg-3', userId: 'u-asante', resource: 'prayer.private', scope: 'all', reason: 'General Overseer oversight', approvedBy: 'Mr. Nana Sarfo', start: '2025-01-01' },
  { id: 'sg-4', userId: 'u-adjei-k', resource: 'finance.individual', scope: 'all', reason: 'Church Treasurer issues giving statements', approvedBy: 'Rev. Kwabena Asante', start: '2025-01-01' },
  { id: 'sg-5', userId: 'u-owusu-k', resource: 'finance.individual', scope: 'ahodwo', reason: 'Records tithes for Ahodwo', approvedBy: 'Mr. Kwame Adjei', start: '2025-01-01' },
  { id: 'sg-6', userId: 'u-frimpong-a', resource: 'finance.individual', scope: 'branch-3', reason: 'Records tithes for Branch 3', approvedBy: 'Mr. Kwame Adjei', start: '2025-01-01' },
  { id: 'sg-7', userId: 'u-nyarko-l', resource: 'finance.individual', scope: 'branch-5', reason: 'Records tithes for Branch 5', approvedBy: 'Mr. Kwame Adjei', start: '2025-01-01' },
  { id: 'sg-8', userId: 'u-amponsah', resource: 'finance.individual', scope: 'branch-1', reason: 'Records tithes for Branch 1', approvedBy: 'Mr. Kwame Adjei', start: '2025-01-01' },
];

const P = (branchId: BranchId, title: string, holder: string | null, required: boolean, userId?: string, start?: string): Position => ({ branchId, title, holder, required, userId, start });

/** Branch positions (positions are filled by people; approvals point at positions, not people). */
export const POSITIONS: Position[] = [
  P('ahodwo', 'Resident Pastor', 'Rev. Daniel Mensah', true, 'u-mensah-d', '2019-01-14'),
  P('ahodwo', 'Associate Pastor', 'Rev. Kofi Asamoah', false),
  P('ahodwo', 'Church Secretary', 'Abena Osei', true, 'u-osei', '2021-04-01'),
  P('ahodwo', 'Treasurer', 'Mr. Kofi Owusu', true, 'u-owusu-k', '2020-02-10'),
  P('branch-1', 'Resident Pastor', 'Rev. Samuel Ofori', true),
  P('branch-1', 'Church Secretary', 'Kofi Boateng', true),
  P('branch-1', 'Treasurer', 'Mrs. Gifty Amponsah', true, 'u-amponsah'),
  P('branch-2', 'Resident Pastor', 'Rev. Isaac Boateng', true),
  P('branch-2', 'Church Secretary', 'Daniel Adjei', true),
  P('branch-2', 'Treasurer', 'Mr. Emmanuel Kusi', true),
  P('branch-3', 'Resident Pastor', 'Rev. Eunice Darko', true, 'u-darko'),
  P('branch-3', 'Church Secretary', 'Michael Ofori', true, 'u-ofori-m'),
  P('branch-3', 'Treasurer', 'Mrs. Akosua Frimpong', true, 'u-frimpong-a'),
  P('branch-4', 'Resident Pastor', 'Rev. Joseph Appiah', true, 'u-appiah'),
  P('branch-4', 'Church Secretary', 'Stephen Boahen', true),
  P('branch-4', 'Treasurer', 'Mr. Richard Tetteh', true),
  P('branch-5', 'Resident Pastor', 'Rev. Grace Twumasi', true),
  P('branch-5', 'Church Secretary', 'Kwame Tuffour', true),
  P('branch-5', 'Treasurer', 'Mrs. Linda Nyarko', true, 'u-nyarko-l'),
  P('branch-6', 'Resident Pastor', 'Rev. Ebenezer Frimpong', true, 'u-frimpong-e'),
  P('branch-6', 'Associate Pastor', null, false),
  P('branch-6', 'Church Secretary', 'Eric Amoako', true),
  P('branch-6', 'Treasurer', 'Mr. Isaac Boakye', true),
  P('branch-7', 'Resident Pastor', 'Rev. Emmanuel Sarpong', true),
  P('branch-7', 'Church Secretary', 'Richard Boakye', true),
  P('branch-7', 'Treasurer', 'Mrs. Comfort Ansah', true),
  P('branch-8', 'Resident Pastor', 'Rev. Priscilla Amoah', true),
  P('branch-8', 'Church Secretary', null, true),
  P('branch-8', 'Treasurer', 'Mr. Daniel Appiah', true),
];

export const residentPastor = (b: BranchId) => POSITIONS.find((p) => p.branchId === b && p.title === 'Resident Pastor')?.holder ?? null;

/** Demo SMS account state until the Mnotify integration page reads it live (Phase 7). */
export const SMS_ACCOUNT = { senderId: 'GRACEFIELDS', balanceCredits: 1450, lastSync: '2026-12-24T06:00:00Z' };
