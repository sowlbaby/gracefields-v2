import { AdminTabId } from './types';

export interface AdminMenuItem {
  id: string;
  label: string;
  path: string;
  icon: string;
  available: boolean;
}

export interface AdminTabDef {
  id: AdminTabId;
  label: string;
  icon: string;
  basePath: string;
  items: AdminMenuItem[];
}

/**
 * Part 1 tabs & side menus.
 * Unbuilt items carry available: false and show "Soon". Never show build phases.
 */
export const ADMIN_MENU: AdminTabDef[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'LayoutDashboard',
    basePath: '/admin',
    items: [],
  },
  {
    id: 'documents',
    label: 'Documents',
    icon: 'FolderLock',
    basePath: '/admin/documents',
    items: [
      { id: 'all', label: 'All files', path: '/admin/documents', icon: 'Files', available: true },
      { id: 'mine', label: 'My files', path: '/admin/documents?view=mine', icon: 'FileUser', available: true },
      { id: 'shared', label: 'Shared with me', path: '/admin/documents?view=shared', icon: 'Share2', available: true },
      { id: 'review', label: 'Needs review', path: '/admin/documents?view=review', icon: 'FileClock', available: true },
      { id: 'archive', label: 'Archive', path: '/admin/documents?view=archive', icon: 'Archive', available: true },
      { id: 'bin', label: 'Bin', path: '/admin/documents?view=bin', icon: 'Trash2', available: true },
    ],
  },
  {
    id: 'assets',
    label: 'Assets',
    icon: 'Package',
    basePath: '/admin/assets',
    items: [
      { id: 'register', label: 'Register', path: '/admin/assets', icon: 'Boxes', available: true },
      { id: 'borrowed', label: 'Borrowed', path: '/admin/assets/borrowed', icon: 'HandHelping', available: true },
      { id: 'maintenance', label: 'Maintenance', path: '/admin/assets/maintenance', icon: 'Wrench', available: true },
      { id: 'stock', label: 'Stock count', path: '/admin/assets/stock', icon: 'ClipboardCheck', available: true },
      { id: 'supplies', label: 'Supplies', path: '/admin/assets/supplies', icon: 'ShoppingBag', available: true },
      { id: 'disposed', label: 'Disposed', path: '/admin/assets/disposed', icon: 'Trash2', available: true },
    ],
  },
  {
    id: 'bookings',
    label: 'Bookings',
    icon: 'CalendarRange',
    basePath: '/admin/bookings',
    items: [
      { id: 'calendar', label: 'Calendar', path: '/admin/bookings', icon: 'Calendar', available: true },
      { id: 'my-bookings', label: 'My bookings', path: '/admin/bookings/mine', icon: 'CalendarCheck', available: true },
      { id: 'approvals', label: 'Approvals', path: '/admin/bookings/approvals', icon: 'ClipboardCheck', available: true },
      { id: 'rooms', label: 'Rooms and equipment', path: '/admin/bookings/rooms', icon: 'DoorOpen', available: true },
    ],
  },
  {
    id: 'meetings',
    label: 'Meetings',
    icon: 'UsersRound',
    basePath: '/admin/meetings',
    items: [
      { id: 'upcoming', label: 'Upcoming', path: '/admin/meetings', icon: 'CalendarClock', available: true },
      { id: 'minutes', label: 'Minutes', path: '/admin/meetings/minutes', icon: 'FileText', available: true },
      { id: 'actions', label: 'Action items', path: '/admin/meetings/actions', icon: 'ListChecks', available: true },
    ],
  },
  {
    id: 'requests',
    label: 'Requests',
    icon: 'MailCheck',
    basePath: '/admin/requests',
    items: [
      { id: 'letters', label: 'Letters', path: '/admin/requests', icon: 'Mail', available: true },
      { id: 'certificates', label: 'Certificates', path: '/admin/requests/certificates', icon: 'Award', available: true },
      { id: 'incoming', label: 'Incoming letters', path: '/admin/requests/incoming', icon: 'Inbox', available: true },
      { id: 'general', label: 'General requests', path: '/admin/requests/general', icon: 'FileQuestion', available: true },
    ],
  },
  {
    id: 'records',
    label: 'Records',
    icon: 'BookOpen',
    basePath: '/admin/records',
    items: [
      { id: 'baptism', label: 'Baptism', path: '/admin/records', icon: 'Droplets', available: true },
      { id: 'marriage', label: 'Marriage', path: '/admin/records/marriage', icon: 'Heart', available: true },
      { id: 'dedication', label: 'Child dedication', path: '/admin/records/dedication', icon: 'Baby', available: true },
      { id: 'funeral', label: 'Funeral', path: '/admin/records/funeral', icon: 'Flower2', available: true },
      { id: 'staff-files', label: 'Staff files', path: '/admin/records/staff', icon: 'IdCard', available: true },
      { id: 'contracts', label: 'Contracts', path: '/admin/records/contracts', icon: 'FileSignature', available: true },
    ],
  },
  {
    id: 'compliance',
    label: 'Compliance',
    icon: 'ShieldCheck',
    basePath: '/admin/compliance',
    items: [
      { id: 'deadlines', label: 'Deadlines', path: '/admin/compliance', icon: 'Clock', available: true },
      { id: 'licences', label: 'Licences and insurance', path: '/admin/compliance/licences', icon: 'FileBadge', available: true },
      { id: 'policies', label: 'Policies', path: '/admin/compliance/policies', icon: 'Scale', available: true },
    ],
  },
];

export function locateAdminTab(pathname: string): AdminTabId {
  const seg = pathname.split('/')[2] ?? '';
  if (!seg) return 'overview';
  if (ADMIN_MENU.some((t) => t.id === seg)) return seg as AdminTabId;
  return 'overview';
}
