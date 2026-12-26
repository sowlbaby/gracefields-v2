import { accountOf, MemberAccount } from './accounts';
import { useMember } from './session';
import { useSettingValue } from '../settings/useProcessRules';
import { scopeName } from '../settings/branches';

/** The signed in member's account (Kofi for the role switcher's Member persona). */
export function useMemberAccount(): MemberAccount {
  const { session } = useMember();
  return accountOf(session?.userId) ?? accountOf('u-agyemang')!;
}

/** Chat shows for members when the branch has it on. Visitors get Updates instead. */
export function useChatOn(): boolean {
  const a = useMemberAccount();
  const on = useSettingValue<boolean>('portal.chat', scopeName(a.branchId));
  return on && a.kind !== 'visitor';
}
