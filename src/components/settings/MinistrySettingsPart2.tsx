import { Dispatch, FormEvent, SetStateAction, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  PRIVATE_ROLE_OPTIONS,
  PhaseESettingsState,
} from '../../data/ministrySettingsData';
import { GfSegmented, GfToggle, StatusPill, inputBaseClasses } from '../ui';
import { SettingsCard } from './SettingsPrimitives';

interface Part2Props {
  draft: PhaseESettingsState;
  setDraft: Dispatch<SetStateAction<PhaseESettingsState>>;
}

/* === 5. GROUPS & DEPARTMENTS === */
export function GroupsSubTab({ draft, setDraft }: Part2Props) {
  const [newRole, setNewRole] = useState('');

  return (
    <div className="space-y-6">
      <SettingsCard
        title="Group & department types"
        tooltip="Configure defaults for departments, homecells, and fellowships."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[580px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                <th className="pb-3 font-semibold">Type</th>
                <th className="pb-3 font-semibold">Frequency</th>
                <th className="pb-3 text-center font-semibold">Max size</th>
                <th className="pb-3 text-center font-semibold">Attendance req.</th>
                <th className="pb-3 text-right font-semibold">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6DCE8]">
              {draft.groups.types.map((g) => (
                <tr key={g.id} className={g.active ? '' : 'opacity-60'}>
                  <td className="py-3 font-bold text-[#1B2A4E]">{g.name}</td>
                  <td className="py-3">
                    <select
                      aria-label={`${g.name} frequency`}
                      value={g.frequency}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          groups: {
                            ...p.groups,
                            types: p.groups.types.map((t) =>
                              t.id === g.id
                                ? {
                                    ...t,
                                    frequency: e.target.value as
                                      | 'Weekly'
                                      | 'Bi-weekly'
                                      | 'Monthly',
                                  }
                                : t
                            ),
                          },
                        }))
                      }
                      className="gf-input min-h-[36px] w-32 py-1 pl-3 pr-8 text-xs font-bold"
                    >
                      <option value="Weekly">Weekly</option>
                      <option value="Bi-weekly">Bi-weekly</option>
                      <option value="Monthly">Monthly</option>
                    </select>
                  </td>
                  <td className="py-3 text-center">
                    <input
                      type="number"
                      min={5}
                      aria-label={`${g.name} max size`}
                      value={g.maxSize}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          groups: {
                            ...p.groups,
                            types: p.groups.types.map((t) =>
                              t.id === g.id
                                ? {
                                    ...t,
                                    maxSize: Math.max(
                                      5,
                                      Number(e.target.value) || 5
                                    ),
                                  }
                                : t
                            ),
                          },
                        }))
                      }
                      className="gf-input mx-auto min-h-[36px] w-20 px-2 text-center text-xs font-bold tabular-nums"
                    />
                  </td>
                  <td className="py-3 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${g.name} attendance required`}
                      checked={g.attendanceRequired}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          groups: {
                            ...p.groups,
                            types: p.groups.types.map((t) =>
                              t.id === g.id
                                ? { ...t, attendanceRequired: e.target.checked }
                                : t
                            ),
                          },
                        }))
                      }
                      className="gf-checkbox"
                    />
                  </td>
                  <td className="py-3 text-right">
                    <input
                      type="checkbox"
                      aria-label={`${g.name} active`}
                      checked={g.active}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          groups: {
                            ...p.groups,
                            types: p.groups.types.map((t) =>
                              t.id === g.id
                                ? { ...t, active: e.target.checked }
                                : t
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
      </SettingsCard>

      <SettingsCard title="Leader roles">
        <div className="flex flex-wrap gap-2">
          {draft.groups.leaderRoles.map((r) => (
            <span
              key={r}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E8ECF5] px-3.5 py-1.5 text-[12.5px] font-bold text-[#1B2A4E]"
            >
              {r}
              <button
                type="button"
                aria-label={`Remove ${r}`}
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    groups: {
                      ...p.groups,
                      leaderRoles: p.groups.leaderRoles.filter((x) => x !== r),
                    },
                  }))
                }
                className="text-[#8A919A] hover:text-[#E5534B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!newRole.trim()) return;
            setDraft((p) => ({
              ...p,
              groups: {
                ...p.groups,
                leaderRoles: [...p.groups.leaderRoles, newRole.trim()],
              },
            }));
            setNewRole('');
          }}
          className="mt-4 flex max-w-md gap-2"
        >
          <input
            type="text"
            placeholder="Add leader role..."
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            className={inputBaseClasses}
          />
          <button
            type="submit"
            className="inline-flex min-h-[46px] shrink-0 items-center gap-1 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add
          </button>
        </form>
      </SettingsCard>
    </div>
  );
}

