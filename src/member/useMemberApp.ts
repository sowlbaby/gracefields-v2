import { accountOf, MemberAccount } from './accounts';
import { useMember } from './session';
import { useSettingValue } from '../settings/useProcessRules';
import { scopeName } from '../settings/branches';
import { useSettings } from '../context/SettingsContext';
import { isFeatureOn } from '../settings/resolver';
import { ScopeId } from '../settings/types';

/** The signed in member's account (Kofi for the role switcher's Member persona). */
export function useMemberAccount(): MemberAccount {
  const { session } = useMember();
  return accountOf(session?.userId) ?? accountOf('u-agyemang')!;
}

/** Chat shows for members when the branch has it on. Visitors get Updates instead. */
export function useChatOn(): boolean {
  const a = useMemberAccount();
  const on = useSettingValue<boolean>('portal.chat', scopeName(a.branchId));
  const { state } = useSettings();
  return on && a.kind !== 'visitor' && isFeatureOn(state, 'communication', a.branchId as ScopeId);
}

/** The Settings feature behind each member page. Tabs not listed are part of the portal itself. */
const TAB_FEATURE: Record<string, string> = {
  services: 'services', service: 'services', duties: 'services.rosters',
  checkin: 'attendance.self', attendance: 'attendance',
  events: 'events', event: 'events', register: 'events.registration',
  children: 'children', groups: 'groups', prayer: 'prayer', journey: 'assimilation',
  giving: 'finance', give: 'finance', chat: 'communication', bible: 'dailyWord', word: 'dailyWord', devotional: 'dailyWord', verse: 'dailyWord', plans: 'dailyWord', journal: 'dailyWord', myverses: 'dailyWord', reminder: 'dailyWord', together: 'dailyWord.together', ask: 'dailyWord.questions',
};

/** Check 11: a feature switched off for the member's branch disappears, and its address does not open. */
export function useTabOn(): (tab: string) => boolean {
  const a = useMemberAccount();
  const { state } = useSettings();
  return (tab) => !TAB_FEATURE[tab] || isFeatureOn(state, TAB_FEATURE[tab], a.branchId as ScopeId);
}
