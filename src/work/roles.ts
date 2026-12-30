import { BookOpen, Baby, CalendarCheck, CalendarDays, CheckSquare, ClipboardCheck, Coins, FileText, Gauge, HandHeart, Home, ListChecks, LucideIcon, Phone, ScanLine, Ticket, Timer, UserPlus, UserRound, UserX, Users } from 'lucide-react';
import { isLive } from '../settings/access';
import { DemoUser } from '../settings/types';
import { LEGACY_USER } from '../settings/people';
import { UserRoleId } from '../types';

/** Work view on phones: each role has its own home and a bottom bar of up to 5 items, in the member app's design. */
export type WorkRole = 'leadership' | 'services' | 'akwaaba' | 'outreach' | 'leader' | 'teacher' | 'children' | 'events' | 'counter' | 'timekeeper' | 'pastor';

export interface WorkTab {
  id: string;
  label: string;
  icon: LucideIcon;
  /** The bar's centre button (lemon). */
  centre?: boolean;
}

/** The order here is also which role a phone opens first: decisions before desks. */
export const WORK: Record<WorkRole, { label: string; icon: LucideIcon; tabs: WorkTab[] }> = {
  leadership: { label: 'Leadership', icon: Gauge, tabs: [{ id: 'home', label: 'My desk', icon: Gauge }, { id: 'approvals', label: 'Approvals', icon: CheckSquare, centre: true }, { id: 'services', label: 'Services', icon: CalendarDays }] },
  services: { label: 'Services', icon: CalendarDays, tabs: [{ id: 'home', label: 'Home', icon: Home }, { id: 'week', label: 'This week', icon: CalendarDays }, { id: 'timer', label: 'Timer', icon: Timer, centre: true }, { id: 'gaps', label: 'Roster gaps', icon: UserX }, { id: 'me', label: 'Me', icon: UserRound }] },
  akwaaba: { label: 'Akwaaba', icon: UserPlus, tabs: [{ id: 'home', label: 'Home', icon: Home }, { id: 'visitors', label: 'Visitors', icon: Users }, { id: 'register', label: 'Register', icon: UserPlus, centre: true }, { id: 'desk', label: 'Usher desk', icon: ScanLine }, { id: 'me', label: 'Me', icon: UserRound }] },
  outreach: { label: 'Outreach', icon: Phone, tabs: [{ id: 'home', label: 'My calls', icon: Phone }, { id: 'visitors', label: 'Visitors', icon: Users }, { id: 'board', label: 'Team', icon: ListChecks }] },
  leader: { label: 'My group', icon: Users, tabs: [{ id: 'home', label: 'My group', icon: Home }, { id: 'rollcall', label: 'Roll call', icon: ClipboardCheck, centre: true }, { id: 'members', label: 'Members', icon: Users }] },
  teacher: { label: 'My class', icon: BookOpen, tabs: [{ id: 'home', label: 'My class', icon: Home }, { id: 'rollcall', label: 'Roll call', icon: ClipboardCheck, centre: true }] },
  children: { label: "Children's church", icon: Baby, tabs: [{ id: 'home', label: 'Check in', icon: Baby, centre: true }, { id: 'pickup', label: 'Pickup', icon: CheckSquare }] },
  events: { label: 'Event desk', icon: Ticket, tabs: [{ id: 'home', label: 'Desk', icon: ScanLine, centre: true }, { id: 'list', label: 'Registrations', icon: Ticket }] },
  counter: { label: 'Counting', icon: Coins, tabs: [{ id: 'home', label: 'Today', icon: Coins }, { id: 'sheet', label: 'Count', icon: CalendarCheck, centre: true }] },
  timekeeper: { label: 'Service time', icon: Timer, tabs: [{ id: 'home', label: 'Today', icon: Timer, centre: true }, { id: 'reports', label: 'Reports', icon: FileText }] },
  pastor: { label: 'Pastoral care', icon: HandHeart, tabs: [{ id: 'home', label: 'Today', icon: HandHeart }] },
};

