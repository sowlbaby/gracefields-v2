import { Dispatch, SetStateAction, useMemo, useState } from 'react';
import { Download, Plug, Search, Server } from 'lucide-react';
import { PhaseHSettingsState } from '../../data/systemSettingsData';
import { GfToggle, StatusPill, inputBaseClasses } from '../ui';
import {
  DangerZoneCard,
  SettingField,
  SettingsCard,
} from './SettingsPrimitives';

interface Part2Props {
  draft: PhaseHSettingsState;
  setDraft: Dispatch<SetStateAction<PhaseHSettingsState>>;
  showToast: (msg: string) => void;
  onResetDemo: () => void;
}

/* === 6. INTEGRATIONS === */
export function IntegrationsSubTab({ draft, setDraft, showToast }: Part2Props) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {draft.integrations.map((intg) => (
        <SettingsCard
          key={intg.id}
          title={intg.name}
          action={
            <StatusPill
              label={intg.connected ? 'Connected' : 'Off'}
              variant={intg.connected ? 'active' : 'neutral'}
            />
          }
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
                <Plug className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-bold text-[#1B2A4E]">
                  {intg.category}
                </p>
                <p className="text-xs text-[#8A919A]">{intg.summary}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraft((p) => ({
                  ...p,
                  integrations: p.integrations.map((i) =>
                    i.id === intg.id ? { ...i, connected: !i.connected } : i
                  ),
                }));
                showToast(
                  intg.connected
                    ? `Disconnected ${intg.name}.`
                    : `Connected ${intg.name}.`
                );
              }}
              className={`rounded-full px-4 py-1.5 text-[12px] font-bold transition-colors ${
                intg.connected
                  ? 'bg-[#F2F4F8] text-[#1B2A4E] hover:bg-[#E5534B]/15 hover:text-[#B42318]'
                  : 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]'
              }`}
            >
              {intg.connected ? 'Disconnect' : 'Connect'}
            </button>
          </div>
        </SettingsCard>
      ))}
    </div>
  );
}

/* === 7. SECURITY === */
export function SecuritySubTab({ draft, setDraft }: Part2Props) {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <SettingsCard title="Authentication & 2FA">
        <div className="space-y-3.5">
          <GfToggle
            checked={draft.security.enforce2faAdmins}
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                security: { ...p.security, enforce2faAdmins: v },
              }))
            }
            label="Require 2FA for Admins"
          />
          <GfToggle
            checked={draft.security.enforce2faAll}
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                security: { ...p.security, enforce2faAll: v },
              }))
            }
            label="Require 2FA for all users"
          />
          <div className="grid grid-cols-2 gap-3 pt-1">
            <SettingField id="sec-pw" label="Min password length">
              <input
                id="sec-pw"
                type="number"
                min={8}
                max={20}
                value={draft.security.minPasswordLength}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    security: {
                      ...p.security,
                      minPasswordLength: Math.max(8, Number(e.target.value) || 10),
                    },
                  }))
                }
                className={inputBaseClasses}
              />
            </SettingField>
            <SettingField id="sec-lock" label="Lockout attempts">
              <input
                id="sec-lock"
                type="number"
                min={3}
                max={10}
                value={draft.security.maxFailedAttempts}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    security: {
                      ...p.security,
                      maxFailedAttempts: Math.max(3, Number(e.target.value) || 5),
                    },
                  }))
                }
                className={inputBaseClasses}
              />
            </SettingField>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title="Sessions & login hours">
        <div className="space-y-4">
          <SettingField id="sec-timeout" label="Idle timeout (minutes)">
            <input
              id="sec-timeout"
              type="number"
              min={15}
              step={15}
              value={draft.security.sessionTimeoutMin}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  security: {
                    ...p.security,
                    sessionTimeoutMin: Math.max(15, Number(e.target.value) || 60),
                  },
                }))
              }
              className={inputBaseClasses}
            />
          </SettingField>
          <GfToggle
            checked={draft.security.restrictLoginHours}
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                security: { ...p.security, restrictLoginHours: v },
              }))
            }
            label="Restrict staff login hours"
          />
          {draft.security.restrictLoginHours && (
            <div className="grid grid-cols-2 gap-3">
              <SettingField id="sec-st" label="Start">
                <input
                  id="sec-st"
                  type="time"
                  value={draft.security.loginStart}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      security: { ...p.security, loginStart: e.target.value },
                    }))
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="sec-en" label="End">
                <input
                  id="sec-en"
                  type="time"
                  value={draft.security.loginEnd}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      security: { ...p.security, loginEnd: e.target.value },
                    }))
                  }
                  className={inputBaseClasses}
                />
              </SettingField>
            </div>
          )}
        </div>
      </SettingsCard>
    </div>
  );
}

