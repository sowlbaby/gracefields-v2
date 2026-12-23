import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  ArrowDownRight,
  ArrowUpRight,
  Baby,
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  CreditCard,
  Database,
  FileSpreadsheet,
  FileText,
  GitBranch,
  GitMerge,
  Globe,
  GraduationCap,
  HeartHandshake,
  History,
  IdCard,
  Landmark,
  Layers,
  List,
  Lock,
  MapPin,
  MessageSquare,
  Moon,
  Palette,
  Plug,
  Receipt,
  Scale,
  Search,
  Server,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Target,
  Upload,
  UserCog,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  PHASE_LABELS,
  SETTINGS_CATEGORIES,
  SETTINGS_GROUPS,
  SettingsCategoryItem,
} from '../data/settingsData';
import {
  ChurchSettingsSection,
  ChurchSubTab,
} from '../components/settings/ChurchSettingsSection';
import {
  BranchesSettingsSection,
  BranchesSubTab,
} from '../components/settings/BranchesSettingsSection';
import {
  PeopleAccessSection,
  PeopleAccessSubTab,
} from '../components/settings/PeopleAccessSection';
import {
  MembershipSettingsSection,
  MembershipSubTab,
} from '../components/settings/MembershipSettingsSection';
import {
  MinistrySettingsSection,
  MinistrySubTab,
} from '../components/settings/MinistrySettingsSection';
import {
  FinanceSettingsSection,
  FinanceSubTab,
} from '../components/settings/FinanceSettingsSection';
import {
  CommunicationSettingsSection,
  CommSubTab,
} from '../components/settings/CommunicationSettingsSection';
import {
  SystemSettingsSection,
  SystemSubTab,
} from '../components/settings/SystemSettingsSection';
import { SettingsAuditFooter } from '../components/settings/SettingsPrimitives';
import { StatusPill } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';

const ICON_MAP: Record<SettingsCategoryItem['icon'], typeof Settings> = {
  Building2,
  Globe,
  Palette,
  GitBranch,
  MapPin,
  ArrowLeftRight,
  UserCog,
  ShieldCheck,
  IdCard,
  Activity,
  SlidersHorizontal,
  Users,
  GitMerge,
  GraduationCap,
  UserPlus,
  CalendarCheck,
  Layers,
  CalendarClock,
  HeartHandshake,
  Baby,
  ArrowDownRight,
  ArrowUpRight,
  Target,
  CreditCard,
  Landmark,
  Scale,
  Receipt,
  MessageSquare,
  FileText,
  Zap,
  Moon,
  Bell,
  BarChart3,
  FileSpreadsheet,
  Smartphone,
  List,
  Upload,
  Plug,
  Lock,
  Database,
  History,
  Server,
};

const CHURCH_IDS: ChurchSubTab[] = [
  'church-profile',
  'regional-display',
  'branding',
];

const BRANCH_IDS: BranchesSubTab[] = [
  'branches',
  'branch-rules',
  'zones-areas',
  'branch-transfers',
];

const PEOPLE_ACCESS_IDS: PeopleAccessSubTab[] = [
  'users-access',
  'roles-permissions',
];

const MEMBERSHIP_IDS: MembershipSubTab[] = [
  'membership-setup',
  'activity-rules',
  'custom-fields',
  'families',
];

const MINISTRY_IDS: MinistrySubTab[] = [
  'assimilation',
  'classes',
  'visitors-followup',
  'attendance-rules',
  'groups-setup',
  'services-events',
  'prayer-care',
  'children-ministry',
];

const FINANCE_IDS: FinanceSubTab[] = [
  'income-categories',
  'expense-categories',
  'funds-campaigns',
  'payment-methods',
  'bank-accounts',
  'finance-controls',
  'giving-receipts',
];

const COMM_IDS: CommSubTab[] = [
  'sms-setup',
  'comm-templates',
  'automations',
  'comm-rules',
  'notifications',
];

const SYSTEM_IDS: SystemSubTab[] = [
  'dashboards-targets',
  'scheduled-reports',
  'member-portal',
  'lookups',
  'import-migration',
  'integrations',
  'security',
  'data-privacy',
  'audit-log',
  'system-info',
];