/** Which work roles each Settings role opens. Access rules stay with the role: these are only the phone screens. */
const FROM_ROLE: Record<string, WorkRole[]> = {
  akwaaba: ['akwaaba'],
  'akwaaba-lead': ['akwaaba'],
  usher: ['akwaaba', 'children', 'events'],
  'outreach-lead': ['outreach'],
  'outreach-member': ['outreach'],
  'homecell-leader': ['leader'],
  hod: ['leader'],
  // The service timer is inside Services, so neither role needs Service time on its own.
  'branch-admin': ['services', 'akwaaba', 'children', 'events'],
  counter: ['counter'],
  'service-manager': ['services'],
  'branch-treasurer': ['counter'],
  minister: ['pastor'],
  deacon: ['pastor'],
  'associate-pastor': ['pastor'],
  'resident-pastor': ['leadership', 'pastor'],
  'head-admin': ['leadership'],
  'general-overseer': ['leadership', 'pastor'],
};
/** Sherfields, Protons and Assimilation teach the classes. */
const TEACHERS = new Set(['u-mensah-e']);

export function workRolesOf(user: DemoUser): WorkRole[] {
  if (user.status !== 'Active') return [];
  const out = new Set<WorkRole>();
  for (const a of user.assignments.filter((x) => isLive(x))) for (const w of FROM_ROLE[a.roleId] ?? []) out.add(w);
  if (TEACHERS.has(user.id)) out.add('teacher');
  return (Object.keys(WORK) as WorkRole[]).filter((w) => out.has(w));
}

const LAST = 'gfc_work_role';
/** Remember the last role on this phone. */
export function lastRole(mine: WorkRole[]): WorkRole | undefined {
  try {
    const v = localStorage.getItem(LAST) as WorkRole | null;
    return v && mine.includes(v) ? v : mine[0];
  } catch {
    return mine[0];
  }
}
export function rememberRole(r: WorkRole) {
  try {
    localStorage.setItem(LAST, r);
  } catch {
    /* private window */
  }
}

const VERIFIED = 'gfc_work_2fa';
/** Two factor once per session: the work view asks again only in a new browser session. SERVER: the session token carries this. */
export function workVerified(): boolean {
  try {
    return sessionStorage.getItem(VERIFIED) === '1';
  } catch {
    return false;
  }
}
export function markWorkVerified() {
  try {
    sessionStorage.setItem(VERIFIED, '1');
  } catch {
    /* private window */
  }
}

/** The preview role that signs in as this staff user, for `/login?work=`. */
export function workPreviewRole(userId: string): UserRoleId {
  return ((Object.keys(LEGACY_USER) as UserRoleId[]).find((r) => LEGACY_USER[r] === userId && r !== 'member') ?? 'leader');
}

/**
 * On a phone, staff with work screens open the work view instead of the desktop pages. "Full system"
 * keeps the desktop pages for the rest of the visit, for that role only.
 */
const FULL = 'gfc_full_system';
export function chooseFullSystem(roleId: string) {
  try {
    sessionStorage.setItem(FULL, roleId);
  } catch {
    /* private window */
  }
}
export function choseFullSystem(roleId: string): boolean {
  try {
    return sessionStorage.getItem(FULL) === roleId;
  } catch {
    return false;
  }
}

/** Where a notice opens in the work view, when the role has a phone screen for it. */
export function workPathFor(path: string, mine: WorkRole[]): string {
  if (path.startsWith('/services/approvals')) {
    if (mine.includes('leadership')) return '/work?role=leadership&tab=approvals';
    if (mine.includes('services')) return '/work?role=services&tab=approvals';
  }
  if (mine.includes('services')) {
    if (path.startsWith('/services/roster')) return '/work?role=services&tab=gaps';
    if (path === '/services') return '/work?role=services&tab=home';
  }
  if (path === '/services' && mine.includes('leadership')) return '/work?role=leadership&tab=services';
  return path;
}
