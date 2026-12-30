import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, METHODS } from '../data/financeData';
import { KUMASI_LOCALITIES as PERSON_LOCALITIES } from '../data/peopleData';
import { KUMASI_LOCALITIES as VISITOR_LOCALITIES } from '../data/akwaabaData';

const LOCALITIES = [...new Set([...PERSON_LOCALITIES, ...VISITOR_LOCALITIES])];
import { FEATURES } from './features';
import { PageId, SettingDef } from './types';

/**
 * The one typed settings registry. Defaults are the values the screens used to hardcode
 * (Phase 0 audit). `wiredIn` is the build phase in which a screen starts reading the value;
 * until then the setting shows read only, so nothing on screen is decorative.
 */

/** Current build phase of the settings rebuild. */
export const BUILD_PHASE = 7;

type Def = Omit<SettingDef, 'scopes' | 'openToBranches' | 'risk' | 'release'> & Partial<Pick<SettingDef, 'scopes' | 'openToBranches' | 'risk' | 'release'>>;

const s = (d: Def): SettingDef => ({ scopes: ['church', 'branch'], openToBranches: true, risk: 'simple', release: 'now', ...d });

/** Church-wide only: no branch values. */
const CHURCH_ONLY: SettingDef['scopes'] = ['church'];

const BASE_SETTINGS: SettingDef[] = [
  /* ---------------- Assimilation pathway ---------------- */
  s({ key: 'pathway.regularVisits', page: 'pathway', card: 'Completion rules', label: 'Visits to become regular', help: 'A first time visitor becomes a regular visitor after this many visits.', type: 'number', default: 3, min: 1, max: 10, unit: 'visits', risk: 'high', openToBranches: false, wiredIn: 5, toConfirm: { owner: 'Protons & Assimilation', note: 'Regular visitor rule' }, keywords: ['visitor', 'regular'], usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.regularWeeks', page: 'pathway', card: 'Completion rules', label: 'Within weeks', help: 'The visits must happen inside this many weeks.', type: 'number', default: 8, min: 1, max: 26, unit: 'weeks', risk: 'high', openToBranches: false, wiredIn: 5, toConfirm: { owner: 'Protons & Assimilation', note: 'Regular visitor rule' }, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.nmcPass', page: 'pathway', card: 'Completion rules', label: 'New Members Class pass mark', help: 'Lessons attended out of 7 to finish the class.', type: 'number', default: 5, min: 1, max: 7, unit: 'of 7 lessons', risk: 'high', openToBranches: false, wiredIn: 5, toConfirm: { owner: 'General Overseer', note: 'Class pass marks' }, keywords: ['nmc', 'class'], usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.threshingPass', page: 'pathway', card: 'Completion rules', label: 'Threshingfield pass mark', help: 'Lessons attended out of 6 to finish Threshingfield.', type: 'number', default: 5, min: 1, max: 6, unit: 'of 6 lessons', risk: 'high', openToBranches: false, wiredIn: 5, toConfirm: { owner: 'General Overseer', note: 'Class pass marks' }, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.makeUp', page: 'pathway', card: 'Completion rules', label: 'Make up lessons', help: 'A missed lesson can be made up in a later cohort.', type: 'boolean', default: true, risk: 'high', openToBranches: false, wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallFirst', page: 'pathway', card: 'Days before stalled', label: 'First time visitor', help: 'Flag as stalled after this many days in the stage.', type: 'number', default: 7, min: 1, max: 180, unit: 'days', wiredIn: 5, keywords: ['stall'], usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallRegular', page: 'pathway', card: 'Days before stalled', label: 'Regular visitor', help: 'Flag as stalled after this many days in the stage.', type: 'number', default: 28, min: 1, max: 180, unit: 'days', wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallNmc', page: 'pathway', card: 'Days before stalled', label: 'New Members Class', help: 'Flag as stalled after this many days in the stage.', type: 'number', default: 45, min: 1, max: 180, unit: 'days', wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallEncounter', page: 'pathway', card: 'Days before stalled', label: 'Encounter', help: 'Flag as stalled after this many days in the stage.', type: 'number', default: 30, min: 1, max: 180, unit: 'days', wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallPassing', page: 'pathway', card: 'Days before stalled', label: 'Passing out', help: 'Flag as stalled after this many days in the stage.', type: 'number', default: 14, min: 1, max: 180, unit: 'days', wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallMember', page: 'pathway', card: 'Days before stalled', label: 'Member, no department', help: 'Flag as stalled after this many days without a department.', type: 'number', default: 21, min: 1, max: 180, unit: 'days', wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallDept', page: 'pathway', card: 'Days before stalled', label: 'Department joined', help: 'Flag as stalled after this many days before Threshingfield starts.', type: 'number', default: 21, min: 1, max: 180, unit: 'days', wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),
  s({ key: 'pathway.stallThreshing', page: 'pathway', card: 'Days before stalled', label: 'Threshingfield', help: 'Flag as stalled after this many days in the stage.', type: 'number', default: 60, min: 1, max: 180, unit: 'days', wiredIn: 5, usedIn: [{ label: 'Assimilation board', path: '/assimilation' }] }),

  /* ---------------- Follow up ---------------- */
  s({ key: 'followUp.firstContactHours', page: 'follow-up', card: 'Contact rules', label: 'First contact within', help: 'Outreach must reach a new visitor inside this window.', type: 'number', default: 72, min: 1, max: 336, unit: 'hours', risk: 'high', wiredIn: 5, keywords: ['follow up', 'visitor', 'outreach', '72'], usedIn: [{ label: 'Follow up tasks', path: '/visitors/tasks' }, { label: 'Dashboard rings', path: '/' }] }),
  s({ key: 'followUp.attempts', page: 'follow-up', card: 'Contact rules', label: 'Attempts before closing', help: 'A task can close as unreachable after this many tries.', type: 'number', default: 3, min: 1, max: 10, unit: 'attempts', wiredIn: 5, usedIn: [{ label: 'Follow up tasks', path: '/visitors/tasks' }] }),
  s({ key: 'followUp.attemptWeeks', page: 'follow-up', card: 'Contact rules', label: 'Over weeks', help: 'The attempts are spread over this many weeks.', type: 'number', default: 3, min: 1, max: 12, unit: 'weeks', wiredIn: 5, usedIn: [{ label: 'Follow up tasks', path: '/visitors/tasks' }] }),
  s({ key: 'followUp.escalateTo', page: 'follow-up', card: 'Escalation', label: 'Late tasks go to', help: 'First person told when a task is late.', type: 'select', default: 'Outreach lead', options: ['Outreach lead', 'Akwaaba', 'Resident Pastor'], risk: 'high', wiredIn: 5, usedIn: [{ label: 'Outreach board', path: '/visitors/board' }] }),
  s({ key: 'followUp.escalateThen', page: 'follow-up', card: 'Escalation', label: 'Then to', help: 'Told if the task is still late after the wait below.', type: 'select', default: 'Resident Pastor', options: ['Resident Pastor', 'Associate Pastor', 'Head of Administration'], risk: 'high', wiredIn: 5, usedIn: [{ label: 'Outreach board', path: '/visitors/board' }] }),
  s({ key: 'followUp.escalateAfterHours', page: 'follow-up', card: 'Escalation', label: 'Wait before second step', help: 'Hours before the task moves to the second person.', type: 'number', default: 48, min: 1, max: 336, unit: 'hours', risk: 'high', wiredIn: 5, usedIn: [{ label: 'Outreach board', path: '/visitors/board' }] }),
  s({ key: 'followUp.assignment', page: 'follow-up', card: 'Assignment', label: 'Assign new tasks', help: 'How a new visitor gets an Outreach member.', type: 'select', default: 'By locality', options: ['By locality', 'In turn', 'Manual'], wiredIn: 5, usedIn: [{ label: 'Follow up tasks', path: '/visitors/tasks' }] }),

  /* ---------------- Activity status ---------------- */
  s({ key: 'activity.minTrue', page: 'activity', card: 'Active rule', label: 'Conditions needed', help: 'A member is Active when at least this many of the 3 conditions are true.', type: 'number', default: 2, min: 1, max: 3, unit: 'of 3', risk: 'high', openToBranches: false, wiredIn: 5, toConfirm: { owner: 'General Overseer', note: 'Activity formula' }, keywords: ['active', 'inactive', 'at risk'], usedIn: [{ label: 'People list', path: '/people' }, { label: 'Dashboard rings', path: '/' }] }),
  s({ key: 'activity.attendancePct', page: 'activity', card: 'Active rule', label: 'Attendance at least', help: 'Share of services attended in the period.', type: 'number', default: 50, min: 0, max: 100, unit: '%', risk: 'high', openToBranches: false, wiredIn: 5, toConfirm: { owner: 'General Overseer', note: 'Activity formula' }, usedIn: [{ label: 'People list', path: '/people' }] }),
  s({ key: 'activity.useTithe', page: 'activity', card: 'Active rule', label: 'Tithe paid in the period', help: 'Counts as a condition. Shown only as Yes or No, never an amount.', type: 'boolean', default: true, risk: 'high', openToBranches: false, wiredIn: 5, keywords: ['tithe', 'giving'], usedIn: [{ label: 'People list', path: '/people' }] }),
  s({ key: 'activity.useDepartment', page: 'activity', card: 'Active rule', label: 'Belongs to a department', help: 'Counts as a condition.', type: 'boolean', default: true, risk: 'high', openToBranches: false, wiredIn: 5, usedIn: [{ label: 'People list', path: '/people' }] }),
  s({ key: 'activity.statusMonths', page: 'activity', card: 'Periods', label: 'Status period', help: 'Months looked at for Active, At risk and Inactive.', type: 'number', default: 6, min: 1, max: 24, unit: 'months', risk: 'high', openToBranches: false, wiredIn: 5, usedIn: [{ label: 'People list', path: '/people' }] }),
  s({ key: 'activity.alertMonths', page: 'activity', card: 'Periods', label: 'Alert period', help: 'Months looked at for early warning alerts.', type: 'number', default: 3, min: 1, max: 12, unit: 'months', risk: 'high', openToBranches: false, wiredIn: 6, usedIn: [{ label: 'Pastor view', path: '/pastor' }] }),

  /* ---------------- People ---------------- */
  s({ key: 'people.ageBands', page: 'people', card: 'Lists', label: 'Age bands', help: 'One list used by People filters and event reports. Write each band like 0-12 or 65+.', type: 'list', default: ['0-12', '13-17', '18-25', '26-35', '36-50', '51-65', '65+'], scopes: CHURCH_ONLY, wiredIn: 6, keywords: ['age'], usedIn: [{ label: 'People filters', path: '/people' }, { label: 'Event forms', path: '/services/events' }] }),
  s({ key: 'people.memberNoFormat', page: 'people', card: 'Membership numbers', label: 'Number format', help: '{BR} is the branch code, {YYYY} the year, {####} a running number. Numbers already issued do not change.', type: 'text', default: 'GFC/{BR}/{YYYY}/{####}', scopes: CHURCH_ONLY, risk: 'high', wiredIn: 6, toConfirm: { owner: 'Head of Administration', note: 'Membership number format' }, keywords: ['membership number', 'id'], usedIn: [{ label: 'Passing out', path: '/assimilation' }] }),
  s({ key: 'people.duplicateThreshold', page: 'people', card: 'Duplicate matching', label: 'Match strength', help: 'Pairs scoring at least this appear on the Duplicates page. Same phone scores 50, a similar name 28 to 40, the same date of birth 20.', type: 'number', default: 45, min: 20, max: 99, unit: '%', scopes: CHURCH_ONLY, wiredIn: 6, keywords: ['duplicate', 'merge'], usedIn: [{ label: 'Duplicates', path: '/people/duplicates' }] }),

  /* ---------------- Attendance ---------------- */
  s({ key: 'attendance.absentWorship', page: 'attendance', card: 'Absentees', label: 'Missed Sundays before flagging', help: 'Flag a member after this many missed worship services in a row.', type: 'number', default: 2, min: 1, max: 12, unit: 'Sundays', risk: 'high', wiredIn: 5, toConfirm: { owner: 'Resident Pastors', note: 'Absentee limits' }, keywords: ['absent', 'absentee', 'missed'], usedIn: [{ label: 'Absentees', path: '/attendance/absentees' }] }),
  s({ key: 'attendance.absentSmallGroup', page: 'attendance', card: 'Absentees', label: 'Missed small group meetings', help: 'Flag after this many missed Homecell or department meetings.', type: 'number', default: 3, min: 1, max: 12, unit: 'meetings', risk: 'high', wiredIn: 5, toConfirm: { owner: 'Resident Pastors', note: 'Absentee limits' }, keywords: ['absent', 'homecell'], usedIn: [{ label: 'Absentees', path: '/attendance/absentees' }] }),
  s({ key: 'attendance.notify', page: 'attendance', card: 'Absentees', label: 'Tell', help: 'Who gets the absentee alert.', type: 'select', default: 'Homecell leader', options: ['Homecell leader', 'HOD', 'Resident Pastor', 'Outreach lead'], wiredIn: 5, keywords: ['absent', 'homecell'], usedIn: [{ label: 'Absentees', path: '/attendance/absentees' }] }),
  s({ key: 'attendance.correctionDays', page: 'attendance', card: 'Corrections', label: 'Correction window', help: 'Past services can be edited directly for this many days. After that, an approver must agree.', type: 'number', default: 7, min: 0, max: 60, unit: 'days', wiredIn: 6, keywords: ['correction', 'late'], usedIn: [{ label: 'Corrections', path: '/attendance/corrections' }] }),
  s({ key: 'attendance.checkInBefore', page: 'attendance', card: 'Check in window', label: 'Opens before start', help: 'Minutes before the service starts. New service types start with this; each type can change it.', type: 'number', default: 30, min: 0, max: 240, unit: 'minutes', wiredIn: 6, toConfirm: { owner: 'Head of Administration', note: 'Check in methods' }, usedIn: [{ label: 'Self check in', path: '/attendance' }] }),
  s({ key: 'attendance.checkInAfter', page: 'attendance', card: 'Check in window', label: 'Closes after start', help: 'Minutes after the service starts. New service types start with this; each type can change it.', type: 'number', default: 60, min: 0, max: 240, unit: 'minutes', wiredIn: 6, usedIn: [{ label: 'Self check in', path: '/attendance' }] }),
  s({ key: 'attendance.qrSeconds', page: 'attendance', card: 'Check in window', label: 'Rotating QR changes every', help: 'Seconds before the screen code changes.', type: 'number', default: 60, min: 15, max: 600, unit: 'seconds', wiredIn: 6, keywords: ['qr'], usedIn: [{ label: 'QR display', path: '/attendance' }] }),
  s({ key: 'attendance.excuseReasons', page: 'attendance', card: 'Lists', label: 'Excuse reasons', help: 'Reasons a leader can give for an absence.', type: 'list', default: ['Travel', 'Illness', 'Duty at another service', 'Other'], wiredIn: 6, keywords: ['absent', 'excuse'], usedIn: [{ label: 'Absentees', path: '/attendance/absentees' }] }),

  /* ---------------- Groups ---------------- */
  s({ key: 'groups.oneHomecell', page: 'groups', card: 'Membership rules', label: 'One Homecell per person', help: 'A person can belong to only one Homecell at a time.', type: 'boolean', default: true, wiredIn: 6, keywords: ['homecell', 'cell'], usedIn: [{ label: 'Group members', path: '/groups' }] }),
  s({ key: 'groups.joinApproval', page: 'groups', card: 'Membership rules', label: 'Join requests need approval', help: 'A leader approves before someone joins a group.', type: 'boolean', default: true, wiredIn: 6, usedIn: [{ label: 'Join requests', path: '/groups/join' }] }),
  s({ key: 'groups.types', page: 'groups', card: 'Lists', label: 'Group types', help: 'Archive a used type instead of deleting it.', type: 'list', default: ['Homecell', 'Department', 'Ministry', 'Prayer', 'Committee', 'Class', 'Bible study'], scopes: CHURCH_ONLY, wiredIn: 6, keywords: ['homecell', 'department', 'gem', 'koinonia'], usedIn: [{ label: 'New group', path: '/groups/new' }] }),
  s({ key: 'groups.leaderRoles', page: 'groups', card: 'Lists', label: 'Leader roles', help: 'Titles a group can give its leaders.', type: 'list', default: ['Leader', 'Assistant', 'Treasurer', 'Secretary'], scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'New group', path: '/groups/new' }] }),

  /* ---------------- Services and events ---------------- */
  s({ key: 'services.bibleStudyAbsent', page: 'services', card: 'Services', label: 'Bible study counts for absentees', help: 'Missing Bible study adds to the absentee count.', type: 'boolean', default: false, wiredIn: 6, keywords: ['absent', 'bible study'], usedIn: [{ label: 'Absentees', path: '/attendance/absentees' }] }),
  s({ key: 'events.outreachApproval', page: 'services', card: 'Event registration defaults', label: 'Outreach registrations need approval', help: 'New Outreach event registrations wait for a coordinator.', type: 'boolean', default: true, wiredIn: 6, usedIn: [{ label: 'Create event', path: '/services/events/new' }] }),
  s({ key: 'events.waitlistDays', page: 'services', card: 'Event registration defaults', label: 'Waitlist offer lasts', help: 'Days a promoted person has to confirm their place.', type: 'number', default: 3, min: 1, max: 14, unit: 'days', wiredIn: 6, usedIn: [{ label: 'Event dashboard', path: '/services/events' }] }),
  s({ key: 'events.reminderDays', page: 'services', card: 'Event registration defaults', label: 'Reminder before event', help: 'Days before the event the reminder SMS goes out.', type: 'number', default: 2, min: 0, max: 30, unit: 'days', wiredIn: 6, usedIn: [{ label: 'Create event', path: '/services/events/new' }] }),

  /* ---------------- Prayer and care ---------------- */
  s({ key: 'prayer.defaultVisibility', page: 'prayer', card: 'Requests', label: 'Default visibility', help: 'Used when a request is created without a choice.', type: 'select', default: 'Pastors only', options: ['Prayer team', 'Pastors only', 'Private', 'Anonymous'], wiredIn: 6, keywords: ['prayer'], usedIn: [{ label: 'Prayer and care', path: '/care' }] }),
  s({ key: 'prayer.specialDay', page: 'prayer', card: 'Requests', label: 'Special request day', help: 'Day the prayer team reads requests together.', type: 'select', default: 'Last Tuesday', options: ['Last Tuesday', 'First Tuesday', 'Every Tuesday', 'Every Friday'], wiredIn: 6, usedIn: [{ label: 'Prayer and care', path: '/care' }] }),
  s({ key: 'care.safeguardingDeputy', page: 'prayer', card: 'Safeguarding', label: 'Safeguarding deputy', help: 'Receives every safety concern with the lead, and stands in when the concern is about the lead. The lead is set in Communication.', type: 'text', default: 'Rev. Eunice Darko', scopes: CHURCH_ONLY, openToBranches: false, wiredIn: 4, keywords: ['safeguarding', 'safety', 'deputy'], usedIn: [{ label: 'Safety concern form', path: '/care/worried' }] }),
  s({ key: 'care.emergencyContacts', page: 'prayer', card: 'Safeguarding', label: 'Emergency contacts', help: 'Shown first under Get help now when someone is in danger. Write each one like: Police | 191.', type: 'list', default: ['Police | 191', 'Ambulance | 193', 'Fire service | 192', 'Safeguarding lead (sample) | 024 000 0000'], scopes: CHURCH_ONLY, openToBranches: false, wiredIn: 4, keywords: ['emergency', 'police', 'safeguarding'], usedIn: [{ label: 'Safety concern form', path: '/care/worried' }] }),
  s({ key: 'care.emergencyChecked', page: 'prayer', card: 'Safeguarding', label: 'Contacts last checked', help: 'The date someone last rang or checked each number. Shown under the contacts.', type: 'text', default: '2026-12-01', scopes: CHURCH_ONLY, openToBranches: false, wiredIn: 4, keywords: ['emergency', 'checked'], usedIn: [{ label: 'Safety concern form', path: '/care/worried' }] }),
  s({ key: 'care.welfareBranchLimit', page: 'prayer', card: 'Welfare', label: 'Branch welfare limit', help: 'The Resident Pastor approves welfare up to this amount. Above it, the General Overseer approves at HQ (GHS).', type: 'number', default: 2000, min: 0, unit: 'GHS', scopes: CHURCH_ONLY, openToBranches: false, risk: 'high', wiredIn: 6, keywords: ['welfare', 'limit', 'approve'], usedIn: [{ label: 'Welfare requests', path: '/care/welfare' }] }),
  s({ key: 'care.welfareBudget', page: 'prayer', card: 'Welfare', label: 'Welfare budget for the year', help: 'Shown as budget left on the welfare pages. Names of people helped are never shown with it (GHS).', type: 'number', default: 20000, min: 0, unit: 'GHS', scopes: ['church', 'branch'], openToBranches: false, wiredIn: 6, keywords: ['welfare', 'budget'], usedIn: [{ label: 'Welfare requests', path: '/care/welfare' }] }),
  s({ key: 'prayer.confidentiality', page: 'prayer', card: 'Confidentiality', label: 'Confidentiality levels', help: 'Private and anonymous requests need a named grant. Set by HQ for every branch.', type: 'select', default: 'Grant required', options: ['Grant required'], scopes: CHURCH_ONLY, alwaysLocked: true, openToBranches: false, wiredIn: 3, serverEnforced: true, keywords: ['private', 'anonymous'], usedIn: [{ label: 'Prayer and care', path: '/care' }] }),

  /* ---------------- Finance ---------------- */
  s({ key: 'finance.incomeCategories', page: 'finance', card: 'Categories', label: 'Income categories', help: 'Archive a used category instead of deleting it.', type: 'list', default: [...INCOME_CATEGORIES], scopes: CHURCH_ONLY, risk: 'high', wiredIn: 6, keywords: ['tithe', 'tithes', 'offering', 'income'], usedIn: [{ label: 'Income ledger', path: '/finance/income' }, { label: 'Collection sheets', path: '/finance/collections' }] }),
  s({ key: 'finance.expenseCategories', page: 'finance', card: 'Categories', label: 'Expense categories', help: 'Archive a used category instead of deleting it.', type: 'list', default: [...EXPENSE_CATEGORIES], scopes: CHURCH_ONLY, risk: 'high', wiredIn: 6, keywords: ['expense'], usedIn: [{ label: 'Expense ledger', path: '/finance/expenses' }] }),
  s({ key: 'finance.methods', page: 'finance', card: 'Categories', label: 'Payment methods', help: 'Ways money can be received.', type: 'list', default: [...METHODS], scopes: ['church', 'branch', 'hq'], wiredIn: 6, keywords: ['momo', 'cash', 'pos'], usedIn: [{ label: 'Income ledger', path: '/finance/income' }] }),
  s({ key: 'finance.reportDeadline', page: 'finance', card: 'Weekly report', label: 'Report due', help: 'Day after the week ends when the branch report is due.', type: 'select', default: 'Tuesday', options: ['Monday', 'Tuesday', 'Wednesday'], scopes: ['church', 'branch', 'hq'], openToBranches: false, wiredIn: 6, keywords: ['deadline', 'weekly report'], usedIn: [{ label: 'Weekly reports', path: '/finance/reports' }] }),
  s({ key: 'finance.twoCounters', page: 'finance', card: 'Controls', label: 'Two counter rule', help: 'Every collection sheet needs two different counters.', type: 'boolean', default: true, scopes: ['church', 'branch', 'hq'], openToBranches: false, risk: 'high', wiredIn: 6, serverEnforced: true, keywords: ['counter', 'collection'], usedIn: [{ label: 'Collection sheets', path: '/finance/collections' }] }),
  s({ key: 'finance.branchLimit', page: 'finance', card: 'Controls', label: 'Branch expense limit', help: 'Expenses above this need the extra approval step (GHS).', type: 'number', default: 10000, min: 0, unit: 'GHS', scopes: ['church', 'branch'], openToBranches: false, risk: 'high', wiredIn: 4, toConfirm: { owner: 'Church Treasurer', note: 'Requisition limits' }, serverEnforced: true, keywords: ['limit', 'expense', 'approval'], usedIn: [{ label: 'Expense ledger', path: '/finance/expenses' }] }),
  s({ key: 'finance.hqLimit', page: 'finance', card: 'Controls', label: 'HQ expense limit', help: 'HQ Central expenses above this go to the General Overseer (GHS).', type: 'number', default: 50000, min: 0, unit: 'GHS', scopes: ['church', 'hq'], openToBranches: false, risk: 'high', wiredIn: 4, serverEnforced: true, keywords: ['limit', 'expense'], usedIn: [{ label: 'Expense ledger', path: '/finance/expenses' }] }),
  s({ key: 'finance.remittancePct', page: 'finance', card: 'Remittance', label: 'Remittance to HQ', help: 'Share of tithes each branch sends to HQ Central.', type: 'number', default: 10, min: 0, max: 100, unit: '% of tithes', scopes: CHURCH_ONLY, risk: 'high', wiredIn: 6, toConfirm: { owner: 'Church Treasurer', note: 'Remittance basis' }, keywords: ['tithe', 'remittance'], usedIn: [{ label: 'Remittances', path: '/finance/remittances' }] }),
  s({ key: 'finance.remittanceDay', page: 'finance', card: 'Remittance', label: 'Due on day', help: 'Day of the following month the remittance is due.', type: 'number', default: 5, min: 1, max: 28, unit: 'of the month', scopes: CHURCH_ONLY, risk: 'high', wiredIn: 6, usedIn: [{ label: 'Remittances', path: '/finance/remittances' }] }),
  s({ key: 'finance.givingMethods', page: 'finance', card: 'Member giving', label: 'Members can log', help: 'Ways of paying members may log in the app. Use: MoMo, Bank, Card, Payment link, Cash.', type: 'list', default: ['MoMo', 'Bank', 'Card', 'Payment link', 'Cash'], scopes: CHURCH_ONLY, wiredIn: 6, serverEnforced: true, keywords: ['log', 'payment', 'momo', 'giving'], usedIn: [{ label: 'Log a payment', path: '/mobile/member?tab=log' }] }),
  s({ key: 'finance.givingProof', page: 'finance', card: 'Member giving', label: 'Screenshot needed for', help: 'Ways of paying where the member must add a screenshot or receipt. Use: MoMo, Bank, Card, Payment link, Cash.', type: 'list', default: [], scopes: CHURCH_ONLY, wiredIn: 6, serverEnforced: true, keywords: ['proof', 'screenshot', 'receipt'], usedIn: [{ label: 'Log a payment', path: '/mobile/member?tab=log' }] }),
  s({ key: 'finance.givingFlagDays', page: 'finance', card: 'Member giving', label: 'Flag waiting payments after', help: 'Days before a payment waiting to be confirmed is flagged.', type: 'number', default: 3, min: 1, max: 30, unit: 'days', scopes: CHURCH_ONLY, wiredIn: 6, keywords: ['waiting', 'confirm'], usedIn: [{ label: 'Payments to confirm', path: '/finance/member-giving' }] }),
  s({ key: 'finance.pledgeReminderDays', page: 'finance', card: 'Member giving', label: 'Pledge reminders at most every', help: 'Reminders are kind and optional, and never more than once a month for each pledge.', type: 'number', default: 30, min: 30, max: 180, unit: 'days', scopes: CHURCH_ONLY, wiredIn: 6, keywords: ['pledge', 'reminder'], usedIn: [{ label: 'Pledge projects', path: '/finance/pledges' }] }),
  s({ key: 'finance.givingSms', page: 'finance', card: 'Member giving', label: 'Text messages about giving', help: 'Members always get giving messages in the app. When on, a short text also tells them to open it. Texts never show amounts.', type: 'boolean', default: false, scopes: CHURCH_ONLY, wiredIn: 6, keywords: ['sms', 'text', 'giving'], usedIn: [{ label: 'Giving messages', path: '/mobile/member?tab=gmessages' }] }),
  s({ key: 'finance.statementSignatory', page: 'finance', card: 'Member giving', label: 'Statement signed by', help: 'Name and title printed at the foot of member statements. The header comes from the receipt settings.', type: 'text', default: 'Church Treasurer', scopes: CHURCH_ONLY, wiredIn: 6, keywords: ['statement', 'signatory'], usedIn: [{ label: 'Member ledgers', path: '/finance/member-giving/ledgers' }] }),
  s({ key: 'finance.transferFlagDays', page: 'finance', card: 'Remittance', label: 'Flag unconfirmed transfers after', help: 'Days before an unconfirmed transfer is flagged.', type: 'number', default: 7, min: 1, max: 30, unit: 'days', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'Transfers', path: '/finance/transfers' }] }),

  /* ---------------- Communication ---------------- */
  s({ key: 'comm.lowCredit', page: 'communication', card: 'Mnotify', label: 'Low credit alert below', help: 'Warn admins when SMS credit falls under this.', type: 'number', default: 2000, min: 0, unit: 'credits', scopes: CHURCH_ONLY, wiredIn: 1, keywords: ['sms', 'credit', 'mnotify'], usedIn: [{ label: 'Settings overview', path: '/settings' }, { label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.bulkApproval', page: 'communication', card: 'Bulk SMS', label: 'Approval needed above', help: 'Bulk messages to more recipients than this need approval.', type: 'number', default: 500, min: 1, unit: 'recipients', risk: 'high', openToBranches: false, wiredIn: 6, keywords: ['sms', 'bulk'], usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.quietStart', page: 'communication', card: 'Bulk SMS', label: 'Quiet hours start', help: 'No automatic SMS after this time.', type: 'time', default: '21:00', wiredIn: 6, keywords: ['sms', 'quiet'], usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.quietEnd', page: 'communication', card: 'Bulk SMS', label: 'Quiet hours end', help: 'Automatic SMS resume at this time.', type: 'time', default: '07:00', wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.timeZone', page: 'communication', card: 'Bulk SMS', label: 'Time zone for quiet hours', help: 'Quiet hours follow the branch’s own clock.', type: 'select', default: 'Africa/Accra', options: ['Africa/Accra', 'Europe/London', 'America/New_York', 'America/Toronto', 'Europe/Berlin'], wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.weeklyLimit', page: 'communication', card: 'Bulk SMS', label: 'Warn above messages a week', help: 'Warn when one person would get more general messages than this in a week.', type: 'number', default: 3, min: 1, unit: 'messages', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.senderId', page: 'communication', card: 'Mnotify', label: 'SMS sender ID', help: 'The approved name people see. 11 characters at most.', type: 'text', default: 'Gracefields', wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.smsRate', page: 'communication', card: 'Mnotify', label: 'Cost of one SMS part', help: 'Used to show the cost before sending.', type: 'number', default: 0.035, min: 0, unit: 'GHS', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.reserveCredit', page: 'communication', card: 'Mnotify', label: 'Keep credit for login codes', help: 'Ordinary messages cannot use this credit. Login codes and urgent notices can.', type: 'number', default: 300, min: 0, unit: 'credits', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.fallbackHours', page: 'communication', card: 'Automatic messages', label: 'Send SMS if not opened within', help: 'Important items go in the app and by push first. SMS only if not opened in time.', type: 'number', default: 4, min: 1, unit: 'hours', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'Communication', path: '/communication/automatic' }] }),
  s({ key: 'comm.testMode', page: 'communication', card: 'Mnotify', label: 'Test mode', help: 'Nothing is really sent. Every send is recorded as a test.', type: 'boolean', default: true, risk: 'high', scopes: CHURCH_ONLY, openToBranches: false, wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.safeguardingLead', page: 'communication', card: 'Chat', label: 'Safeguarding lead', help: 'Gets reports about a child or harm, and alerts when a youth chat has fewer than two adult leaders. The under 18 rules themselves are locked.', type: 'text', default: 'Mrs. Joyce Badu', scopes: CHURCH_ONLY, openToBranches: false, wiredIn: 6, usedIn: [{ label: 'Chat', path: '/communication/chat' }] }),
  s({ key: 'comm.fromName', page: 'communication', card: 'Email', label: 'Email from name', help: 'Branch emails add the branch, as in “Gracefields Chapel, Branch 3”.', type: 'text', default: 'Gracefields Chapel', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.replyTo', page: 'communication', card: 'Email', label: 'Replies go to', help: 'A monitored inbox. Nobody should reply into an empty mailbox.', type: 'text', default: 'office@gracefieldschapel.org', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'New message', path: '/communication/messages' }] }),
  s({ key: 'comm.allowConfidentialAttach', page: 'communication', card: 'Email', label: 'Allow confidential reports as attachments', help: 'Only for a named person, with a reason. The password goes separately by SMS. Otherwise a secure link is sent.', type: 'boolean', default: true, risk: 'high', scopes: CHURCH_ONLY, openToBranches: false, wiredIn: 6, usedIn: [{ label: 'Report delivery', path: '/communication/reports' }] }),
  s({ key: 'comm.linkDays', page: 'communication', card: 'Email', label: 'Secure report links expire after', help: 'The link opens only after sign in.', type: 'number', default: 7, min: 1, max: 30, unit: 'days', scopes: CHURCH_ONLY, wiredIn: 6, usedIn: [{ label: 'Report delivery', path: '/communication/reports' }] }),

  /* ---------------- Member portal ---------------- */
  s({ key: 'portal.giving', page: 'portal', card: 'What members see', label: 'Own giving history', help: 'Members see their own gifts and pledges. Never anyone else’s.', type: 'boolean', default: true, wiredIn: 7, keywords: ['giving', 'portal', 'member app'], usedIn: [{ label: 'Member app', path: '/mobile/member' }] }),
  s({ key: 'portal.onlineGiving', page: 'portal', card: 'What members can do', label: 'Log payments in the app', help: 'Members log tithes, welfare dues and pledge payments they made. Finance confirms each one before it counts. When off, members see the ways to give below.', type: 'boolean', default: true, risk: 'high', scopes: CHURCH_ONLY, openToBranches: false, wiredIn: 7, keywords: ['momo', 'tithe', 'welfare', 'pledge', 'log', 'give'], usedIn: [{ label: 'Member app', path: '/mobile/member?tab=log' }] }),
  s({ key: 'portal.waysToGive', page: 'portal', card: 'Ways to give', label: 'Ways to give', help: 'Set by Treasury. One line each, starting MoMo:, Bank:, Card:, Link: or At church:. Members see them as the official payment details when they log a payment, with a copy button. A change needs a second person to approve.', type: 'list', risk: 'high', secondApprover: true, serverEnforced: true, default: ['MoMo: 055 000 0000 · Gracefields Chapel', 'Bank: GCB Adum · Gracefields Chapel · 1021 3040 5060', 'At church: the offering at every service'], scopes: ['church', 'branch'], wiredIn: 7, keywords: ['momo', 'bank', 'offering', 'give'], usedIn: [{ label: 'Member app', path: '/mobile/member?tab=give' }] }),
  s({ key: 'portal.chat', page: 'portal', card: 'What members see', label: 'Chat', help: 'Members chat with their groups. When off, the app shows Updates instead.', type: 'boolean', default: true, wiredIn: 7, usedIn: [{ label: 'Member app', path: '/mobile/member' }] }),
  s({ key: 'portal.checkIn', page: 'portal', card: 'What members see', label: 'Self check in', help: 'Members can check themselves in from the app.', type: 'boolean', default: true, wiredIn: 7, usedIn: [{ label: 'Member app', path: '/mobile/member' }] }),
  s({ key: 'portal.editContact', page: 'portal', card: 'What members can do', label: 'Edit own contact details', help: 'Phone, email and address. Changes are logged.', type: 'boolean', default: true, wiredIn: 7, usedIn: [{ label: 'Member app', path: '/mobile/member' }] }),
  s({ key: 'portal.prayer', page: 'portal', card: 'What members can do', label: 'Send prayer requests', help: 'Requests go to the prayer team with the chosen visibility.', type: 'boolean', default: true, wiredIn: 7, usedIn: [{ label: 'Member app', path: '/mobile/member' }] }),

  /* ---------------- Church ---------------- */
  s({ key: 'church.name', page: 'profile', card: 'Profile', label: 'Church name', help: 'Shown in the menu, on the sign in page, on check in screens and on report headers.', type: 'text', default: 'Gracefields Chapel', scopes: CHURCH_ONLY, wiredIn: 7, keywords: ['name', 'branding'], usedIn: [{ label: 'Sign in page', path: '/login' }, { label: 'Weekly report', path: '/finance/reports' }] }),
  s({ key: 'church.shortName', page: 'profile', card: 'Profile', label: 'Short name', help: 'Two to four letters for the logo badge when there is no logo.', type: 'text', default: 'GF', scopes: CHURCH_ONLY, wiredIn: 7, keywords: ['initials', 'logo'], usedIn: [{ label: 'Menu', path: '/' }] }),
  s({ key: 'church.logo', page: 'profile', card: 'Branding', label: 'Logo', help: 'The official Gracefields logo, or your own PNG, JPG or SVG up to 200 KB.', type: 'text', default: 'official', scopes: CHURCH_ONLY, wiredIn: 7, custom: true, keywords: ['logo', 'branding'], usedIn: [{ label: 'Menu', path: '/' }, { label: 'Self check in', path: '/check-in/svc-sun1-2712' }] }),
  s({ key: 'church.primary', page: 'profile', card: 'Branding', label: 'Main colour', help: 'Report headers and public screens. White text must stay readable on it.', type: 'text', default: '#1B2A4E', scopes: CHURCH_ONLY, wiredIn: 7, custom: true, keywords: ['colour', 'color', 'branding'], usedIn: [{ label: 'Visitor QR card', path: '/visitors/qr' }, { label: 'Self check in', path: '/check-in/svc-sun1-2712' }] }),
  s({ key: 'church.accent', page: 'profile', card: 'Branding', label: 'Accent colour', help: 'Logo badge and highlights on public screens.', type: 'text', default: '#A6CE39', scopes: CHURCH_ONLY, wiredIn: 7, custom: true, keywords: ['colour', 'color', 'branding'], usedIn: [{ label: 'Visitor QR card', path: '/visitors/qr' }] }),

  s({ key: 'terms.homecell', page: 'words', card: 'Church terms', label: 'Name for a Homecell', help: 'One home group. Renames it in the menu, group screens and forms.', type: 'text', default: 'Homecell', scopes: CHURCH_ONLY, wiredIn: 7, keywords: ['cell', 'term', 'rename'], usedIn: [{ label: 'Groups', path: '/groups' }] }),
  s({ key: 'terms.homecells', page: 'words', card: 'Church terms', label: 'Name for Homecells (plural)', help: 'Used for tabs and totals.', type: 'text', default: 'Homecells', scopes: CHURCH_ONLY, wiredIn: 7, usedIn: [{ label: 'Groups', path: '/groups' }] }),
  s({ key: 'terms.visitor', page: 'words', card: 'Church terms', label: 'Name for a Visitor', help: 'Someone new. Renames it in the menu and visitor screens.', type: 'text', default: 'Visitor', scopes: CHURCH_ONLY, wiredIn: 7, keywords: ['guest', 'term', 'rename'], usedIn: [{ label: 'Visitors', path: '/visitors' }] }),
  s({ key: 'terms.visitors', page: 'words', card: 'Church terms', label: 'Name for Visitors (plural)', help: 'Used for the menu and page titles.', type: 'text', default: 'Visitors', scopes: CHURCH_ONLY, wiredIn: 7, usedIn: [{ label: 'Visitors', path: '/visitors' }] }),
  s({ key: 'lists.titles', page: 'words', card: 'Lists', label: 'Titles', help: 'Removing a title only stops new records using it.', type: 'list', default: ['Rev.', 'Pastor', 'Elder', 'Deacon', 'Deaconess', 'Mr', 'Mrs', 'Ms', 'Dr'], scopes: CHURCH_ONLY, wiredIn: 7, usedIn: [{ label: 'Person form', path: '/people/new' }] }),
  s({ key: 'lists.marital', page: 'words', card: 'Lists', label: 'Marital status', help: 'Removing a value only stops new records using it.', type: 'list', default: ['Single', 'Married', 'Widowed', 'Divorced', 'Unspecified'], scopes: CHURCH_ONLY, wiredIn: 7, usedIn: [{ label: 'Person form', path: '/people/new' }, { label: 'People filters', path: '/people' }] }),
  s({ key: 'lists.employment', page: 'words', card: 'Lists', label: 'Employment', help: 'Offered on the person form.', type: 'list', default: ['Full-time', 'Part-time', 'Self-employed', 'Student', 'Unemployed', 'Retired'], scopes: CHURCH_ONLY, wiredIn: 7, usedIn: [{ label: 'Person form', path: '/people/new' }] }),
  s({ key: 'lists.localities', page: 'words', card: 'Lists', label: 'Localities', help: 'Areas offered on person and visitor forms.', type: 'list', default: [...LOCALITIES], scopes: CHURCH_ONLY, wiredIn: 7, keywords: ['area', 'location'], usedIn: [{ label: 'Visitor card', path: '/visitors/register' }, { label: 'Person form', path: '/people/new' }] }),
  s({ key: 'lists.referral', page: 'words', card: 'Lists', label: 'Referral sources', help: 'How a visitor heard about the church.', type: 'list', default: ['Invited', 'Walk-in', 'Social', 'Outreach', 'Radio / TV', 'Event'], scopes: CHURCH_ONLY, wiredIn: 7, keywords: ['how heard'], usedIn: [{ label: 'Visitor card', path: '/visitors/register' }] }),
  s({ key: 'targets.followUp', page: 'targets', card: 'Dashboard targets', label: 'Follow up on time', help: 'Share of visitors reached inside the first contact window.', type: 'number', default: 90, min: 0, max: 100, unit: '%', wiredIn: 1, keywords: ['follow up', 'target'], usedIn: [{ label: 'Dashboard rings', path: '/' }, { label: 'Metric definitions', path: '/analytics/visitors/definitions' }] }),
  s({ key: 'targets.checkIn', page: 'targets', card: 'Dashboard targets', label: 'Sunday check in rate', help: 'Share of Sunday attenders checked in by name.', type: 'number', default: 95, min: 0, max: 100, unit: '%', wiredIn: 1, keywords: ['check in', 'target'], usedIn: [{ label: 'Dashboard rings', path: '/' }, { label: 'Metric definitions', path: '/analytics/attendance/definitions' }] }),
  s({ key: 'targets.reportsOnTime', page: 'targets', card: 'Dashboard targets', label: 'Finance reports on time', help: 'Share of weekly branch reports submitted by the deadline.', type: 'number', default: 100, min: 0, max: 100, unit: '%', wiredIn: 1, keywords: ['finance', 'target'], usedIn: [{ label: 'Dashboard rings', path: '/' }, { label: 'Metric definitions', path: '/analytics/finance/definitions' }] }),
  s({ key: 'targets.activeMembers', page: 'targets', card: 'Dashboard targets', label: 'Active members', help: 'Share of members counted as Active.', type: 'number', default: 80, min: 0, max: 100, unit: '%', wiredIn: 1, keywords: ['active', 'target'], usedIn: [{ label: 'Dashboard rings', path: '/' }, { label: 'Metric definitions', path: '/analytics/people/definitions' }] }),
  s({ key: 'targets.reach', page: 'targets', card: 'Goal targets', label: 'Reach: first time visitors a month', help: 'Church-wide first time visitors in a calendar month.', type: 'number', default: 200, min: 0, max: 5000, unit: 'visitors', wiredIn: 7, toConfirm: { owner: 'General Overseer', note: 'Goal targets are proposed until the church approves them' }, keywords: ['goal', 'scorecard', 'visitors'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),
  s({ key: 'targets.connect', page: 'targets', card: 'Goal targets', label: 'Connect: members in a group', help: 'Share of members in at least one Homecell, department or prayer group.', type: 'number', default: 75, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'General Overseer', note: 'Goal targets are proposed until the church approves them' }, keywords: ['goal', 'scorecard', 'groups'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),
  s({ key: 'targets.grow', page: 'targets', card: 'Goal targets', label: 'Grow: second visit rate', help: 'Share of first time visitors who come back within 6 weeks.', type: 'number', default: 45, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'General Overseer', note: 'Goal targets are proposed until the church approves them' }, keywords: ['goal', 'scorecard', 'pathway'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),
  s({ key: 'targets.serve', page: 'targets', card: 'Goal targets', label: 'Serve: members serving', help: 'Share of members on a duty roster or in a department.', type: 'number', default: 35, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'General Overseer', note: 'Goal targets are proposed until the church approves them' }, keywords: ['goal', 'scorecard', 'serving'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),
  s({ key: 'targets.give', page: 'targets', card: 'Goal targets', label: 'Give: income against budget', help: 'Income as a share of the budgeted income. Totals only, never individual giving.', type: 'number', default: 100, min: 0, max: 200, unit: '%', wiredIn: 7, toConfirm: { owner: 'General Overseer', note: 'Goal targets are proposed until the church approves them' }, keywords: ['goal', 'scorecard', 'finance'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),
  s({ key: 'targets.care', page: 'targets', card: 'Goal targets', label: 'Care: answered within 7 days', help: 'Share of prayer requests and pastoral cases with a first response inside 7 days.', type: 'number', default: 90, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'General Overseer', note: 'Goal targets are proposed until the church approves them' }, keywords: ['goal', 'scorecard', 'care'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),
  s({ key: 'targets.dqProfiles', page: 'targets', card: 'Data quality targets', label: 'Complete profiles', help: 'Proposed in the PRD: 90% of member records complete.', type: 'number', default: 90, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'Head of Administration', note: 'Data quality targets from the PRD are proposed' }, keywords: ['data quality'], usedIn: [{ label: 'Metric definitions', path: '/analytics/people/definitions' }] }),
  s({ key: 'targets.dqDuplicates', page: 'targets', card: 'Data quality targets', label: 'Duplicates at most', help: 'Proposed in the PRD: under 1% of records are possible duplicates.', type: 'number', default: 1, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'Head of Administration', note: 'Data quality targets from the PRD are proposed' }, keywords: ['data quality', 'duplicates'], usedIn: [{ label: 'Metric definitions', path: '/analytics/people/definitions' }] }),
  s({ key: 'targets.dqServices', page: 'targets', card: 'Data quality targets', label: 'Services with attendance', help: 'Proposed in the PRD: attendance recorded for 95% of scheduled services.', type: 'number', default: 95, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'Head of Administration', note: 'Data quality targets from the PRD are proposed' }, keywords: ['data quality', 'completeness'], usedIn: [{ label: 'Metric definitions', path: '/analytics/attendance/definitions' }] }),
  s({ key: 'targets.dqOwners', page: 'targets', card: 'Data quality targets', label: 'Visitors with an owner', help: 'Proposed in the PRD: every visitor assigned to someone.', type: 'number', default: 100, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'Head of Administration', note: 'Data quality targets from the PRD are proposed' }, keywords: ['data quality', 'visitors'], usedIn: [{ label: 'Metric definitions', path: '/analytics/visitors/definitions' }] }),
  s({ key: 'targets.dqActiveUsers', page: 'targets', card: 'Data quality targets', label: 'Assigned users active weekly', help: 'Proposed in the PRD: 80% of users with a role sign in each week.', type: 'number', default: 80, min: 0, max: 100, unit: '%', wiredIn: 7, toConfirm: { owner: 'Head of Administration', note: 'Data quality targets from the PRD are proposed' }, keywords: ['data quality', 'users'], usedIn: [{ label: 'Metric definitions', path: '/analytics/branches/definitions' }] }),
  s({ key: 'insights.changePct', page: 'targets', card: 'Insights', label: 'Flag a change of at least', help: 'An insight shows only when a change is at least this size and affects at least the number of people below.', type: 'number', default: 10, min: 1, max: 100, unit: '%', wiredIn: 7, keywords: ['insight', 'analysis', 'threshold'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),
  s({ key: 'insights.minPeople', page: 'targets', card: 'Insights', label: 'And at least', help: 'Smaller changes are reported as "No significant change".', type: 'number', default: 20, min: 1, max: 1000, unit: 'people', wiredIn: 7, keywords: ['insight', 'analysis', 'threshold'], usedIn: [{ label: 'Analytics summary', path: '/analytics/summary' }] }),

  /* ---------------- System (always locked) ---------------- */
  s({ key: 'security.twoFactor', page: 'security', card: 'Sign in', label: 'Two factor required for', help: 'Super Admin, General Overseer, Head of Administration, Resident Pastors, Treasurers and anyone who can export.', type: 'select', default: 'Leaders, treasurers and exporters', options: ['Leaders, treasurers and exporters'], scopes: CHURCH_ONLY, alwaysLocked: true, openToBranches: false, wiredIn: 1, serverEnforced: true, keywords: ['2fa', 'two factor'], usedIn: [{ label: 'Settings overview', path: '/settings' }, { label: 'Sign in', path: '/login' }] }),
  s({ key: 'security.idleMinutes', page: 'security', card: 'Sessions', label: 'Sign out when idle for', help: 'Minutes without activity.', type: 'number', default: 30, min: 5, max: 120, unit: 'minutes', scopes: CHURCH_ONLY, risk: 'high', openToBranches: false, wiredIn: 7, serverEnforced: true, usedIn: [{ label: 'Sign in', path: '/login' }] }),
  s({ key: 'security.maxSessionHours', page: 'security', card: 'Sessions', label: 'Longest session', help: 'Sign in again after this long, even when active.', type: 'number', default: 12, min: 1, max: 24, unit: 'hours', scopes: CHURCH_ONLY, risk: 'high', openToBranches: false, wiredIn: 7, serverEnforced: true, usedIn: [{ label: 'Sign in', path: '/login' }] }),
  s({ key: 'security.passwordMin', page: 'security', card: 'Passwords', label: 'Shortest password', help: 'Checked when anyone sets a new password.', type: 'number', default: 10, min: 8, max: 32, unit: 'characters', scopes: CHURCH_ONLY, openToBranches: false, risk: 'high', wiredIn: 7, serverEnforced: true, keywords: ['password'], usedIn: [{ label: 'Change password', path: '/?password=change' }] }),
  s({ key: 'security.passwordMix', page: 'security', card: 'Passwords', label: 'Needs a number and a letter', help: 'Passwords must mix letters and numbers.', type: 'boolean', default: true, scopes: CHURCH_ONLY, openToBranches: false, risk: 'high', wiredIn: 7, serverEnforced: true, keywords: ['password'], usedIn: [{ label: 'Change password', path: '/?password=change' }] }),
  s({ key: 'security.lockout', page: 'security', card: 'Sessions', label: 'Lock after failed logins', help: 'Attempts before the account is locked.', type: 'number', default: 5, min: 3, max: 10, unit: 'attempts', scopes: CHURCH_ONLY, risk: 'high', openToBranches: false, wiredIn: 7, serverEnforced: true, usedIn: [{ label: 'Sign in', path: '/login' }] }),
  s({ key: 'privacy.retentionVisitors', page: 'privacy', card: 'Retention', label: 'Keep visitor records', help: 'Years before an unconverted visitor record is removed.', type: 'number', default: 3, min: 1, max: 10, unit: 'years', scopes: CHURCH_ONLY, alwaysLocked: true, openToBranches: false, wiredIn: 7, toConfirm: { owner: 'Data Steward', note: 'Retention periods' }, serverEnforced: true, usedIn: [{ label: 'Visitors', path: '/visitors' }] }),
  s({ key: 'privacy.retentionPrayer', page: 'privacy', card: 'Retention', label: 'Keep closed prayer requests', help: 'Years after a request is closed.', type: 'number', default: 2, min: 1, max: 10, unit: 'years', scopes: CHURCH_ONLY, alwaysLocked: true, openToBranches: false, wiredIn: 7, toConfirm: { owner: 'Data Steward', note: 'Retention periods' }, serverEnforced: true, usedIn: [{ label: 'Prayer and care', path: '/care' }] }),
  s({ key: 'privacy.retentionFinance', page: 'privacy', card: 'Retention', label: 'Keep finance records', help: 'Years after the financial year closes.', type: 'number', default: 7, min: 6, max: 15, unit: 'years', scopes: CHURCH_ONLY, alwaysLocked: true, openToBranches: false, wiredIn: 7, toConfirm: { owner: 'Church Treasurer', note: 'Retention periods' }, serverEnforced: true, usedIn: [{ label: 'Finance', path: '/finance' }] }),
  s({ key: 'privacy.auditLog', page: 'privacy', card: 'Audit', label: 'Audit logging', help: 'Every change and every sensitive view is recorded. Cannot be turned off.', type: 'boolean', default: true, scopes: CHURCH_ONLY, alwaysLocked: true, openToBranches: false, wiredIn: 1, serverEnforced: true, usedIn: [{ label: 'Change history', path: '/settings/history' }] }),
];

/** Every feature is a boolean setting so it inherits, locks and versions like the rest. */
const FEATURE_SETTINGS: SettingDef[] = FEATURES.filter((x) => !x.alwaysOn).map((x) =>
  s({
    key: `feature.${x.id}`,
    page: 'features',
    card: x.group,
    label: x.name,
    help: x.description,
    type: 'boolean',
    default: x.defaultOn,
    risk: 'high',
    release: x.release,
    wiredIn: 2,
    keywords: [x.id.replace('.', ' '), ...(x.parent ? [x.parent] : [])],
    usedIn: [{ label: 'Branch features', path: `/settings/features?focus=feature.${x.id}` }, ...(x.navIds?.length ? [{ label: 'Sidebar menu', path: '/' }] : [])],
  }),
);

export const SETTINGS: SettingDef[] = [...BASE_SETTINGS, ...FEATURE_SETTINGS];
export const SETTING_MAP: Record<string, SettingDef> = Object.fromEntries(SETTINGS.map((d) => [d.key, d]));

export const settingsForPage = (page: PageId) => SETTINGS.filter((d) => d.page === page);

/* ---------------- menu (Part 3) ---------------- */

export type CategoryId = 'overview' | 'branches-people' | 'processes' | 'modules' | 'church' | 'system';

export interface MenuPage {
  id: PageId;
  label: string;
  icon: string;
  /** Build phase that delivers the full page (internal; never shown to church users). */
  phase: number;
  intro: string;
  /** Church wide administration: hidden from people whose roles reach only their own branch. */
  churchOnly?: boolean;
}

export interface MenuCategory {
  id: CategoryId;
  label: string;
  icon: string;
  pages: MenuPage[];
}

export const MENU: MenuCategory[] = [
  { id: 'overview', label: 'Overview', icon: 'LayoutGrid', pages: [{ id: 'overview', label: 'Overview', icon: 'LayoutGrid', phase: 1, intro: 'Branches, setup issues and recent changes.' }] },
  {
    id: 'branches-people',
    label: 'Branches & people',
    icon: 'Building2',
    pages: [
      { id: 'branches', label: 'Branches', icon: 'Building2', phase: 2, intro: 'Each branch, its features, team and rules.' },
      { id: 'templates', label: 'Branch templates', icon: 'Copy', phase: 2, intro: 'Starting setups for new branches.', churchOnly: true },
      { id: 'roles', label: 'Roles and access', icon: 'ShieldCheck', phase: 3, intro: 'What each role can do, and where.', churchOnly: true },
      { id: 'users', label: 'Users', icon: 'UserCog', phase: 3, intro: 'Who can sign in, with which roles.', churchOnly: true },
      { id: 'positions', label: 'Positions', icon: 'Network', phase: 3, intro: 'Offices that approvals point to.', churchOnly: true },
    ],
  },
  {
    id: 'processes',
    label: 'Processes',
    icon: 'GitPullRequestArrow',
    pages: [
      { id: 'approvals', label: 'Approvals', icon: 'GitPullRequestArrow', phase: 4, intro: 'Who approves what, in which order.' },
      { id: 'pathway', label: 'Assimilation pathway', icon: 'GitMerge', phase: 5, intro: 'From first time visitor to Threshingfield.' },
      { id: 'follow-up', label: 'Follow up', icon: 'PhoneCall', phase: 5, intro: 'How Outreach reaches new visitors.' },
      { id: 'activity', label: 'Activity status', icon: 'Activity', phase: 5, intro: 'When a member counts as Active.' },
    ],
  },
  {
    id: 'modules',
    label: 'Modules',
    icon: 'Layers',
    pages: [
      { id: 'people', label: 'People', icon: 'Users', phase: 6, intro: 'Records, numbers and duplicates.' },
      { id: 'attendance', label: 'Attendance', icon: 'CalendarCheck', phase: 6, intro: 'Check in, absentees and corrections.' },
      { id: 'groups', label: 'Groups', icon: 'Layers', phase: 6, intro: 'Homecells, departments and ministries.' },
      { id: 'services', label: 'Services and events', icon: 'CalendarClock', phase: 6, intro: 'Services, Bible study and events.' },
      { id: 'prayer', label: 'Prayer and care', icon: 'HeartHandshake', phase: 6, intro: 'Requests and confidentiality.' },
      { id: 'finance', label: 'Finance', icon: 'Wallet', phase: 6, intro: 'Categories, limits and remittance.' },
      { id: 'communication', label: 'Communication', icon: 'MessageSquare', phase: 6, intro: 'Mnotify, templates and quiet hours.' },
      { id: 'portal', label: 'Member portal', icon: 'Smartphone', phase: 6, intro: 'What members can see and do.' },
    ],
  },
  {
    id: 'church',
    label: 'Church',
    icon: 'Palette',
    pages: [
      { id: 'profile', label: 'Profile and branding', icon: 'Palette', phase: 7, intro: 'Name, logo, colours and the report header.', churchOnly: true },
      { id: 'words', label: 'Words and lists', icon: 'Languages', phase: 7, intro: 'Church terms and pick lists.', churchOnly: true },
      { id: 'targets', label: 'Targets', icon: 'Target', phase: 7, intro: 'Goals behind the dashboard rings and analytics, and when an insight is worth showing.' },
    ],
  },
  {
    id: 'system',
    label: 'System',
    icon: 'Server',
    pages: [
      { id: 'integrations', label: 'Integrations', icon: 'Plug', phase: 7, intro: 'Mnotify, Zoom and exports.', churchOnly: true },
      { id: 'security', label: 'Security', icon: 'Lock', phase: 7, intro: 'Sign in and session rules.', churchOnly: true },
      { id: 'privacy', label: 'Privacy and data', icon: 'FileLock2', phase: 7, intro: 'Consent, retention and requests.', churchOnly: true },
      { id: 'import', label: 'Import and export', icon: 'ArrowDownUp', phase: 7, intro: 'Move data in and out.', churchOnly: true },
      { id: 'history', label: 'Change history', icon: 'History', phase: 7, intro: 'Every published change. Entries cannot be edited or deleted.', churchOnly: true },
      { id: 'appearance', label: 'Appearance', icon: 'Palette', phase: 7, intro: 'Light, dark or automatic, for this device only. Applies straight away.' },
    ],
  },
];

export const MENU_PAGES: MenuPage[] = MENU.flatMap((g) => g.pages);
export const pageMeta = (id: PageId) => MENU_PAGES.find((p) => p.id === id);

/** Branch features belong with Branches (it is also a tab in each workspace). */
export function categoryOf(page: PageId): CategoryId {
  if (page === 'features') return 'branches-people';
  return MENU.find((c) => c.pages.some((p) => p.id === page))?.id ?? 'overview';
}

/** Pages with something on them today. Others show "Not available yet". */
const PREVIEW_PAGES: PageId[] = ['overview', 'branches', 'templates', 'features', 'roles', 'users', 'positions', 'approvals', 'history', 'integrations', 'import', 'appearance'];
export const isPageAvailable = (id: PageId) => PREVIEW_PAGES.includes(id) || SETTINGS.some((d) => d.page === id);

/* ---------------- Part 7: to confirm ---------------- */

export interface ToConfirmItem {
  id: string;
  label: string;
  inUse: string;
  owner: string;
  /** A setting key, or a settings page when the decision spans a page. */
  target: { key?: string; page: PageId };
}

/** Part 7 items that are not one setting; single settings carry `toConfirm` in the registry. */
export const TO_CONFIRM_EXTRA: ToConfirmItem[] = [
  { id: 'tc-access', label: 'Access matrix', inUse: 'Current role defaults', owner: 'General Overseer', target: { page: 'roles' } },
  { id: 'tc-activity-branch', label: 'Branch specific activity rules', inUse: 'One rule for every branch', owner: 'General Overseer', target: { page: 'activity' } },
  { id: 'tc-homecells', label: 'Homecells in every branch', inUse: 'On in every branch', owner: 'Head of Administration', target: { key: 'feature.groups.homecells', page: 'features' } },
  { id: 'tc-giving', label: 'Who sees individual giving', inUse: 'Treasurers with a named grant', owner: 'Church Treasurer', target: { page: 'roles' } },
  { id: 'tc-schedule-order', label: 'Approval order for schedules', inUse: 'Resident Pastor, then Head of Administration, then General Overseer', owner: 'General Overseer', target: { page: 'approvals' } },
];
