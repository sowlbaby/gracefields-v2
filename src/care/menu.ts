import { BarChart3, BookLock, Briefcase, CalendarDays, FileText, HandCoins, HeartHandshake, LucideIcon, MessageSquareQuote, ShieldAlert, Sun } from 'lucide-react';
import { seesSafeguarding } from './safeguarding';
import { canRequestWelfare } from './welfare';
import { handlesRecords } from './portal';
import { reportsTab } from './reports';
import { CareStore } from './types';
import { isLive } from '../settings/access';
import { DemoUser } from '../settings/types';
import { CareCtx, isBranchPastor, isResidentPastor, isSafeguarding, onPrayerTeam } from './access';

export type CareTabId = 'my-care' | 'prayer' | 'cases' | 'visits' | 'welfare' | 'safeguarding' | 'journal' | 'reports' | 'testimonies' | 'records';

export interface CarePageDef {
  id: string;
  label: string;
  built: boolean;
}

export interface CareTabDef {
  id: CareTabId;
  label: string;
  icon: LucideIcon;
  intro: string;
  pages: CarePageDef[];
}

const p = (id: string, label: string, built = false): CarePageDef => ({ id, label, built });

/** Tabs in the hero, pages as the side menu, as in Settings. */
export const CARE_TABS: CareTabDef[] = [
  { id: 'my-care', label: 'My care', icon: Sun, intro: 'The people who need you, and what comes next.', pages: [p('today', 'Today', true), p('requests', 'My prayer requests', true), p('cases', 'My cases', true), p('visits', 'My visits', true), p('team', 'Team overview', true)] },
  { id: 'prayer', label: 'Prayer', icon: HeartHandshake, intro: 'Every request has an owner, a next step and a date.', pages: [p('all', 'All requests', true), p('unassigned', 'Unassigned', true), p('special', 'Special Tuesday', true), p('list', 'Prayer list', true), p('answered', 'Answered', true), p('testimonies', 'Testimonies', true)] },
  { id: 'cases', label: 'Cases', icon: Briefcase, intro: 'Ongoing care, with notes only for the people on each case.', pages: [p('open', 'Open cases', true), p('new', 'New case', true), p('closed', 'Closed', true)] },
  { id: 'visits', label: 'Visits', icon: CalendarDays, intro: 'Plan, go safely, and log what happened.', pages: [p('calendar', 'Calendar', true), p('hospital', 'Hospital', true), p('home', 'Home', true), p('bereavement', 'Bereavement', true)] },
  { id: 'welfare', label: 'Welfare', icon: HandCoins, intro: 'Help for people in need. Finance sees only the reference and amount.', pages: [p('requests', 'Requests', true), p('new', 'New request', true), p('approvals', 'Approvals', true), p('paid', 'Paid', true)] },
  { id: 'safeguarding', label: 'Safeguarding', icon: ShieldAlert, intro: 'Concerns about someone’s safety. Kept apart and restricted.', pages: [p('concerns', 'Concerns', true)] },
  { id: 'journal', label: 'My journal', icon: BookLock, intro: 'Your private notes and reminders, in place of the booklet.', pages: [p('entries', 'Entries', true), p('pray-today', 'Pray today', true)] },
  { id: 'reports', label: 'Reports', icon: BarChart3, intro: 'Counts only. No names, quotes or notes.', pages: [p('overview', 'Overview', true)] },
  { id: 'testimonies', label: 'Testimonies', icon: MessageSquareQuote, intro: 'Answered prayers people agreed to share, approved by a pastor.', pages: [p('approved', 'Approved to share', true)] },
  { id: 'records', label: 'Record requests', icon: FileText, intro: 'Members asking to see their record. You pass each one to the pastor to review.', pages: [p('requests', 'Requests', true)] },
];

const has = (user: DemoUser, ids: string[]) => user.assignments.some((a) => isLive(a) && ids.includes(a.roleId));

/**
 * Tabs this person may open. Most ministers and deacons see only My care.
 * Super Admin, Head of Administration, Church Secretary, Treasurers and group leaders see no content tabs.
 */
export function careTabsFor(user: DemoUser, ctx: CareCtx, store?: CareStore): CareTabDef[] {
  const pastor = isBranchPastor(user);
  const rp = isResidentPastor(user);
  const overseer = has(user, ['general-overseer']);
  const carer = pastor || overseer || has(user, ['minister', 'deacon']) || onPrayerTeam(user, ctx);
  const open: Record<CareTabId, boolean> = {
    'my-care': carer,
    prayer: pastor || onPrayerTeam(user, ctx),
    cases: pastor,
    visits: pastor,
    // Carers ask for help; the Resident Pastor and General Overseer approve it. Treasurers never come here.
    welfare: rp || overseer || canRequestWelfare(user),
    // The lead and deputy, and anyone a reporter chose because the lead was named.
    safeguarding: store ? seesSafeguarding(user, store, ctx) : isSafeguarding(user, ctx),
    journal: pastor || overseer || has(user, ['minister']),
    reports: reportsTab(user, ctx),
    // Media uses approved testimonies; pastors find them under Prayer.
    testimonies: ctx.config.mediaIds.includes(user.id) && !pastor,
    records: handlesRecords(user),
  };
  // Approvals are only for approvers: everyone else gets Page not found there.
  const approver = rp || overseer;
  return CARE_TABS.filter((t) => open[t.id]).map((t) =>
    t.id === 'welfare' && !approver ? { ...t, pages: t.pages.filter((p) => p.id !== 'approvals') } : t.id === 'my-care' && !rp ? { ...t, pages: t.pages.filter((p) => p.id !== 'team') } : t,
  );
}
