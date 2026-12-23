import { useMemo, useState } from 'react';
import {
  Baby,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  GitMerge,
  GraduationCap,
  HeartHandshake,
  Layers,
  UserPlus,
} from 'lucide-react';
import {
  INITIAL_PHASE_E_SETTINGS,
  PhaseESettingsState,
} from '../../data/ministrySettingsData';
import {
  AssimilationSubTab,
  AttendanceSubTab,
  ClassesSubTab,
  FollowUpSubTab,
} from './MinistrySettingsPart1';
import {
  ChildrenSubTab,
  GroupsSubTab,
  PastoralCareSubTab,
  ServicesSubTab,
} from './MinistrySettingsPart2';
import {
  SettingsAuditFooter,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type MinistrySubTab =
  | 'assimilation'
  | 'classes'
  | 'visitors-followup'
  | 'attendance-rules'
  | 'groups-setup'
  | 'services-events'
  | 'prayer-care'
  | 'children-ministry';

const BASE_NAV: SubNavItem[] = [
  { id: 'assimilation', label: 'Assimilation', icon: <GitMerge className="h-4 w-4" /> },
  { id: 'classes', label: 'Classes', icon: <GraduationCap className="h-4 w-4" /> },
  { id: 'visitors-followup', label: 'Follow up', icon: <UserPlus className="h-4 w-4" /> },
  { id: 'attendance-rules', label: 'Attendance', icon: <CalendarCheck className="h-4 w-4" /> },
  { id: 'groups-setup', label: 'Groups', icon: <Layers className="h-4 w-4" /> },
  { id: 'services-events', label: 'Services', icon: <CalendarClock className="h-4 w-4" /> },
  { id: 'prayer-care', label: 'Pastoral care', icon: <HeartHandshake className="h-4 w-4" /> },
  { id: 'children-ministry', label: 'Children', icon: <Baby className="h-4 w-4" /> },
];

export function MinistrySettingsSection({
  activeSubTab,
  onChangeSubTab,
}: {
  activeSubTab: MinistrySubTab;
  onChangeSubTab: (tab: MinistrySubTab) => void;
}) {
  const [saved, setSaved] = useState<PhaseESettingsState>(INITIAL_PHASE_E_SETTINGS);
  const [draft, setDraft] = useState<PhaseESettingsState>(INITIAL_PHASE_E_SETTINGS);
  const [lastChanged, setLastChanged] = useState('Ama Owusu, 12 Dec');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(saved),
    [draft, saved]
  );

  const navItems: SubNavItem[] = useMemo(
    () =>
      BASE_NAV.map((item) =>
        item.id === activeSubTab && dirty ? { ...item, badge: 'Unsaved' } : item
      ),
    [activeSubTab, dirty]
  );

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="Ministry"
        items={navItems}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as MinistrySubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {activeSubTab === 'assimilation' && (
          <AssimilationSubTab draft={draft} setDraft={setDraft} />
        )}
        {activeSubTab === 'classes' && (
          <ClassesSubTab draft={draft} setDraft={setDraft} />
        )}
        {activeSubTab === 'visitors-followup' && (
          <FollowUpSubTab draft={draft} setDraft={setDraft} />
        )}
        {activeSubTab === 'attendance-rules' && (
          <AttendanceSubTab draft={draft} setDraft={setDraft} />
        )}
        {activeSubTab === 'groups-setup' && (
          <GroupsSubTab draft={draft} setDraft={setDraft} />
        )}
        {activeSubTab === 'services-events' && (
          <ServicesSubTab draft={draft} setDraft={setDraft} />
        )}
        {activeSubTab === 'prayer-care' && (
          <PastoralCareSubTab draft={draft} setDraft={setDraft} />
        )}
        {activeSubTab === 'children-ministry' && (
          <ChildrenSubTab draft={draft} setDraft={setDraft} />
        )}

        <SettingsAuditFooter lastChanged={lastChanged} />
      </div>

      <StickySaveBar
        dirty={dirty}
        onDiscard={() => {
          setDraft(saved);
          showToast('Changes discarded.');
        }}
        onSave={() => {
          setSaved(draft);
          setLastChanged('Ama Owusu, just now');
          showToast('Ministry settings saved.');
        }}
      />
    </div>
  );
}
