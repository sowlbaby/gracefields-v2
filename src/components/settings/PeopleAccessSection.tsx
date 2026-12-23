import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  History,
  KeyRound,
  MoreVertical,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
} from 'lucide-react';
import {
  BRANCH_OPTIONS,
  CmsUserRecord,
  CmsUserStatus,
  DATA_SCOPES,
  INITIAL_CMS_USERS,
  INITIAL_ROLES,
  PERMISSION_COLUMNS,
  PermissionAction,
  RoleDefinition,
} from '../../data/peopleSettingsData';
import { GfSegmented, GfToggle, Modal, StatusPill, inputBaseClasses } from '../ui';
import { InviteUserWizard } from './InviteUserWizard';
import {
  SettingField,
  SettingsAuditFooter,
  SettingsCard,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type PeopleAccessSubTab = 'users-access' | 'roles-permissions';

const BASE_NAV: SubNavItem[] = [
  { id: 'users-access', label: 'Users & access', icon: <UserCog className="h-4 w-4" /> },
  { id: 'roles-permissions', label: 'Roles matrix', icon: <ShieldCheck className="h-4 w-4" /> },
];

function userStatusVariant(status: CmsUserStatus) {
  if (status === 'Active') return 'active' as const;
  if (status === 'Invited') return 'warning' as const;
  return 'neutral' as const;
}

export function PeopleAccessSection({
  activeSubTab,
  onChangeSubTab,
}: {
  activeSubTab: PeopleAccessSubTab;
  onChangeSubTab: (tab: PeopleAccessSubTab) => void;
}) {
  // Users state
  const [users, setUsers] = useState<CmsUserRecord[]>(INITIAL_CMS_USERS);
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CmsUserStatus>('All');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  // User modals
  const [historyUser, setHistoryUser] = useState<CmsUserRecord | null>(null);
  const [editUser, setEditUser] = useState<CmsUserRecord | null>(null);
  const [editRoleId, setEditRoleId] = useState('');
  const [editBranch, setEditBranch] = useState('');
  const [resetUser, setResetUser] = useState<CmsUserRecord | null>(null);

  // Roles state (with dirty tracking)
  const [savedRoles, setSavedRoles] = useState<RoleDefinition[]>(INITIAL_ROLES);
  const [draftRoles, setDraftRoles] = useState<RoleDefinition[]>(INITIAL_ROLES);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(INITIAL_ROLES[0].id);
  const [lastChanged, setLastChanged] = useState('Ama Owusu, 12 Dec');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const rolesDirty = useMemo(
    () => JSON.stringify(draftRoles) !== JSON.stringify(savedRoles),
    [draftRoles, savedRoles]
  );

  const navItems: SubNavItem[] = useMemo(
    () =>
      BASE_NAV.map((item) =>
        item.id === 'roles-permissions' && rolesDirty
          ? { ...item, badge: 'Unsaved' }
          : item
      ),
    [rolesDirty]
  );

  const selectedRole = useMemo(
    () => draftRoles.find((r) => r.id === selectedRoleId) ?? draftRoles[0],
    [draftRoles, selectedRoleId]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      if (roleFilter !== 'All' && u.roleId !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.roleName.toLowerCase().includes(q) ||
        u.branch.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, statusFilter, roleFilter]);

  const userCountsByRole = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of users) {
      map.set(u.roleId, (map.get(u.roleId) ?? 0) + 1);
    }
    return map;
  }, [users]);

  const activeUsersCount = users.filter((u) => u.status === 'Active').length;
  const twoFactorCount = users.filter((u) => u.twoFactorEnabled).length;
  const invitedCount = users.filter((u) => u.status === 'Invited').length;

  const selectedPermCount = useMemo(() => {
    if (!selectedRole) return { enabled: 0, total: 0 };
    const total = selectedRole.matrix.length * PERMISSION_COLUMNS.length;
    const enabled = selectedRole.matrix.reduce(
      (sum, row) =>
        sum + PERMISSION_COLUMNS.filter((c) => row[c.key]).length,
      0
    );
    return { enabled, total };
  }, [selectedRole]);

  const updateSelectedRole = (updater: (role: RoleDefinition) => RoleDefinition) => {
    setDraftRoles((prev) =>
      prev.map((r) => (r.id === selectedRole.id ? updater(r) : r))
    );
  };

  const handleTogglePermission = (moduleId: string, action: PermissionAction) => {
    updateSelectedRole((role) => ({
      ...role,
      matrix: role.matrix.map((row) =>
        row.moduleId === moduleId ? { ...row, [action]: !row[action] } : row
      ),
    }));
  };

  const handleToggleRowAll = (moduleId: string) => {
    updateSelectedRole((role) => ({
      ...role,
      matrix: role.matrix.map((row) => {
        if (row.moduleId !== moduleId) return row;
        const allOn = PERMISSION_COLUMNS.every((c) => row[c.key]);
        return {
          ...row,
          view: !allOn,
          create: !allOn,
          edit: !allOn,
          delete: !allOn,
          approve: !allOn,
          export: !allOn,
        };
      }),
    }));
  };

  const handleToggleColumnAll = (action: PermissionAction) => {
    const allOn = selectedRole.matrix.every((r) => r[action]);
    updateSelectedRole((role) => ({
      ...role,
      matrix: role.matrix.map((row) => ({ ...row, [action]: !allOn })),
    }));
  };

  const handleDuplicateRole = () => {
    const copyId = `custom-${Date.now()}`;
    const copy: RoleDefinition = {
      ...selectedRole,
      id: copyId,
      name: `${selectedRole.name} Copy`,
      isSystem: false,
      tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
      sensitive: { ...selectedRole.sensitive },
      matrix: selectedRole.matrix.map((row) => ({ ...row })),
    };
    setDraftRoles((prev) => [...prev, copy]);
    setSelectedRoleId(copyId);
    showToast(`Duplicated ${selectedRole.name}.`);
  };

  const handleDeleteCustomRole = () => {
    if (selectedRole.isSystem) return;
    const remaining = draftRoles.filter((r) => r.id !== selectedRole.id);
    setDraftRoles(remaining);
    setSelectedRoleId(remaining[0].id);
    showToast(`Removed ${selectedRole.name}.`);
  };

  const handleOpenEditUser = (u: CmsUserRecord) => {
    setOpenMenuId(null);
    setEditUser(u);
    setEditRoleId(u.roleId);
    setEditBranch(u.branch);
  };

  const handleSaveEditUser = () => {
    if (!editUser) return;
    const targetRole = draftRoles.find((r) => r.id === editRoleId) ?? savedRoles[0];
    setUsers((prev) =>
      prev.map((u) =>
        u.id === editUser.id
          ? {
              ...u,
              roleId: targetRole.id,
              roleName: targetRole.name,
              branch:
                targetRole.scope === 'All branches' ? 'All branches' : editBranch,
            }
          : u
      )
    );
    setEditUser(null);
    setLastChanged('Ama Owusu, just now');
    showToast(`Updated access for ${editUser.name}.`);
  };

  const handleToggleUserStatus = (u: CmsUserRecord) => {
    setOpenMenuId(null);
    const nextStatus: CmsUserStatus =
      u.status === 'Deactivated' ? 'Active' : 'Deactivated';
    setUsers((prev) =>
      prev.map((item) =>
        item.id === u.id ? { ...item, status: nextStatus } : item
      )
    );
    setLastChanged('Ama Owusu, just now');
    showToast(
      nextStatus === 'Active'
        ? `Reactivated ${u.name}.`
        : `Deactivated ${u.name}.`
    );
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="People & access"
        items={navItems}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as PeopleAccessSubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {/* === 1. USERS & ACCESS === */}
        {activeSubTab === 'users-access' && (
          <div className="space-y-5">
            {/* Compact KPI Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="gf-card flex items-center gap-3.5 p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E]">
                  <UserCog className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[22px] font-extrabold leading-tight tabular-nums text-[#1B2A4E]">
                    {activeUsersCount}
                  </p>
                  <p className="text-xs font-semibold text-[#8A919A]">
                    Active users
                  </p>
                </div>
              </div>
              <div className="gf-card flex items-center gap-3.5 p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#3BA776]/14 text-[#237550]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[22px] font-extrabold leading-tight tabular-nums text-[#1B2A4E]">
                    {twoFactorCount}/{users.length}
                  </p>
                  <p className="text-xs font-semibold text-[#8A919A]">
                    2FA enabled
                  </p>
                </div>
              </div>
              <div className="gf-card flex items-center gap-3.5 p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#F0A23B]/15 text-[#9A5B06]">
                  <UserPlus className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[22px] font-extrabold leading-tight tabular-nums text-[#1B2A4E]">
                    {invitedCount}
                  </p>
                  <p className="text-xs font-semibold text-[#8A919A]">
                    Pending invites
                  </p>
                </div>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users"
                    className="gf-soft-shadow min-h-[42px] w-full rounded-full bg-white pl-10 pr-4 text-[13px] font-medium text-[#1B2A4E] placeholder:text-[#8A919A] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/30"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Active', 'Invited', 'Deactivated'] as const).map(
                    (st) => (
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
                    )
                  )}
                </div>

                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="gf-input min-h-[38px] w-auto rounded-full py-1.5 pl-4 pr-9 text-xs font-bold"
                >
                  <option value="All">All roles</option>
                  {draftRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] hover:bg-[#96BC2F]"
              >
                <UserPlus className="h-4 w-4" strokeWidth={2.5} />
                Invite user
              </button>
            </div>

            {/* Users Table */}
            {filteredUsers.length === 0 ? (
              <div className="gf-card flex flex-col items-center justify-center py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E8ECF5] text-[#1B2A4E]">
                  <UserCog className="h-6 w-6" />
                </span>
                <p className="mt-4 text-[16px] font-bold text-[#1B2A4E]">
                  No users found
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setUserSearch('');
                    setStatusFilter('All');
                    setRoleFilter('All');
                  }}
                  className="mt-4 rounded-full bg-[#A6CE39] px-5 py-2 text-[13px] font-bold text-[#1B2A4E]"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <section className="gf-card overflow-x-auto p-6">
                <table className="w-full min-w-[760px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                      <th className="pb-3 font-semibold">User</th>
                      <th className="pb-3 font-semibold">Role</th>
                      <th className="pb-3 font-semibold">Branch</th>
                      <th className="pb-3 font-semibold">Last active</th>
                      <th className="pb-3 font-semibold">2FA</th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6DCE8]">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-[#F8F9FC]">
                        <td className="py-3.5">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[11.5px] font-extrabold ${u.avatarTone}`}
                            >
                              {u.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#1B2A4E]">
                                {u.name}
                              </p>
                              <p className="truncate text-[11.5px] text-[#8A919A]">
                                {u.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <span className="rounded-full bg-[#E8ECF5] px-2.5 py-1 text-[11.5px] font-bold text-[#1B2A4E]">
                            {u.roleName}
                          </span>
                        </td>
                        <td className="py-3.5 font-medium text-[#363F48]">
                          {u.branch}
                        </td>
                        <td className="py-3.5 tabular-nums text-[#8A919A]">
                          {u.lastActive}
                        </td>
                        <td className="py-3.5">
                          {u.twoFactorEnabled ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#3BA776]/14 px-2.5 py-1 text-[11px] font-bold text-[#237550]">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              On
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A23B]/15 px-2.5 py-1 text-[11px] font-bold text-[#9A5B06]">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Off
                            </span>
                          )}
                        </td>
                        <td className="py-3.5">
                          <StatusPill
                            label={u.status}
                            variant={userStatusVariant(u.status)}
                          />
                        </td>
                        <td className="relative py-3.5 text-right">
                          <button
                            type="button"
                            aria-label={`Actions for ${u.name}`}
                            onClick={() =>
                              setOpenMenuId((cur) =>
                                cur === u.id ? null : u.id
                              )
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#8A919A] hover:bg-[#F2F4F8] hover:text-[#1B2A4E]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {openMenuId === u.id && (
                            <div className="gf-card absolute right-4 top-12 z-30 w-44 p-1.5 text-left text-[12.5px]">
                              <button
                                type="button"
                                onClick={() => handleOpenEditUser(u)}
                                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                              >
                                <UserCog className="h-3.5 w-3.5" />
                                Edit access
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setResetUser(u);
                                }}
                                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                Reset access
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setHistoryUser(u);
                                }}
                                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                              >
                                <History className="h-3.5 w-3.5" />
                                Login history
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleUserStatus(u)}
                                className={`flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-semibold ${
                                  u.status === 'Deactivated'
                                    ? 'text-[#237550] hover:bg-[#3BA776]/10'
                                    : 'text-[#E5534B] hover:bg-[#E5534B]/10'
                                }`}
                              >
                                <Shield className="h-3.5 w-3.5" />
                                {u.status === 'Deactivated'
                                  ? 'Reactivate'
                                  : 'Deactivate'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        )}

        {/* === 2. ROLES & PERMISSIONS MATRIX === */}
        {activeSubTab === 'roles-permissions' && selectedRole && (
          <div className="space-y-6">
            {/* Role cards grid (all 13 roles + custom copies) */}
            <SettingsCard
              title="Roles"
              tooltip="Select a role to view or adjust scope, sensitive fields, and module permissions."
              action={
                <span className="rounded-full bg-[#E8ECF5] px-3 py-1 text-[11.5px] font-bold text-[#1B2A4E] tabular-nums">
                  {draftRoles.length} roles
                </span>
              }
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {draftRoles.map((role) => {
                  const active = role.id === selectedRole.id;
                  const count = userCountsByRole.get(role.id) ?? 0;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => setSelectedRoleId(role.id)}
                      className={`flex items-center justify-between gap-2.5 rounded-[16px] p-3.5 text-left transition-all ${
                        active
                          ? 'bg-[#1B2A4E] text-white shadow-[0_8px_22px_rgba(27,42,78,0.22)] ring-2 ring-[#A6CE39]'
                          : 'bg-[#F6F8FC] text-[#1B2A4E] hover:bg-[#E8ECF5]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] ${
                            active
                              ? 'bg-[#A6CE39] text-[#1B2A4E]'
                              : role.tint
                          }`}
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold">
                            {role.name}
                          </p>
                          <p
                            className={`truncate text-[11px] font-medium ${
                              active ? 'text-white/75' : 'text-[#8A919A]'
                            }`}
                          >
                            {role.scope}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${
                          active
                            ? 'bg-white/15 text-[#A6CE39]'
                            : 'bg-white text-[#2B4373]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </SettingsCard>

            {/* Selected Role Header */}
            <div className="gf-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-3.5">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] ${selectedRole.tint}`}
                >
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[18px] font-bold text-[#1B2A4E]">
                      {selectedRole.name}
                    </h3>
                    <StatusPill label={selectedRole.scope} variant="info" />
                    <span className="rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
                      {selectedPermCount.enabled}/{selectedPermCount.total} allowed
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#8A919A]">
                    {selectedRole.isSystem ? 'System role' : 'Custom role'} ·{' '}
                    {userCountsByRole.get(selectedRole.id) ?? 0} assigned
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!selectedRole.isSystem && (
                  <button
                    type="button"
                    onClick={handleDeleteCustomRole}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#E5534B]/12 px-4 text-[12.5px] font-bold text-[#B42318] hover:bg-[#E5534B]/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDuplicateRole}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] hover:bg-[#96BC2F]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate role
                </button>
              </div>
            </div>

            {/* Scope + Sensitive Access (two small side-by-side cards) */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <SettingsCard
                title="Data scope"
                tooltip="Limits how wide a user can view records across campuses and groups."
              >
                <GfSegmented
                  options={DATA_SCOPES}
                  value={selectedRole.scope}
                  onChange={(nextScope) =>
                    updateSelectedRole((role) => ({ ...role, scope: nextScope }))
                  }
                  columns={2}
                />
              </SettingsCard>

              <SettingsCard
                title="Sensitive access"
                tooltip="Protected fields hidden by default unless explicitly granted."
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <GfToggle
                    checked={selectedRole.sensitive.pastoralNotes}
                    onChange={(v) =>
                      updateSelectedRole((role) => ({
                        ...role,
                        sensitive: { ...role.sensitive, pastoralNotes: v },
                      }))
                    }
                    label="Pastoral notes"
                  />
                  <GfToggle
                    checked={selectedRole.sensitive.privatePrayer}
                    onChange={(v) =>
                      updateSelectedRole((role) => ({
                        ...role,
                        sensitive: { ...role.sensitive, privatePrayer: v },
                      }))
                    }
                    label="Private prayer"
                  />
                  <GfToggle
                    checked={selectedRole.sensitive.givingRecords}
                    onChange={(v) =>
                      updateSelectedRole((role) => ({
                        ...role,
                        sensitive: { ...role.sensitive, givingRecords: v },
                      }))
                    }
                    label="Giving records"
                  />
                  <GfToggle
                    checked={selectedRole.sensitive.contactDetails}
                    onChange={(v) =>
                      updateSelectedRole((role) => ({
                        ...role,
                        sensitive: { ...role.sensitive, contactDetails: v },
                      }))
                    }
                    label="Contact details"
                  />
                </div>
              </SettingsCard>
            </div>

            {/* Permission Matrix */}
            <SettingsCard
              title="Permission matrix"
              tooltip="Click any column header or module row button to toggle multiple boxes at once."
              action={
                <button
                  type="button"
                  onClick={() => {
                    const orig = savedRoles.find((r) => r.id === selectedRole.id);
                    if (orig) {
                      updateSelectedRole(() => ({
                        ...orig,
                        sensitive: { ...orig.sensitive },
                        matrix: orig.matrix.map((row) => ({ ...row })),
                      }));
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-3 py-1 text-[11.5px] font-bold text-[#363F48] hover:bg-[#E8ECF5] hover:text-[#1B2A4E]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Revert role
                </button>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                      <th className="pb-3 font-semibold">Module</th>
                      {PERMISSION_COLUMNS.map((col) => (
                        <th key={col.key} className="pb-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleColumnAll(col.key)}
                            className="rounded-full px-2.5 py-1 text-[12px] font-bold text-[#2B4373] transition-colors hover:bg-[#E8ECF5]"
                            title={`Toggle all ${col.label}`}
                          >
                            {col.label}
                          </button>
                        </th>
                      ))}
                      <th className="pb-3 text-right font-semibold">All</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6DCE8]">
                    {selectedRole.matrix.map((row) => {
                      const allOn = PERMISSION_COLUMNS.every((c) => row[c.key]);
                      return (
                        <tr key={row.moduleId} className="hover:bg-[#F8F9FC]">
                          <td className="py-3 font-semibold text-[#1B2A4E]">
                            {row.module}
                          </td>
                          {PERMISSION_COLUMNS.map((col) => (
                            <td key={col.key} className="py-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`${selectedRole.name} ${row.module} ${col.label}`}
                                checked={row[col.key]}
                                onChange={() =>
                                  handleTogglePermission(row.moduleId, col.key)
                                }
                                className="gf-checkbox"
                              />
                            </td>
                          ))}
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleRowAll(row.moduleId)}
                              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                allOn
                                  ? 'bg-[#1B2A4E] text-[#A6CE39]'
                                  : 'bg-[#F2F4F8] text-[#5C636B] hover:bg-[#E8ECF5] hover:text-[#1B2A4E]'
                              }`}
                            >
                              {allOn ? 'Full' : 'Set'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SettingsCard>
          </div>
        )}

        <SettingsAuditFooter lastChanged={lastChanged} />
      </div>

      {/* Sticky Save Bar (visible only when Roles Matrix has unsaved edits) */}
      <StickySaveBar
        dirty={rolesDirty && activeSubTab === 'roles-permissions'}
        onDiscard={() => {
          setDraftRoles(savedRoles);
          if (!savedRoles.some((r) => r.id === selectedRoleId)) {
            setSelectedRoleId(savedRoles[0].id);
          }
          showToast('Changes discarded.');
        }}
        onSave={() => {
          setSavedRoles(draftRoles);
          setLastChanged('Ama Owusu, just now');
          showToast('Roles & permissions saved.');
        }}
      />

      {/* Invite User 3-Step Wizard */}
      <InviteUserWizard
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roles={draftRoles}
        onInvite={(newUser) => {
          setUsers((prev) => [newUser, ...prev]);
          setLastChanged('Ama Owusu, just now');
          showToast(`Invite sent to ${newUser.name}.`);
        }}
      />

      {/* Login History Modal */}
      <Modal
        open={Boolean(historyUser)}
        onClose={() => setHistoryUser(null)}
        eyebrow="Security Log"
        title={historyUser ? `${historyUser.name} · Login history` : 'Login history'}
        icon={<History className="h-5 w-5" />}
        footer={
          <button
            type="button"
            onClick={() => setHistoryUser(null)}
            className="min-h-[40px] rounded-full bg-[#1B2A4E] px-6 text-[13px] font-bold text-white"
          >
            Close
          </button>
        }
      >
        {historyUser && historyUser.loginHistory.length === 0 ? (
          <div className="rounded-[16px] bg-[#F6F8FC] py-10 text-center text-[13.5px] font-medium text-[#8A919A]">
            No sign-in sessions yet.
          </div>
        ) : (
          <div className="space-y-3">
            {historyUser?.loginHistory.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F6F8FC] p-4"
              >
                <div>
                  <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                    {entry.device}
                  </p>
                  <p className="mt-0.5 text-xs text-[#8A919A]">
                    {entry.location} · IP {entry.ip}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusPill
                    label={entry.status}
                    variant={entry.status === 'Success' ? 'active' : 'danger'}
                  />
                  <span className="text-[11px] tabular-nums text-[#8A919A]">
                    {entry.timestamp}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Edit User Access Modal */}
      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        eyebrow="Access Control"
        title={editUser ? `Edit ${editUser.name}` : 'Edit access'}
        icon={<UserCog className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditUser(null)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEditUser}
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Save access
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <SettingField id="edit-role" label="Assigned role">
            <select
              id="edit-role"
              value={editRoleId}
              onChange={(e) => setEditRoleId(e.target.value)}
              className={inputBaseClasses}
            >
              {draftRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.scope})
                </option>
              ))}
            </select>
          </SettingField>
          <SettingField id="edit-branch" label="Branch scope">
            <select
              id="edit-branch"
              value={editBranch}
              onChange={(e) => setEditBranch(e.target.value)}
              className={inputBaseClasses}
            >
              {BRANCH_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </SettingField>
        </div>
      </Modal>

      {/* Reset Access Confirm Modal */}
      <Modal
        open={Boolean(resetUser)}
        onClose={() => setResetUser(null)}
        eyebrow="Security Action"
        title="Reset access"
        icon={<KeyRound className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setResetUser(null)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (resetUser) {
                  showToast(`Password & 2FA reset link sent to ${resetUser.name}.`);
                }
                setResetUser(null);
              }}
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Send reset link
            </button>
          </>
        }
      >
        <p className="text-[13.5px] text-[#363F48]">
          Send a fresh password reset and 2FA re-enrolment link to{' '}
          <strong className="text-[#1B2A4E]">{resetUser?.name}</strong> (
          {resetUser?.email})?
        </p>
      </Modal>
    </div>
  );
}
