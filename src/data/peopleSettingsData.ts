export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export';

export type DataScope =
  | 'All branches'
  | 'Own branch'
  | 'Own group'
  | 'Own records';

export type CmsUserStatus = 'Active' | 'Invited' | 'Deactivated';

export interface ModulePermissionRow {
  moduleId: string;
  module: string;
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
  export: boolean;
}

export interface SensitiveAccessFlags {
  pastoralNotes: boolean;
  privatePrayer: boolean;
  givingRecords: boolean;
  contactDetails: boolean;
}

export interface RoleDefinition {
  id: string;
  name: string;
  scope: DataScope;
  isSystem: boolean;
  tint: string;
  sensitive: SensitiveAccessFlags;
  matrix: ModulePermissionRow[];
}

export interface LoginHistoryEntry {
  id: string;
  timestamp: string;
  device: string;
  location: string;
  ip: string;
  status: 'Success' | 'Blocked';
}

export interface CmsUserRecord {
  id: string;
  name: string;
  initials: string;
  avatarTone: string;
  email: string;
  phone: string;
  roleId: string;
  roleName: string;
  branch: string;
  lastActive: string;
  twoFactorEnabled: boolean;
  status: CmsUserStatus;
  loginHistory: LoginHistoryEntry[];
}

export const PERMISSION_COLUMNS: { key: PermissionAction; label: string }[] = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'approve', label: 'Approve' },
  { key: 'export', label: 'Export' },
];

export const DATA_SCOPES: DataScope[] = [
  'All branches',
  'Own branch',
  'Own group',
  'Own records',
];

export const PERMISSION_MODULES = [
  { id: 'people', name: 'People & membership' },
  { id: 'visitors', name: 'Visitors & follow up' },
  { id: 'assimilation', name: 'Assimilation pathway' },
  { id: 'attendance', name: 'Attendance' },
  { id: 'groups', name: 'Groups & homecells' },
  { id: 'services', name: 'Services & events' },
  { id: 'prayer', name: 'Prayer & pastoral care' },
  { id: 'finance', name: 'Finance & giving' },
  { id: 'communication', name: 'Communication (SMS)' },
  { id: 'reports', name: 'Reports & settings' },
] as const;

type MatrixPreset = Record<string, Partial<Record<PermissionAction, boolean>>>;

function buildMatrix(preset: MatrixPreset, fallbackAll = false): ModulePermissionRow[] {
  return PERMISSION_MODULES.map(({ id, name }) => {
    const p = preset[id];
    if (fallbackAll && !p) {
      return {
        moduleId: id,
        module: name,
        view: true,
        create: true,
        edit: true,
        delete: true,
        approve: true,
        export: true,
      };
    }
    return {
      moduleId: id,
      module: name,
      view: p?.view ?? false,
      create: p?.create ?? false,
      edit: p?.edit ?? false,
      delete: p?.delete ?? false,
      approve: p?.approve ?? false,
      export: p?.export ?? false,
    };
  });
}

const VIEW_ONLY = { view: true };
const MANAGE = { view: true, create: true, edit: true };
const MANAGE_EXPORT = { view: true, create: true, edit: true, export: true };
const FULL = { view: true, create: true, edit: true, delete: true, approve: true, export: true };

