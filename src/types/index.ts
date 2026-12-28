export type UserRoleId =
  | 'leadership'
  | 'pastor'
  | 'admin'
  | 'head-admin'
  | 'gem-accountant'
  | 'hod'
  | 'church-treasurer'
  | 'hq-finance'
  | 'treasurer'
  | 'counter'
  | 'leader'
  | 'assimilation'
  | 'member'
  | 'minister'
  | 'service-manager';

export interface RoleConfig {
  id: UserRoleId;
  label: string;
  shortLabel: string;
  description: string;
  personaName: string;
  personaTitle: string;
  initials: string;
  branchScope: string;
  defaultPath: string;
  navIds: string[];
  quickAction: {
    label: string;
    helper: string;
    path: string;
  };
  mobilePreview?: boolean;
}

export interface NavItemConfig {
  id: string;
  label: string;
  path: string;
  icon:
    | 'LayoutDashboard'
    | 'UserCheck'
    | 'Users'
    | 'UserPlus'
    | 'GitMerge'
    | 'CalendarCheck'
    | 'Layers'
    | 'HeartHandshake'
    | 'CalendarClock'
    | 'Wallet'
    | 'MessageSquare'
    | 'BarChart3'
    | 'FolderLock'
    | 'BookOpen'
    | 'Settings'
    | 'Smartphone'
    | 'ClipboardList'
    | 'Home';
  section: 'core' | 'mobile' | 'system';
  stepNumber: number;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  location: string;
  residentPastor: string;
  membersCount: number;
  activeRate: number;
  avgSundayAttendance: number;
  isMain?: boolean;
}

export type StatusVariant =
  | 'active'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'accent';

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
  path: string;
}

export interface SampleTableRow {
  id: string;
  name: string;
  branch: string;
  category: string;
  lastSeen: string;
  status: string;
  statusVariant: StatusVariant;
  phone: string;
}
