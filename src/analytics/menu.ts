import { BarChart3, Building2, CalendarCheck, CalendarClock, FileText, HeartHandshake, LayoutGrid, LucideIcon, UserPlus, Users, Wallet, Layers } from 'lucide-react';
import { TabId } from './registry';
import { REPORT_CATEGORIES } from './reportCategories';

export interface AnalyticsPageDef {
  id: string;
  label: string;
  /** Built pages open; the others show "Not available yet". */
  built: boolean;
  /** Reached by a link, not listed in the side menu. */
  hidden?: boolean;
}

export interface AnalyticsTabDef {
  id: TabId;
  label: string;
  icon: LucideIcon;
  intro: string;
  pages: AnalyticsPageDef[];
}

const p = (id: string, label: string, built = false): AnalyticsPageDef => ({ id, label, built });
const DEFINITIONS = p('definitions', 'Definitions', true);

/** Categories as tabs in the hero, pages as the side menu, as in Settings. */
export const ANALYTICS_TABS: AnalyticsTabDef[] = [
  { id: 'summary', label: 'Summary', icon: LayoutGrid, intro: 'What happened, why, who needs attention and what to do next.', pages: [p('overview', 'Overview', true), p('scorecard', 'Scorecard', true), p('news', 'Good news and concerns', true), p('data-quality', 'Data quality', true), DEFINITIONS] },
  { id: 'people', label: 'People', icon: Users, intro: 'Membership, growth, activity status and retention.', pages: [p('overview', 'Overview', true), p('growth', 'Growth', true), p('status', 'Status movement', true), p('retention', 'Retention', true), p('profiles', 'Profiles and duplicates', true), DEFINITIONS] },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck, intro: 'Who came, how often, and which services were recorded.', pages: [p('overview', 'Overview', true), p('services', 'By service', true), p('frequency', 'Frequency', true), p('absentees', 'Absentees', true), DEFINITIONS] },
  { id: 'visitors', label: 'Visitors & pathway', icon: UserPlus, intro: 'First time visitors, follow up and the pathway to membership.', pages: [p('overview', 'Overview', true), p('funnel', 'Pathway funnel', true), p('follow-up', 'Follow up', true), p('stages', 'Time in stage', true), DEFINITIONS] },
  { id: 'groups', label: 'Groups & serving', icon: Layers, intro: 'Groups, Homecell coverage, serving and leadership.', pages: [p('overview', 'Overview', true), p('groups', 'Groups', true), p('serving', 'Serving', true), p('coverage', 'Homecell coverage', true), DEFINITIONS] },
  { id: 'services', label: 'Services & events', icon: CalendarClock, intro: 'Schedules, rosters and event registration.', pages: [p('overview', 'Overview', true), p('schedules', 'Schedules and rosters', true), p('events', 'Events', true), DEFINITIONS] },
  { id: 'finance', label: 'Finance', icon: Wallet, intro: 'Income, expenses and reporting. Totals only unless you hold a grant.', pages: [p('overview', 'Overview', true), p('income', 'Income', true), p('expenses', 'Expenses', true), p('givers', 'Givers', true), p('controls', 'Reports and remittances', true), DEFINITIONS] },
  { id: 'care', label: 'Care', icon: HeartHandshake, intro: 'Prayer and pastoral care, as counts only.', pages: [p('overview', 'Overview', true), DEFINITIONS] },
  { id: 'branches', label: 'Branches', icon: Building2, intro: 'Each branch against its own past. Needs support and ideas to share, never league tables.', pages: [p('overview', 'Comparison', true), p('branch', 'Branch pages', true), DEFINITIONS] },
  {
    id: 'reports',
    label: 'Reports',
    icon: FileText,
    intro: 'Fixed reports and leadership packs to read, submit, present and file.',
    pages: [
      p('all', 'All reports', true),
      p('favourites', 'Favourites', true),
      p('created', 'Created reports', true),
      p('builder', 'Create a report', true),
      p('scheduled', 'Scheduled', true),
      p('submitted', 'Submitted', true),
      p('actions', 'Meeting actions', true),
      p('recent', 'Recent', true),
      ...REPORT_CATEGORIES.map((c) => p(c.id, c.label, true)),
      { id: 'open', label: 'Report', built: true, hidden: true },
      { id: 'meeting', label: 'Meeting mode', built: true, hidden: true },
      { id: 'custom', label: 'Created report', built: true, hidden: true },
    ],
  },
];

export const TAB_MAP = Object.fromEntries(ANALYTICS_TABS.map((t) => [t.id, t])) as Record<TabId, AnalyticsTabDef>;
export const ANALYTICS_ICON = BarChart3;
