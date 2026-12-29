import { BranchId, DemoUser } from '../settings/types';

/**
 * Sample people who can sign in to the member app, picked on the sign in screen by their test phone number.
 * Invented names and test numbers only. Sample data.
 */
export type AccountKind = 'member' | 'visitor' | 'teen';

export interface MemberAccount {
  userId: string;
  /** The person's record. Kofi keeps m-0412, which his prayer requests already use. */
  personId: string;
  firstName: string;
  fullName: string;
  initials: string;
  phone: string;
  dob: string;
  membershipNo?: string;
  branchId: BranchId;
  kind: AccountKind;
  age: number;
  /** From the person record; used for event rooms. */
  gender: 'Male' | 'Female';
  /** Ages 13 to 17 sign in only with a parent's or guardian's consent. */
  guardianConsent?: boolean;
  /** Leaders and staff can switch to work view (their staff sign in and two factor step). */
  workRoleUserId?: string;
  /** What the sign in screen says about this sample person. */
  sample: string;
  /** Groups the person belongs to (Home shows each next meeting). */
  groupIds?: string[];
  /** Shown on Home only while the person is in a class. */
  journey?: { className: string; done: number; total: number; next: string; nextWhen: string; /** Index in JOURNEY_STEPS. */ step: number; makeUp?: string; teacher?: { name: string; phone: string } };
}

export const MEMBER_ACCOUNTS: MemberAccount[] = [
  { userId: 'u-agyemang', gender: 'Male', personId: 'm-0412', firstName: 'Kofi', fullName: 'Kofi Agyemang', initials: 'KA', phone: '0552194012', dob: '2002-11-02', membershipNo: 'GFC-AH-2023-0412', branchId: 'ahodwo', kind: 'member', age: 24, sample: 'Member in two groups', groupIds: ['grp-ayeduase', 'grp-youth'] },
  { userId: 'u-m-abena', gender: 'Female', personId: 'pm-abena', firstName: 'Abena', fullName: 'Abena Owusu', initials: 'AO', phone: '0200000101', dob: '1999-03-14', membershipNo: 'GFC-AH-2026-1103', branchId: 'ahodwo', kind: 'member', age: 27, sample: 'New member, lesson 4 of 7', journey: { className: 'New Members Class', done: 4, total: 7, next: 'Lesson 5: Prayer and the Word', nextWhen: 'Tomorrow, 6:30 PM', step: 0, makeUp: 'Missed lesson 3? Make it up on Saturday at 10:00 AM.', teacher: { name: 'Grace Antwi', phone: '0200000190' } } },
  { userId: 'u-m-kwame', gender: 'Male', personId: 'pm-kwame', firstName: 'Kwame', fullName: 'Kwame Boakye', initials: 'KB', phone: '0200000102', dob: '1995-07-21', branchId: 'ahodwo', kind: 'visitor', age: 31, sample: 'Visitor' },
  { userId: 'u-m-yaw', gender: 'Male', personId: 'pm-yaw', firstName: 'Yaw', fullName: 'Yaw Mensah', initials: 'YM', phone: '0200000103', dob: '1980-01-30', membershipNo: 'GFC-AH-2015-0221', branchId: 'ahodwo', kind: 'member', age: 46, sample: 'Shares a phone with Efua' },
  { userId: 'u-m-efua', gender: 'Female', personId: 'pm-efua', firstName: 'Efua', fullName: 'Efua Mensah', initials: 'EM', phone: '0200000103', dob: '1983-05-09', membershipNo: 'GFC-AH-2015-0222', branchId: 'ahodwo', kind: 'member', age: 43, sample: 'Shares a phone with Yaw' },
  { userId: 'u-m-ama', gender: 'Female', personId: 'pm-ama', firstName: 'Ama', fullName: 'Ama Boateng', initials: 'AB', phone: '0200000104', dob: '1988-12-23', membershipNo: 'GFC-AH-2012-0098', branchId: 'ahodwo', kind: 'member', age: 38, sample: 'Parent of two children, birthday today' },
  { userId: 'u-m-nana', gender: 'Female', personId: 'pm-nana', firstName: 'Nana', fullName: 'Nana Adjei', initials: 'NA', phone: '0200000105', dob: '2010-04-18', membershipNo: 'GFC-AH-2022-0610', branchId: 'ahodwo', kind: 'teen', age: 16, guardianConsent: true, sample: '16 years old, guardian agreed' },
  { userId: 'u-m-yawadjei', gender: 'Male', personId: 'pm-yawadjei', firstName: 'Yaw', fullName: 'Yaw Adjei', initials: 'YA', phone: '0200000106', dob: '1990-02-02', membershipNo: 'GFC-AH-2014-0330', branchId: 'ahodwo', kind: 'member', age: 36, workRoleUserId: 'u-adjei-y', sample: 'Homecell leader, has work view', groupIds: ['grp-nhyiaeso-3'] },
  { userId: 'u-m-akua', gender: 'Female', personId: 'pm-akua', firstName: 'Akua', fullName: 'Akua Sarpong', initials: 'AS', phone: '0200000107', dob: '1992-12-01', membershipNo: 'GFC-B3-2019-0144', branchId: 'ahodwo', kind: 'member', age: 34, sample: 'Moved from Branch 3 on 20 Dec' },
];

/** M5: the friendly step line. Never "Stalled", staff notes or reasons for delays. */
export const JOURNEY_STEPS = ['New Members Class', 'Encounter', 'Passing out', 'Department', 'Threshingfield'];

/** Children are managed by their parent and never sign in. */
export const CHILDREN: { name: string; age: number; parentUserId: string }[] = [
  { name: 'Kojo Boateng', age: 9, parentUserId: 'u-m-ama' },
  { name: 'Esi Boateng', age: 6, parentUserId: 'u-m-ama' },
];

export const accountOf = (userId?: string) => MEMBER_ACCOUNTS.find((a) => a.userId === userId);

/** The signed in member as an app user. Members see only their own record. */
export function memberUser(a: MemberAccount): DemoUser {
  return { id: a.userId, name: a.fullName, initials: a.initials, title: a.kind === 'visitor' ? 'Visitor' : `Member · ${a.membershipNo ?? ''}`, personId: a.personId, assignments: [{ roleId: 'member', scope: 'own-record', branchId: a.branchId, start: '2020-01-01' }], twoFactor: false, status: 'Active', lastActive: '' };
}

/** The People record behind an app account: Kofi's account is his People record p-5; the others are their own. */
export const regPersonId = (a: MemberAccount) => (a.userId === 'u-agyemang' ? 'p-5' : a.personId);
