import { FeatureDef } from './types';

/**
 * Feature catalogue. Each feature is also a boolean setting `feature.<id>` in the registry,
 * so it gets the same inheritance, locking, drafts and history as any other setting.
 * Turning a feature off hides it and stops new records. It never deletes data.
 */

const f = (d: Omit<FeatureDef, 'release' | 'defaultOn'> & Partial<Pick<FeatureDef, 'release' | 'defaultOn'>>): FeatureDef => ({ release: 'now', defaultOn: true, ...d });

export const FEATURES: FeatureDef[] = [
  // Always on
  f({ id: 'people', name: 'People', group: 'People', icon: 'Users', alwaysOn: true, description: 'Member, visitor and family records.', usedBy: 'Everyone with access', navIds: ['people'] }),
  f({ id: 'users', name: 'Users and roles', group: 'People', icon: 'UserCog', alwaysOn: true, description: 'Who can sign in and what they can do.', usedBy: 'Admins' }),
  f({ id: 'audit', name: 'Audit log', group: 'People', icon: 'History', alwaysOn: true, description: 'A permanent record of every change.', usedBy: 'Super Admin, Data Steward' }),

  // People
  f({ id: 'visitors', name: 'Visitors', group: 'People', icon: 'UserPlus', description: 'Akwaaba capture of first time visitors and Outreach follow up.', usedBy: 'Akwaaba, Outreach', navIds: ['visitors', 'mobile-akwaaba', 'mobile-outreach'] }),
  f({ id: 'visitors.qr', parent: 'visitors', name: 'QR registration', group: 'People', icon: 'QrCode', description: 'Visitors register themselves by scanning a code.', usedBy: 'Visitors, Akwaaba' }),
  f({ id: 'visitors.paper', parent: 'visitors', name: 'Paper entry', group: 'People', icon: 'FileText', description: 'Akwaaba types in paper cards after service.', usedBy: 'Akwaaba' }),
  f({ id: 'visitors.handoff', parent: 'visitors', name: 'Homecell hand off', group: 'People', icon: 'Home', requires: ['groups.homecells'], description: 'Passes a settled visitor to a Homecell leader.', usedBy: 'Outreach, Homecell leaders' }),

  f({ id: 'children', name: "Children's ministry", group: 'People', icon: 'Baby', description: "Children's records and safe check in.", usedBy: "Children's ministry teachers", requires: ['attendance'] }),

  // Ministry
  f({ id: 'assimilation', name: 'Assimilation', group: 'Ministry', icon: 'GitMerge', requires: ['visitors', 'services'], description: 'The Protons & Assimilation pathway from visitor to member.', usedBy: 'Protons & Assimilation, Sherfields', navIds: ['assimilation'] }),
  f({ id: 'assimilation.nmc', parent: 'assimilation', name: 'New Members Class', group: 'Ministry', icon: 'GraduationCap', description: 'The 7 lesson class before Encounter.', usedBy: 'Bible study teachers' }),
  f({ id: 'assimilation.encounter', parent: 'assimilation', name: 'Encounter', group: 'Ministry', icon: 'Flame', description: 'The Encounter retreat step.', usedBy: 'Protons & Assimilation' }),
  f({ id: 'assimilation.passing', parent: 'assimilation', name: 'Passing out', group: 'Ministry', icon: 'Award', description: 'The gate to membership; issues the membership number.', usedBy: 'Resident Pastor' }),
  f({ id: 'assimilation.threshing', parent: 'assimilation', name: 'Threshingfield', group: 'Ministry', icon: 'Sprout', description: 'Discipleship classes after joining a department.', usedBy: 'Bible study teachers' }),

  f({ id: 'attendance', name: 'Attendance', group: 'Ministry', icon: 'CalendarCheck', description: 'Service, class and small group attendance.', usedBy: 'Ushers, leaders, members', navIds: ['attendance'] }),
  f({ id: 'attendance.self', parent: 'attendance', name: 'Self check in', group: 'Ministry', icon: 'Smartphone', requires: ['portal'], description: 'Members check themselves in on their phone.', usedBy: 'Members' }),
  f({ id: 'attendance.rollcall', parent: 'attendance', name: 'Leader roll call', group: 'Ministry', icon: 'ClipboardCheck', description: 'Leaders mark their own group.', usedBy: 'Homecell leaders, HODs' }),
  f({ id: 'attendance.usher', parent: 'attendance', name: 'Usher desk', group: 'Ministry', icon: 'ScanLine', description: 'Ushers check people in at the door.', usedBy: 'Ushers' }),
  f({ id: 'attendance.headcount', parent: 'attendance', name: 'Headcount', group: 'Ministry', icon: 'Hash', description: 'Totals only, by section.', usedBy: 'Ushers' }),
  f({ id: 'attendance.qr', parent: 'attendance', name: 'Rotating QR', group: 'Ministry', icon: 'QrCode', description: 'A screen code that changes every minute.', usedBy: 'Members' }),
  f({ id: 'attendance.location', parent: 'attendance', name: 'Location check', group: 'Ministry', icon: 'MapPin', release: 'phase2', defaultOn: false, description: 'Checks the phone is at the venue.', usedBy: 'Members' }),

  f({ id: 'groups', name: 'Groups', group: 'Ministry', icon: 'Layers', description: 'Homecells, departments, ministries and committees.', usedBy: 'HODs, Homecell leaders', navIds: ['groups'] }),
  f({ id: 'groups.homecells', parent: 'groups', name: 'Homecells', group: 'Ministry', icon: 'Home', description: 'Neighbourhood cells with their own leaders and roll call.', usedBy: 'Homecell leaders', navIds: ['mobile-rollcall'] }),
  f({ id: 'groups.departments', parent: 'groups', name: 'Departments', group: 'Ministry', icon: 'Building2', description: 'Serving departments such as Media and Ushering.', usedBy: 'HODs' }),
  f({ id: 'groups.ministries', parent: 'groups', name: 'Ministries', group: 'Ministry', icon: 'Users', description: 'GEM, Koinonia and other ministries.', usedBy: 'Ministry leads' }),
  f({ id: 'groups.prayer', parent: 'groups', name: 'Prayer groups', group: 'Ministry', icon: 'HandHeart', description: 'Standing prayer teams.', usedBy: 'Prayer leads' }),
  f({ id: 'groups.committees', parent: 'groups', name: 'Committees', group: 'Ministry', icon: 'Briefcase', description: 'Planning and event committees.', usedBy: 'Committee chairs' }),

  f({ id: 'services', name: 'Services', group: 'Ministry', icon: 'CalendarClock', description: 'Service types, schedules and planning.', usedBy: 'Pastors, Church Secretary', navIds: ['services'] }),
  f({ id: 'services.order', parent: 'services', name: 'Order of service', group: 'Ministry', icon: 'ListOrdered', description: 'Running order for each service.', usedBy: 'Pastors' }),
  f({ id: 'services.rosters', parent: 'services', name: 'Rosters', group: 'Ministry', icon: 'CalendarRange', description: 'Duty rosters and swaps.', usedBy: 'HODs, volunteers' }),
  f({ id: 'services.sessions', parent: 'services', name: 'Sessions', group: 'Ministry', icon: 'Columns3', description: 'Several sessions inside one service.', usedBy: 'Church Secretary' }),
  f({ id: 'services.bibleStudy', parent: 'services', name: 'Bible study classes', group: 'Ministry', icon: 'BookOpen', description: 'Midweek classes with their own attendance.', usedBy: 'Bible study teachers' }),

  f({ id: 'events', name: 'Events', group: 'Ministry', icon: 'Ticket', requires: ['services'], description: 'Conferences, camps and outreach events.', usedBy: 'Event coordinators' }),
  f({ id: 'events.registration', parent: 'events', name: 'Registration', group: 'Ministry', icon: 'ClipboardList', description: 'Online and desk registration.', usedBy: 'Event coordinators' }),
  f({ id: 'events.fees', parent: 'events', name: 'Fees', group: 'Ministry', icon: 'Banknote', requires: ['finance'], description: 'Paid tickets recorded in the ledger.', usedBy: 'Event coordinators, treasurers' }),
  f({ id: 'events.waitlist', parent: 'events', name: 'Waitlist', group: 'Ministry', icon: 'ListPlus', description: 'Queue when an event is full.', usedBy: 'Event coordinators' }),
  f({ id: 'events.accommodation', parent: 'events', name: 'Accommodation', group: 'Ministry', icon: 'BedDouble', description: 'Rooms and allocations.', usedBy: 'Event coordinators' }),
  f({ id: 'events.teams', parent: 'events', name: 'Teams', group: 'Ministry', icon: 'Flag', description: 'Group delegates into teams.', usedBy: 'Event coordinators' }),
  f({ id: 'events.checkin', parent: 'events', name: 'Event check in', group: 'Ministry', icon: 'ScanLine', description: 'Badges and arrival desk.', usedBy: 'Ushers' }),

  f({ id: 'prayer', name: 'Prayer', group: 'Ministry', icon: 'HeartHandshake', description: 'Prayer requests and testimonies.', usedBy: 'Pastors, prayer team, members', navIds: ['prayer'] }),
  f({ id: 'prayer.public', parent: 'prayer', name: 'Public requests', group: 'Ministry', icon: 'Megaphone', description: 'Shared with the prayer team.', usedBy: 'Prayer team' }),
  f({ id: 'prayer.pastoral', parent: 'prayer', name: 'Pastoral only', group: 'Ministry', icon: 'UserCheck', description: 'Seen by pastors only.', usedBy: 'Pastors' }),
  f({ id: 'prayer.private', parent: 'prayer', name: 'Private and anonymous', group: 'Ministry', icon: 'EyeOff', description: 'Seen only by people with a named grant.', usedBy: 'Granted pastors' }),

  f({ id: 'care', name: 'Pastoral care', group: 'Ministry', icon: 'Stethoscope', release: 'phase2', defaultOn: false, description: 'Counselling and hospital visit cases.', usedBy: 'Pastors' }),

  // Finance
  f({ id: 'finance', name: 'Finance', group: 'Finance', icon: 'Wallet', description: 'Income, expenses and weekly branch reports.', usedBy: 'Treasurers, counters', navIds: ['finance'] }),
  f({ id: 'finance.sheets', parent: 'finance', name: 'Collection sheets', group: 'Finance', icon: 'Sheet', description: 'Two counters count each offering.', usedBy: 'Counters' }),
  f({ id: 'finance.tithe', parent: 'finance', name: 'Tithe entry', group: 'Finance', icon: 'Coins', description: 'Tithes recorded against each member.', usedBy: 'Treasurers' }),
  f({ id: 'finance.expenses', parent: 'finance', name: 'Expenses', group: 'Finance', icon: 'Receipt', description: 'Spending with approval above the limit.', usedBy: 'Treasurers' }),
  f({ id: 'finance.weekly', parent: 'finance', name: 'Weekly report', group: 'Finance', icon: 'FileCheck', description: 'Branch report to HQ every week.', usedBy: 'Treasurers, Head of Administration' }),
  f({ id: 'finance.pledges', parent: 'finance', name: 'Pledges', group: 'Finance', icon: 'HandCoins', description: 'Pledge campaigns and redemptions.', usedBy: 'Treasurers' }),
  f({ id: 'finance.requisitions', parent: 'finance', name: 'Requisitions', group: 'Finance', icon: 'ClipboardPen', description: 'Department spending requests.', usedBy: 'HODs, treasurers' }),
  f({ id: 'finance.reconcile', parent: 'finance', name: 'Reconciliation', group: 'Finance', icon: 'Scale', description: 'Match statements to the ledger.', usedBy: 'Treasurers' }),
  f({ id: 'finance.transfers', parent: 'finance', name: 'Transfers to HQ', group: 'Finance', icon: 'ArrowLeftRight', description: 'Remittances and transfers.', usedBy: 'Treasurers, HQ Finance' }),

  // Engagement
  f({ id: 'communication', name: 'Communication', group: 'Engagement', icon: 'MessageSquare', description: 'SMS through Mnotify.', usedBy: 'Church Secretary, leaders', navIds: ['communication'] }),
  f({ id: 'communication.bulk', parent: 'communication', name: 'Bulk SMS', group: 'Engagement', icon: 'Send', description: 'Messages to lists and groups.', usedBy: 'Church Secretary' }),
  f({ id: 'communication.birthday', parent: 'communication', name: 'Birthday messages', group: 'Engagement', icon: 'Cake', description: 'Automatic birthday and anniversary SMS.', usedBy: 'Automatic' }),
  f({ id: 'communication.reminders', parent: 'communication', name: 'Reminders', group: 'Engagement', icon: 'BellRing', description: 'Service, duty and event reminders.', usedBy: 'Automatic' }),

  f({ id: 'portal', name: 'Member portal', group: 'Engagement', icon: 'Smartphone', description: "Members' own app.", usedBy: 'Members', navIds: ['mobile-member'] }),
  f({ id: 'portal.attendance', parent: 'portal', name: 'Own attendance', group: 'Engagement', icon: 'CalendarCheck', description: 'Members see their attendance.', usedBy: 'Members' }),
  f({ id: 'portal.giving', parent: 'portal', name: 'Own giving', group: 'Engagement', icon: 'Wallet', requires: ['finance'], description: 'Members see their own giving.', usedBy: 'Members' }),
  f({ id: 'portal.join', parent: 'portal', name: 'Join group', group: 'Engagement', icon: 'UserPlus', requires: ['groups'], description: 'Members ask to join a group.', usedBy: 'Members' }),
  f({ id: 'portal.prayer', parent: 'portal', name: 'Prayer request', group: 'Engagement', icon: 'HeartHandshake', requires: ['prayer'], description: 'Members send prayer requests.', usedBy: 'Members' }),

  f({ id: 'dailyWord', name: 'Daily Word', group: 'Engagement', icon: 'BookOpen', release: 'phase2', defaultOn: false, description: 'Daily devotional, memory verse and Bible reading. Private by default; never feeds activity status or follow up.', usedBy: 'Members, visitors, pastors', navIds: ['daily-word'] }),
  f({ id: 'dailyWord.twi', parent: 'dailyWord', name: 'Twi Bible (Biblica Open)', group: 'Engagement', icon: 'Languages', release: 'phase2', defaultOn: false, description: 'Open Asante Twi Contemporary Bible (CC BY-SA 4.0) with required credit.', usedBy: 'Members, visitors' }),
  f({ id: 'dailyWord.audio', parent: 'dailyWord', name: 'Audio playback', group: 'Engagement', icon: 'Headphones', release: 'phase2', defaultOn: false, description: 'Listen to devotionals, memory verses and Bible chapters.', usedBy: 'Members, visitors' }),
  f({ id: 'dailyWord.together', parent: 'dailyWord', name: 'Read together', group: 'Engagement', icon: 'Users', release: 'phase2', defaultOn: false, requires: ['groups'], description: 'Opt-in reading within existing groups.', usedBy: 'Members' }),
  f({ id: 'dailyWord.questions', parent: 'dailyWord', name: 'Ask a pastor', group: 'Engagement', icon: 'MessageSquare', release: 'phase2', defaultOn: false, description: 'Let members send private questions from devotionals.', usedBy: 'Members, pastors' }),
];

export const FEATURE_MAP: Record<string, FeatureDef> = Object.fromEntries(FEATURES.map((x) => [x.id, x]));

/** The switchable top level features counted in "features on (9 of 12)". */
export const SWITCHABLE_TOP = FEATURES.filter((x) => !x.parent && !x.alwaysOn);

export const subFeatures = (id: string) => FEATURES.filter((x) => x.parent === id);
