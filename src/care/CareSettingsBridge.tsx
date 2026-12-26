import { useEffect } from 'react';
import { useSettingValue } from '../settings/useProcessRules';
import { DEMO_USERS } from '../settings/people';
import { SAMPLE_CARE_CONFIG } from './sample';
import { setCareConfig } from './store';

const idOf = (name: string | undefined, fallback: string) => DEMO_USERS.find((u) => u.name.trim().toLowerCase() === (name ?? '').trim().toLowerCase())?.id ?? fallback;

/** The safeguarding lead (Communication settings) and deputy (Prayer settings) decide who receives a concern. */
export function CareSettingsBridge() {
  const lead = useSettingValue<string>('comm.safeguardingLead');
  const deputy = useSettingValue<string>('care.safeguardingDeputy');
  const limit = useSettingValue<number>('care.welfareBranchLimit');
  useEffect(() => {
    setCareConfig({ safeguardingLeadId: idOf(lead, SAMPLE_CARE_CONFIG.safeguardingLeadId), safeguardingDeputyId: idOf(deputy, SAMPLE_CARE_CONFIG.safeguardingDeputyId), welfareBranchLimit: Math.round((limit ?? 2000) * 100) });
  }, [lead, deputy, limit]);
  return null;
}