export const INITIAL_ROLES: RoleDefinition[] = [
  {
    id: 'super-admin',
    name: 'Super Admin',
    scope: 'All branches',
    isSystem: true,
    tint: 'bg-[#1B2A4E] text-[#A6CE39]',
    sensitive: {
      pastoralNotes: true,
      privatePrayer: true,
      givingRecords: true,
      contactDetails: true,
    },
    matrix: buildMatrix({}, true),
  },
  {
    id: 'general-overseer',
    name: 'General Overseer',
    scope: 'All branches',
    isSystem: true,
    tint: 'bg-[#1B2A4E] text-white',
    sensitive: {
      pastoralNotes: true,
      privatePrayer: true,
      givingRecords: true,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: { view: true, approve: true, export: true },
      visitors: { view: true, export: true },
      assimilation: { view: true, approve: true },
      attendance: { view: true, export: true },
      groups: { view: true, approve: true },
      services: { view: true, approve: true, export: true },
      prayer: { view: true, create: true, edit: true, approve: true },
      finance: { view: true, approve: true, export: true },
      communication: { view: true, create: true, approve: true },
      reports: { view: true, export: true },
    }),
  },
  {
    id: 'resident-pastor',
    name: 'Resident Pastor',
    scope: 'All branches',
    isSystem: true,
    tint: 'bg-[#2B4373] text-white',
    sensitive: {
      pastoralNotes: true,
      privatePrayer: true,
      givingRecords: false,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: MANAGE_EXPORT,
      visitors: MANAGE_EXPORT,
      assimilation: { view: true, create: true, edit: true, approve: true },
      attendance: MANAGE_EXPORT,
      groups: { view: true, create: true, edit: true, approve: true },
      services: FULL,
      prayer: FULL,
      finance: VIEW_ONLY,
      communication: { view: true, create: true, edit: true, approve: true },
      reports: { view: true, export: true },
    }),
  },
  {
    id: 'branch-pastor',
    name: 'Branch Pastor',
    scope: 'Own branch',
    isSystem: true,
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
    sensitive: {
      pastoralNotes: true,
      privatePrayer: true,
      givingRecords: false,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: MANAGE_EXPORT,
      visitors: MANAGE_EXPORT,
      assimilation: { view: true, edit: true, approve: true },
      attendance: MANAGE_EXPORT,
      groups: MANAGE,
      services: { view: true, create: true, edit: true, approve: true },
      prayer: { view: true, create: true, edit: true, approve: true },
      finance: { view: true, export: true },
      communication: { view: true, create: true, edit: true },
      reports: { view: true, export: true },
    }),
  },
  {
    id: 'church-admin',
    name: 'Church Admin',
    scope: 'All branches',
    isSystem: true,
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: true,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: FULL,
      visitors: FULL,
      assimilation: MANAGE_EXPORT,
      attendance: FULL,
      groups: FULL,
      services: MANAGE_EXPORT,
      prayer: VIEW_ONLY,
      finance: { view: true, create: true, edit: true, export: true },
      communication: FULL,
      reports: FULL,
    }),
  },
  {
    id: 'branch-admin',
    name: 'Branch Admin',
    scope: 'Own branch',
    isSystem: true,
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: false,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: MANAGE_EXPORT,
      visitors: MANAGE_EXPORT,
      assimilation: MANAGE,
      attendance: MANAGE_EXPORT,
      groups: MANAGE,
      services: MANAGE,
      prayer: VIEW_ONLY,
      finance: { view: true, create: true },
      communication: { view: true, create: true, edit: true },
      reports: { view: true, export: true },
    }),
  },
  {
    id: 'treasurer',
    name: 'Treasurer',
    scope: 'All branches',
    isSystem: true,
    tint: 'bg-[#3BA776]/14 text-[#237550]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: true,
      contactDetails: false,
    },
    matrix: buildMatrix({
      people: VIEW_ONLY,
      finance: FULL,
      reports: { view: true, export: true },
    }),
  },
  {
    id: 'finance-officer',
    name: 'Finance Officer',
    scope: 'Own branch',
    isSystem: true,
    tint: 'bg-[#3BA776]/14 text-[#237550]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: true,
      contactDetails: false,
    },
    matrix: buildMatrix({
      people: VIEW_ONLY,
      finance: MANAGE_EXPORT,
      reports: VIEW_ONLY,
    }),
  },
  {
    id: 'department-leader',
    name: 'Department Leader',
    scope: 'Own group',
    isSystem: true,
    tint: 'bg-[#F0A23B]/15 text-[#9A5B06]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: false,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: VIEW_ONLY,
      attendance: { view: true, create: true, edit: true },
      groups: { view: true, edit: true },
      services: VIEW_ONLY,
      communication: { view: true, create: true },
    }),
  },
  {
    id: 'homecell-leader',
    name: 'Homecell Leader',
    scope: 'Own group',
    isSystem: true,
    tint: 'bg-[#F1F8E0] text-[#3BA776]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: true,
      givingRecords: false,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: VIEW_ONLY,
      visitors: { view: true, create: true, edit: true },
      attendance: { view: true, create: true, edit: true },
      groups: VIEW_ONLY,
      prayer: { view: true, create: true },
    }),
  },
  {
    id: 'assimilation-team',
    name: 'Assimilation Team',
    scope: 'Own branch',
    isSystem: true,
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: false,
      contactDetails: true,
    },
    matrix: buildMatrix({
      people: { view: true, create: true },
      visitors: MANAGE,
      assimilation: MANAGE,
      attendance: VIEW_ONLY,
      communication: { view: true, create: true },
    }),
  },
  {
    id: 'usher',
    name: 'Usher',
    scope: 'Own branch',
    isSystem: true,
    tint: 'bg-[#F2F4F8] text-[#1B2A4E]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: false,
      contactDetails: false,
    },
    matrix: buildMatrix({
      visitors: { view: true, create: true },
      attendance: { view: true, create: true },
      services: VIEW_ONLY,
    }),
  },
  {
    id: 'member',
    name: 'Member',
    scope: 'Own records',
    isSystem: true,
    tint: 'bg-[#F2F4F8] text-[#5C636B]',
    sensitive: {
      pastoralNotes: false,
      privatePrayer: false,
      givingRecords: false,
      contactDetails: false,
    },
    matrix: buildMatrix({
      attendance: VIEW_ONLY,
      groups: VIEW_ONLY,
      services: VIEW_ONLY,
      prayer: { view: true, create: true },
    }),
  },
];

