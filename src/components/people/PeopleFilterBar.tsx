import { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Filter,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { BRANCHES } from '../../data/mockData';
import {
  ACTIVITY_STATUSES,
  BIRTHDAY_MONTHS,
  DEPARTMENTS,
  HOMECELLS,
  MEMBERSHIP_STATUSES,
  PERSON_CATEGORIES,
  SavedPeopleView,
} from '../../data/peopleData';
import { useSettingValue } from '../../settings/useProcessRules';
import { sortBands } from '../../settings/modules';

export type SummaryChipId =
  | 'all'
  | 'members'
  | 'visitors'
  | 'children'
  | 'leaders'
  | 'at_risk'
  | 'inactive';

export type PeopleSortKey = 'name_asc' | 'name_desc' | 'joined_desc' | 'last_attended_desc';
export type ViewMode = 'grid' | 'list';

export interface PeopleFilterState {
  summaryChip: SummaryChipId;
  branch: string;
  category: string;
  membershipStatus: string;
  activityStatus: string;
  ageBand: string;
  gender: string;
  homecell: string;
  department: string;
  maritalStatus: string;
  baptism: string;
  birthdayMonth: string;
  joinedRange: string;
}

export const EMPTY_FILTERS: PeopleFilterState = {
  summaryChip: 'all',
  branch: 'all',
  category: 'all',
  membershipStatus: 'all',
  activityStatus: 'all',
  ageBand: 'all',
  gender: 'all',
  homecell: 'all',
  department: 'all',
  maritalStatus: 'all',
  baptism: 'all',
  birthdayMonth: 'all',
  joinedRange: 'all',
};

interface PeopleFilterBarProps {
  filters: PeopleFilterState;
  onChangeFilter: <K extends keyof PeopleFilterState>(
    key: K,
    value: PeopleFilterState[K],
  ) => void;
  onResetFilters: () => void;
  onApplySavedView: (view: SavedPeopleView) => void;
  savedViews: SavedPeopleView[];
  onSaveView: (name: string) => void;
  onDeleteSavedView: (id: string) => void;
  summaryCounts: Record<SummaryChipId, number>;
  showChildrenChip: boolean;
  localSearch: string;
  onSearchChange: (val: string) => void;
  sortKey: PeopleSortKey;
  onSortChange: (key: PeopleSortKey) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  lockBranchId?: string;
}

const SUMMARY_CHIPS: { id: SummaryChipId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'members', label: 'Members' },
  { id: 'visitors', label: 'Visitors' },
  { id: 'children', label: 'Children' },
  { id: 'leaders', label: 'Leaders' },
  { id: 'at_risk', label: 'At risk' },
  { id: 'inactive', label: 'Inactive' },
];

