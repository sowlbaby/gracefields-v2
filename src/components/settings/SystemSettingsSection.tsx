import { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  History,
  List,
  Lock,
  Plug,
  Server,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  INITIAL_PHASE_H_SETTINGS,
  PhaseHSettingsState,
} from '../../data/systemSettingsData';
import {
  ImportDataSubTab,
  LookupsSubTab,
  MemberPortalSubTab,
  ReportsSubTab,
  TargetsSubTab,
} from './SystemSettingsPart1';
import {
  AuditLogSubTab,
  IntegrationsSubTab,
  PrivacySubTab,
  SecuritySubTab,
  SystemInfoSubTab,
} from './SystemSettingsPart2';
import {
  SettingsAuditFooter,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type SystemSubTab =
  | 'dashboards-targets'
  | 'scheduled-reports'
  | 'member-portal'
  | 'lookups'
  | 'import-migration'
  | 'integrations'
  | 'security'
  | 'data-privacy'
  | 'audit-log'
  | 'system-info';

const BASE_NAV: SubNavItem[] = [
  { id: 'dashboards-targets', label: 'Targets', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'scheduled-reports', label: 'Reports', icon: <FileSpreadsheet className="h-4 w-4" /> },
  { id: 'member-portal', label: 'Member portal', icon: <Smartphone className="h-4 w-4" /> },
  { id: 'lookups', label: 'Lookups', icon: <List className="h-4 w-4" /> },
  { id: 'import-migration', label: 'Import data', icon: <Upload className="h-4 w-4" /> },
  { id: 'integrations', label: 'Integrations', icon: <Plug className="h-4 w-4" /> },
  { id: 'security', label: 'Security', icon: <Lock className="h-4 w-4" /> },
  { id: 'data-privacy', label: 'Privacy', icon: <Database className="h-4 w-4" /> },
  { id: 'audit-log', label: 'Audit log', icon: <History className="h-4 w-4" /> },
  { id: 'system-info', label: 'System', icon: <Server className="h-4 w-4" /> },
];

export function SystemSettingsSection({
  activeSubTab,
  onChangeSubTab,
}: {
  activeSubTab: SystemSubTab;
  onChangeSubTab: (tab: SystemSubTab) => void;
}) {
  const [saved, setSaved] = useState<PhaseHSettingsState>(INITIAL_PHASE_H_SETTINGS);
  const [draft, setDraft] = useState<PhaseHSettingsState>(INITIAL_PHASE_H_SETTINGS);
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

  const sharedPart1 = { draft, setDraft, showToast };
  const sharedPart2 = {
    draft,
    setDraft,
    showToast,
    onResetDemo: () => {
      setDraft(INITIAL_PHASE_H_SETTINGS);
      setSaved(INITIAL_PHASE_H_SETTINGS);
      setLastChanged('Ama Owusu, just now');
      showToast('System settings reset to defaults.');
    },
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="System"
        items={navItems}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as SystemSubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {activeSubTab === 'dashboards-targets' && <TargetsSubTab {...sharedPart1} />}
        {activeSubTab === 'scheduled-reports' && <ReportsSubTab {...sharedPart1} />}
        {activeSubTab === 'member-portal' && <MemberPortalSubTab {...sharedPart1} />}
        {activeSubTab === 'lookups' && <LookupsSubTab {...sharedPart1} />}
        {activeSubTab === 'import-migration' && <ImportDataSubTab {...sharedPart1} />}
        {activeSubTab === 'integrations' && <IntegrationsSubTab {...sharedPart2} />}
        {activeSubTab === 'security' && <SecuritySubTab {...sharedPart2} />}
        {activeSubTab === 'data-privacy' && <PrivacySubTab {...sharedPart2} />}
        {activeSubTab === 'audit-log' && <AuditLogSubTab {...sharedPart2} />}
        {activeSubTab === 'system-info' && <SystemInfoSubTab {...sharedPart2} />}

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
          showToast('System settings saved.');
        }}
      />
    </div>
  );
}
