import { Action, Module, RoleDef } from './types';

/**
 * Role catalogue (ST6). Permissions are the church default; branches may narrow a role
 * but only HQ may widen it. Sensitive access is never part of a role (see grants in people.ts).
 */

const ALL: Action[] = ['view', 'create', 'edit', 'submit', 'approve', 'archive', 'export'];
const RW: Action[] = ['view', 'create', 'edit', 'submit'];
const R: Action[] = ['view'];

const every = (actions: Action[], except: Module[] = []): Partial<Record<Module, Action[]>> =>
  Object.fromEntries(MODULES.filter((m) => !except.includes(m)).map((m) => [m, actions]));

export const MODULES: Module[] = ['people', 'visitors', 'assimilation', 'attendance', 'groups', 'services', 'events', 'prayer', 'care', 'finance', 'communication', 'reports', 'settings', 'portal'];

export const MODULE_LABELS: Record<Module, string> = {
  people: 'People',
  visitors: 'Visitors and follow up',
  assimilation: 'Assimilation',
  attendance: 'Attendance',
  groups: 'Groups',
  services: 'Services',
  events: 'Events',
  prayer: 'Prayer',
  care: 'Pastoral care',
  finance: 'Finance',
  communication: 'Communication',
  reports: 'Reports',
  settings: 'Settings',
  portal: 'Member portal',
};