/* === 6. SERVICES & EVENTS === */
export function ServicesSubTab({ draft, setDraft }: Part2Props) {
  const [newTitle, setNewTitle] = useState('');
  const [newMin, setNewMin] = useState(15);

  const totalMinutes = draft.services.orderOfService.reduce(
    (sum, item) => sum + item.minutes,
    0
  );

  return (
    <div className="space-y-6">
      <SettingsCard
        title={`Order of service · ${draft.services.templateName}`}
        tooltip="Default template loaded whenever a branch schedules Sunday service."
        action={
          <StatusPill label={`${totalMinutes} min total`} variant="info" />
        }
      >
        <div className="space-y-2.5">
          {draft.services.orderOfService.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-[14px] bg-[#F6F8FC] px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-extrabold text-[#A6CE39] tabular-nums">
                  {idx + 1}
                </span>
                <span className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                  {item.title}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  aria-label={`${item.title} minutes`}
                  value={item.minutes}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      services: {
                        ...p.services,
                        orderOfService: p.services.orderOfService.map((o) =>
                          o.id === item.id
                            ? { ...o, minutes: Math.max(1, Number(e.target.value) || 1) }
                            : o
                        ),
                      },
                    }))
                  }
                  className="gf-input min-h-[34px] w-16 px-2 text-center text-xs font-bold tabular-nums"
                />
                <span className="text-xs font-semibold text-[#8A919A]">min</span>
                <button
                  type="button"
                  aria-label={`Remove ${item.title}`}
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      services: {
                        ...p.services,
                        orderOfService: p.services.orderOfService.filter(
                          (o) => o.id !== item.id
                        ),
                      },
                    }))
                  }
                  className="text-[#8A919A] hover:text-[#E5534B]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTitle.trim()) return;
            setDraft((p) => ({
              ...p,
              services: {
                ...p.services,
                orderOfService: [
                  ...p.services.orderOfService,
                  {
                    id: `os-${Date.now()}`,
                    title: newTitle.trim(),
                    minutes: Math.max(1, newMin),
                  },
                ],
              },
            }));
            setNewTitle('');
            setNewMin(15);
          }}
          className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_100px_auto]"
        >
          <input
            type="text"
            placeholder="Add service item..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className={inputBaseClasses}
          />
          <input
            type="number"
            min={1}
            value={newMin}
            onChange={(e) => setNewMin(Number(e.target.value) || 5)}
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SettingsCard title="Roster roles & approvals">
          <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
            Roster roles
          </p>
          <div className="flex flex-wrap gap-2">
            {draft.services.rosterRoles.map((r) => (
              <span
                key={r}
                className="rounded-full bg-[#F2F4F8] px-3 py-1.5 text-[12px] font-bold text-[#1B2A4E]"
              >
                {r}
              </span>
            ))}
          </div>
          <p className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
            Approval chain
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {draft.services.approvalSteps.map((step, i) => (
              <span key={step} className="inline-flex items-center gap-2">
                <span className="rounded-full bg-[#1B2A4E] px-3.5 py-1.5 text-[12px] font-bold text-[#A6CE39]">
                  {i + 1}. {step}
                </span>
                {i < draft.services.approvalSteps.length - 1 && (
                  <span className="text-xs font-bold text-[#8A919A]">→</span>
                )}
              </span>
            ))}
          </div>
        </SettingsCard>

        <SettingsCard title="Events & venues">
          <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
            Event categories
          </p>
          <div className="flex flex-wrap gap-2">
            {draft.services.eventCategories.map((c) => (
              <span
                key={c}
                className="rounded-full bg-[#F1F8E0] px-3 py-1.5 text-[12px] font-bold text-[#1B2A4E]"
              >
                {c}
              </span>
            ))}
          </div>
          <p className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
            Venues & rooms
          </p>
          <div className="mb-4 flex flex-wrap gap-2">
            {draft.services.venues.map((v) => (
              <span
                key={v}
                className="rounded-full bg-[#E8ECF5] px-3 py-1.5 text-[12px] font-bold text-[#2B4373]"
              >
                {v}
              </span>
            ))}
          </div>
          <GfToggle
            checked={draft.services.recurringCalendar}
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                services: { ...p.services, recurringCalendar: v },
              }))
            }
            label="Recurring calendar"
          />
        </SettingsCard>
      </div>
    </div>
  );
}

