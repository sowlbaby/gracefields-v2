import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Cake,
  CalendarDays,
  CalendarPlus,
  Clock,
  CornerDownLeft,
  FileSpreadsheet,
  FolderLock,
  HeartHandshake,
  LucideIcon,
  MessageSquare,
  Package,
  PhoneMissed,
  Search,
  Send,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { canRoleSeeAdmin } from '../../admin/access';
import { useAuthRole } from '../../context/AuthRoleContext';
import { DashboardZoneId } from './CustomiseDrawer';
import { IslandSectionItem } from './DynamicIsland';

export type CommandGroupId = 'Recent' | 'Sections' | 'Features' | 'Quick actions';

export interface CommandItem {
  id: string;
  group: Exclude<CommandGroupId, 'Recent'>;
  label: string;
  subtitle: string;
  keywords?: string;
  icon: LucideIcon;
  sectionId?: DashboardZoneId;
  cardId?: string;
  routePath?: string;
}

const RECENT_STORAGE_KEY = 'gf_cmd_recent_v1';

export const COMMAND_FEATURES: CommandItem[] = [
  {
    id: 'feat-birthdays',
    group: 'Features',
    label: 'Birthdays',
    subtitle: 'Celebrations & SMS wishes',
    keywords: 'anniversaries celebrations wish cake',
    icon: Cake,
    sectionId: 'this-week',
    cardId: 'card-celebrations',
    routePath: '/communication',
  },
  {
    id: 'feat-upcoming-events',
    group: 'Features',
    label: 'Upcoming events',
    subtitle: 'Events, services & classes',
    keywords: 'calendar schedule services classes',
    icon: CalendarDays,
    sectionId: 'this-week',
    cardId: 'card-upcoming-events',
    routePath: '/services',
  },
  {
    id: 'feat-overdue-followups',
    group: 'Features',
    label: 'Overdue follow ups',
    subtitle: 'Needs attention queue',
    keywords: 'visitors calls pending approvals',
    icon: PhoneMissed,
    sectionId: 'overview',
    cardId: 'card-needs-attention',
    routePath: '/visitors',
  },
  {
    id: 'feat-attendance-trend',
    group: 'Features',
    label: 'Attendance trend',
    subtitle: 'Worship & small groups chart',
    keywords: 'chart graph sunday men women youth',
    icon: Activity,
    sectionId: 'overview',
    cardId: 'card-attendance',
    routePath: '/attendance',
  },
  {
    id: 'feat-giving-breakdown',
    group: 'Features',
    label: 'Giving breakdown',
    subtitle: 'Tithes, offerings & missions',
    keywords: 'finance income chart donations',
    icon: Wallet,
    sectionId: 'finance',
    cardId: 'card-giving-breakdown',
    routePath: '/finance',
  },
  {
    id: 'feat-branch-reports',
    group: 'Features',
    label: 'Branch reports',
    subtitle: 'Weekly Tuesday submission status',
    keywords: 'overdue late submitted branches',
    icon: FileSpreadsheet,
    sectionId: 'finance',
    cardId: 'card-branch-reports',
    routePath: '/finance',
  },
  {
    id: 'feat-prayer-requests',
    group: 'Features',
    label: 'Prayer requests',
    subtitle: 'Prayer requests and pastoral care',
    keywords: 'intercession care private',
    icon: HeartHandshake,
    sectionId: 'care',
    cardId: 'card-prayer-requests',
    routePath: '/care',
  },
  {
    id: 'feat-sms-credit',
    group: 'Features',
    label: 'SMS credit',
    subtitle: 'Mnotify balance & scheduled sends',
    keywords: 'messages texts low mnotify',
    icon: MessageSquare,
    sectionId: 'care',
    cardId: 'card-sms-credit',
    routePath: '/communication',
  },
  {
    id: 'feat-absentees',
    group: 'Features',
    label: 'Absentees',
    subtitle: 'Consecutive missed Sundays',
    keywords: 'missing follow up retention',
    icon: UserCheck,
    sectionId: 'people',
    cardId: 'card-absentees',
    routePath: '/people',
  },
];