export function PeopleFilterBar({
  filters,
  onChangeFilter,
  onResetFilters,
  onApplySavedView,
  savedViews,
  onSaveView,
  onDeleteSavedView,
  summaryCounts,
  showChildrenChip,
  localSearch,
  onSearchChange,
  sortKey,
  onSortChange,
  viewMode,
  onViewModeChange,
  lockBranchId,
}: PeopleFilterBarProps) {
  const ageBands = useSettingValue<string[]>('people.ageBands');
  const maritalStatuses = useSettingValue<string[]>('lists.marital');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [savePopoverOpen, setSavePopoverOpen] = useState(false);
  const [viewName, setViewName] = useState('');

  const activeAdvancedCount = Object.entries(filters).filter(
    ([k, v]) => k !== 'summaryChip' && v !== 'all',
  ).length;

  const chips = showChildrenChip
    ? SUMMARY_CHIPS
    : SUMMARY_CHIPS.filter((c) => c.id !== 'children');

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewName.trim()) return;
    onSaveView(viewName.trim());
    setViewName('');
    setSavePopoverOpen(false);
  };

  const pillSelectClass =
    'h-10 cursor-pointer rounded-full bg-white px-3.5 pr-8 text-[12.5px] font-semibold text-[#1B2A4E] gf-soft-shadow transition-colors hover:bg-[#F2F4F8] focus:outline-none focus:ring-2 focus:ring-[#A6CE39] appearance-none bg-no-repeat bg-[right_0.75rem_center] bg-[length:14px_14px]';
  const chevronBg = {
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%232B4373' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
  };

  return (
    <div className="space-y-4">
      {/* Row 1: Summary clickable chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 gf-no-scrollbar">
        {chips.map((chip) => {
          const active = filters.summaryChip === chip.id;
          const count = summaryCounts[chip.id];
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onChangeFilter('summaryChip', chip.id)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-[#1B2A4E] text-white'
                  : 'gf-soft-shadow bg-white text-[#363F48] hover:bg-[#E8ECF5]'
              }`}
            >
              <span>{chip.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                  active
                    ? 'bg-white/18 text-[#A6CE39]'
                    : 'bg-[#F2F4F8] text-[#1B2A4E]'
                }`}
              >
                {count.toLocaleString('en-GH')}
              </span>
            </button>
          );
        })}
      </div>

      {/* Row 2: Sticky Search (mobile-friendly 44px) + Filters toggle + Sort + View toggle */}
      <div className="sticky top-0 z-20 -mx-5 bg-[#F4F6FA]/95 px-5 py-2 backdrop-blur-md sm:static sm:mx-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-[440px]">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]"
              aria-hidden="true"
            />
            <label htmlFor="people-instant-search" className="sr-only">
              Search people
            </label>
            <input
              id="people-instant-search"
              type="search"
              value={localSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, phone, or member no"
              className="gf-soft-shadow h-11 w-full rounded-full bg-white pl-11 pr-10 text-[13.5px] font-medium text-[#1B2A4E] placeholder:text-[#8A919A] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
            />
            {localSearch && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-3 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#F2F4F8] text-[#5C636B] hover:bg-[#E8ECF5]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              className={`gf-soft-shadow inline-flex h-11 items-center gap-2 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                filtersOpen || activeAdvancedCount > 0
                  ? 'bg-[#1B2A4E] text-white'
                  : 'bg-white text-[#1B2A4E] hover:bg-[#E8ECF5]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
              {activeAdvancedCount > 0 && (
                <span className="rounded-full bg-[#A6CE39] px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums text-[#1B2A4E]">
                  {activeAdvancedCount}
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSavePopoverOpen((prev) => !prev)}
                className="gf-soft-shadow inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold whitespace-nowrap text-[#1B2A4E] hover:bg-[#E8ECF5]"
              >
                <Bookmark className="h-4 w-4 text-[#2B4373]" />
                <span>Save view</span>
              </button>

              {savePopoverOpen && (
                <form
                  onSubmit={handleSaveSubmit}
                  className="absolute right-0 z-30 mt-2 w-[260px] rounded-[18px] bg-white p-3.5"
                  style={{ boxShadow: '0 14px 36px rgba(27,42,78,0.16)' }}
                >
                  <label
                    htmlFor="saved-view-name"
                    className="block text-xs font-bold text-[#1B2A4E]"
                  >
                    View name
                  </label>
                  <input
                    id="saved-view-name"
                    type="text"
                    autoFocus
                    placeholder="e.g. Youth in Branch 3"
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    className="gf-input mt-2 min-h-[40px] py-2 text-[13px]"
                  />
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSavePopoverOpen(false)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#5C636B] hover:bg-[#F2F4F8]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-full bg-[#A6CE39] px-4 py-1.5 text-xs font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}
            </div>

            <select
              aria-label="Sort people"
              value={sortKey}
              onChange={(e) => onSortChange(e.target.value as PeopleSortKey)}
              className="gf-soft-shadow h-11 cursor-pointer appearance-none rounded-full bg-white bg-[right_0.85rem_center] bg-[length:14px_14px] bg-no-repeat pl-4 pr-9 text-[13px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
              style={chevronBg}
            >
              <option value="name_asc">Name (A–Z)</option>
              <option value="name_desc">Name (Z–A)</option>
              <option value="joined_desc">Joined (newest)</option>
              <option value="last_attended_desc">Last attended</option>
            </select>

            <div
              role="group"
              aria-label="Directory view mode"
              className="gf-soft-shadow inline-flex items-center rounded-full bg-white p-1"
            >
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                aria-label="Card grid view"
                aria-pressed={viewMode === 'grid'}
                className={`flex h-9 w-10 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#1B2A4E] text-[#A6CE39]'
                    : 'text-[#8A919A] hover:text-[#1B2A4E]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('list')}
                aria-label="Table list view"
                aria-pressed={viewMode === 'list'}
                className={`flex h-9 w-10 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#1B2A4E] text-[#A6CE39]'
                    : 'text-[#8A919A] hover:text-[#1B2A4E]'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Saved views strip */}
      {savedViews.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 gf-no-scrollbar">
          <span className="shrink-0 text-[11.5px] font-bold text-[#8A919A]">
            Saved views:
          </span>
          {savedViews.map((sv) => (
            <div
              key={sv.id}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8ECF5] py-1 pl-3 pr-1.5 text-[12px] font-semibold text-[#1B2A4E]"
            >
              <button
                type="button"
                onClick={() => onApplySavedView(sv)}
                className="whitespace-nowrap hover:underline"
              >
                {sv.name}
              </button>
              <button
                type="button"
                aria-label={`Remove saved view ${sv.name}`}
                onClick={() => onDeleteSavedView(sv.id)}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[#2B4373] hover:bg-white/70"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Row 3: All 12 filter pills (collapsible) */}
      {filtersOpen && (
        <div className="gf-card p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
              <Filter className="h-4 w-4 text-[#2B4373]" />
              <span>Filter pills</span>
            </div>
            {activeAdvancedCount > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-xs font-bold text-[#2B4373] hover:underline"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!lockBranchId && (
              <select
                aria-label="Branch"
                value={filters.branch}
                onChange={(e) => onChangeFilter('branch', e.target.value)}
                className={pillSelectClass}
                style={chevronBg}
              >
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id === 'all' ? 'Branch: All' : b.name}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Category"
              value={filters.category}
              onChange={(e) => onChangeFilter('category', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Category: All</option>
              {PERSON_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Membership status"
              value={filters.membershipStatus}
              onChange={(e) => onChangeFilter('membershipStatus', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Membership: All</option>
              {MEMBERSHIP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Activity status"
              value={filters.activityStatus}
              onChange={(e) => onChangeFilter('activityStatus', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Activity: All</option>
              {ACTIVITY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Age band"
              value={filters.ageBand}
              onChange={(e) => onChangeFilter('ageBand', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Age band: All</option>
              {sortBands(ageBands).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <select
              aria-label="Gender"
              value={filters.gender}
              onChange={(e) => onChangeFilter('gender', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Gender: All</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>

            <select
              aria-label="Homecell"
              value={filters.homecell}
              onChange={(e) => onChangeFilter('homecell', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              {HOMECELLS.map((h) => (
                <option key={h} value={h === 'All homecells' ? 'all' : h}>
                  {h === 'All homecells' ? 'Homecell: All' : h}
                </option>
              ))}
            </select>

            <select
              aria-label="Department"
              value={filters.department}
              onChange={(e) => onChangeFilter('department', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d === 'All departments' ? 'all' : d}>
                  {d === 'All departments' ? 'Department: All' : d}
                </option>
              ))}
            </select>

            <select
              aria-label="Marital status"
              value={filters.maritalStatus}
              onChange={(e) => onChangeFilter('maritalStatus', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Marital: All</option>
              {maritalStatuses.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Baptism"
              value={filters.baptism}
              onChange={(e) => onChangeFilter('baptism', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Baptism: All</option>
              <option value="Baptised">Baptised</option>
              <option value="Not baptised">Not baptised</option>
              <option value="Unknown">Unknown</option>
            </select>

            <select
              aria-label="Birthday month"
              value={filters.birthdayMonth}
              onChange={(e) => onChangeFilter('birthdayMonth', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Birthday: All</option>
              {BIRTHDAY_MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Joined date"
              value={filters.joinedRange}
              onChange={(e) => onChangeFilter('joinedRange', e.target.value)}
              className={pillSelectClass}
              style={chevronBg}
            >
              <option value="all">Joined: Anytime</option>
              <option value="2026">Joined in 2026</option>
              <option value="2024_2025">2024 – 2025</option>
              <option value="before_2024">Before 2024</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
