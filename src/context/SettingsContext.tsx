import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useAuthRole } from './AuthRoleContext';
import { accessOf, SEED_ACCESS } from '../settings/access';
import { accountOf, memberUser } from '../member/accounts';
import { useMember } from '../member/session';
import { LEGACY_USER } from '../settings/people';
import { syncBranches } from '../settings/org';
import { AccessDecision, can, getSetting, hiddenNavIds, isFeatureOn, RecordContext, Resource } from '../settings/resolver';
import { SEED_STATE } from '../settings/seed';
import { Actor, createSettingsStore, SettingsStore, StoreState } from '../settings/store';
import { Action, BranchId, DemoUser, ResolvedSetting, ScopeId } from '../settings/types';

/**
 * React side of the settings service. Screens read values through useSetting,
 * useFeature and useCan; they never import defaults directly.
 */

const STORAGE_KEY = 'gf_settings_v1';

interface SettingsContextValue {
  store: SettingsStore;
  state: StoreState;
  user: DemoUser;
  actor: Actor;
  /** Another admin published while you had drafts open. */
  externalUpdate: boolean;
  clearExternalUpdate: () => void;
  resetDemo: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/** Data saved before a preview persona was added lacks that person (and their role), so add them from the seed. */
function withPersonas(s: StoreState): StoreState {
  if (!s.access) return s;
  const ids = new Set(s.access.users.map((u) => u.id));
  const add = SEED_ACCESS.users.filter((u) => Object.values(LEGACY_USER).includes(u.id) && !ids.has(u.id));
  if (!add.length) return s;
  const roleIds = new Set(s.access.roles.map((r) => r.id));
  const roles = SEED_ACCESS.roles.filter((r) => !roleIds.has(r.id) && add.some((u) => u.assignments.some((a) => a.roleId === r.id)));
  return { ...s, access: { ...s.access, users: [...s.access.users, ...add], roles: [...s.access.roles, ...roles] } };
}

function loadInitial(): StoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreState;
      if (typeof parsed.rev === 'number' && Array.isArray(parsed.versions)) {
        syncBranches(parsed);
        return withPersonas(parsed);
      }
    }
  } catch {
    // Storage blocked or corrupt: start from the seed.
  }
  return SEED_STATE;
}

function save(s: StoreState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage errors; the session still works in memory.
  }
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const browser = /Firefox/.test(ua) ? 'Firefox' : /Edg/.test(ua) ? 'Edge' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'device';
  return `${browser} on ${os}`;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { roleId } = useAuthRole();
  const [store] = useState(() => createSettingsStore(loadInitial(), save));
  const [state, setState] = useState<StoreState>(store.get());
  const [externalUpdate, setExternalUpdate] = useState(false);

  useEffect(() => {
    const off = store.subscribe(setState);
    return () => {
      off();
    };
  }, [store]);

  // Scheduled changes go live when their date comes.
  useEffect(() => {
    store.applyDue();
    const t = window.setInterval(() => store.applyDue(), 60_000);
    return () => window.clearInterval(t);
  }, [store]);

  // Two admins at once: take the newer published state, keep our own drafts so publish can detect the clash.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const next = JSON.parse(e.newValue) as StoreState;
        const mine = store.get();
        if (next.rev > mine.rev) {
          store.replace({ ...next, drafts: mine.drafts });
          if (mine.drafts.length) setExternalUpdate(true);
        }
      } catch {
        // ignore malformed values
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [store]);

  // Users live in the settings store so suspending or changing roles takes effect straight away.
  const users = accessOf(state).users;
  // In the member app, the person who signed in (Kofi for the Member persona).
  const member = useMember();
  const account = roleId === 'member' ? accountOf(member.session?.userId) : undefined;
  const user = useMemo(
    () => (account && account.userId !== LEGACY_USER.member ? memberUser(account) : users.find((u) => u.id === LEGACY_USER[roleId]) ?? users[0]),
    [account, users, roleId],
  );
  const actor = useMemo(() => ({ name: user.name, device: deviceLabel(), userId: user.id }), [user.name, user.id]);

  const value: SettingsContextValue = {
    store,
    state,
    user,
    actor,
    externalUpdate,
    clearExternalUpdate: () => setExternalUpdate(false),
    resetDemo: () => {
      store.replace(SEED_STATE);
      save(SEED_STATE);
    },
  };

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

/** Dashboard and screens use 'all' for the church wide view. */
const toScope = (branch: string | undefined): ScopeId => (!branch || branch === 'all' ? 'church' : (branch as ScopeId));

export function useSetting<T = ResolvedSetting['value']>(key: string, branch?: string): T {
  const { state } = useSettings();
  return getSetting(state, key, toScope(branch)).value as T;
}

export function useResolvedSetting(key: string, scope: ScopeId): ResolvedSetting {
  const { state } = useSettings();
  return getSetting(state, key, scope);
}

export function useFeature(featureId: string, branch?: string): boolean {
  const { state } = useSettings();
  return isFeatureOn(state, featureId, toScope(branch));
}

export function useCan(action: Action, resource: Resource, branch?: string, record?: RecordContext): AccessDecision {
  const { state, user } = useSettings();
  return can(state, user, action, resource, toScope(branch), { record });
}

/**
 * The branch whose features shape the menu for the signed in person: their own branch when all
 * their roles sit in one branch, otherwise the church default.
 */
export function useMenuScope(): ScopeId {
  const { user } = useSettings();
  if (user.assignments.some((a) => a.scope === 'all')) return 'church';
  const branches = [...new Set(user.assignments.map((a) => a.branchId).filter((b): b is BranchId => !!b && b !== 'hq'))];
  return branches.length === 1 ? branches[0] : 'church';
}

/** Is a feature on where this person works? Hides menus, tabs and routes when it is off. */
export function useFeatureHere(featureId: string): boolean {
  const { state } = useSettings();
  return isFeatureOn(state, featureId, useMenuScope());
}

export function useHiddenNav(): Set<string> {
  const { state } = useSettings();
  const scope = useMenuScope();
  return useMemo(() => hiddenNavIds(state, scope), [state, scope]);
}
