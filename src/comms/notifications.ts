import { getRecords } from '../member/records';
import { isLive } from '../settings/access';
import { DemoUser } from '../settings/types';
import { NEUTRAL_TEXT } from './types';
import { alertsFor } from '../care/safeguarding';
import { readCare } from '../care/store';
import { getMember } from '../member/session';
import { accountOf } from '../member/accounts';
import { showPhone } from '../member/signin';

/**
 * Notification centre (comms spec P1): Needs action, Updates, Mentions. Each item opens the exact
 * record. Private items (prayer, care, giving) show only the neutral line, here and on the lock screen.
 * SERVER: one row per user in notifications, written by the notification service.
 */

export type NoticeTab = 'action' | 'update' | 'mention';
export const NOTICE_TABS: { id: NoticeTab; label: string }[] = [
  { id: 'action', label: 'Needs action' },
  { id: 'update', label: 'Updates' },
  { id: 'mention', label: 'Mentions' },
];

export interface Notice {
  id: string;
  tab: NoticeTab;
  title: string;
  detail?: string;
  /** Minutes ago, for the sample. */
  ago: number;
  path: string;
  private?: boolean;
}

/** Roles that see each sample notice. 'any' is everyone with a church role. */
const SAMPLE: (Notice & { roles: string[] | 'any' })[] = [
  { id: 'nt-approve-sms', tab: 'action', title: 'Watch Night SMS to 620 people needs approval', detail: 'All branches · from Abena Osei', ago: 12, path: '/communication/messages/approval', roles: ['general-overseer', 'head-admin'] },
  { id: 'nt-schedule', tab: 'action', title: 'Service schedule for Sun 27 Dec needs approval', detail: 'Ahodwo (Main) · Multiplied Grace Service', ago: 25, path: '/services/approvals', roles: ['general-overseer', 'resident-pastor'] },
  { id: 'nt-followup', tab: 'action', title: '4 follow up tasks are late', detail: 'Past the 72 hour limit', ago: 60, path: '/visitors', roles: ['resident-pastor', 'outreach-lead', 'akwaaba', 'branch-admin'] },
  { id: 'nt-finance-due', tab: 'action', title: 'Weekly finance report is due today', detail: 'Week ending 27 Dec', ago: 90, path: '/finance', roles: ['branch-treasurer'] },
  { id: 'nt-finance-in', tab: 'update', title: 'Branch 1 weekly finance report submitted', detail: 'Ready to review', ago: 180, path: '/finance', roles: ['church-treasurer', 'hq-finance', 'head-admin'] },
  { id: 'nt-low-credit', tab: 'action', title: 'SMS credit is low', detail: 'Top up before Watch Night', ago: 240, path: '/communication/history/usage', roles: ['head-admin', 'branch-admin'] },
  { id: 'nt-care', tab: 'update', title: NEUTRAL_TEXT, ago: 35, path: '/care', private: true, roles: ['resident-pastor', 'general-overseer'] },
  { id: 'nt-duty', tab: 'action', title: 'Confirm your duty for Sun 27 Dec', detail: 'Media desk · 8:30 AM', ago: 300, path: '/services/my-duties', roles: ['hod', 'member'] },
  { id: 'nt-roster', tab: 'update', title: 'Roster for January is published', ago: 600, path: '/services', roles: ['hod', 'homecell-leader'] },
  { id: 'nt-mention', tab: 'mention', title: 'Efua Mensah mentioned you', detail: 'Ahodwo leaders: “can you cover Sunday follow up?”', ago: 45, path: '/communication/chat', roles: ['resident-pastor', 'branch-admin', 'homecell-leader'] },
  { id: 'nt-announce', tab: 'update', title: 'New announcement: Watch Night 8 PM', detail: 'All branches', ago: 720, path: '/communication/announcements', roles: 'any' },
  { id: 'nt-homecell', tab: 'update', title: 'Homecell meets Thursday 6:30 PM', detail: 'Your homecell', ago: 1440, path: '/communication/chat', roles: ['member', 'homecell-leader'] },
];

export function noticesFor(user: DemoUser): Notice[] {
  const care: Notice[] = alertsFor(user, readCare()).map((a) => ({ id: a.id, tab: 'action', title: NEUTRAL_TEXT, ago: 0, path: a.path, private: true }));
  return [...care, ...officeNotices(user), ...sampleNotices(user)];
}

/** Member app requests for the Church Secretary. Never says which sign in detail was wrong. */
function officeNotices(user: DemoUser): Notice[] {
  if (!user.assignments.some((a) => isLive(a) && a.roleId === 'branch-admin')) return [];
  const m = getMember();
  const ago = (at: string) => Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 60000));
  return [
    ...m.records.officeRequests.map((r, i) => {
      const a = accountOf(r.userId);
      return { id: `nt-signin-${i}-${r.at}`, tab: 'action' as const, title: `${a?.fullName ?? 'A member'} needs help signing in`, detail: a ? `Call ${showPhone(a.phone)}` : undefined, ago: ago(r.at), path: '/people' };
    }),
    ...m.officeQueue.map((q, i) => ({
      id: `nt-office-${i}-${q.at}`,
      tab: 'action' as const,
      title: q.kind === 'visitor' ? `New visitor from the app: ${q.name}` : q.kind === 'problem' ? `Problem reported in the member app by ${q.name}` : 'A member asked to link their record',
      detail: q.kind === 'problem' ? (q.note ?? '').slice(0, 90) : `${showPhone(q.phone)}${q.duplicateOf ? ` · may be ${q.duplicateOf}` : ''}`,
      ago: ago(q.at),
      path: q.kind === 'visitor' ? '/visitors' : '/people',
    })),
    ...(() => {
      const r = getRecords();
      const n = r.changes.filter((c) => c.status === 'Sent').length + r.family.filter((f) => f.status === 'Sent').length + r.office.filter((o) => o.status === 'Sent').length;
      return n ? [{ id: `nt-member-requests-${n}`, tab: 'action' as const, title: `${n} ${n === 1 ? 'request' : 'requests'} from the member app to check`, detail: 'Profile, household and privacy requests', ago: 0, path: '/people' }] : [];
    })(),
  ];
}

function sampleNotices(user: DemoUser): Notice[] {
  const roles = user.assignments.filter((a) => isLive(a)).map((a) => a.roleId);
  if (roles.includes('super-admin') && roles.length === 1) return SAMPLE.filter((n) => n.roles === 'any').map(strip);
  return SAMPLE.filter((n) => n.roles === 'any' || n.roles.some((r) => roles.includes(r))).map(strip);
}

const strip = ({ roles: _roles, ...n }: Notice & { roles: unknown }): Notice => (n.private ? { ...n, title: NEUTRAL_TEXT, detail: undefined } : n);

export function agoLabel(min: number): string {
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.round(min / 60)} hours ago`.replace(/^1 hours/, '1 hour');
  return `${Math.round(min / 1440)} days ago`.replace(/^1 days/, '1 day');
}