const ADMIN_COMMANDS: CommandItem[] = [
  {
    id: 'feat-admin-vault',
    group: 'Features',
    label: 'Document Vault',
    subtitle: 'Files, approvals, retention & paper index',
    keywords: 'vault documents files pdf minutes policies',
    icon: FolderLock,
    sectionId: 'administration',
    cardId: 'card-administration',
    routePath: '/admin/documents',
  },
  {
    id: 'feat-admin-assets',
    group: 'Features',
    label: 'Assets & borrowing',
    subtitle: 'Register, loans, faults & stock count',
    keywords: 'equipment borrow assets inventory supplies',
    icon: Package,
    routePath: '/admin/assets',
  },
  {
    id: 'qa-admin-book',
    group: 'Quick actions',
    label: 'Book room or equipment',
    subtitle: 'Calendar with clash checks',
    keywords: 'room hall vehicle booking schedule',
    icon: CalendarPlus,
    routePath: '/admin/bookings',
  },
];

export const COMMAND_QUICK_ACTIONS: CommandItem[] = [
  {
    id: 'qa-visitor',
    group: 'Quick actions',
    label: 'Register visitor',
    subtitle: 'Open visitors & follow-up hub',
    keywords: 'akwaaba guest new',
    icon: UserPlus,
    routePath: '/visitors',
  },
  {
    id: 'qa-attendance',
    group: 'Quick actions',
    label: 'Record attendance',
    subtitle: 'Log Sunday or midweek count',
    keywords: 'check in roll call',
    icon: Activity,
    routePath: '/attendance',
  },
  {
    id: 'qa-member',
    group: 'Quick actions',
    label: 'Add member',
    subtitle: 'Open people directory',
    keywords: 'directory profile person',
    icon: Users,
    routePath: '/people',
  },
  {
    id: 'qa-income',
    group: 'Quick actions',
    label: 'Record income',
    subtitle: 'Tithes, offerings & thanksgiving',
    keywords: 'finance giving money ghs',
    icon: Wallet,
    routePath: '/finance',
  },
  {
    id: 'qa-event',
    group: 'Quick actions',
    label: 'New event',
    subtitle: 'Schedule service or programme',
    keywords: 'calendar plan service',
    icon: CalendarPlus,
    routePath: '/services',
  },
  {
    id: 'qa-sms',
    group: 'Quick actions',
    label: 'Send SMS',
    subtitle: 'Compose message via Mnotify',
    keywords: 'message broadcast text',
    icon: Send,
    routePath: '/communication',
  },
];

interface CommandPaletteProps {
  open: boolean;
  sections: IslandSectionItem[];
  onClose: () => void;
  onJumpSection: (id: DashboardZoneId) => void;
  onJumpCard: (sectionId: DashboardZoneId, cardId: string, fallbackPath?: string) => void;
  onNavigate: (path: string) => void;
}

function loadRecentIds(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]).slice(0, 4) : [];
  } catch {
    return [];
  }
}

