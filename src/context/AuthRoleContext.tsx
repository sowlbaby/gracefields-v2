import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { ROLE_MAP } from '../config/roles';
import { setMember } from '../member/session';
import { RoleConfig, UserRoleId } from '../types';

interface AuthRoleContextValue {
  roleId: UserRoleId;
  role: RoleConfig;
  setRoleId: (nextRole: UserRoleId) => void;
  selectedBranchId: string;
  setSelectedBranchId: (branchId: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

const STORAGE_KEY = 'gracefields_cms_preview_role';

const AuthRoleContext = createContext<AuthRoleContextValue | null>(null);

function getInitialRole(): UserRoleId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as UserRoleId | null;
    if (saved && saved in ROLE_MAP) {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'leadership';
}

export function AuthRoleProvider({ children }: { children: ReactNode }) {
  const [roleId, setRoleIdState] = useState<UserRoleId>(getInitialRole);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  const setRoleId = useCallback((nextRole: UserRoleId) => {
    if (nextRole === 'member') setMember({ session: null, signedOut: false });
    setRoleIdState(nextRole);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextRole);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // One value object per change, so the whole app below does not re-render on every render of this provider.
  const value = useMemo(
    () => ({
      roleId,
      role: ROLE_MAP[roleId],
      setRoleId,
      selectedBranchId,
      setSelectedBranchId,
      searchQuery,
      setSearchQuery,
      sidebarOpen,
      setSidebarOpen,
    }),
    [roleId, setRoleId, selectedBranchId, searchQuery, sidebarOpen],
  );

  return <AuthRoleContext.Provider value={value}>{children}</AuthRoleContext.Provider>;
}

export function useAuthRole(): AuthRoleContextValue {
  const ctx = useContext(AuthRoleContext);
  if (!ctx) {
    throw new Error('useAuthRole must be used within AuthRoleProvider');
  }
  return ctx;
}
