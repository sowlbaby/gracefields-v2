import { lazy, ReactNode, Suspense, TouchEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  FolderLock,
  HeartHandshake,
  Layers,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ApprovalItem,
  AttendanceSegment,
  BRANCH_PERFORMANCE,
  DATE_RANGE_OPTIONS,
  DateRangeId,
  INITIAL_APPROVALS,
  getAttendanceTrend,
} from '../data/leadershipData';
import { useAuthRole } from '../context/AuthRoleContext';
import { UserRoleId } from '../types';
import { AdminDataQualityCard } from '../components/dashboard/AdminDataQualityCard';
import { AdministrationZone, useAdminSummary } from '../components/dashboard/AdministrationZone';
import {
  CustomiseDrawer,
  DEFAULT_ZONE_LAYOUT,
  DashboardZoneId,
  ZoneLayoutItem,
} from '../components/dashboard/CustomiseDrawer';
import { CommandPalette } from '../components/dashboard/CommandPalette';
import {
  DynamicIsland,
  IslandSectionItem,
} from '../components/dashboard/DynamicIsland';
import { TodayZone } from '../components/dashboard/TodayZone';
import { RevealZone, SectionTitle } from '../components/dashboard/ZonePrimitives';
import { BRANCHES } from '../data/mockData';
import { NEEDS_ATTENTION_ITEMS } from '../data/leadershipData';
import { careCtx, useCare } from '../care/store';
import { useSettings } from '../context/SettingsContext';
import { myCareCounts } from '../care/counts';
import { FormField, Modal, inputBaseClasses } from '../components/ui';

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Sections below the first screen download when they are first shown, so the dashboard's first screen
// waits for neither their code nor the libraries they use (Recharts for the charts, Leaflet for the map).
const BranchesZone = lazy(() => import('../components/dashboard/BranchesZone').then((m) => ({ default: m.BranchesZone })));
const OverviewZone = lazy(() => import('../components/dashboard/OverviewZone').then((m) => ({ default: m.OverviewZone })));
const PeopleZone = lazy(() => import('../components/dashboard/PeopleZone').then((m) => ({ default: m.PeopleZone })));
const FinanceZone = lazy(() => import('../components/dashboard/FinanceZone').then((m) => ({ default: m.FinanceZone })));
const ThisWeekZone = lazy(() => import('../components/dashboard/ThisWeekZone').then((m) => ({ default: m.ThisWeekZone })));
const GrowthZone = lazy(() => import('../components/dashboard/GrowthZone').then((m) => ({ default: m.GrowthZone })));
const MinistryZone = lazy(() => import('../components/dashboard/MinistryZone').then((m) => ({ default: m.MinistryZone })));
const CareZone = lazy(() => import('../components/dashboard/CareZone').then((m) => ({ default: m.CareZone })));

/** Holds a section's place while it builds or downloads. */
const ZonePlaceholder = () => <div className="gf-dash-card h-[280px] bg-white/60" aria-hidden="true" />;

const ROLE_ALLOWED_ZONES: Record<UserRoleId, DashboardZoneId[]> = {
  leadership: [
    'today',
    'overview',
    'this-week',
    'growth',
    'people',
    'ministry',
    'finance',
    'care',
    'administration',
    'branches',
  ],
  pastor: ['today', 'this-week', 'growth', 'people', 'care', 'administration'],
  'head-admin': ['today', 'this-week', 'people', 'administration', 'branches'],
  'gem-accountant': ['finance'],
  hod: ['today'],
  minister: ['today'],
  'service-manager': ['today'],
  'church-treasurer': ['today', 'finance', 'branches'],
  'hq-finance': ['today', 'finance'],
  treasurer: ['today', 'finance', 'branches'],
  counter: ['today'],
  leader: ['today', 'this-week', 'people', 'ministry'],
  assimilation: ['today', 'this-week', 'growth'],
  admin: ['today', 'overview', 'this-week', 'administration'],
  member: ['today', 'this-week'],
};

const SECTION_HEADINGS: Record<
  DashboardZoneId,
  { title: string; seeAllPath?: string }
> = {
  today: { title: 'Today' },
  overview: { title: 'Overview', seeAllPath: '/attendance' },
  'this-week': { title: 'This week', seeAllPath: '/services' },
  growth: { title: 'Growth', seeAllPath: '/assimilation' },
  people: { title: 'People', seeAllPath: '/people' },
  ministry: { title: 'Ministry', seeAllPath: '/groups' },
  finance: { title: 'Finance', seeAllPath: '/finance' },
  care: { title: 'Care & communication', seeAllPath: '/care' },
  administration: { title: 'Administration', seeAllPath: '/admin' },
  branches: { title: 'Branches', seeAllPath: '/settings' },
};