export const BRANCH_OPTIONS = [
  'All branches',
  'Ahodwo (Main)',
  'Branch 1',
  'Branch 2',
  'Branch 3',
  'Branch 4',
  'Branch 5',
  'Branch 6',
  'Branch 7',
  'Branch 8',
];

export const INITIAL_CMS_USERS: CmsUserRecord[] = [
  {
    id: 'u1',
    name: 'Ama Owusu',
    initials: 'AO',
    avatarTone: 'bg-[#1B2A4E] text-[#A6CE39]',
    email: 'ama.owusu@gracefieldschapel.org',
    phone: '024 412 8830',
    roleId: 'super-admin',
    roleName: 'Super Admin',
    branch: 'All branches',
    lastActive: '2 mins ago',
    twoFactorEnabled: true,
    status: 'Active',
    loginHistory: [
      { id: 'lh1', timestamp: '12 Dec 2027, 09:14', device: 'Chrome · MacBook Pro', location: 'Kumasi, GH', ip: '154.160.21.4', status: 'Success' },
      { id: 'lh2', timestamp: '11 Dec 2027, 18:42', device: 'Safari · iPhone 15', location: 'Kumasi, GH', ip: '154.160.21.4', status: 'Success' },
      { id: 'lh3', timestamp: '10 Dec 2027, 07:55', device: 'Chrome · MacBook Pro', location: 'Accra, GH', ip: '41.215.162.8', status: 'Success' },
    ],
  },
  {
    id: 'u2',
    name: 'Rev. Kwabena Asante',
    initials: 'KA',
    avatarTone: 'bg-[#1B2A4E] text-white',
    email: 'overseer@gracefieldschapel.org',
    phone: '024 100 2200',
    roleId: 'general-overseer',
    roleName: 'General Overseer',
    branch: 'All branches',
    lastActive: '1 hr ago',
    twoFactorEnabled: true,
    status: 'Active',
    loginHistory: [
      { id: 'lh4', timestamp: '12 Dec 2027, 08:02', device: 'Safari · iPad Air', location: 'Kumasi, GH', ip: '154.160.19.12', status: 'Success' },
      { id: 'lh5', timestamp: '09 Dec 2027, 21:11', device: 'Safari · iPhone 15 Pro', location: 'Kumasi, GH', ip: '154.160.19.12', status: 'Success' },
    ],
  },
  {
    id: 'u3',
    name: 'Rev. Daniel Mensah',
    initials: 'DM',
    avatarTone: 'bg-[#2B4373] text-white',
    email: 'd.mensah@gracefieldschapel.org',
    phone: '024 551 9032',
    roleId: 'resident-pastor',
    roleName: 'Resident Pastor',
    branch: 'Ahodwo (Main)',
    lastActive: '35 mins ago',
    twoFactorEnabled: true,
    status: 'Active',
    loginHistory: [
      { id: 'lh6', timestamp: '12 Dec 2027, 08:40', device: 'Edge · Windows 11', location: 'Kumasi, GH', ip: '154.160.34.81', status: 'Success' },
      { id: 'lh7', timestamp: '10 Dec 2027, 23:04', device: 'Unknown · Linux', location: 'Lagos, NG', ip: '102.89.40.11', status: 'Blocked' },
    ],
  },
  {
    id: 'u4',
    name: 'Mr. Kwaku Owusu',
    initials: 'KO',
    avatarTone: 'bg-[#3BA776] text-white',
    email: 'treasurer@gracefieldschapel.org',
    phone: '020 331 7741',
    roleId: 'treasurer',
    roleName: 'Treasurer',
    branch: 'All branches',
    lastActive: 'Today, 08:15',
    twoFactorEnabled: true,
    status: 'Active',
    loginHistory: [
      { id: 'lh8', timestamp: '12 Dec 2027, 08:15', device: 'Chrome · Windows 11', location: 'Kumasi, GH', ip: '154.160.22.90', status: 'Success' },
    ],
  },
  {
    id: 'u5',
    name: 'Abena Osei',
    initials: 'AB',
    avatarTone: 'bg-[#E8ECF5] text-[#1B2A4E]',
    email: 'abena.osei@gracefieldschapel.org',
    phone: '054 209 1122',
    roleId: 'church-admin',
    roleName: 'Church Admin',
    branch: 'Ahodwo (Main)',
    lastActive: 'Yesterday',
    twoFactorEnabled: false,
    status: 'Active',
    loginHistory: [
      { id: 'lh9', timestamp: '11 Dec 2027, 16:28', device: 'Chrome · Laptop', location: 'Kumasi, GH', ip: '154.160.21.5', status: 'Success' },
    ],
  },
  {
    id: 'u6',
    name: 'Rev. Samuel Ofori',
    initials: 'SO',
    avatarTone: 'bg-[#F1F8E0] text-[#1B2A4E]',
    email: 's.ofori@gracefieldschapel.org',
    phone: '024 778 4410',
    roleId: 'branch-pastor',
    roleName: 'Branch Pastor',
    branch: 'Branch 1',
    lastActive: '2 days ago',
    twoFactorEnabled: true,
    status: 'Active',
    loginHistory: [
      { id: 'lh10', timestamp: '10 Dec 2027, 11:05', device: 'Chrome · Android', location: 'Kumasi, GH', ip: '197.251.14.9', status: 'Success' },
    ],
  },
  {
    id: 'u7',
    name: 'Lydia Owusu',
    initials: 'LO',
    avatarTone: 'bg-[#F0A23B]/25 text-[#9A5B06]',
    email: 'lydia.owusu@gracefieldschapel.org',
    phone: '027 810 4429',
    roleId: 'finance-officer',
    roleName: 'Finance Officer',
    branch: 'Branch 2',
    lastActive: 'Invited 10 Dec',
    twoFactorEnabled: false,
    status: 'Invited',
    loginHistory: [],
  },
  {
    id: 'u8',
    name: 'Yaw Boakye',
    initials: 'YB',
    avatarTone: 'bg-[#E8ECF5] text-[#2B4373]',
    email: 'yaw.boakye@gracefieldschapel.org',
    phone: '055 901 6634',
    roleId: 'department-leader',
    roleName: 'Department Leader',
    branch: 'Ahodwo (Main)',
    lastActive: '4 days ago',
    twoFactorEnabled: false,
    status: 'Active',
    loginHistory: [
      { id: 'lh11', timestamp: '08 Dec 2027, 19:22', device: 'Chrome · Android', location: 'Kumasi, GH', ip: '154.160.41.2', status: 'Success' },
    ],
  },
  {
    id: 'u9',
    name: 'Efua Mensah',
    initials: 'EM',
    avatarTone: 'bg-[#F2F4F8] text-[#1B2A4E]',
    email: 'efua.mensah@gracefieldschapel.org',
    phone: '024 619 3008',
    roleId: 'usher',
    roleName: 'Usher',
    branch: 'Branch 3',
    lastActive: '1 month ago',
    twoFactorEnabled: false,
    status: 'Deactivated',
    loginHistory: [
      { id: 'lh12', timestamp: '12 Nov 2027, 07:48', device: 'Safari · iPhone', location: 'Kumasi, GH', ip: '154.160.20.9', status: 'Success' },
    ],
  },
];