/* === 8. DATA PRIVACY (GHANA ACT 843) === */
export function PrivacySubTab({ draft, setDraft, showToast }: Part2Props) {
  return (
    <div className="space-y-6">
      <SettingsCard
        title="Ghana Data Protection (Act 843)"
        tooltip="Tracks member consent, backup schedule, and record retention."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <GfToggle
              checked={draft.privacy.act843Consent}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  privacy: { ...p.privacy, act843Consent: v },
                }))
              }
              label="Require privacy consent"
            />
            <GfToggle
              checked={draft.privacy.autoDailyBackup}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  privacy: { ...p.privacy, autoDailyBackup: v },
                }))
              }
              label="Automatic daily backup"
            />
            <GfToggle
              checked={draft.privacy.anonymizeOnDelete}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  privacy: { ...p.privacy, anonymizeOnDelete: v },
                }))
              }
              label="Anonymize removed records"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-[#F2F4F8] px-4 py-3.5">
            <span className="text-[13px] font-semibold text-[#1B2A4E]">
              Retention period (years)
            </span>
            <input
              type="number"
              min={1}
              max={20}
              value={draft.privacy.retentionYears}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  privacy: {
                    ...p.privacy,
                    retentionYears: Math.max(1, Number(e.target.value) || 7),
                  },
                }))
              }
              className="gf-input min-h-[36px] w-20 px-2 text-center text-xs font-bold tabular-nums"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F1F8E0] p-4">
            <span className="text-[13px] font-semibold text-[#1B2A4E]">
              Last backup: <strong>{draft.privacy.lastBackupAt}</strong>
            </span>
            <button
              type="button"
              onClick={() => showToast('Full encrypted export queued.')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#1B2A4E] px-4 text-[12px] font-bold text-[#A6CE39]"
            >
              <Download className="h-3.5 w-3.5" />
              Export archive
            </button>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}

/* === 9. AUDIT LOG === */
export function AuditLogSubTab({ draft, showToast }: Part2Props) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return draft.auditLogs;
    return draft.auditLogs.filter(
      (row) =>
        row.actor.toLowerCase().includes(q) ||
        row.action.toLowerCase().includes(q) ||
        row.section.toLowerCase().includes(q)
    );
  }, [draft.auditLogs, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input
            type="search"
            placeholder="Search audit log"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="gf-soft-shadow min-h-[42px] w-full rounded-full bg-white pl-10 pr-4 text-[13px] font-medium text-[#1B2A4E] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/30"
          />
        </div>
        <button
          type="button"
          onClick={() => showToast('Audit log exported to CSV.')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <SettingsCard title="Changes timeline">
        <div className="space-y-3">
          {filtered.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F6F8FC] p-4"
            >
              <div>
                <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                  {row.action}
                </p>
                <p className="text-xs text-[#8A919A]">
                  {row.actor} · IP {row.ip}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill label={row.section} variant="info" />
                <span className="text-[11.5px] tabular-nums text-[#8A919A]">
                  {row.timestamp}
                </span>
              </div>
            </div>
          ))}
        </div>
      </SettingsCard>
    </div>
  );
}

/* === 10. SYSTEM INFO === */
export function SystemInfoSubTab({
  draft,
  setDraft,
  onResetDemo,
}: Part2Props) {
  const storagePct = Math.round(
    (draft.system.storageUsedGb / draft.system.storageTotalGb) * 100
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SettingsCard title="Application info">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between rounded-[14px] bg-[#F6F8FC] p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#1B2A4E] text-[#A6CE39]">
                  <Server className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                    Gracefields CMS
                  </p>
                  <p className="text-xs text-[#8A919A]">
                    Support: {draft.system.supportEmail}
                  </p>
                </div>
              </div>
              <StatusPill label={draft.system.version} variant="active" />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs font-bold text-[#1B2A4E]">
                <span>Storage used</span>
                <span className="tabular-nums">
                  {draft.system.storageUsedGb} GB / {draft.system.storageTotalGb} GB
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#F2F4F8]">
                <div
                  className="h-full rounded-full bg-[#A6CE39]"
                  style={{ width: `${storagePct}%` }}
                />
              </div>
            </div>
          </div>
        </SettingsCard>

        <SettingsCard title="Environment toggles">
          <div className="space-y-3">
            <GfToggle
              checked={draft.system.demoMode}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  system: { ...p.system, demoMode: v },
                }))
              }
              label="Sample data banner"
            />
            <GfToggle
              checked={draft.system.maintenanceMode}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  system: { ...p.system, maintenanceMode: v },
                }))
              }
              label="Maintenance mode"
            />
          </div>
        </SettingsCard>
      </div>

      <DangerZoneCard
        title="Reset sample data"
        actionLabel="Reset demo settings"
        confirmName="RESET"
        tooltip="Restores all System settings to their original sample defaults."
        onConfirm={onResetDemo}
      />
    </div>
  );
}