/* === 7. PRAYER & PASTORAL CARE === */
export function PastoralCareSubTab({ draft, setDraft }: Part2Props) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SettingsCard
          title="Default visibility"
          tooltip="Default privacy setting applied to newly submitted prayer requests."
        >
          <GfSegmented
            options={['Public', 'Pastoral only', 'Private', 'Anonymous'] as const}
            value={draft.pastoralCare.defaultVisibility}
            onChange={(next) =>
              setDraft((p) => ({
                ...p,
                pastoralCare: { ...p.pastoralCare, defaultVisibility: next },
              }))
            }
            columns={2}
          />
          <p className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
            Private requests visible to
          </p>
          <div className="flex flex-wrap gap-2">
            {PRIVATE_ROLE_OPTIONS.map((role) => {
              const on = draft.pastoralCare.privateVisibleRoles.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      pastoralCare: {
                        ...p.pastoralCare,
                        privateVisibleRoles: on
                          ? p.pastoralCare.privateVisibleRoles.filter(
                              (r) => r !== role
                            )
                          : [...p.pastoralCare.privateVisibleRoles, role],
                      },
                    }))
                  }
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-colors ${
                    on
                      ? 'bg-[#1B2A4E] text-[#A6CE39]'
                      : 'bg-[#F2F4F8] text-[#5C636B] hover:text-[#1B2A4E]'
                  }`}
                >
                  {role}
                </button>
              );
            })}
          </div>
        </SettingsCard>

        <SettingsCard
          title="Case confidentiality & closing"
          tooltip="Protects counselling and bereavement notes across campuses."
        >
          <div className="space-y-3">
            <GfToggle
              checked={draft.pastoralCare.strictConfidentiality}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  pastoralCare: {
                    ...p.pastoralCare,
                    strictConfidentiality: v,
                  },
                }))
              }
              label="Strict confidentiality"
            />
            <GfToggle
              checked={draft.pastoralCare.requireClosingNote}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  pastoralCare: { ...p.pastoralCare, requireClosingNote: v },
                }))
              }
              label="Require closing note"
            />
            <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
              <span className="text-[13px] font-semibold text-[#1B2A4E]">
                Archive closed after (days)
              </span>
              <input
                type="number"
                min={14}
                value={draft.pastoralCare.autoArchiveDays}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    pastoralCare: {
                      ...p.pastoralCare,
                      autoArchiveDays: Math.max(14, Number(e.target.value) || 90),
                    },
                  }))
                }
                className="gf-input min-h-[36px] w-20 px-2 text-center text-xs font-bold tabular-nums"
              />
            </div>
          </div>
        </SettingsCard>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SettingsCard title="Request categories">
          <div className="flex flex-wrap gap-2">
            {draft.pastoralCare.requestCategories.map((c) => (
              <span
                key={c}
                className="rounded-full bg-[#F2F4F8] px-3.5 py-1.5 text-[12.5px] font-bold text-[#1B2A4E]"
              >
                {c}
              </span>
            ))}
          </div>
        </SettingsCard>

        <SettingsCard title="Case types">
          <div className="flex flex-wrap gap-2">
            {draft.pastoralCare.caseTypes.map((c) => (
              <span
                key={c}
                className="rounded-full bg-[#E5534B]/12 px-3.5 py-1.5 text-[12.5px] font-bold text-[#B42318]"
              >
                {c}
              </span>
            ))}
          </div>
        </SettingsCard>
      </div>
    </div>
  );
}

/* === 8. CHILDREN MINISTRY === */
export function ChildrenSubTab({ draft, setDraft }: Part2Props) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {draft.children.classes.map((cls) => (
          <SettingsCard
            key={cls.id}
            title={cls.name}
            action={<StatusPill label={cls.ageRange} variant="warning" />}
          >
            <div className="space-y-3 text-[13px]">
              <p className="text-[#8A919A]">
                Teachers: <strong className="text-[#1B2A4E]">{cls.teachers}</strong>
              </p>
              <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-3.5 py-2.5">
                <span className="font-semibold text-[#1B2A4E]">Capacity</span>
                <span className="font-extrabold tabular-nums text-[#1B2A4E]">
                  {cls.capacity} kids
                </span>
              </div>
              <GfToggle
                checked={cls.pickupCodeRequired}
                onChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    children: {
                      ...p.children,
                      classes: p.children.classes.map((c) =>
                        c.id === cls.id ? { ...c, pickupCodeRequired: v } : c
                      ),
                    },
                  }))
                }
                label="Parent pickup code"
              />
            </div>
          </SettingsCard>
        ))}
      </div>

      <SettingsCard
        title="Pickup & medical safety"
        tooltip="Allergy and medical notes stay restricted to authorised children teachers."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <GfToggle
              checked={draft.children.authorisedPickupOnly}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  children: { ...p.children, authorisedPickupOnly: v },
                }))
              }
              label="Authorised pickup only"
            />
            <GfToggle
              checked={draft.children.printParentBadge}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  children: { ...p.children, printParentBadge: v },
                }))
              }
              label="Print parent badge"
            />
            <GfToggle
              checked={draft.children.allergyAlertBanner}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  children: { ...p.children, allergyAlertBanner: v },
                }))
              }
              label="Allergy alert tag"
            />
          </div>
          <div>
            <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
              Medical note visibility
            </p>
            <GfSegmented
              options={['Restricted', 'Teachers only', 'Admins & Teachers'] as const}
              value={draft.children.medicalVisibility}
              onChange={(next) =>
                setDraft((p) => ({
                  ...p,
                  children: { ...p.children, medicalVisibility: next },
                }))
              }
              columns={3}
              size="sm"
            />
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
