import { DragEvent, FormEvent, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  GripVertical,
  IdCard,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CUSTOM_FIELD_TARGETS,
  CUSTOM_FIELD_TYPES,
  CustomFieldRecord,
  CustomFieldTarget,
  CustomFieldType,
  INITIAL_PHASE_D_SETTINGS,
  PhaseDSettingsState,
  ROLE_VISIBILITY_CHIPS,
  formatMembershipPreview,
  simulateActivityDistribution,
} from '../../data/membershipSettingsData';
import {
  GfSegmented,
  GfToggle,
  Modal,
  StatusPill,
  inputBaseClasses,
} from '../ui';
import {
  SettingField,
  SettingsAuditFooter,
  SettingsCard,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type MembershipSubTab =
  | 'membership-setup'
  | 'activity-rules'
  | 'custom-fields'
  | 'families';

const BASE_NAV: SubNavItem[] = [
  { id: 'membership-setup', label: 'Membership', icon: <IdCard className="h-4 w-4" /> },
  { id: 'activity-rules', label: 'Activity rules', icon: <Activity className="h-4 w-4" /> },
  { id: 'custom-fields', label: 'Custom fields', icon: <SlidersHorizontal className="h-4 w-4" /> },
  { id: 'families', label: 'Households', icon: <Users className="h-4 w-4" /> },
];

export function MembershipSettingsSection({
  activeSubTab,
  onChangeSubTab,
}: {
  activeSubTab: MembershipSubTab;
  onChangeSubTab: (tab: MembershipSubTab) => void;
}) {
  const [saved, setSaved] = useState<PhaseDSettingsState>(INITIAL_PHASE_D_SETTINGS);
  const [draft, setDraft] = useState<PhaseDSettingsState>(INITIAL_PHASE_D_SETTINGS);
  const [lastChanged, setLastChanged] = useState('Ama Owusu, 12 Dec');
  const [toast, setToast] = useState<string | null>(null);

  // Membership quick-add inputs
  const [newCategory, setNewCategory] = useState('');
  const [newStatus, setNewStatus] = useState('');

  // Custom fields UI state
  const [cfSearch, setCfSearch] = useState('');
  const [cfTargetFilter, setCfTargetFilter] = useState<'All' | CustomFieldTarget>('All');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [cfModalOpen, setCfModalOpen] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState<CustomFieldType>('Text');
  const [cfTarget, setCfTarget] = useState<CustomFieldTarget>('Member');
  const [cfRequired, setCfRequired] = useState(false);
  const [cfOptionsText, setCfOptionsText] = useState('');
  const [cfRoles, setCfRoles] = useState<string[]>(['All staff']);

  // Household quick-add inputs
  const [newRelLabel, setNewRelLabel] = useState('');
  const [newRelRecip, setNewRelRecip] = useState('');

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

  const idPreview = useMemo(
    () => formatMembershipPreview(draft.membership),
    [draft.membership]
  );

  const sim = useMemo(
    () => simulateActivityDistribution(draft.activity),
    [draft.activity]
  );

  const filteredFields = useMemo(() => {
    const q = cfSearch.trim().toLowerCase();
    return draft.customFields.filter((f) => {
      if (cfTargetFilter !== 'All' && f.target !== cfTargetFilter) return false;
      if (!q) return true;
      return (
        f.label.toLowerCase().includes(q) ||
        f.type.toLowerCase().includes(q) ||
        f.target.toLowerCase().includes(q)
      );
    });
  }, [draft.customFields, cfSearch, cfTargetFilter]);

  /* === Membership handlers === */
  const handleAddCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    setDraft((prev) => ({
      ...prev,
      membership: {
        ...prev.membership,
        categories: [
          ...prev.membership.categories,
          {
            id: `cat-${Date.now()}`,
            label: newCategory.trim(),
            color: '#2B4373',
            active: true,
          },
        ],
      },
    }));
    setNewCategory('');
  };

  const handleAddStatus = (e: FormEvent) => {
    e.preventDefault();
    if (!newStatus.trim()) return;
    setDraft((prev) => ({
      ...prev,
      membership: {
        ...prev.membership,
        statuses: [
          ...prev.membership.statuses,
          {
            id: `st-${Date.now()}`,
            label: newStatus.trim(),
            color: '#3BA776',
            active: true,
          },
        ],
      },
    }));
    setNewStatus('');
  };

  /* === Custom field drag & reorder === */
  const reorderFields = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setDraft((prev) => {
      const list = [...prev.customFields];
      const fromIdx = list.findIndex((i) => i.id === fromId);
      const toIdx = list.findIndex((i) => i.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, customFields: list };
    });
  };

  const moveFieldByStep = (id: string, delta: -1 | 1) => {
    setDraft((prev) => {
      const list = [...prev.customFields];
      const idx = list.findIndex((i) => i.id === id);
      const target = idx + delta;
      if (idx === -1 || target < 0 || target >= list.length) return prev;
      const [moved] = list.splice(idx, 1);
      list.splice(target, 0, moved);
      return { ...prev, customFields: list };
    });
  };

  const openNewFieldModal = () => {
    setEditingFieldId(null);
    setCfLabel('');
    setCfType('Text');
    setCfTarget('Member');
    setCfRequired(false);
    setCfOptionsText('');
    setCfRoles(['All staff']);
    setCfModalOpen(true);
  };

  const openEditFieldModal = (field: CustomFieldRecord) => {
    setOpenMenuId(null);
    setEditingFieldId(field.id);
    setCfLabel(field.label);
    setCfType(field.type);
    setCfTarget(field.target);
    setCfRequired(field.required);
    setCfOptionsText(field.options.join(', '));
    setCfRoles(field.visibleRoles);
    setCfModalOpen(true);
  };

  const handleSaveFieldModal = (e: FormEvent) => {
    e.preventDefault();
    if (!cfLabel.trim()) return;
    const options =
      cfType === 'Dropdown'
        ? cfOptionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    const rolesToUse = cfRoles.length > 0 ? cfRoles : ['Admins'];

    if (editingFieldId) {
      setDraft((prev) => ({
        ...prev,
        customFields: prev.customFields.map((f) =>
          f.id === editingFieldId
            ? {
                ...f,
                label: cfLabel.trim(),
                type: cfType,
                target: cfTarget,
                required: cfRequired,
                options,
                visibleRoles: rolesToUse,
              }
            : f
        ),
      }));
      showToast('Field updated.');
    } else {
      const next: CustomFieldRecord = {
        id: `cf-${Date.now()}`,
        label: cfLabel.trim(),
        type: cfType,
        target: cfTarget,
        required: cfRequired,
        options,
        visibleRoles: rolesToUse,
        active: true,
      };
      setDraft((prev) => ({
        ...prev,
        customFields: [...prev.customFields, next],
      }));
      showToast('Field added.');
    }
    setCfModalOpen(false);
  };

  const handleDuplicateField = (field: CustomFieldRecord) => {
    setOpenMenuId(null);
    const copy: CustomFieldRecord = {
      ...field,
      id: `cf-${Date.now()}`,
      label: `${field.label} Copy`,
      options: [...field.options],
      visibleRoles: [...field.visibleRoles],
    };
    setDraft((prev) => ({
      ...prev,
      customFields: [...prev.customFields, copy],
    }));
    showToast(`Duplicated ${field.label}.`);
  };

  const handleDeleteField = (id: string) => {
    setOpenMenuId(null);
    setDraft((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((f) => f.id !== id),
    }));
  };

  /* === Household relationship handler === */
  const handleAddRelationship = (e: FormEvent) => {
    e.preventDefault();
    if (!newRelLabel.trim()) return;
    setDraft((prev) => ({
      ...prev,
      households: {
        ...prev.households,
        relationships: [
          ...prev.households.relationships,
          {
            id: `rel-${Date.now()}`,
            label: newRelLabel.trim(),
            reciprocal: newRelRecip.trim() || newRelLabel.trim(),
            active: true,
          },
        ],
      },
    }));
    setNewRelLabel('');
    setNewRelRecip('');
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="People setup"
        items={navItems}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as MembershipSubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {/* === 1. MEMBERSHIP SETUP === */}
        {activeSubTab === 'membership-setup' && (
          <div className="space-y-6">
            {/* Live Membership ID Format Card */}
            <SettingsCard
              title="Membership number format"
              tooltip="Automatically assigned to every new confirmed church member."
              action={
                <span className="rounded-full bg-[#1B2A4E] px-4 py-1.5 text-[13px] font-extrabold tracking-wide text-[#A6CE39] tabular-nums">
                  {idPreview}
                </span>
              }
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SettingField id="ms-prefix" label="Prefix">
                  <input
                    id="ms-prefix"
                    type="text"
                    maxLength={6}
                    value={draft.membership.idPrefix}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        membership: { ...p.membership, idPrefix: e.target.value },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>

                <SettingField id="ms-sep" label="Separator">
                  <select
                    id="ms-sep"
                    value={draft.membership.idSeparator}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        membership: {
                          ...p.membership,
                          idSeparator: e.target.value as '/' | '-' | '',
                        },
                      }))
                    }
                    className={inputBaseClasses}
                  >
                    <option value="/">Slash ( / )</option>
                    <option value="-">Dash ( - )</option>
                    <option value="">None</option>
                  </select>
                </SettingField>

                <SettingField id="ms-digits" label="Number length">
                  <select
                    id="ms-digits"
                    value={draft.membership.idDigits}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        membership: {
                          ...p.membership,
                          idDigits: Number(e.target.value) as 3 | 4 | 5,
                        },
                      }))
                    }
                    className={inputBaseClasses}
                  >
                    <option value={3}>3 digits</option>
                    <option value={4}>4 digits</option>
                    <option value={5}>5 digits</option>
                  </select>
                </SettingField>

                <SettingField id="ms-seq" label="Next number">
                  <input
                    id="ms-seq"
                    type="number"
                    min={1}
                    value={draft.membership.nextSequence}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        membership: {
                          ...p.membership,
                          nextSequence: Math.max(
                            1,
                            Number.parseInt(e.target.value, 10) || 1
                          ),
                        },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>
              </div>

              <div className="mt-4 max-w-xs">
                <GfToggle
                  checked={draft.membership.includeYear}
                  onChange={(v) =>
                    setDraft((p) => ({
                      ...p,
                      membership: { ...p.membership, includeYear: v },
                    }))
                  }
                  label="Include year"
                />
              </div>
            </SettingsCard>

            {/* Categories + Statuses */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <SettingsCard
                title="Member categories"
                tooltip="Stages or classifications shown on member profiles and filters."
              >
                <div className="flex flex-wrap gap-2">
                  {draft.membership.categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          membership: {
                            ...p.membership,
                            categories: p.membership.categories.map((c) =>
                              c.id === cat.id ? { ...c, active: !c.active } : c
                            ),
                          },
                        }))
                      }
                      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-bold transition-all ${
                        cat.active
                          ? 'bg-[#F2F4F8] text-[#1B2A4E]'
                          : 'bg-[#F2F4F8]/50 text-[#8A919A] line-through'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.label}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleAddCategory} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    placeholder="Add category..."
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className={inputBaseClasses}
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[46px] shrink-0 items-center gap-1 rounded-full bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E]"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                    Add
                  </button>
                </form>
              </SettingsCard>

              <SettingsCard
                title="Member statuses"
                tooltip="Controls lifecycle tags across reports and active counts."
              >
                <div className="flex flex-wrap gap-2">
                  {draft.membership.statuses.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          membership: {
                            ...p.membership,
                            statuses: p.membership.statuses.map((s) =>
                              s.id === st.id ? { ...s, active: !s.active } : s
                            ),
                          },
                        }))
                      }
                      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-bold transition-all ${
                        st.active
                          ? 'bg-[#F2F4F8] text-[#1B2A4E]'
                          : 'bg-[#F2F4F8]/50 text-[#8A919A] line-through'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: st.color }}
                      />
                      {st.label}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleAddStatus} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    placeholder="Add status..."
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className={inputBaseClasses}
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[46px] shrink-0 items-center gap-1 rounded-full bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E]"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                    Add
                  </button>
                </form>
              </SettingsCard>
            </div>

            {/* Required Fields + Duplicate Detection */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <SettingsCard
                title="Required fields"
                tooltip="Mandatory inputs when adding a new member record."
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(
                    [
                      ['phone', 'Phone number'],
                      ['dateOfBirth', 'Date of birth'],
                      ['gender', 'Gender'],
                      ['address', 'Home address'],
                      ['digitalAddress', 'GhanaPost GPS'],
                      ['maritalStatus', 'Marital status'],
                      ['emergencyContact', 'Emergency contact'],
                    ] as const
                  ).map(([key, label]) => (
                    <GfToggle
                      key={key}
                      checked={draft.membership.requiredFields[key]}
                      onChange={(v) =>
                        setDraft((p) => ({
                          ...p,
                          membership: {
                            ...p.membership,
                            requiredFields: {
                              ...p.membership.requiredFields,
                              [key]: v,
                            },
                          },
                        }))
                      }
                      label={label}
                    />
                  ))}
                </div>
              </SettingsCard>

              <SettingsCard
                title="Duplicate detection"
                tooltip="Prevents duplicate profiles during manual entry or bulk import."
              >
                <div className="space-y-3">
                  <GfToggle
                    checked={draft.membership.duplicates.matchPhone}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        membership: {
                          ...p.membership,
                          duplicates: { ...p.membership.duplicates, matchPhone: v },
                        },
                      }))
                    }
                    label="Phone number"
                  />
                  <GfToggle
                    checked={draft.membership.duplicates.matchNameDob}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        membership: {
                          ...p.membership,
                          duplicates: { ...p.membership.duplicates, matchNameDob: v },
                        },
                      }))
                    }
                    label="Name & date of birth"
                  />
                  <GfToggle
                    checked={draft.membership.duplicates.matchEmail}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        membership: {
                          ...p.membership,
                          duplicates: { ...p.membership.duplicates, matchEmail: v },
                        },
                      }))
                    }
                    label="Email address"
                  />
                  <div className="pt-2">
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                      On match
                    </p>
                    <GfSegmented
                      options={['Warn', 'Block', 'Flag for review'] as const}
                      value={draft.membership.duplicates.action}
                      onChange={(next) =>
                        setDraft((p) => ({
                          ...p,
                          membership: {
                            ...p.membership,
                            duplicates: { ...p.membership.duplicates, action: next },
                          },
                        }))
                      }
                      columns={3}
                      size="sm"
                    />
                  </div>
                </div>
              </SettingsCard>
            </div>
          </div>
        )}

        {/* === 2. ACTIVITY STATUS RULE BUILDER === */}
        {activeSubTab === 'activity-rules' && (
          <div className="space-y-6">
            {/* Visual Rule Card */}
            <SettingsCard
              title="Active member rule"
              tooltip="Adjust attendance thresholds to classify members automatically."
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3 rounded-[18px] bg-[#F1F8E0] p-5 text-[15px] font-semibold text-[#1B2A4E]">
                  <span className="rounded-full bg-[#3BA776] px-3 py-1 text-[12px] font-bold text-white">
                    Active
                  </span>
                  <span>if attended</span>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white p-1 shadow-sm">
                    <button
                      type="button"
                      aria-label="Decrease minimum visits"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          activity: {
                            ...p.activity,
                            activeMinVisits: Math.max(
                              1,
                              p.activity.activeMinVisits - 1
                            ),
                          },
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] font-bold text-[#1B2A4E]"
                    >
                      −
                    </button>
                    <span className="min-w-[26px] text-center font-extrabold tabular-nums">
                      {draft.activity.activeMinVisits}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase minimum visits"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          activity: {
                            ...p.activity,
                            activeMinVisits: Math.min(
                              p.activity.activeWindowWeeks,
                              p.activity.activeMinVisits + 1
                            ),
                          },
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] font-bold text-[#1B2A4E]"
                    >
                      +
                    </button>
                  </div>
                  <span>of the last</span>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white p-1 shadow-sm">
                    <button
                      type="button"
                      aria-label="Decrease window weeks"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          activity: {
                            ...p.activity,
                            activeWindowWeeks: Math.max(
                              4,
                              p.activity.activeWindowWeeks - 1
                            ),
                            activeMinVisits: Math.min(
                              p.activity.activeMinVisits,
                              Math.max(4, p.activity.activeWindowWeeks - 1)
                            ),
                          },
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] font-bold text-[#1B2A4E]"
                    >
                      −
                    </button>
                    <span className="min-w-[26px] text-center font-extrabold tabular-nums">
                      {draft.activity.activeWindowWeeks}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase window weeks"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          activity: {
                            ...p.activity,
                            activeWindowWeeks: Math.min(
                              26,
                              p.activity.activeWindowWeeks + 1
                            ),
                          },
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] font-bold text-[#1B2A4E]"
                    >
                      +
                    </button>
                  </div>
                  <span>weeks</span>
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-[18px] bg-[#F0A23B]/12 p-5 text-[15px] font-semibold text-[#1B2A4E]">
                  <span className="rounded-full bg-[#F0A23B] px-3 py-1 text-[12px] font-bold text-[#1B2A4E]">
                    At risk
                  </span>
                  <span>if attended</span>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white p-1 shadow-sm">
                    <button
                      type="button"
                      aria-label="Decrease at risk visits"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          activity: {
                            ...p.activity,
                            atRiskMinVisits: Math.max(
                              1,
                              p.activity.atRiskMinVisits - 1
                            ),
                          },
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] font-bold text-[#1B2A4E]"
                    >
                      −
                    </button>
                    <span className="min-w-[26px] text-center font-extrabold tabular-nums">
                      {draft.activity.atRiskMinVisits}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase at risk visits"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          activity: {
                            ...p.activity,
                            atRiskMinVisits: Math.min(
                              Math.max(1, p.activity.activeMinVisits - 1),
                              p.activity.atRiskMinVisits + 1
                            ),
                          },
                        }))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] font-bold text-[#1B2A4E]"
                    >
                      +
                    </button>
                  </div>
                  <span>to {Math.max(1, draft.activity.activeMinVisits - 1)} times in rolling</span>
                  <span className="rounded-full bg-white px-3 py-1 text-[13px] font-extrabold tabular-nums text-[#1B2A4E] shadow-sm">
                    {draft.activity.rollingDays} days
                  </span>
                </div>
              </div>
            </SettingsCard>

            {/* Rolling window + Sources */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <SettingsCard
                title="Attendance sources"
                tooltip="Choose which check-ins count toward a member's active status."
              >
                <div className="space-y-3">
                  <GfToggle
                    checked={draft.activity.countWorship}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        activity: { ...p.activity, countWorship: v },
                      }))
                    }
                    label="Worship services"
                  />
                  <GfToggle
                    checked={draft.activity.countHomecell}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        activity: { ...p.activity, countHomecell: v },
                      }))
                    }
                    label="Homecell meetings"
                  />
                  <GfToggle
                    checked={draft.activity.countDepartment}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        activity: { ...p.activity, countDepartment: v },
                      }))
                    }
                    label="Department meetings"
                  />
                </div>
              </SettingsCard>

              <SettingsCard
                title="Window & automation"
                tooltip="Controls rolling calculation horizon and leader alerts."
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
                    <span className="text-[13px] font-semibold text-[#1B2A4E]">
                      Rolling window (days)
                    </span>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            activity: {
                              ...p.activity,
                              rollingDays: Math.max(30, p.activity.rollingDays - 15),
                            },
                          }))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                      >
                        −
                      </button>
                      <span className="min-w-[44px] text-center text-[15px] font-extrabold tabular-nums text-[#1B2A4E]">
                        {draft.activity.rollingDays}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            activity: {
                              ...p.activity,
                              rollingDays: Math.min(180, p.activity.rollingDays + 15),
                            },
                          }))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <GfToggle
                    checked={draft.activity.excludeVisitors}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        activity: { ...p.activity, excludeVisitors: v },
                      }))
                    }
                    label="Exclude first-time visitors"
                  />
                  <GfToggle
                    checked={draft.activity.autoNotifyLeader}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        activity: { ...p.activity, autoNotifyLeader: v },
                      }))
                    }
                    label="Alert homecell leader"
                  />
                </div>
              </SettingsCard>
            </div>

            {/* Live Impact Preview */}
            <SettingsCard
              title="Live preview"
              tooltip="Simulated breakdown across 2,742 sample members based on current rules."
              action={
                <StatusPill
                  label={`${sim.total.toLocaleString('en-GH')} members`}
                  variant="info"
                />
              }
            >
              <div className="h-4 w-full overflow-hidden rounded-full bg-[#F2F4F8] flex">
                <div
                  className="h-full bg-[#3BA776] transition-all duration-300"
                  style={{ width: `${sim.activePct}%` }}
                />
                <div
                  className="h-full bg-[#F0A23B] transition-all duration-300"
                  style={{ width: `${sim.atRiskPct}%` }}
                />
                <div
                  className="h-full bg-[#E5534B] transition-all duration-300"
                  style={{ width: `${sim.inactivePct}%` }}
                />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-[16px] bg-[#3BA776]/10 p-4">
                  <p className="text-[12px] font-bold text-[#237550]">Active</p>
                  <p className="mt-1 text-[24px] font-extrabold tabular-nums text-[#1B2A4E]">
                    {sim.activeCount.toLocaleString('en-GH')}
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-[#237550]">
                    {sim.activePct}% of church
                  </p>
                </div>
                <div className="rounded-[16px] bg-[#F0A23B]/12 p-4">
                  <p className="text-[12px] font-bold text-[#9A5B06]">At risk</p>
                  <p className="mt-1 text-[24px] font-extrabold tabular-nums text-[#1B2A4E]">
                    {sim.atRiskCount.toLocaleString('en-GH')}
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-[#9A5B06]">
                    {sim.atRiskPct}% of church
                  </p>
                </div>
                <div className="rounded-[16px] bg-[#E5534B]/10 p-4">
                  <p className="text-[12px] font-bold text-[#B42318]">Inactive</p>
                  <p className="mt-1 text-[24px] font-extrabold tabular-nums text-[#1B2A4E]">
                    {sim.inactiveCount.toLocaleString('en-GH')}
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-[#B42318]">
                    {sim.inactivePct}% of church
                  </p>
                </div>
              </div>
            </SettingsCard>
          </div>
        )}

        {/* === 3. CUSTOM FIELDS BUILDER === */}
        {activeSubTab === 'custom-fields' && (
          <div className="space-y-5">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[210px] flex-1 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
                  <input
                    type="search"
                    value={cfSearch}
                    onChange={(e) => setCfSearch(e.target.value)}
                    placeholder="Search fields"
                    className="gf-soft-shadow min-h-[42px] w-full rounded-full bg-white pl-10 pr-4 text-[13px] font-medium text-[#1B2A4E] placeholder:text-[#8A919A] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/30"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Member', 'Visitor', 'Group'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCfTargetFilter(t)}
                      className={`min-h-[38px] rounded-full px-3.5 text-xs font-bold transition-colors ${
                        cfTargetFilter === t
                          ? 'bg-[#1B2A4E] text-white'
                          : 'bg-white text-[#5C636B] gf-soft-shadow hover:text-[#1B2A4E]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={openNewFieldModal}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] hover:bg-[#96BC2F]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add field
              </button>
            </div>

            {filteredFields.length === 0 ? (
              <div className="gf-card flex flex-col items-center justify-center py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E8ECF5] text-[#1B2A4E]">
                  <SlidersHorizontal className="h-6 w-6" />
                </span>
                <p className="mt-4 text-[16px] font-bold text-[#1B2A4E]">
                  No custom fields found
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCfSearch('');
                    setCfTargetFilter('All');
                  }}
                  className="mt-4 rounded-full bg-[#A6CE39] px-5 py-2 text-[13px] font-bold text-[#1B2A4E]"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <SettingsCard
                title="Fields order"
                tooltip="Drag rows by the handle or use arrows to reorder profile fields."
                action={
                  <span className="rounded-full bg-[#E8ECF5] px-3 py-1 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
                    {filteredFields.length} fields
                  </span>
                }
              >
                <div className="space-y-2.5">
                  {filteredFields.map((field, index) => (
                    <div
                      key={field.id}
                      draggable
                      onDragStart={() => setDraggedId(field.id)}
                      onDragOver={(e: DragEvent<HTMLDivElement>) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedId) reorderFields(draggedId, field.id);
                        setDraggedId(null);
                      }}
                      onDragEnd={() => setDraggedId(null)}
                      className={`relative flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[#F6F8FC] p-3.5 transition-all ${
                        draggedId === field.id
                          ? 'opacity-50 ring-2 ring-[#A6CE39]'
                          : 'hover:bg-[#E8ECF5]/65'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="cursor-grab text-[#8A919A] active:cursor-grabbing"
                          title="Drag to reorder"
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            aria-label="Move up"
                            disabled={index === 0}
                            onClick={() => moveFieldByStep(field.id, -1)}
                            className="text-[#8A919A] hover:text-[#1B2A4E] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            disabled={index === filteredFields.length - 1}
                            onClick={() => moveFieldByStep(field.id, 1)}
                            className="text-[#8A919A] hover:text-[#1B2A4E] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-[14px] font-bold text-[#1B2A4E]">
                              {field.label}
                            </p>
                            {field.required && (
                              <span className="rounded-full bg-[#A6CE39] px-2 py-0.5 text-[10px] font-bold text-[#1B2A4E]">
                                Required
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <StatusPill label={field.target} variant="info" />
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#5C636B]">
                              {field.type}
                            </span>
                            {field.visibleRoles.map((r) => (
                              <span
                                key={r}
                                className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[10.5px] font-semibold text-[#2B4373]"
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              customFields: p.customFields.map((f) =>
                                f.id === field.id
                                  ? { ...f, required: !f.required }
                                  : f
                              ),
                            }))
                          }
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                            field.required
                              ? 'bg-[#1B2A4E] text-[#A6CE39]'
                              : 'bg-white text-[#5C636B] hover:text-[#1B2A4E]'
                          }`}
                        >
                          {field.required ? 'Required' : 'Optional'}
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            aria-label={`Actions for ${field.label}`}
                            onClick={() =>
                              setOpenMenuId((cur) =>
                                cur === field.id ? null : field.id
                              )
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#8A919A] hover:bg-white hover:text-[#1B2A4E]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {openMenuId === field.id && (
                            <div className="gf-card absolute right-0 top-9 z-30 w-40 p-1.5 text-[12.5px]">
                              <button
                                type="button"
                                onClick={() => openEditFieldModal(field)}
                                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicateField(field)}
                                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                              >
                                <Copy className="h-3.5 w-3.5" />
                                Duplicate
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteField(field.id)}
                                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-semibold text-[#E5534B] hover:bg-[#E5534B]/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </SettingsCard>
            )}
          </div>
        )}

        {/* === 4. FAMILIES & HOUSEHOLDS === */}
        {activeSubTab === 'families' && (
          <div className="space-y-6">
            <SettingsCard
              title="Relationship types"
              tooltip="Labels used to link members inside a household profile."
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                      <th className="pb-3 font-semibold">Relationship</th>
                      <th className="pb-3 font-semibold">Reciprocal</th>
                      <th className="pb-3 text-right font-semibold">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6DCE8]">
                    {draft.households.relationships.map((rel) => (
                      <tr key={rel.id}>
                        <td className="py-3 font-bold text-[#1B2A4E]">
                          {rel.label}
                        </td>
                        <td className="py-3 text-[#5C636B]">{rel.reciprocal}</td>
                        <td className="py-3 text-right">
                          <input
                            type="checkbox"
                            aria-label={`Toggle ${rel.label}`}
                            checked={rel.active}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                households: {
                                  ...p.households,
                                  relationships: p.households.relationships.map(
                                    (r) =>
                                      r.id === rel.id
                                        ? { ...r, active: e.target.checked }
                                        : r
                                  ),
                                },
                              }))
                            }
                            className="gf-checkbox"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form
                onSubmit={handleAddRelationship}
                className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]"
              >
                <input
                  type="text"
                  placeholder="Relationship (e.g. Aunt)"
                  value={newRelLabel}
                  onChange={(e) => setNewRelLabel(e.target.value)}
                  className={inputBaseClasses}
                />
                <input
                  type="text"
                  placeholder="Reciprocal (e.g. Niece)"
                  value={newRelRecip}
                  onChange={(e) => setNewRelRecip(e.target.value)}
                  className={inputBaseClasses}
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[46px] items-center justify-center gap-1 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  Add
                </button>
              </form>
            </SettingsCard>

            <SettingsCard
              title="Household head rule"
              tooltip="Determines which adult is displayed as the primary household contact."
            >
              <div className="space-y-4">
                <GfSegmented
                  options={['Manual', 'Oldest adult', 'First added'] as const}
                  value={draft.households.headRule}
                  onChange={(next) =>
                    setDraft((p) => ({
                      ...p,
                      households: { ...p.households, headRule: next },
                    }))
                  }
                  columns={3}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <GfToggle
                    checked={draft.households.shareAddress}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        households: { ...p.households, shareAddress: v },
                      }))
                    }
                    label="Share home address"
                  />
                  <GfToggle
                    checked={draft.households.combinedStatements}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        households: { ...p.households, combinedStatements: v },
                      }))
                    }
                    label="Combined giving statement"
                  />
                  <GfToggle
                    checked={draft.households.allowMultipleGuardians}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        households: {
                          ...p.households,
                          allowMultipleGuardians: v,
                        },
                      }))
                    }
                    label="Multiple guardians"
                  />
                </div>
              </div>
            </SettingsCard>
          </div>
        )}

        <SettingsAuditFooter lastChanged={lastChanged} />
      </div>

      {/* Sticky Save Bar */}
      <StickySaveBar
        dirty={dirty}
        onDiscard={() => {
          setDraft(saved);
          showToast('Changes discarded.');
        }}
        onSave={() => {
          setSaved(draft);
          setLastChanged('Ama Owusu, just now');
          showToast('People settings saved.');
        }}
      />

      {/* Add / Edit Custom Field Modal */}
      <Modal
        open={cfModalOpen}
        onClose={() => setCfModalOpen(false)}
        eyebrow="Custom Field"
        title={editingFieldId ? 'Edit field' : 'Add custom field'}
        icon={<SlidersHorizontal className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setCfModalOpen(false)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="cf-modal-form"
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              {editingFieldId ? 'Save field' : 'Add field'}
            </button>
          </>
        }
      >
        <form
          id="cf-modal-form"
          onSubmit={handleSaveFieldModal}
          className="space-y-4"
        >
          <SettingField id="cf-label" label="Field label" required>
            <input
              id="cf-label"
              type="text"
              required
              placeholder="e.g. Occupation sector"
              value={cfLabel}
              onChange={(e) => setCfLabel(e.target.value)}
              className={inputBaseClasses}
            />
          </SettingField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SettingField id="cf-type" label="Field type">
              <select
                id="cf-type"
                value={cfType}
                onChange={(e) => setCfType(e.target.value as CustomFieldType)}
                className={inputBaseClasses}
              >
                {CUSTOM_FIELD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </SettingField>

            <SettingField id="cf-target" label="Profile target">
              <select
                id="cf-target"
                value={cfTarget}
                onChange={(e) =>
                  setCfTarget(e.target.value as CustomFieldTarget)
                }
                className={inputBaseClasses}
              >
                {CUSTOM_FIELD_TARGETS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </SettingField>
          </div>

          {cfType === 'Dropdown' && (
            <SettingField
              id="cf-options"
              label="Dropdown options"
              tooltip="Separate choices with commas."
            >
              <input
                id="cf-options"
                type="text"
                placeholder="Option 1, Option 2, Option 3"
                value={cfOptionsText}
                onChange={(e) => setCfOptionsText(e.target.value)}
                className={inputBaseClasses}
              />
            </SettingField>
          )}

          <GfToggle
            checked={cfRequired}
            onChange={setCfRequired}
            label="Required field"
          />

          <div>
            <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
              Visible to roles
            </p>
            <div className="flex flex-wrap gap-2">
              {ROLE_VISIBILITY_CHIPS.map((role) => {
                const selected = cfRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() =>
                      setCfRoles((prev) =>
                        prev.includes(role)
                          ? prev.filter((r) => r !== role)
                          : [...prev, role]
                      )
                    }
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-colors ${
                      selected
                        ? 'bg-[#1B2A4E] text-[#A6CE39]'
                        : 'bg-[#F2F4F8] text-[#5C636B] hover:text-[#1B2A4E]'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
