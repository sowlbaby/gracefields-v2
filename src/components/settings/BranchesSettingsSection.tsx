import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  GitBranch,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  BranchModuleRule,
  BranchStatus,
  BranchTransferRecord,
  BranchType,
  INITIAL_MODULE_RULES,
  INITIAL_RICH_BRANCHES,
  INITIAL_TRANSFERS,
  INITIAL_ZONES,
  LEADER_CANDIDATES,
  RichBranchRecord,
  ZoneRecord,
} from '../../data/branchSettingsData';
import { GfToggle, StatusPill, inputBaseClasses } from '../ui';
import { AddBranchWizard } from './AddBranchWizard';
import { BranchDetailView } from './BranchDetailView';
import { BranchMapView } from './BranchMapView';
import {
  DangerZoneCard,
  SettingField,
  SettingsAuditFooter,
  SettingsCard,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type BranchesSubTab =
  | 'branches'
  | 'branch-rules'
  | 'zones-areas'
  | 'branch-transfers';

const BRANCHES_NAV: SubNavItem[] = [
  { id: 'branches', label: 'Branches', icon: <GitBranch className="h-4 w-4" /> },
  { id: 'branch-rules', label: 'Branch rules', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'zones-areas', label: 'Zones & areas', icon: <MapPin className="h-4 w-4" /> },
  { id: 'branch-transfers', label: 'Transfers', icon: <ArrowLeftRight className="h-4 w-4" /> },
];

function statusVariant(status: BranchStatus) {
  if (status === 'Active') return 'active' as const;
  if (status === 'Church plant') return 'warning' as const;
  return 'neutral' as const;
}

export function BranchesSettingsSection({
  activeSubTab,
  onChangeSubTab,
}: {
  activeSubTab: BranchesSubTab;
  onChangeSubTab: (tab: BranchesSubTab) => void;
}) {
  const [branches, setBranches] = useState<RichBranchRecord[]>(INITIAL_RICH_BRANCHES);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);

  // Branch list controls
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BranchStatus>('All');
  const [zoneFilter, setZoneFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | BranchType>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Rules state (with full dirty tracking for all fields)
  const [savedRules, setSavedRules] = useState<BranchModuleRule[]>(INITIAL_MODULE_RULES);
  const [draftRules, setDraftRules] = useState<BranchModuleRule[]>(INITIAL_MODULE_RULES);
  const [hqExpenseLimit, setHqExpenseLimit] = useState(5000);
  const [savedExpenseLimit, setSavedExpenseLimit] = useState(5000);
  const [hqApproveServices, setHqApproveServices] = useState(true);
  const [savedHqApproveServices, setSavedHqApproveServices] = useState(true);
  const [hqApproveLeaders, setHqApproveLeaders] = useState(true);
  const [savedHqApproveLeaders, setSavedHqApproveLeaders] = useState(true);
  const [lastChanged, setLastChanged] = useState('Ama Owusu, 12 Dec');

  // Zones & Homecell areas state
  const [zones, setZones] = useState<ZoneRecord[]>(INITIAL_ZONES);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneRegion, setNewZoneRegion] = useState('Ashanti');
  const [newZoneLeader, setNewZoneLeader] = useState(LEADER_CANDIDATES[0].name);
  const [areaBranchId, setAreaBranchId] = useState<string>(INITIAL_RICH_BRANCHES[0].id);
  const [newAreaName, setNewAreaName] = useState('');

  // Transfers state
  const [transfers, setTransfers] = useState<BranchTransferRecord[]>(INITIAL_TRANSFERS);
  const [transferFilter, setTransferFilter] = useState<'All' | 'Incoming' | 'Outgoing' | 'Pending'>('All');
  const [trMember, setTrMember] = useState('');
  const [trFrom, setTrFrom] = useState('Branch 1');
  const [trTo, setTrTo] = useState('Ahodwo (Main)');
  const [trReason, setTrReason] = useState('');
  const [dangerTargetId, setDangerTargetId] = useState<string>('branch-8');

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const rulesDirty =
    JSON.stringify(draftRules) !== JSON.stringify(savedRules) ||
    hqExpenseLimit !== savedExpenseLimit ||
    hqApproveServices !== savedHqApproveServices ||
    hqApproveLeaders !== savedHqApproveLeaders;

  const navItems: SubNavItem[] = useMemo(
    () =>
      BRANCHES_NAV.map((item) =>
        item.id === 'branch-rules' && rulesDirty
          ? { ...item, badge: 'Unsaved' }
          : item
      ),
    [rulesDirty]
  );

  const enabledModulesCount = useMemo(
    () => draftRules.filter((r) => r.enabled).length,
    [draftRules]
  );
  const sharedModulesCount = useMemo(
    () => draftRules.filter((r) => r.enabled && r.shareWithMain).length,
    [draftRules]
  );

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (zoneFilter !== 'All' && b.zone !== zoneFilter) return false;
      if (typeFilter !== 'All' && b.type !== typeFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.pastor.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.zone.toLowerCase().includes(q)
      );
    });
  }, [branches, search, statusFilter, typeFilter, zoneFilter]);

  const filteredTransfers = useMemo(() => {
    if (transferFilter === 'Pending') return transfers.filter((t) => t.status === 'Pending');
    if (transferFilter === 'Incoming') return transfers.filter((t) => t.toBranch === 'Ahodwo (Main)');
    if (transferFilter === 'Outgoing') return transfers.filter((t) => t.fromBranch === 'Ahodwo (Main)' || t.toBranch !== 'Ahodwo (Main)');
    return transfers;
  }, [transferFilter, transfers]);

  const pendingTransfersCount = useMemo(
    () => transfers.filter((t) => t.status === 'Pending').length,
    [transfers],
  );

  const dangerTargetBranch =
    branches.find((b) => b.id === dangerTargetId && !b.isMain) ??
    branches.find((b) => !b.isMain) ??
    branches[branches.length - 1];

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || null,
    [branches, selectedBranchId]
  );

  const handleDuplicate = (branch: RichBranchRecord) => {
    const copy: RichBranchRecord = {
      ...branch,
      id: `branch-${Date.now()}`,
      code: `GFC${String(branches.length).padStart(2, '0')}`,
      name: `${branch.name} Copy`,
      isMain: false,
      status: 'Church plant',
      membersCount: 0,
    };
    setBranches((prev) => [...prev, copy]);
    setOpenMenuId(null);
    showToast(`Duplicated ${branch.name}.`);
  };

  const handleToggleDeactivate = (id: string) => {
    setBranches((prev) =>
      prev.map((b) =>
        b.id === id
          ? { ...b, status: b.status === 'Inactive' ? 'Active' : 'Inactive' }
          : b
      )
    );
    setOpenMenuId(null);
    showToast('Branch status updated.');
  };

  const handleAddZone = (e: FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim()) return;
    setZones((prev) => [
      ...prev,
      {
        id: `z-${Date.now()}`,
        name: newZoneName.trim(),
        region: newZoneRegion,
        leader: newZoneLeader,
        branchIds: [],
      },
    ]);
    setNewZoneName('');
    showToast('Zone created.');
  };

  const handleToggleZoneBranch = (zoneId: string, branchId: string) => {
    const targetZone = zones.find((z) => z.id === zoneId);
    if (!targetZone) return;
    const isIn = targetZone.branchIds.includes(branchId);
    setZones((prev) =>
      prev.map((z) => {
        if (z.id === zoneId) {
          return {
            ...z,
            branchIds: isIn
              ? z.branchIds.filter((id) => id !== branchId)
              : [...z.branchIds, branchId],
          };
        }
        return isIn ? z : { ...z, branchIds: z.branchIds.filter((id) => id !== branchId) };
      }),
    );
    if (!isIn) {
      setBranches((prev) =>
        prev.map((b) => (b.id === branchId ? { ...b, zone: targetZone.name } : b)),
      );
    }
    showToast(isIn ? 'Branch removed from zone.' : `Assigned to ${targetZone.name}.`);
  };

  const handleAddHomecellArea = (e: FormEvent) => {
    e.preventDefault();
    if (!newAreaName.trim()) return;
    setBranches((prev) =>
      prev.map((b) =>
        b.id === areaBranchId && !b.homecellAreas.includes(newAreaName.trim())
          ? { ...b, homecellAreas: [...b.homecellAreas, newAreaName.trim()] }
          : b,
      ),
    );
    setNewAreaName('');
    showToast('Homecell area added.');
  };

  const handleAddTransfer = (e: FormEvent) => {
    e.preventDefault();
    if (!trMember.trim()) return;
    setTransfers((prev) => [
      {
        id: `tr-${Date.now()}`,
        member: trMember.trim(),
        fromBranch: trFrom,
        toBranch: trTo,
        reason: trReason.trim() || 'Relocation',
        date: '23 Dec 2026',
        status: 'Pending',
      },
      ...prev,
    ]);
    setTrMember('');
    setTrReason('');
    showToast('Transfer queued for approval.');
  };

  const handleTransferDecision = (id: string, approved: boolean) => {
    if (approved) {
      setTransfers((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: 'Completed' } : t)),
      );
      showToast('Transfer approved.');
    } else {
      setTransfers((prev) => prev.filter((t) => t.id !== id));
      showToast('Transfer declined.');
    }
  };

  // Show rich 9-tab Branch Detail Page when selected
  if (selectedBranch) {
    return (
      <BranchDetailView
        branch={selectedBranch}
        onBack={() => setSelectedBranchId(null)}
        onUpdate={(updated) =>
          setBranches((prev) =>
            prev.map((b) => (b.id === updated.id ? updated : b))
          )
        }
        onCloseBranch={(id) => {
          setBranches((prev) =>
            prev.map((b) => (b.id === id ? { ...b, status: 'Inactive' } : b))
          );
          setSelectedBranchId(null);
          showToast('Branch closed.');
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="Branches"
        items={navItems}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as BranchesSubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {/* === 1. BRANCH LIST === */}
        {activeSubTab === 'branches' && (
          <div className="space-y-5">
            {/* Toolbar: search, filter pills, grid/list toggle, Add button */}
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search branches"
                    className="gf-soft-shadow min-h-[42px] w-full rounded-full bg-white pl-10 pr-4 text-[13px] font-medium text-[#1B2A4E] placeholder:text-[#8A919A] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/30"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Active', 'Church plant', 'Inactive'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`min-h-[38px] rounded-full px-3.5 text-xs font-bold transition-colors ${
                        statusFilter === st
                          ? 'bg-[#1B2A4E] text-white'
                          : 'bg-white text-[#5C636B] gf-soft-shadow hover:text-[#1B2A4E]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter by zone"
                  value={zoneFilter}
                  onChange={(e) => setZoneFilter(e.target.value)}
                  className="gf-soft-shadow min-h-[38px] rounded-full bg-white px-3.5 text-xs font-bold text-[#1B2A4E] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/30"
                >
                  <option value="All">All zones</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'All' | BranchType)}
                  className="gf-soft-shadow min-h-[38px] rounded-full bg-white px-3.5 text-xs font-bold text-[#1B2A4E] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/30"
                >
                  <option value="All">All types</option>
                  <option value="Main">Main</option>
                  <option value="Branch">Branch</option>
                  <option value="Church plant">Church plant</option>
                  <option value="International">International</option>
                </select>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="inline-flex rounded-full bg-white p-1 gf-soft-shadow">
                  <button
                    type="button"
                    aria-label="Grid view"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-[#1B2A4E] text-white'
                        : 'text-[#8A919A] hover:text-[#1B2A4E]'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Grid</span>
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                      viewMode === 'list'
                        ? 'bg-[#1B2A4E] text-white'
                        : 'text-[#8A919A] hover:text-[#1B2A4E]'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">List</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Map view"
                    onClick={() => setViewMode('map')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                      viewMode === 'map'
                        ? 'bg-[#1B2A4E] text-white'
                        : 'text-[#8A919A] hover:text-[#1B2A4E]'
                    }`}
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Map</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setWizardOpen(true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] hover:bg-[#96BC2F]"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  Add branch
                </button>
              </div>
            </div>

            {filteredBranches.length === 0 ? (
              <div className="gf-card flex flex-col items-center justify-center py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E8ECF5] text-[#1B2A4E]">
                  <GitBranch className="h-6 w-6" />
                </span>
                <p className="mt-4 text-[16px] font-bold text-[#1B2A4E]">
                  No branches found
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('All');
                    setZoneFilter('All');
                    setTypeFilter('All');
                  }}
                  className="mt-4 rounded-full bg-[#A6CE39] px-5 py-2 text-[13px] font-bold text-[#1B2A4E]"
                >
                  Reset filters
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredBranches.map((branch) => (
                  <article
                    key={branch.id}
                    className="gf-card gf-card-hover relative flex flex-col justify-between gap-4 p-6"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedBranchId(branch.id)}
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[#E8ECF5] text-[13px] font-extrabold text-[#1B2A4E]">
                          {branch.code.slice(-2)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="truncate text-[16px] font-bold text-[#1B2A4E]">
                              {branch.name}
                            </h4>
                            {branch.isMain && (
                              <span className="rounded-full bg-[#A6CE39] px-2 py-0.5 text-[10px] font-bold text-[#1B2A4E]">
                                Main
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-[#8A919A]">
                            {branch.city} · {branch.zone}
                          </p>
                        </div>
                      </button>

                      {/* Row menu */}
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`More actions for ${branch.name}`}
                          onClick={() =>
                            setOpenMenuId((cur) =>
                              cur === branch.id ? null : branch.id
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#8A919A] hover:bg-[#F2F4F8] hover:text-[#1B2A4E]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openMenuId === branch.id && (
                          <div className="gf-card absolute right-0 top-9 z-20 w-40 p-1.5 text-[13px]">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setSelectedBranchId(branch.id);
                              }}
                              className="w-full rounded-[10px] px-3 py-2 text-left font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(branch)}
                              className="w-full rounded-[10px] px-3 py-2 text-left font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                            >
                              Duplicate
                            </button>
                            {!branch.isMain && (
                              <button
                                type="button"
                                onClick={() => handleToggleDeactivate(branch.id)}
                                className="w-full rounded-[10px] px-3 py-2 text-left font-semibold text-[#E5534B] hover:bg-[#E5534B]/10"
                              >
                                {branch.status === 'Inactive'
                                  ? 'Activate'
                                  : 'Deactivate'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedBranchId(branch.id)}
                      className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] p-3.5 text-left transition-colors hover:bg-[#E8ECF5]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-bold text-[#A6CE39]">
                          {branch.pastorInitials}
                        </span>
                        <span className="truncate text-[13px] font-semibold text-[#1B2A4E]">
                          {branch.pastor}
                        </span>
                      </div>
                      <span className="shrink-0 text-[13px] font-bold tabular-nums text-[#1B2A4E]">
                        {branch.membersCount}
                      </span>
                    </button>

                    <div className="flex items-center justify-between">
                      <StatusPill
                        label={branch.status}
                        variant={statusVariant(branch.status)}
                      />
                      <span className="text-xs font-semibold tabular-nums text-[#8A919A]">
                        Avg {branch.avgSundayAttendance} Sun
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            ) : viewMode === 'map' ? (
              <BranchMapView
                branches={filteredBranches}
                allBranches={branches}
                onSelectBranch={(id) => setSelectedBranchId(id)}
              />
            ) : (
              <section className="gf-card overflow-x-auto p-6">
                <table className="w-full min-w-[620px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                      <th className="pb-3 font-semibold">#</th>
                      <th className="pb-3 font-semibold">Branch</th>
                      <th className="pb-3 font-semibold">Pastor</th>
                      <th className="pb-3 text-right font-semibold">Members</th>
                      <th className="pb-3 text-right font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6DCE8]">
                    {filteredBranches.map((b, idx) => (
                      <tr
                        key={b.id}
                        onClick={() => setSelectedBranchId(b.id)}
                        className="cursor-pointer hover:bg-[#F8F9FC]"
                      >
                        <td className="py-3.5 text-[#8A919A] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="py-3.5 font-bold text-[#1B2A4E]">
                          {b.name}{' '}
                          {b.isMain && (
                            <span className="ml-1 rounded-full bg-[#A6CE39] px-2 py-0.5 text-[10px] font-bold text-[#1B2A4E]">
                              Main
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 text-[#363F48]">{b.pastor}</td>
                        <td className="py-3.5 text-right font-bold tabular-nums text-[#1B2A4E]">
                          {b.membersCount}
                        </td>
                        <td className="py-3.5 text-right">
                          <StatusPill
                            label={b.status}
                            variant={statusVariant(b.status)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        )}

        {/* === 2. BRANCH RULES === */}
        {activeSubTab === 'branch-rules' && (
          <div className="space-y-6">
            <SettingsCard
              title="Modules & data sharing"
              tooltip="Toggle which modules branches see and whether records roll up to Ahodwo HQ."
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#F1F8E0] px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E] tabular-nums">
                    {enabledModulesCount}/{draftRules.length} enabled
                  </span>
                  <span className="rounded-full bg-[#E8ECF5] px-2.5 py-1 text-[11px] font-bold text-[#2B4373] tabular-nums">
                    {sharedModulesCount} shared
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftRules(INITIAL_MODULE_RULES);
                      setHqExpenseLimit(5000);
                      setHqApproveServices(true);
                      setHqApproveLeaders(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-3 py-1 text-[11.5px] font-bold text-[#363F48] transition-colors hover:bg-[#E8ECF5] hover:text-[#1B2A4E]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Defaults
                  </button>
                </div>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                      <th className="pb-3 font-semibold">Module</th>
                      <th className="pb-3 text-center font-semibold">Enabled</th>
                      <th className="pb-3 text-center font-semibold">
                        Share with HQ
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6DCE8]">
                    {draftRules.map((rule) => (
                      <tr
                        key={rule.id}
                        className={rule.enabled ? '' : 'opacity-65'}
                      >
                        <td className="py-3.5 font-semibold text-[#1B2A4E]">
                          {rule.module}
                        </td>
                        <td className="py-3.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Enable ${rule.module}`}
                            checked={rule.enabled}
                            onChange={(e) => {
                              const nextEnabled = e.target.checked;
                              setDraftRules((prev) =>
                                prev.map((r) =>
                                  r.id === rule.id
                                    ? {
                                        ...r,
                                        enabled: nextEnabled,
                                        shareWithMain: nextEnabled
                                          ? r.shareWithMain
                                          : false,
                                      }
                                    : r
                                )
                              );
                            }}
                            className="gf-checkbox"
                          />
                        </td>
                        <td className="py-3.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Share ${rule.module} with HQ`}
                            disabled={!rule.enabled}
                            checked={rule.enabled && rule.shareWithMain}
                            onChange={(e) =>
                              setDraftRules((prev) =>
                                prev.map((r) =>
                                  r.id === rule.id
                                    ? { ...r, shareWithMain: e.target.checked }
                                    : r
                                )
                              )
                            }
                            className="gf-checkbox"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SettingsCard>

            <SettingsCard
              title="HQ approvals"
              tooltip="Items that pause until approved by General Overseer or Head of Admin."
            >
              <div className="space-y-4">
                <GfToggle
                  checked={hqApproveServices}
                  onChange={setHqApproveServices}
                  label="Service schedules"
                />
                <GfToggle
                  checked={hqApproveLeaders}
                  onChange={setHqApproveLeaders}
                  label="New leaders"
                />
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
                  <span className="text-[13px] font-semibold text-[#1B2A4E]">
                    Expense limit (GHS)
                  </span>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease expense limit"
                      onClick={() =>
                        setHqExpenseLimit((v) => Math.max(500, v - 500))
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg font-bold text-[#1B2A4E] shadow-sm hover:bg-[#E8ECF5]"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={500}
                      step={500}
                      aria-label="Expense limit in GHS"
                      value={hqExpenseLimit}
                      onChange={(e) => {
                        const parsed = Number.parseInt(e.target.value, 10);
                        setHqExpenseLimit(
                          Number.isNaN(parsed) ? 500 : Math.max(500, parsed)
                        );
                      }}
                      className="gf-input min-h-[38px] w-[108px] px-2 text-center text-[15px] font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label="Increase expense limit"
                      onClick={() => setHqExpenseLimit((v) => v + 500)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg font-bold text-[#1B2A4E] shadow-sm hover:bg-[#E8ECF5]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </SettingsCard>
          </div>
        )}

        {/* === 3. ZONES & AREAS === */}
        {activeSubTab === 'zones-areas' && (
          <div className="space-y-6">
            <SettingsCard title="Create zone" tooltip="Group nearby branches under a zone leader.">
              <form
                onSubmit={handleAddZone}
                className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-4">
                  <SettingField id="nz-name" label="Zone name">
                    <input
                      id="nz-name"
                      type="text"
                      value={newZoneName}
                      onChange={(e) => setNewZoneName(e.target.value)}
                      placeholder="e.g. West Corridor"
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>
                <div className="sm:col-span-3">
                  <SettingField id="nz-region" label="Region">
                    <select
                      id="nz-region"
                      value={newZoneRegion}
                      onChange={(e) => setNewZoneRegion(e.target.value)}
                      className={inputBaseClasses}
                    >
                      <option value="Ashanti">Ashanti</option>
                      <option value="Greater Accra">Greater Accra</option>
                      <option value="Central">Central</option>
                      <option value="Western">Western</option>
                    </select>
                  </SettingField>
                </div>
                <div className="sm:col-span-3">
                  <SettingField id="nz-leader" label="Zone leader">
                    <select
                      id="nz-leader"
                      value={newZoneLeader}
                      onChange={(e) => setNewZoneLeader(e.target.value)}
                      className={inputBaseClasses}
                    >
                      {LEADER_CANDIDATES.slice(0, 9).map((l) => (
                        <option key={l.id} value={l.name}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </SettingField>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                    Add
                  </button>
                </div>
              </form>
            </SettingsCard>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {zones.map((z) => (
                <SettingsCard
                  key={z.id}
                  title={z.name}
                  action={<StatusPill label={z.region} variant="info" />}
                >
                  <SettingField id={`zl-${z.id}`} label="Zone leader">
                    <select
                      id={`zl-${z.id}`}
                      value={z.leader}
                      onChange={(e) => {
                        setZones((prev) =>
                          prev.map((item) =>
                            item.id === z.id ? { ...item, leader: e.target.value } : item,
                          ),
                        );
                        showToast(`Leader updated for ${z.name}.`);
                      }}
                      className={inputBaseClasses}
                    >
                      {LEADER_CANDIDATES.slice(0, 9).map((l) => (
                        <option key={l.id} value={l.name}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </SettingField>

                  <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#8A919A]">
                    Assigned branches
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {branches.map((br) => {
                      const assigned = z.branchIds.includes(br.id);
                      return (
                        <button
                          key={br.id}
                          type="button"
                          onClick={() => handleToggleZoneBranch(z.id, br.id)}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                            assigned
                              ? 'bg-[#1B2A4E] text-[#A6CE39]'
                              : 'bg-[#F2F4F8] text-[#5C636B] hover:bg-[#E8ECF5] hover:text-[#1B2A4E]'
                          }`}
                        >
                          {br.name}
                        </button>
                      );
                    })}
                  </div>
                </SettingsCard>
              ))}
            </div>

            <SettingsCard
              title="Homecell areas by branch"
              tooltip="Neighbourhood fellowship areas grouped inside each branch."
            >
              <form
                onSubmit={handleAddHomecellArea}
                className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-4">
                  <SettingField id="ha-branch" label="Branch">
                    <select
                      id="ha-branch"
                      value={areaBranchId}
                      onChange={(e) => setAreaBranchId(e.target.value)}
                      className={inputBaseClasses}
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </SettingField>
                </div>
                <div className="sm:col-span-6">
                  <SettingField id="ha-name" label="Homecell area">
                    <input
                      id="ha-name"
                      type="text"
                      value={newAreaName}
                      onChange={(e) => setNewAreaName(e.target.value)}
                      placeholder="e.g. Bantama North"
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373]"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {branches.map((br) => (
                  <div
                    key={br.id}
                    className="rounded-[14px] bg-[#F2F4F8] p-3.5"
                  >
                    <p className="text-[13px] font-bold text-[#1B2A4E]">{br.name}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {br.homecellAreas.map((area) => (
                        <span
                          key={area}
                          className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2B4373]"
                        >
                          <MapPin className="h-3 w-3 text-[#A6CE39]" />
                          {area}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </SettingsCard>
          </div>
        )}

        {/* === 4. TRANSFERS === */}
        {activeSubTab === 'branch-transfers' && (
          <div className="space-y-6">
            <SettingsCard title="Move member">
              <form
                onSubmit={handleAddTransfer}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              >
                <SettingField id="tr-mem" label="Member name" required>
                  <input
                    id="tr-mem"
                    type="text"
                    required
                    placeholder="e.g. Kofi Mensah"
                    value={trMember}
                    onChange={(e) => setTrMember(e.target.value)}
                    className={inputBaseClasses}
                  />
                </SettingField>
                <SettingField id="tr-reason" label="Reason">
                  <input
                    id="tr-reason"
                    type="text"
                    placeholder="e.g. Work relocation"
                    value={trReason}
                    onChange={(e) => setTrReason(e.target.value)}
                    className={inputBaseClasses}
                  />
                </SettingField>
                <SettingField id="tr-from" label="From branch">
                  <select
                    id="tr-from"
                    value={trFrom}
                    onChange={(e) => setTrFrom(e.target.value)}
                    className={inputBaseClasses}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </SettingField>
                <SettingField id="tr-to" label="To branch">
                  <select
                    id="tr-to"
                    value={trTo}
                    onChange={(e) => setTrTo(e.target.value)}
                    className={inputBaseClasses}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </SettingField>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
                  >
                    Record transfer
                  </button>
                </div>
              </form>
            </SettingsCard>

            <SettingsCard
              title="Transfer history"
              tooltip="Incoming and outgoing member moves between branches."
              action={
                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Incoming', 'Outgoing', 'Pending'] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTransferFilter(tf)}
                      className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition-colors ${
                        transferFilter === tf
                          ? 'bg-[#1B2A4E] text-white'
                          : 'bg-[#F2F4F8] text-[#5C636B] hover:text-[#1B2A4E]'
                      }`}
                    >
                      {tf}
                      {tf === 'Pending' && pendingTransfersCount > 0 ? ` (${pendingTransfersCount})` : ''}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="space-y-3">
                {filteredTransfers.length === 0 ? (
                  <p className="py-4 text-center text-[13px] font-semibold text-[#8A919A]">
                    No transfers in this view
                  </p>
                ) : (
                  filteredTransfers.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F2F4F8] p-4"
                    >
                      <div>
                        <p className="font-bold text-[#1B2A4E]">{tr.member}</p>
                        <p className="text-xs text-[#8A919A]">
                          {tr.fromBranch} → {tr.toBranch} · {tr.reason}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs tabular-nums text-[#8A919A]">
                          {tr.date}
                        </span>
                        <StatusPill
                          label={tr.status}
                          variant={tr.status === 'Completed' ? 'active' : 'warning'}
                        />
                        {tr.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleTransferDecision(tr.id, true)}
                              className="rounded-full bg-[#A6CE39] px-3 py-1 text-[11.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTransferDecision(tr.id, false)}
                              className="rounded-full bg-white px-3 py-1 text-[11.5px] font-semibold text-[#B42318] hover:bg-[#E5534B]/10"
                            >
                              Decline
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </SettingsCard>

            <SettingsCard title="Target branch" tooltip="Select a branch before merging or closing it below.">
              <SettingField id="dz-branch" label="Branch">
                <select
                  id="dz-branch"
                  value={dangerTargetBranch?.id ?? ''}
                  onChange={(e) => setDangerTargetId(e.target.value)}
                  className={inputBaseClasses}
                >
                  {branches
                    .filter((b) => !b.isMain)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.status})
                      </option>
                    ))}
                </select>
              </SettingField>
            </SettingsCard>

            {dangerTargetBranch && !dangerTargetBranch.isMain && (
              <div className="space-y-4">
                <DangerZoneCard
                  title="Merge branch"
                  actionLabel="Merge branch"
                  confirmName={dangerTargetBranch.name}
                  tooltip="Combines members and giving history into Ahodwo (Main)."
                  onConfirm={() => {
                    setBranches((prev) =>
                      prev.map((b) =>
                        b.id === dangerTargetBranch.id
                          ? { ...b, status: 'Inactive', membersCount: 0 }
                          : b.isMain
                            ? { ...b, membersCount: b.membersCount + dangerTargetBranch.membersCount }
                            : b,
                      ),
                    );
                    showToast(`${dangerTargetBranch.name} merged into Ahodwo (Main).`);
                  }}
                />
                <DangerZoneCard
                  title="Close branch"
                  actionLabel="Close branch"
                  confirmName={dangerTargetBranch.name}
                  tooltip="Marks this branch inactive while preserving all history."
                  onConfirm={() => {
                    setBranches((prev) =>
                      prev.map((b) =>
                        b.id === dangerTargetBranch.id ? { ...b, status: 'Inactive' } : b,
                      ),
                    );
                    showToast(`${dangerTargetBranch.name} closed.`);
                  }}
                />
              </div>
            )}
          </div>
        )}

        <SettingsAuditFooter lastChanged={lastChanged} />
      </div>

      <StickySaveBar
        dirty={rulesDirty && activeSubTab === 'branch-rules'}
        onDiscard={() => {
          setDraftRules(savedRules);
          setHqExpenseLimit(savedExpenseLimit);
          setHqApproveServices(savedHqApproveServices);
          setHqApproveLeaders(savedHqApproveLeaders);
          showToast('Changes discarded.');
        }}
        onSave={() => {
          setSavedRules(draftRules);
          setSavedExpenseLimit(hqExpenseLimit);
          setSavedHqApproveServices(hqApproveServices);
          setSavedHqApproveLeaders(hqApproveLeaders);
          setLastChanged('Ama Owusu, just now');
          showToast('Branch rules saved.');
        }}
      />

      <AddBranchWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        existingBranches={branches}
        onCreate={(newBranch) => {
          setBranches((prev) => [...prev, newBranch]);
          showToast(`Created ${newBranch.name}.`);
        }}
        onOpenBranch={(id) => setSelectedBranchId(id)}
      />
    </div>
  );
}