export function CommandPalette({
  open,
  sections,
  onClose,
  onJumpSection,
  onJumpCard,
  onNavigate,
}: CommandPaletteProps) {
  const { roleId } = useAuthRole();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentIds());
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const allItems = useMemo<CommandItem[]>(() => {
    const sectionItems: CommandItem[] = sections.map((sec) => ({
      id: `sec-${sec.id}`,
      group: 'Sections',
      label: `${sec.number} ${sec.label}`,
      subtitle: sec.hasAlert && sec.alertLabel ? sec.alertLabel : sec.keyStat,
      keywords: `section ${sec.label} ${sec.number}`,
      icon: sec.icon,
      sectionId: sec.id,
    }));
    const roleAdmin = canRoleSeeAdmin(roleId) ? ADMIN_COMMANDS : [];
    return [...sectionItems, ...COMMAND_FEATURES, ...COMMAND_QUICK_ACTIONS, ...roleAdmin];
  }, [sections, roleId]);

  const groupedResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (item: CommandItem) =>
      !q ||
      item.label.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      (item.keywords?.toLowerCase().includes(q) ?? false);

    const groups: { name: CommandGroupId; items: CommandItem[] }[] = [];

    if (!q && recentIds.length > 0) {
      const recentItems = recentIds
        .map((id) => allItems.find((it) => it.id === id))
        .filter((it): it is CommandItem => Boolean(it));
      if (recentItems.length > 0) {
        groups.push({ name: 'Recent', items: recentItems });
      }
    }

    (['Sections', 'Features', 'Quick actions'] as const).forEach((groupName) => {
      const items = allItems.filter((it) => it.group === groupName && matches(it));
      if (items.length > 0) {
        groups.push({ name: groupName, items });
      }
    });

    return groups;
  }, [allItems, query, recentIds]);

  const flatItems = useMemo(
    () => groupedResults.flatMap((g) => g.items),
    [groupedResults],
  );

  // Reset search & focus input when opened
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    setRecentIds(loadRecentIds());
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  // Clamp activeIndex on filter changes
  useEffect(() => {
    if (activeIndex >= flatItems.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, flatItems.length]);

  const executeItem = (item: CommandItem) => {
    const nextRecent = [item.id, ...recentIds.filter((id) => id !== item.id)].slice(0, 4);
    setRecentIds(nextRecent);
    try {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(nextRecent));
    } catch {
      // ignore storage errors
    }

    onClose();

    if (item.cardId && item.sectionId) {
      onJumpCard(item.sectionId, item.cardId, item.routePath);
    } else if (item.sectionId) {
      onJumpSection(item.sectionId);
    } else if (item.routePath) {
      onNavigate(item.routePath);
    }
  };

  // Keyboard navigation inside modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (flatItems.length ? (i + 1) % flatItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          flatItems.length ? (i - 1 + flatItems.length) % flatItems.length : 0,
        );
      } else if (e.key === 'Enter' && flatItems[activeIndex]) {
        e.preventDefault();
        executeItem(flatItems[activeIndex]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Auto-scroll active item into view
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector(`[data-cmd-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      {/* Backdrop */}
      <div
        className="gf-modal-backdrop fixed inset-0 bg-[#1B2A4E]/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Centered modal on desktop, bottom sheet on mobile */}
      <div className="gf-modal-panel relative z-10 flex max-h-[84vh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-[28px] border border-[#C3CCD9] bg-white shadow-[0_28px_72px_rgba(14,23,46,0.35)] sm:max-h-[560px] sm:rounded-[24px]">
        {/* Mobile grab bar */}
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#D6DCE8] sm:hidden" />

        {/* Search input header */}
        <div className="flex items-center gap-3 border-b border-[#D6DCE8] px-4 py-3.5 sm:px-5">
          <Search className="h-5 w-5 shrink-0 text-[#2B4373]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search or jump to anything"
            className="flex-1 bg-transparent text-[15px] font-medium text-[#1B2A4E] placeholder:text-[#8A919A] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[11px] font-semibold text-[#5C636B] hover:bg-[#E8ECF5]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C9D2E0] bg-[#F7F8FB] text-[#1B2A4E] hover:bg-[#E8ECF5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Grouped results */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2.5 sm:p-3 gf-scroll">
          {groupedResults.length === 0 ? (
            <p className="py-12 text-center text-[13.5px] font-semibold text-[#8A919A]">
              No matching sections, features, or actions
            </p>
          ) : (
            groupedResults.map((group) => (
              <div key={group.name} className="mb-3 last:mb-0">
                <div className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#8A919A]">
                  {group.name === 'Recent' && <Clock className="h-3 w-3" />}
                  {group.name}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    runningIndex += 1;
                    const itemIdx = runningIndex;
                    const active = itemIdx === activeIndex;
                    const Icon = item.icon;
                    return (
                      <li key={`${group.name}-${item.id}`}>
                        <button
                          type="button"
                          data-cmd-idx={itemIdx}
                          onMouseEnter={() => setActiveIndex(itemIdx)}
                          onClick={() => executeItem(item)}
                          className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors ${
                            active
                              ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                              : 'text-[#363F48] hover:bg-[#F7F8FB]'
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                              active
                                ? 'bg-[#1B2A4E] text-[#A6CE39]'
                                : 'border border-[#C9D2E0] bg-[#F7F8FB] text-[#2B4373]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-semibold text-[#1B2A4E]">
                              {item.label}
                            </p>
                            <p className="truncate text-[11.5px] font-medium text-[#8A919A]">
                              {item.subtitle}
                            </p>
                          </div>

                          {active && (
                            <span className="hidden items-center gap-1 rounded-md border border-[#A6CE39] bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#1B2A4E] sm:inline-flex">
                              <CornerDownLeft className="h-3 w-3" />
                              Jump
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="hidden items-center justify-between border-t border-[#D6DCE8] bg-[#F7F8FB] px-5 py-2.5 text-[11px] font-semibold text-[#5C636B] sm:flex">
          <span>↑ ↓ navigate · Enter open · Esc close</span>
          <span className="rounded-md border border-[#C9D2E0] bg-white px-1.5 py-0.5 font-bold text-[#1B2A4E]">
            Ctrl / Cmd + K
          </span>
        </div>
      </div>
    </div>
  );
}