function loadLayoutForRole(roleId: UserRoleId): ZoneLayoutItem[] {
  try {
    const raw = window.localStorage.getItem(`gf_dashboard_layout_${roleId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as ZoneLayoutItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const known = new Map(parsed.map((i) => [i.id, i]));
        return DEFAULT_ZONE_LAYOUT.map((def) => known.get(def.id) ?? def).sort(
          (a, b) => {
            const ia = parsed.findIndex((p) => p.id === a.id);
            const ib = parsed.findIndex((p) => p.id === b.id);
            return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
          },
        );
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_ZONE_LAYOUT;
}

export function LeadershipDashboardPage() {
  const navigate = useNavigate();
  const { user: settingsUser } = useSettings();
  const { roleId, role, selectedBranchId, setSelectedBranchId, searchQuery } =
    useAuthRole();

  const [periodId, setPeriodId] = useState<DateRangeId>('12w');
  const [segment, setSegment] = useState<AttendanceSegment>('all');
  const [approvals, setApprovals] = useState<ApprovalItem[]>(INITIAL_APPROVALS);
  const [activeApproval, setActiveApproval] = useState<ApprovalItem | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(() => formatClockTime(new Date()));
  const [toast, setToast] = useState<string | null>(null);
  const [customiseOpen, setCustomiseOpen] = useState(false);
  const [layout, setLayout] = useState<ZoneLayoutItem[]>(() =>
    loadLayoutForRole(roleId),
  );
  const [activeSectionId, setActiveSectionId] =
    useState<DashboardZoneId>('today');
  const [glowSectionId, setGlowSectionId] = useState<DashboardZoneId | null>(
    null,
  );
  const [commandOpen, setCommandOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [showMagicButton, setShowMagicButton] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('gf_dashboard_show_magic') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleMagicButton = () => {
    setShowMagicButton((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('gf_dashboard_show_magic', String(next));
      } catch {
        // ignore storage errors
      }
      setToast(next ? 'Magic button enabled' : 'Magic button hidden');
      return next;
    });
  };

  // Global Ctrl/Cmd + K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync layout when switching preview role
  useEffect(() => {
    setLayout(loadLayoutForRole(roleId));
  }, [roleId]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleLayoutChange = (next: ZoneLayoutItem[]) => {
    setLayout(next);
    try {
      window.localStorage.setItem(
        `gf_dashboard_layout_${roleId}`,
        JSON.stringify(next),
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleResetLayout = () => {
    handleLayoutChange(DEFAULT_ZONE_LAYOUT);
    setShowMagicButton(false);
    try {
      window.localStorage.setItem('gf_dashboard_show_magic', 'false');
    } catch {
      // ignore storage errors
    }
    setToast('Dashboard layout reset');
  };

  const activeRange =
    DATE_RANGE_OPTIONS.find((r) => r.id === periodId) ?? DATE_RANGE_OPTIONS[2];

  const scopedBranches = useMemo(() => {
    if (selectedBranchId === 'all') return BRANCH_PERFORMANCE;
    return BRANCH_PERFORMANCE.filter((b) => b.id === selectedBranchId);
  }, [selectedBranchId]);

  const metrics = useMemo(() => {
    const members = scopedBranches.reduce((sum, b) => sum + b.members, 0);
    const attendance = scopedBranches.reduce((sum, b) => sum + b.avgSunday, 0);
    const visitors = scopedBranches.reduce(
      (sum, b) => sum + b.firstTimeVisitors,
      0,
    );
    const baseIncome = scopedBranches.reduce(
      (sum, b) => sum + b.monthlyIncomeGhs,
      0,
    );
    const baseExpenses = scopedBranches.reduce(
      (sum, b) => sum + b.monthlyExpensesGhs,
      0,
    );
    const submittedReports = scopedBranches.filter(
      (b) => b.reportStatus === 'Submitted',
    ).length;
    const totalBranches = scopedBranches.length;
    const incomeScale =
      periodId === 'week'
        ? 0.25
        : periodId === 'ytd'
          ? 11.4
          : periodId === 'quarter'
            ? 2.95
            : 1;
    const visitorsScale =
      periodId === 'week'
        ? 0.26
        : periodId === 'ytd'
          ? 3.8
          : periodId === 'quarter'
            ? 1.08
            : 1;

    return {
      members,
      attendance,
      visitors: Math.round(visitors * visitorsScale),
      income: Math.round(baseIncome * incomeScale),
      expenses: Math.round(baseExpenses * incomeScale),
      submittedReports,
      totalBranches,
    };
  }, [periodId, scopedBranches]);

  const periodLabel =
    periodId === 'week'
      ? 'This week'
      : periodId === '30d'
        ? '30-day trend'
        : periodId === 'quarter'
          ? 'Quarter trend'
          : periodId === 'ytd'
            ? 'Year trend'
            : '12-week trend';

  const activeBranchName =
    BRANCHES.find((b) => b.id === selectedBranchId)?.name ?? 'All 9 locations';

  const handleBranchScopeSelect = (branchId: string) => {
    setSelectedBranchId(branchId);
    const nextName =
      BRANCHES.find((b) => b.id === branchId)?.name ?? 'All 9 locations';
    setToast(
      branchId === 'all' ? 'Showing all 9 locations' : `Scoped to ${nextName}`,
    );
  };

  const attendanceTrend = useMemo(
    () => getAttendanceTrend(selectedBranchId, activeRange, segment),
    [activeRange, segment, selectedBranchId],
  );

  const triggerRefresh = () => {
    setLoading(true);
    window.setTimeout(() => {
      setLastUpdated(formatClockTime(new Date()));
      setLoading(false);
    }, 450);
  };

  const handleDecision = (id: string, nextStatus: 'approved' | 'returned') => {
    setApprovals((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: nextStatus } : item,
      ),
    );
    setActiveApproval(null);
    setReviewNote('');
    setToast(
      nextStatus === 'approved' ? 'Approval recorded' : 'Returned for changes',
    );
  };

  const allowedSet = useMemo(
    () => new Set(ROLE_ALLOWED_ZONES[roleId] ?? ROLE_ALLOWED_ZONES.leadership),
    [roleId],
  );

  const roleFilteredLayout = useMemo(
    () => layout.filter((item) => allowedSet.has(item.id)),
    [allowedSet, layout],
  );

  const visibleLayout = useMemo(
    () => roleFilteredLayout.filter((item) => item.visible),
    [roleFilteredLayout],
  );

  const lateReportsCount = useMemo(
    () => BRANCH_PERFORMANCE.filter((b) => b.reportStatus === 'Overdue').length,
    [],
  );

  const pendingReportsCount = useMemo(
    () => BRANCH_PERFORMANCE.filter((b) => b.reportStatus === 'Pending').length,
    [],
  );

  const openAttentionCount = useMemo(
    () =>
      NEEDS_ATTENTION_ITEMS.slice(0, 5).filter((item) => {
        if (!item.approvalId) return true;
        const match = approvals.find((a) => a.id === item.approvalId);
        return !match || match.status === 'pending';
      }).length,
    [approvals],
  );

  // Dashboard care figures are personal: only what this person cares for.
  const { store: careStore } = useCare();
  const openCareCases = useMemo(() => {
    const c = myCareCounts(settingsUser, careStore, careCtx());
    return c.requests + c.cases;
  }, [settingsUser, careStore]);
  const adminSummary = useAdminSummary(selectedBranchId);

  const islandItems = useMemo<IslandSectionItem[]>(() => {
    const iconMap: Record<DashboardZoneId, typeof Sparkles> = {
      today: Sparkles,
      overview: Activity,
      'this-week': CalendarDays,
      growth: TrendingUp,
      people: Users,
      ministry: Layers,
      finance: Wallet,
      care: HeartHandshake,
      administration: FolderLock,
      branches: Building2,
    };
    const shortLabels: Record<DashboardZoneId, string> = {
      today: 'Today',
      overview: 'Overview',
      'this-week': 'This week',
      growth: 'Growth',
      people: 'People',
      ministry: 'Ministry',
      finance: 'Finance',
      care: 'Care',
      administration: 'Admin',
      branches: 'Branches',
    };

    return visibleLayout.map((item, idx) => {
      const number = String(idx + 1).padStart(2, '0');
      let keyStat = '';
      let hasAlert = false;
      let alertLabel: string | undefined;

      switch (item.id) {
        case 'today':
          keyStat =
            selectedBranchId === 'all' ? '9 locations' : activeBranchName;
          break;
        case 'overview':
          keyStat = `${openAttentionCount} open`;
          hasAlert = openAttentionCount > 0;
          alertLabel = `${openAttentionCount} open`;
          break;
        case 'this-week':
          keyStat = '12 events';
          break;
        case 'growth':
          keyStat = '81% follow up';
          hasAlert = true;
          alertLabel = '14 stalled';
          break;
        case 'people':
          keyStat = `${metrics.members.toLocaleString()} total`;
          break;
        case 'ministry':
          keyStat = '5 teams';
          hasAlert = true;
          alertLabel = '3 missing';
          break;
        case 'finance':
          keyStat = `${metrics.submittedReports}/${metrics.totalBranches} reports`;
          break;
        case 'care':
          keyStat = `${openCareCases} open`;
          hasAlert = true;
          alertLabel = 'Low SMS';
          break;
        case 'administration':
          keyStat = `${adminSummary.needsApproval} approvals`;
          hasAlert = adminSummary.overdueItems > 0;
          alertLabel = adminSummary.overdueItems > 0 ? `${adminSummary.overdueItems} overdue` : undefined;
          break;
        case 'branches': {
          const missing = lateReportsCount + pendingReportsCount;
          keyStat = `${BRANCH_PERFORMANCE.length} loc`;
          hasAlert = missing > 0;
          alertLabel =
            lateReportsCount > 0 ? `${lateReportsCount} late` : `${missing} due`;
          break;
        }
      }

      return {
        id: item.id,
        number,
        label: shortLabels[item.id],
        icon: iconMap[item.id],
        keyStat,
        hasAlert,
        alertLabel,
      };
    });
  }, [
    activeBranchName,
    lateReportsCount,
    metrics.members,
    metrics.submittedReports,
    metrics.totalBranches,
    openAttentionCount,
    openCareCases,
    adminSummary.needsApproval,
    adminSummary.overdueItems,
    pendingReportsCount,
    selectedBranchId,
    visibleLayout,
  ]);

  // Scroll spy: update active section based on scroll position (disabled during Focus mode)
  useEffect(() => {
    if (focusMode) return;
    const computeActive = () => {
      const marker = window.innerHeight * 0.34;
      let current = visibleLayout[0]?.id ?? 'today';
      for (const item of visibleLayout) {
        const el = document.getElementById(`section-${item.id}`);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= marker) {
          current = item.id;
        }
      }
      setActiveSectionId(current);
    };

    computeActive();
    window.addEventListener('scroll', computeActive, { passive: true });
    window.addEventListener('resize', computeActive);
    return () => {
      window.removeEventListener('scroll', computeActive);
      window.removeEventListener('resize', computeActive);
    };
  }, [focusMode, visibleLayout]);

  const handleJumpToSection = useCallback(
    (id: DashboardZoneId) => {
      setActiveSectionId(id);
      if (focusMode) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(`section-${id}`);
      if (!el) return;
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 88);
      window.scrollTo({ top, behavior: 'smooth' });
      setGlowSectionId(id);
      window.setTimeout(() => {
        setGlowSectionId((curr) => (curr === id ? null : curr));
      }, 1050);
    },
    [focusMode],
  );

  const handleEnterFocusMode = useCallback(() => {
    setFocusMode(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleExitFocusMode = useCallback(() => {
    const returnId = activeSectionId;
    setFocusMode(false);
    window.setTimeout(() => {
      const el = document.getElementById(`section-${returnId}`);
      if (el) {
        const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 88);
        window.scrollTo({ top, behavior: 'smooth' });
        setGlowSectionId(returnId);
        window.setTimeout(() => {
          setGlowSectionId((curr) => (curr === returnId ? null : curr));
        }, 1050);
      }
    }, 60);
  }, [activeSectionId]);

  const handleFocusTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.overflow-x-auto')) {
      swipeStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    if (touch) {
      swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleFocusTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 58 || Math.abs(dx) < Math.abs(dy) * 1.35) return;

    const currentIdx = Math.max(
      0,
      visibleLayout.findIndex((it) => it.id === activeSectionId),
    );
    if (dx < 0 && currentIdx < visibleLayout.length - 1) {
      handleJumpToSection(visibleLayout[currentIdx + 1].id);
    } else if (dx > 0 && currentIdx > 0) {
      handleJumpToSection(visibleLayout[currentIdx - 1].id);
    }
  };

  const handleJumpToCard = useCallback(
    (sectionId: DashboardZoneId, cardId: string, fallbackPath?: string) => {
      const scrollAndGlow = () => {
        const cardEl = document.getElementById(cardId);
        if (cardEl) {
          const rect = cardEl.getBoundingClientRect();
          const targetTop = Math.max(
            0,
            rect.top + window.scrollY - Math.max(96, (window.innerHeight - rect.height) / 2),
          );
          window.scrollTo({ top: targetTop, behavior: 'smooth' });
          setActiveSectionId(sectionId);
          cardEl.classList.remove('gf-section-glow');
          void cardEl.offsetWidth;
          cardEl.classList.add('gf-section-glow');
          window.setTimeout(() => {
            cardEl.classList.remove('gf-section-glow');
          }, 1150);
          return true;
        }
        return false;
      };

      if (focusMode) {
        setActiveSectionId(sectionId);
        window.setTimeout(() => {
          if (!scrollAndGlow() && fallbackPath) navigate(fallbackPath);
        }, 60);
        return;
      }

      if (scrollAndGlow()) return;

      const secEl = document.getElementById(`section-${sectionId}`);
      if (secEl) {
        handleJumpToSection(sectionId);
        // The section builds once it is jumped to; then the card can be found and lit.
        window.setTimeout(scrollAndGlow, 400);
      } else if (fallbackPath) {
        navigate(fallbackPath);
      }
    },
    [focusMode, handleJumpToSection, navigate],
  );

  const renderZone = (id: DashboardZoneId): ReactNode => {
    switch (id) {
      case 'today':
        return (
          <TodayZone
            roleId={roleId}
            selectedBranchId={selectedBranchId}
            onBranchChange={handleBranchScopeSelect}
            periodId={periodId}
            onPeriodChange={setPeriodId}
            metrics={metrics}
            loading={loading}
            lastUpdated={lastUpdated}
            onRefresh={triggerRefresh}
            onNavigate={navigate}
          />
        );
      case 'overview':
        return (
          <OverviewZone
            attendanceTrend={attendanceTrend}
            periodLabel={periodLabel}
            segment={segment}
            onSegmentChange={setSegment}
            approvals={approvals}
            loading={loading}
            onReviewApproval={(approval) => {
              setActiveApproval(approval);
              setReviewNote('');
            }}
            onActionToast={setToast}
            onNavigate={navigate}
          />
        );
      case 'this-week':
        return (
          <ThisWeekZone
            selectedBranchId={selectedBranchId}
            loading={loading}
            onActionToast={setToast}
            onNavigate={navigate}
          />
        );
      case 'growth':
        return (
          <GrowthZone
            selectedBranchId={selectedBranchId}
            periodId={periodId}
            loading={loading}
            onNavigate={navigate}
          />
        );
      case 'people':
        return (
          <PeopleZone
            selectedBranchId={selectedBranchId}
            loading={loading}
            onActionToast={setToast}
            onNavigate={navigate}
          />
        );
      case 'ministry':
        return (
          <MinistryZone
            selectedBranchId={selectedBranchId}
            loading={loading}
            onNavigate={navigate}
          />
        );
      case 'finance':
        return (
          <FinanceZone
            selectedBranchId={selectedBranchId}
            activeRange={activeRange}
            loading={loading}
            onBranchSelect={handleBranchScopeSelect}
            onNavigate={navigate}
          />
        );
      case 'care':
        return (
          <CareZone
            loading={loading}
            onActionToast={setToast}
            onNavigate={navigate}
          />
        );
      case 'administration':
        return (
          <AdministrationZone
            selectedBranchId={selectedBranchId}
            onNavigate={navigate}
          />
        );
      case 'branches':
        return (
          <BranchesZone
            selectedBranchId={selectedBranchId}
            searchQuery={searchQuery}
            loading={loading}
            onBranchSelect={handleBranchScopeSelect}
            onNavigate={navigate}
          />
        );
    }
  };

  return (
    <div className="pb-28 lg:pb-24">
      {/* Top bar: Role scope pill + Customise button */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C3CCD9] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#2B4373] shadow-[0_1px_2px_rgba(27,42,78,0.04)]">
            <span className="h-2 w-2 rounded-full bg-[#A6CE39]" />
            {role.shortLabel} view · {role.branchScope}
          </span>
          {selectedBranchId !== 'all' && (
            <button
              type="button"
              onClick={() => handleBranchScopeSelect('all')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2A4E] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2B4373]"
            >
              <span>Scoped: {activeBranchName}</span>
              <span className="text-[#A6CE39]" aria-hidden="true">×</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCustomiseOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-[#C3CCD9] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#1B2A4E] shadow-[0_1px_2px_rgba(27,42,78,0.04)] transition-colors hover:border-[#93A3BC] hover:bg-[#F7F8FB]"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#2B4373]" />
          Customise
        </button>
      </div>

      {/* Presentation Focus Mode vs full dashboard */}
      {focusMode ? (
        (() => {
          const currentIdx = Math.max(
            0,
            visibleLayout.findIndex((it) => it.id === activeSectionId),
          );
          const currentItem = visibleLayout[currentIdx] ?? visibleLayout[0];
          const prevItem = currentIdx > 0 ? visibleLayout[currentIdx - 1] : null;
          const nextItem =
            currentIdx < visibleLayout.length - 1
              ? visibleLayout[currentIdx + 1]
              : null;

          if (!currentItem) return null;
          const heading = SECTION_HEADINGS[currentItem.id];
          const showHeading = currentItem.id !== 'today';

          return (
            <div
              onTouchStart={handleFocusTouchStart}
              onTouchEnd={handleFocusTouchEnd}
              className="space-y-6 pb-8"
            >
              {/* Soft faded/blurred previous section context */}
              {prevItem && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none space-y-2 opacity-30 blur-[2px]"
                >
                  <p className="text-[14px] font-bold text-[#1B2A4E]">
                    {SECTION_HEADINGS[prevItem.id].title}
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="gf-dash-card h-14 bg-white/80" />
                    <div className="gf-dash-card hidden h-14 bg-white/80 sm:block" />
                    <div className="gf-dash-card hidden h-14 bg-white/80 sm:block" />
                  </div>
                </div>
              )}

              {/* Focused active section filling the viewport */}
              <div
                key={currentItem.id}
                className="gf-focus-enter space-y-4 py-1"
              >
                {showHeading && (
                  <SectionTitle
                    id={`section-${currentItem.id}`}
                    title={heading.title}
                    meta={
                      currentItem.id === 'branches' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full border border-[#C9D2E0] bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-[#2B4373]">
                            {BRANCH_PERFORMANCE.length} locations
                          </span>
                          {lateReportsCount + pendingReportsCount > 0 && (
                            <span className="inline-flex items-center rounded-full border border-[#E5534B]/30 bg-[#E5534B]/10 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#B42318]">
                              {lateReportsCount > 0 && pendingReportsCount > 0
                                ? `${lateReportsCount} late · ${pendingReportsCount} due`
                                : `${lateReportsCount + pendingReportsCount} reports late`}
                            </span>
                          )}
                        </div>
                      ) : undefined
                    }
                    onSeeAll={
                      heading.seeAllPath
                        ? () => navigate(heading.seeAllPath!)
                        : undefined
                    }
                  />
                )}
                <Suspense fallback={<ZonePlaceholder />}>{renderZone(currentItem.id)}</Suspense>
              </div>

              {/* Soft faded/blurred next section context */}
              {nextItem && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none space-y-2 opacity-30 blur-[2px]"
                >
                  <p className="text-[14px] font-bold text-[#1B2A4E]">
                    {SECTION_HEADINGS[nextItem.id].title}
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="gf-dash-card h-16 bg-white/80" />
                    <div className="gf-dash-card hidden h-16 bg-white/80 sm:block" />
                    <div className="gf-dash-card hidden h-16 bg-white/80 sm:block" />
                  </div>
                </div>
              )}
            </div>
          );
        })()
      ) : (
        <div>
          {visibleLayout.map((item, idx) => {
            const heading = SECTION_HEADINGS[item.id];
            const showHeading = item.id !== 'today';
            const isGlowing = glowSectionId === item.id;
            return (
              <RevealZone
                key={item.id}
                immediate={item.id === 'today'}
                forceVisible={isGlowing || activeSectionId === item.id}
                className={idx === 0 ? '' : 'mt-8'}
              >
                {(near) => (
                  <div
                    id={showHeading ? undefined : `section-${item.id}`}
                    className={`transition-shadow ${showHeading ? 'space-y-4' : ''} ${
                      isGlowing ? 'gf-section-glow' : ''
                    }`}
                  >
                    {showHeading && (
                      <SectionTitle
                        id={`section-${item.id}`}
                        title={heading.title}
                        meta={
                          item.id === 'branches' ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center rounded-full border border-[#C9D2E0] bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-[#2B4373]">
                                {BRANCH_PERFORMANCE.length} locations
                              </span>
                              {(() => {
                                const unsubmitted =
                                  lateReportsCount + pendingReportsCount;
                                return unsubmitted > 0 ? (
                                  <span className="inline-flex items-center rounded-full border border-[#E5534B]/30 bg-[#E5534B]/10 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#B42318]">
                                    {lateReportsCount > 0 && pendingReportsCount > 0
                                      ? `${lateReportsCount} late · ${pendingReportsCount} due`
                                      : `${unsubmitted} reports late`}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full border border-[#3BA776]/30 bg-[#3BA776]/12 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1F6B4A]">
                                    All submitted
                                  </span>
                                );
                              })()}
                            </div>
                          ) : undefined
                        }
                        onSeeAll={
                          heading.seeAllPath
                            ? () => navigate(heading.seeAllPath!)
                            : undefined
                        }
                      />
                    )}
                    {/* Sections build when they near the screen; the heading stays for the section menu and links. */}
                    {near ? (
                      <Suspense fallback={<ZonePlaceholder />}>{renderZone(item.id)}</Suspense>
                    ) : (
                      <ZonePlaceholder />
                    )}
                  </div>
                )}
              </RevealZone>
            );
          })}
        </div>
      )}

      {/* Admin role variant extra: Data quality card */}
      {roleId === 'admin' && (
        <div className="mt-8 space-y-4">
          <SectionTitle title="Data quality" />
          <AdminDataQualityCard onNavigate={navigate} />
        </div>
      )}

      {/* Customise Drawer */}
      <CustomiseDrawer
        open={customiseOpen}
        layout={roleFilteredLayout}
        showMagicButton={showMagicButton}
        onToggleMagicButton={handleToggleMagicButton}
        onClose={() => setCustomiseOpen(false)}
        onChange={(updatedSubset) => {
          const map = new Map(updatedSubset.map((u) => [u.id, u]));
          const others = layout.filter((l) => !map.has(l.id));
          handleLayoutChange([...updatedSubset, ...others]);
        }}
        onReset={handleResetLayout}
      />

      {/* Approval review modal */}
      <Modal
        open={Boolean(activeApproval)}
        onClose={() => setActiveApproval(null)}
        eyebrow="Leadership Approval"
        title={activeApproval?.title ?? 'Review'}
        description={activeApproval?.meta}
        footer={
          activeApproval && (
            <>
              <button
                type="button"
                onClick={() => handleDecision(activeApproval.id, 'returned')}
                className="rounded-full border border-[#C3CCD9] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48] transition-colors hover:bg-[#F7F8FB]"
              >
                Return
              </button>
              <button
                type="button"
                onClick={() => handleDecision(activeApproval.id, 'approved')}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
              >
                <Check className="h-4 w-4" strokeWidth={2.5} />
                Approve
              </button>
            </>
          )
        }
      >
        {activeApproval && (
          <div className="space-y-4">
            <p className="rounded-[12px] border border-[#C9D2E0] bg-[#F7F8FB] p-4 text-[13px] leading-relaxed text-[#363F48]">
              {activeApproval.details}
            </p>
            <FormField id="approval-note" label="Comment (optional)">
              <textarea
                id="approval-note"
                rows={3}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add a short note..."
                className={inputBaseClasses}
              />
            </FormField>
          </div>
        )}
      </Modal>

      {/* Floating Dynamic Island + optional 56px Magic button / Focus mode stepper */}
      <DynamicIsland
        items={islandItems}
        activeId={activeSectionId}
        showMagicButton={showMagicButton}
        focusMode={focusMode}
        onJump={handleJumpToSection}
        onFocusModeClick={handleEnterFocusMode}
        onExitFocusMode={handleExitFocusMode}
        onMagicClick={() => setCommandOpen(true)}
      />

      {/* Command Palette (modal on desktop, bottom sheet on mobile) */}
      <CommandPalette
        open={commandOpen}
        sections={islandItems}
        onClose={() => setCommandOpen(false)}
        onJumpSection={handleJumpToSection}
        onJumpCard={handleJumpToCard}
        onNavigate={navigate}
      />

      {/* Action toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-36 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-22"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
