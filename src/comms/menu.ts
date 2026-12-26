import { Bell, FileText, History, LucideIcon, Megaphone, MessageCircle, Send } from 'lucide-react';
import { isLive } from '../settings/access';
import { DemoUser } from '../settings/types';
import { Directory } from './directory';
import { reachable } from './audience';
import { canSendUrgent } from './service';

export type CommsTabId = 'chat' | 'announcements' | 'messages' | 'reports' | 'automatic' | 'history';

export interface CommsPageDef {
  id: string;
  label: string;
  built: boolean;
}

export interface CommsTabDef {
  id: CommsTabId;
  label: string;
  icon: LucideIcon;
  intro: string;
  /** Chat has no side menu: the conversation list takes its place. */
  pages: CommsPageDef[];
}

const p = (id: string, label: string, built = false): CommsPageDef => ({ id, label, built });

/** Tabs in the hero, pages as the side menu, as in Settings. */
export const COMMS_TABS: CommsTabDef[] = [
  { id: 'chat', label: 'Chat', icon: MessageCircle, intro: 'Talk with your groups and teams.', pages: [p('all', 'Chats', true), p('moderation', 'Moderation', true), p('preferences', 'My preferences', true)] },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, intro: 'Church and group news. No reply needed.', pages: [p('published', 'Current', true), p('new', 'New announcement', true), p('scheduled', 'Scheduled', true), p('drafts', 'Drafts', true), p('approval', 'Needs approval', true), p('urgent', 'Urgent notice', true)] },
  { id: 'messages', label: 'SMS and email', icon: Send, intro: 'Reach people outside the app. SMS costs money.', pages: [p('new', 'New message', true), p('sent', 'Sent', true), p('scheduled', 'Scheduled', true), p('approval', 'Needs approval', true), p('audiences', 'Audiences', true)] },
  { id: 'reports', label: 'Report delivery', icon: FileText, intro: 'Send reports to the right people, safely.', pages: [p('send', 'Send a report', true), p('schedules', 'Schedules', true), p('log', 'Delivery log', true), p('outside', 'Outside addresses', true)] },
  { id: 'automatic', label: 'Automatic messages', icon: Bell, intro: 'Welcome, reminders and greetings that send themselves.', pages: [p('active', 'Active', true), p('paused', 'Paused', true), p('templates', 'Templates', true)] },
  { id: 'history', label: 'History', icon: History, intro: 'What was sent, to whom, and whether it arrived.', pages: [p('all', 'All messages', true), p('failed', 'Failed', true), p('opt-outs', 'Opt outs', true), p('usage', 'Usage and cost', true)] },
];

const ADMIN = ['general-overseer', 'head-admin', 'resident-pastor', 'branch-admin'];

/** Tabs this person may open. Members see Chat and Announcements only. */
export function commsTabsFor(user: DemoUser, dir: Directory, users: Record<string, DemoUser>, canReports: boolean): CommsTabDef[] {
  const roles = user.assignments.filter((a) => isLive(a)).map((a) => a.roleId);
  const member = roles.every((r) => r === 'member');
  const sends = !member && reachable(user, dir, users).size > 0;
  const open: Record<CommsTabId, boolean> = {
    chat: true,
    announcements: true,
    messages: sends,
    reports: !member && canReports,
    automatic: roles.some((r) => ADMIN.includes(r)),
    history: sends,
  };
  // Members read announcements; only people who can reach others write them. Urgent notices are for approved roles.
  const annPages = (id: string) => (id === 'published' ? true : id === 'urgent' ? canSendUrgent(user) : sends);
  // Moderation is for branch moderators, the safeguarding lead and church leadership.
  const moderates = roles.some((r) => ['branch-admin', 'general-overseer', 'head-admin'].includes(r));
  return COMMS_TABS.filter((t) => open[t.id]).map((t) => (t.id === 'announcements' ? { ...t, pages: t.pages.filter((x) => annPages(x.id)) } : t.id === 'chat' ? { ...t, pages: t.pages.filter((x) => x.id !== 'moderation' || moderates) } : t));
}