const LIVE_PHASES = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);

export function SettingsPage() {
  const { role } = useAuthRole();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scopePreview, setScopePreview] = useState<'admin' | 'branch'>('admin');

  const isBranchAdmin =
    scopePreview === 'branch' || role.id === 'pastor' || role.id === 'leader';

  const visibleCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SETTINGS_CATEGORIES.filter((item) => {
      if (isBranchAdmin && item.adminOnly) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [search, isBranchAdmin]);

  const selectedItem = useMemo(
    () => SETTINGS_CATEGORIES.find((c) => c.id === selectedId) || null,
    [selectedId]
  );

  const isChurchView =
    selectedItem && CHURCH_IDS.includes(selectedItem.id as ChurchSubTab);

  const isBranchesView =
    selectedItem && BRANCH_IDS.includes(selectedItem.id as BranchesSubTab);

  const isPeopleAccessView =
    selectedItem &&
    PEOPLE_ACCESS_IDS.includes(selectedItem.id as PeopleAccessSubTab);

  const isMembershipView =
    selectedItem &&
    MEMBERSHIP_IDS.includes(selectedItem.id as MembershipSubTab);

  const isMinistryView =
    selectedItem &&
    MINISTRY_IDS.includes(selectedItem.id as MinistrySubTab);

  const isFinanceView =
    selectedItem &&
    FINANCE_IDS.includes(selectedItem.id as FinanceSubTab);

  const isCommView =
    selectedItem &&
    COMM_IDS.includes(selectedItem.id as CommSubTab);

  const isSystemView =
    selectedItem &&
    SYSTEM_IDS.includes(selectedItem.id as SystemSubTab);

  return (
    <div className="space-y-6">
      {/* === Header Hero Band === */}
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[#A6CE39] text-[#1B2A4E]">
              <Settings className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[24px] font-bold text-white sm:text-[26px]">
                  {selectedItem ? selectedItem.title : 'Settings'}
                </h2>
                <span className="rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold text-white/85">
                  Sample data
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-white/75">
                {selectedItem
                  ? selectedItem.subtitle
                  : isBranchAdmin
                    ? 'Branch scope · Ahodwo (Main)'
                    : 'Full church configuration'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedItem && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white/12 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-4 w-4" />
                All settings
              </button>
            )}

            {/* Admin vs Branch Admin scope preview pill */}
            <div className="inline-flex rounded-full bg-white/12 p-1">
              {(
                [
                  { id: 'admin', label: 'Super Admin' },
                  { id: 'branch', label: 'Branch Admin' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScopePreview(opt.id)}
                  className={`min-h-[32px] rounded-full px-3.5 text-[12px] font-bold transition-colors ${
                    scopePreview === opt.id
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* === 1. SETTINGS HOME GRID === */}
      {!selectedItem && (
        <div className="space-y-8">
          {/* Search bar */}
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search settings"
              aria-label="Search settings"
              className="gf-card min-h-[50px] w-full rounded-full border-0 bg-white pl-11 pr-11 text-[14px] font-medium text-[#1B2A4E] placeholder:text-[#8A919A] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/30"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#F2F4F8] text-[#5C636B] hover:text-[#1B2A4E]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {visibleCategories.length === 0 ? (
            <div className="gf-card flex flex-col items-center justify-center py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E8ECF5] text-[#1B2A4E]">
                <Search className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-[16px] font-bold text-[#1B2A4E]">
                No matches found
              </h3>
              <button
                type="button"
                onClick={() => setSearch('')}
                className="mt-4 rounded-full bg-[#A6CE39] px-5 py-2 text-[13px] font-bold text-[#1B2A4E]"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {SETTINGS_GROUPS.map((group) => {
                const items = visibleCategories.filter(
                  (c) => c.group === group.id
                );
                if (items.length === 0) return null;

                return (
                  <section key={group.id} className="space-y-4">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#8A919A]">
                        {group.label}
                      </h3>
                      <span className="text-[12px] font-medium text-[#8A919A] tabular-nums">
                        {items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {items.map((item) => {
                        const Icon = ICON_MAP[item.icon];
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className="gf-card gf-card-hover group flex items-center justify-between gap-3 p-5 text-left"
                          >
                            <div className="flex min-w-0 items-center gap-3.5">
                              <span
                                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] ${item.tint}`}
                              >
                                <Icon className="h-5 w-5" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="truncate text-[15px] font-bold text-[#1B2A4E]">
                                    {item.title}
                                  </span>
                                  {LIVE_PHASES.has(item.phase) && (
                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full bg-[#A6CE39]"
                                      title="Ready"
                                    />
                                  )}
                                </div>
                                <p className="mt-0.5 truncate text-[12.5px] font-medium text-[#8A919A]">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>

                            <ChevronRight className="h-4 w-4 shrink-0 text-[#B4BCC9] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1B2A4E]" />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          <SettingsAuditFooter />
        </div>
      )}

      {/* === 2. CHURCH SECTION (Phase A Live) === */}
      {isChurchView && selectedItem && (
        <ChurchSettingsSection
          activeSubTab={selectedItem.id as ChurchSubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
          isBranchAdmin={isBranchAdmin}
        />
      )}

      {/* === 3. BRANCHES SECTION (Phase B Live) === */}
      {isBranchesView && selectedItem && (
        <BranchesSettingsSection
          activeSubTab={selectedItem.id as BranchesSubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
        />
      )}

      {/* === 4. USERS, ROLES & PERMISSION MATRIX (Phase C Live) === */}
      {isPeopleAccessView && selectedItem && (
        <PeopleAccessSection
          activeSubTab={selectedItem.id as PeopleAccessSubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
        />
      )}

      {/* === 5. MEMBERSHIP, ACTIVITY RULES, CUSTOM FIELDS & HOUSEHOLDS (Phase D Live) === */}
      {isMembershipView && selectedItem && (
        <MembershipSettingsSection
          activeSubTab={selectedItem.id as MembershipSubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
        />
      )}

      {/* === 6. MINISTRY SECTIONS (Phase E Live) === */}
      {isMinistryView && selectedItem && (
        <MinistrySettingsSection
          activeSubTab={selectedItem.id as MinistrySubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
        />
      )}

      {/* === 7. FINANCE SETTINGS (Phase F Live) === */}
      {isFinanceView && selectedItem && (
        <FinanceSettingsSection
          activeSubTab={selectedItem.id as FinanceSubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
        />
      )}

      {/* === 8. COMMUNICATION & NOTIFICATIONS (Phase G Live) === */}
      {isCommView && selectedItem && (
        <CommunicationSettingsSection
          activeSubTab={selectedItem.id as CommSubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
        />
      )}

      {/* === 9. SYSTEM SETTINGS (Phase H Live) === */}
      {isSystemView && selectedItem && (
        <SystemSettingsSection
          activeSubTab={selectedItem.id as SystemSubTab}
          onChangeSubTab={(sub) => setSelectedId(sub)}
        />
      )}

      {/* === FALLBACK (unused once A–H are live) === */}
      {selectedItem &&
        !isChurchView &&
        !isBranchesView &&
        !isPeopleAccessView &&
        !isMembershipView &&
        !isMinistryView &&
        !isFinanceView &&
        !isCommView &&
        !isSystemView && (
        <div className="space-y-6">
          <div className="gf-card flex flex-col items-center justify-center px-6 py-16 text-center">
            {(() => {
              const Icon = ICON_MAP[selectedItem.icon];
              return (
                <span
                  className={`flex h-16 w-16 items-center justify-center rounded-[20px] ${selectedItem.tint}`}
                >
                  <Icon className="h-7 w-7" />
                </span>
              );
            })()}
            <div className="mt-5">
              <StatusPill
                label={PHASE_LABELS[selectedItem.phase]}
                variant="info"
              />
            </div>
            <h3 className="mt-3 text-[22px] font-bold text-[#1B2A4E]">
              {selectedItem.title}
            </h3>
            <p className="mt-1 text-[13.5px] font-medium text-[#8A919A]">
              {selectedItem.subtitle}
            </p>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="mt-6 min-h-[42px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
            >
              Back to Settings
            </button>
          </div>
          <SettingsAuditFooter />
        </div>
      )}
    </div>
  );
}
