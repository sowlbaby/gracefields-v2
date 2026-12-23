import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  FileText,
  MessageSquare,
  Moon,
  Plus,
  Smartphone,
  Zap,
} from 'lucide-react';
import {
  INITIAL_PHASE_G_SETTINGS,
  MERGE_TAGS,
  NotificationMatrixRow,
  PhaseGSettingsState,
} from '../../data/commSettingsData';
import { GfSegmented, GfToggle, Modal, StatusPill, inputBaseClasses } from '../ui';
import {
  SettingField,
  SettingsAuditFooter,
  SettingsCard,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type CommSubTab =
  | 'sms-setup'
  | 'comm-templates'
  | 'automations'
  | 'comm-rules'
  | 'notifications';

const BASE_NAV: SubNavItem[] = [
  { id: 'sms-setup', label: 'SMS setup', icon: <MessageSquare className="h-4 w-4" /> },
  { id: 'comm-templates', label: 'Templates', icon: <FileText className="h-4 w-4" /> },
  { id: 'automations', label: 'Automations', icon: <Zap className="h-4 w-4" /> },
  { id: 'comm-rules', label: 'Quiet hours', icon: <Moon className="h-4 w-4" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
];

type NotifKey = Exclude<keyof NotificationMatrixRow, 'id' | 'role'>;
type ChannelKey = 'inApp' | 'sms' | 'email';

export function CommunicationSettingsSection({
  activeSubTab,
  onChangeSubTab,
}: {
  activeSubTab: CommSubTab;
  onChangeSubTab: (tab: CommSubTab) => void;
}) {
  const [saved, setSaved] = useState<PhaseGSettingsState>(INITIAL_PHASE_G_SETTINGS);
  const [draft, setDraft] = useState<PhaseGSettingsState>(INITIAL_PHASE_G_SETTINGS);
  const [selectedTplId, setSelectedTplId] = useState(INITIAL_PHASE_G_SETTINGS.templates[0].id);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState(5000);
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

  const activeTpl = useMemo(
    () => draft.templates.find((t) => t.id === selectedTplId) ?? draft.templates[0],
    [draft.templates, selectedTplId]
  );

  const renderedPreview = useMemo(
    () =>
      activeTpl.body
        .replace('{first_name}', 'Akosua')
        .replace('{branch}', 'Ahodwo (Main)')
        .replace('{service_date}', 'Sun 14 Dec')
        .replace('{amount}', '250.00'),
    [activeTpl.body]
  );

  const smsCount = Math.max(1, Math.ceil(renderedPreview.length / 160));
  const isLowCredit = draft.sms.creditBalance <= draft.sms.lowCreditAlert;

  const toggleNotif = (rowId: string, key: NotifKey, ch: ChannelKey) => {
    setDraft((p) => ({
      ...p,
      notifications: p.notifications.map((row) =>
        row.id === rowId
          ? { ...row, [key]: { ...row[key], [ch]: !row[key][ch] } }
          : row
      ),
    }));
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="Communication"
        items={navItems}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as CommSubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {/* === 1. SMS SETUP === */}
        {activeSubTab === 'sms-setup' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SettingsCard
              title="Provider & Sender ID"
              tooltip="Sender IDs are limited to 11 characters by Ghana telecom rules."
            >
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                    SMS provider
                  </p>
                  <GfSegmented
                    options={['mNotify', 'Hubtel', 'Arkesel'] as const}
                    value={draft.sms.provider}
                    onChange={(next) =>
                      setDraft((p) => ({ ...p, sms: { ...p.sms, provider: next } }))
                    }
                    columns={3}
                  />
                </div>

                <SettingField id="sms-sender" label="Sender ID (max 11)">
                  <input
                    id="sms-sender"
                    type="text"
                    maxLength={11}
                    value={draft.sms.senderId}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        sms: { ...p.sms, senderId: e.target.value.toUpperCase() },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>

                <div className="flex items-center justify-between rounded-[14px] bg-[#1B2A4E] px-4 py-3 text-white">
                  <span className="text-xs font-medium text-white/75">
                    Handset preview
                  </span>
                  <span className="rounded-full bg-[#A6CE39] px-3 py-1 text-xs font-extrabold tracking-wide text-[#1B2A4E]">
                    {draft.sms.senderId || 'GRACEFIELD'}
                  </span>
                </div>

                <SettingField id="sms-cost" label="Cost per SMS (GHS)">
                  <input
                    id="sms-cost"
                    type="number"
                    step={0.005}
                    min={0.01}
                    value={draft.sms.costPerSmsGhs}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        sms: {
                          ...p.sms,
                          costPerSmsGhs: Math.max(0.01, Number(e.target.value) || 0.045),
                        },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>
              </div>
            </SettingsCard>

            {/* Credit Balance Card */}
            <SettingsCard
              title="Credit balance"
              action={
                <StatusPill
                  label={isLowCredit ? 'Low credit' : 'Healthy'}
                  variant={isLowCredit ? 'warning' : 'active'}
                />
              }
            >
              <div className="gf-hero-gradient rounded-[20px] p-6 text-white">
                <p className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-white/70">
                  Available SMS units
                </p>
                <p className="mt-1 text-[34px] font-extrabold tabular-nums">
                  {draft.sms.creditBalance.toLocaleString('en-GH')}
                </p>
                <p className="mt-1 text-xs text-white/75 tabular-nums">
                  Est. value GHS{' '}
                  {(draft.sms.creditBalance * draft.sms.costPerSmsGhs).toFixed(2)}
                </p>
                <button
                  type="button"
                  onClick={() => setTopUpOpen(true)}
                  className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  Top up credits
                </button>
              </div>

              <div className="mt-4">
                <SettingField id="sms-low" label="Low credit alert threshold">
                  <input
                    id="sms-low"
                    type="number"
                    min={100}
                    step={500}
                    value={draft.sms.lowCreditAlert}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        sms: {
                          ...p.sms,
                          lowCreditAlert: Math.max(100, Number(e.target.value) || 2000),
                        },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>
              </div>
            </SettingsCard>
          </div>
        )}

        {/* === 2. TEMPLATES === */}
        {activeSubTab === 'comm-templates' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[260px_1fr]">
            <SettingsCard title="Templates" className="p-4">
              <div className="space-y-1.5">
                {draft.templates.map((t) => {
                  const active = t.id === activeTpl.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTplId(t.id)}
                      className={`w-full rounded-[12px] px-3.5 py-2.5 text-left text-[13px] font-bold transition-colors ${
                        active
                          ? 'bg-[#1B2A4E] text-white'
                          : 'text-[#363F48] hover:bg-[#F2F4F8]'
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </SettingsCard>

            <SettingsCard
              title={activeTpl.name}
              action={
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#E8ECF5] px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
                    {renderedPreview.length} chars
                  </span>
                  <span className="rounded-full bg-[#F1F8E0] px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
                    {smsCount} SMS
                  </span>
                </div>
              }
            >
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                      Insert merge field
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {MERGE_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              templates: p.templates.map((t) =>
                                t.id === activeTpl.id
                                  ? { ...t, body: `${t.body} ${tag}` }
                                  : t
                              ),
                            }))
                          }
                          className="rounded-full bg-[#F1F8E0] px-3 py-1 text-[11.5px] font-bold text-[#1B2A4E] hover:bg-[#A6CE39]"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SettingField id="tpl-body" label="Message body">
                    <textarea
                      id="tpl-body"
                      rows={5}
                      value={activeTpl.body}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          templates: p.templates.map((t) =>
                            t.id === activeTpl.id
                              ? { ...t, body: e.target.value }
                              : t
                          ),
                        }))
                      }
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>

                {/* Phone-style live preview */}
                <div className="mx-auto flex w-full max-w-[270px] flex-col rounded-[28px] border-4 border-[#1B2A4E] bg-[#F4F6FA] p-4 shadow-[0_14px_34px_rgba(27,42,78,0.16)]">
                  <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-[#CBD4E4]" />
                  <div className="flex items-center gap-2 border-b border-[#E3E8F2] pb-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1B2A4E] text-[#A6CE39]">
                      <Smartphone className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[12px] font-extrabold text-[#1B2A4E]">
                      {draft.sms.senderId || 'GRACEFIELD'}
                    </span>
                  </div>
                  <div className="mt-4 rounded-[16px] rounded-tl-sm bg-white p-3.5 text-[12.5px] leading-relaxed text-[#1B2A4E] shadow-sm">
                    {renderedPreview}
                  </div>
                  <p className="mt-2 text-right text-[10px] font-semibold text-[#8A919A]">
                    Now · {smsCount} SMS segment{smsCount > 1 ? 's' : ''}
                  </p>
                </div>
              </div>
            </SettingsCard>
          </div>
        )}

        {/* === 3. AUTOMATIONS === */}
        {activeSubTab === 'automations' && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {draft.automations.map((au) => (
              <SettingsCard
                key={au.id}
                title={au.title}
                action={
                  <StatusPill
                    label={au.enabled ? 'Active' : 'Paused'}
                    variant={au.enabled ? 'active' : 'neutral'}
                  />
                }
              >
                <div className="space-y-3.5">
                  <GfToggle
                    checked={au.enabled}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        automations: p.automations.map((a) =>
                          a.id === au.id ? { ...a, enabled: v } : a
                        ),
                      }))
                    }
                    label="Enable automation"
                  />
                  <SettingField id={`au-time-${au.id}`} label="Timing">
                    <input
                      id={`au-time-${au.id}`}
                      type="text"
                      value={au.timing}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          automations: p.automations.map((a) =>
                            a.id === au.id ? { ...a, timing: e.target.value } : a
                          ),
                        }))
                      }
                      className={inputBaseClasses}
                    />
                  </SettingField>
                  <SettingField id={`au-tpl-${au.id}`} label="Template">
                    <select
                      id={`au-tpl-${au.id}`}
                      value={au.templateId}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          automations: p.automations.map((a) =>
                            a.id === au.id
                              ? { ...a, templateId: e.target.value }
                              : a
                          ),
                        }))
                      }
                      className={inputBaseClasses}
                    >
                      {draft.templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </SettingField>
                </div>
              </SettingsCard>
            ))}
          </div>
        )}

        {/* === 4. QUIET HOURS & RULES === */}
        {activeSubTab === 'comm-rules' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SettingsCard
              title="Quiet hours"
              tooltip="Queues outbound SMS during night hours until morning."
            >
              <div className="space-y-4">
                <GfToggle
                  checked={draft.rules.quietHoursEnabled}
                  onChange={(v) =>
                    setDraft((p) => ({
                      ...p,
                      rules: { ...p.rules, quietHoursEnabled: v },
                    }))
                  }
                  label="Pause SMS overnight"
                />
                <div className="grid grid-cols-2 gap-3">
                  <SettingField id="qh-start" label="From (24h)">
                    <input
                      id="qh-start"
                      type="time"
                      value={draft.rules.quietStart}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          rules: { ...p.rules, quietStart: e.target.value },
                        }))
                      }
                      className={inputBaseClasses}
                    />
                  </SettingField>
                  <SettingField id="qh-end" label="Until (24h)">
                    <input
                      id="qh-end"
                      type="time"
                      value={draft.rules.quietEnd}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          rules: { ...p.rules, quietEnd: e.target.value },
                        }))
                      }
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>
                <SettingField id="qh-limit" label="Daily send limit">
                  <input
                    id="qh-limit"
                    type="number"
                    min={100}
                    step={500}
                    value={draft.rules.dailySendLimit}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        rules: {
                          ...p.rules,
                          dailySendLimit: Math.max(100, Number(e.target.value) || 5000),
                        },
                      }))
                    }
                    className={inputBaseClasses}
                  />
                </SettingField>
              </div>
            </SettingsCard>

            <SettingsCard title="Channels & opt-outs">
              <div className="space-y-3">
                <GfToggle
                  checked={draft.rules.optOutHandling}
                  onChange={(v) =>
                    setDraft((p) => ({
                      ...p,
                      rules: { ...p.rules, optOutHandling: v },
                    }))
                  }
                  label="Honor STOP opt-out replies"
                />
                <GfToggle
                  checked={draft.rules.whatsappEnabled}
                  onChange={(v) =>
                    setDraft((p) => ({
                      ...p,
                      rules: { ...p.rules, whatsappEnabled: v },
                    }))
                  }
                  label="WhatsApp channel"
                />
                <GfToggle
                  checked={draft.rules.emailEnabled}
                  onChange={(v) =>
                    setDraft((p) => ({
                      ...p,
                      rules: { ...p.rules, emailEnabled: v },
                    }))
                  }
                  label="Email channel"
                />
              </div>
            </SettingsCard>
          </div>
        )}

        {/* === 5. NOTIFICATIONS MATRIX === */}
        {activeSubTab === 'notifications' && (
          <SettingsCard
            title="Role notification matrix"
            tooltip="Choose In-App, SMS, or Email alerts per role."
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                    <th className="pb-3 font-semibold">Role</th>
                    <th className="pb-3 text-center font-semibold">Overdue follow ups</th>
                    <th className="pb-3 text-center font-semibold">Pending approvals</th>
                    <th className="pb-3 text-center font-semibold">Late finance</th>
                    <th className="pb-3 text-center font-semibold">Prayer requests</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6DCE8]">
                  {draft.notifications.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3.5 font-bold text-[#1B2A4E]">
                        {row.role}
                      </td>
                      {(
                        [
                          'overdueFollowUps',
                          'pendingApprovals',
                          'lateFinanceReports',
                          'newPrayerRequests',
                        ] as const
                      ).map((eventKey) => (
                        <td key={eventKey} className="py-3.5 text-center">
                          <div className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] p-1">
                            {(
                              [
                                ['inApp', 'App'],
                                ['sms', 'SMS'],
                                ['email', 'Mail'],
                              ] as const
                            ).map(([chKey, label]) => {
                              const on = row[eventKey][chKey];
                              return (
                                <button
                                  key={chKey}
                                  type="button"
                                  onClick={() => toggleNotif(row.id, eventKey, chKey)}
                                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold transition-colors ${
                                    on
                                      ? 'bg-[#1B2A4E] text-[#A6CE39]'
                                      : 'text-[#8A919A] hover:text-[#1B2A4E]'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SettingsCard>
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
          showToast('Communication settings saved.');
        }}
      />

      {/* Top Up Credits Modal */}
      <Modal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        eyebrow="SMS Credits"
        title="Top up SMS balance"
        icon={<MessageSquare className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setTopUpOpen(false)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft((p) => ({
                  ...p,
                  sms: {
                    ...p.sms,
                    creditBalance: p.sms.creditBalance + topUpAmount,
                  },
                }));
                setTopUpOpen(false);
                showToast(`Added ${topUpAmount.toLocaleString('en-GH')} SMS credits.`);
              }}
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Add credits
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[2000, 5000, 10000, 25000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTopUpAmount(amt)}
                className={`rounded-full px-4 py-2 text-[13px] font-bold ${
                  topUpAmount === amt
                    ? 'bg-[#1B2A4E] text-[#A6CE39]'
                    : 'bg-[#F2F4F8] text-[#1B2A4E]'
                }`}
              >
                +{amt.toLocaleString('en-GH')}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-[#8A919A]">
            Estimated cost:{' '}
            <strong className="text-[#1B2A4E]">
              GHS {(topUpAmount * draft.sms.costPerSmsGhs).toFixed(2)}
            </strong>{' '}
            (sample preview).
          </p>
        </div>
      </Modal>
    </div>
  );
}