export const ROLE_CATALOGUE: RoleDef[] = [
  // Church level
  { id: 'super-admin', name: 'Super Admin', level: 'Church', defaultScope: 'all', permissions: every(ALL), summary: 'Can change every setting in every branch. Has no sensitive access unless granted.' },
  { id: 'general-overseer', name: 'General Overseer', level: 'Church', defaultScope: 'all', permissions: { ...every(['view', 'approve', 'export'], ['settings']), settings: ['view', 'edit', 'approve'] }, summary: 'Can see and approve across the church. Final approver for HQ matters.' },
  { id: 'head-admin', name: 'Head of Administration', level: 'Church', defaultScope: 'all', permissions: { ...every(['view', 'create', 'edit', 'submit', 'approve', 'export'], ['finance', 'care']), finance: ['view', 'approve'], settings: ['view', 'edit', 'submit', 'approve'] }, summary: 'Can run administration church wide and check branch finance reports. Cannot see individual giving.' },
  { id: 'church-treasurer', name: 'Church Treasurer', level: 'Church', defaultScope: 'all', permissions: { finance: ALL, reports: ['view', 'export'], people: R, settings: R }, summary: 'Can manage HQ Central and approve branch finance reports.' },
  { id: 'hq-finance', name: 'HQ Finance Officer', level: 'Church', defaultScope: 'selected', permissions: { finance: RW, reports: R, people: R }, summary: 'Can record income and expenses for HQ Central. Cannot approve reports.' },
  { id: 'gem-accountant', name: 'GEM oversight accountant', level: 'Church', defaultScope: 'all', permissions: { finance: ['view', 'export'], reports: ['view', 'export'] }, summary: 'Can read the consolidated monthly report. Read only.' },
  { id: 'data-steward', name: 'Data Steward', level: 'Church', defaultScope: 'all', permissions: { people: ['view', 'edit', 'archive', 'export'], settings: ['view'], reports: ['view', 'export'] }, summary: 'Can clean and merge records and answer data requests.' },

  // Branch level
  { id: 'resident-pastor', name: 'Resident Pastor', level: 'Branch', defaultScope: 'own-branch', permissions: { ...every(['view', 'create', 'edit', 'approve'], ['finance', 'settings', 'care']), finance: ['view'], settings: R }, summary: 'Can lead and approve work for own branch. Sees finance totals only.' },
  { id: 'associate-pastor', name: 'Associate Pastor', level: 'Branch', defaultScope: 'own-branch', permissions: every(['view', 'create', 'edit'], ['finance', 'settings', 'care']), summary: 'Can support the Resident Pastor in own branch.' },
  { id: 'minister', name: 'Minister', level: 'Branch', defaultScope: 'own-branch', permissions: { people: R, services: R, attendance: R }, summary: 'Can see people and services for own branch. Prayer and care: assigned items only.' },
  { id: 'deacon', name: 'Deacon', level: 'Branch', defaultScope: 'own-branch', permissions: { people: R, attendance: RW, services: R }, summary: 'Can record attendance for own branch.' },
  { id: 'branch-admin', name: 'Church Secretary / Branch Admin', level: 'Branch', defaultScope: 'own-branch', permissions: { ...every(RW, ['finance', 'care', 'settings']), finance: R, settings: ['view', 'edit'] }, summary: 'Can run the branch office and change unlocked settings for own branch.' },
  { id: 'branch-treasurer', name: 'Branch Treasurer', level: 'Branch', defaultScope: 'own-branch', permissions: { finance: ['view', 'create', 'edit', 'submit', 'export'], reports: R, people: R }, summary: 'Can record income for own branch. Cannot approve reports.' },
  { id: 'finance-officer', name: 'Finance Officer', level: 'Branch', defaultScope: 'own-branch', permissions: { finance: ['view', 'create', 'edit'], people: R }, summary: 'Can record income and expenses for own branch.' },
  { id: 'counter', name: 'Counter', level: 'Branch', defaultScope: 'own-branch', permissions: { finance: ['view', 'create'] }, summary: 'Can count collections on sheets for own branch.' },
  { id: 'usher', name: 'Usher', level: 'Branch', defaultScope: 'own-branch', permissions: { attendance: ['view', 'create'], events: R }, summary: 'Can check people in for own branch.' },

  // Ministry level
  { id: 'hod', name: 'HOD', level: 'Ministry', defaultScope: 'own-groups', permissions: { groups: RW, attendance: RW, services: R, finance: ['view', 'create', 'submit'] }, summary: 'Can run own department and raise requisitions.' },
  { id: 'assistant-hod', name: 'Assistant HOD', level: 'Ministry', defaultScope: 'own-groups', permissions: { groups: ['view', 'edit'], attendance: RW }, summary: 'Can support the HOD in own department.' },
  { id: 'homecell-leader', name: 'Homecell leader', level: 'Ministry', defaultScope: 'own-groups', permissions: { groups: ['view', 'edit'], attendance: RW, people: R, visitors: ['view', 'edit'] }, summary: 'Can run own Homecell and its roll call.' },
  { id: 'bible-teacher', name: 'Bible study teacher', level: 'Ministry', defaultScope: 'own-groups', permissions: { attendance: RW, assimilation: ['view', 'edit'] }, summary: 'Can mark class attendance and lesson progress.' },
  { id: 'akwaaba', name: 'Akwaaba usher', level: 'Ministry', defaultScope: 'own-branch', permissions: { visitors: ['view', 'create'] }, summary: 'Can welcome and register today\'s visitors in own branch.' },
  { id: 'akwaaba-lead', name: 'Akwaaba lead', level: 'Ministry', defaultScope: 'own-branch', permissions: { visitors: ['view', 'create', 'edit'], attendance: ['view', 'create'] }, summary: 'Can run the welcome team, its roster and the usher desk.' },
  { id: 'outreach-lead', name: 'Outreach lead', level: 'Ministry', defaultScope: 'own-branch', permissions: { visitors: ALL.filter((a) => a !== 'archive'), assimilation: ['view', 'edit'], people: R, communication: ['view', 'create'] }, summary: 'Can assign and escalate follow up tasks.' },
  { id: 'outreach-member', name: 'Outreach member', level: 'Ministry', defaultScope: 'assigned', permissions: { visitors: ['view', 'edit'] }, summary: 'Can work on follow up tasks assigned to them.' },
  { id: 'sherfields-coordinator', name: 'Sherfields coordinator', level: 'Ministry', defaultScope: 'own-branch', permissions: { assimilation: RW, people: R }, summary: 'Can track Sherfields placement.' },
  { id: 'protons-coordinator', name: 'Protons & Assimilation coordinator', level: 'Ministry', defaultScope: 'own-branch', permissions: { assimilation: ALL.filter((a) => a !== 'archive'), visitors: R, people: R }, summary: 'Can move people along the pathway.' },
  { id: 'service-manager', name: 'Service manager', level: 'Ministry', defaultScope: 'own-branch', permissions: { services: ['view', 'edit'], attendance: R }, summary: 'Can time services live against the order of service and write the service report.' },
  { id: 'event-coordinator', name: 'Event coordinator', level: 'Ministry', defaultScope: 'own-branch', permissions: { events: RW, services: R }, summary: 'Can set up and run events.' },

  // Member
  { id: 'member', name: 'Member', level: 'Member', defaultScope: 'own-record', permissions: { portal: ['view', 'edit', 'create'] }, summary: 'Can see and edit own records only.' },
];

export const ROLE_BY_ID: Record<string, RoleDef> = Object.fromEntries(ROLE_CATALOGUE.map((r) => [r.id, r]));
