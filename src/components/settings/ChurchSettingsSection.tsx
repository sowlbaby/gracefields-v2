import { ChangeEvent, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Globe,
  ImagePlus,
  MessageSquare,
  Palette,
  Receipt,
  Trash2,
} from 'lucide-react';
import {
  ChurchSettingsState,
  DATE_FORMAT_SAMPLES,
  INITIAL_CHURCH_SETTINGS,
  MONTHS,
} from '../../data/settingsData';
import { GfSegmented, inputBaseClasses } from '../ui';
import {
  SettingField,
  SettingsAuditFooter,
  SettingsCard,
  SettingsSubNav,
  StickySaveBar,
  SubNavItem,
} from './SettingsPrimitives';

export type ChurchSubTab = 'church-profile' | 'regional-display' | 'branding';

const CHURCH_NAV_ITEMS: SubNavItem[] = [
  {
    id: 'church-profile',
    label: 'Church profile',
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    id: 'regional-display',
    label: 'Regional display',
    icon: <Globe className="h-4 w-4" />,
  },
  {
    id: 'branding',
    label: 'Branding',
    icon: <Palette className="h-4 w-4" />,
  },
];

const BRAND_PRESETS = ['#1B2A4E', '#2B4373', '#163A32', '#2E2347'];
const ACCENT_PRESETS = ['#A6CE39', '#3BA776', '#F0A23B', '#4B83F0'];

function LogoUploadSlot({
  label,
  value,
  darkBg = false,
  onUpload,
  onClear,
  tooltip,
}: {
  label: string;
  value: string | null;
  darkBg?: boolean;
  onUpload: (dataUrl: string) => void;
  onClear: () => void;
  tooltip?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpload(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
          {label}
        </span>
        {tooltip && (
          <span className="sr-only">{tooltip}</span>
        )}
      </div>

      <div
        className={`flex min-h-[116px] flex-col items-center justify-center gap-3 rounded-[16px] p-4 transition-colors ${
          darkBg ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#1B2A4E]'
        }`}
      >
        {value ? (
          <img
            src={value}
            alt={label}
            className="max-h-14 max-w-[160px] object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${
                darkBg
                  ? 'bg-white/12 text-[#A6CE39]'
                  : 'bg-white text-[#1B2A4E] shadow-sm'
              }`}
            >
              <ImagePlus className="h-5 w-5" />
            </span>
            <span
              className={`text-[11.5px] font-semibold ${
                darkBg ? 'text-white/75' : 'text-[#8A919A]'
              }`}
            >
              PNG or SVG
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={`min-h-[32px] rounded-full px-3.5 text-[11.5px] font-bold transition-colors ${
              darkBg
                ? 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]'
                : 'bg-[#1B2A4E] text-white hover:bg-[#2B4373]'
            }`}
          >
            {value ? 'Replace' : 'Upload'}
          </button>
          {value && (
            <button
              type="button"
              onClick={onClear}
              aria-label={`Remove ${label}`}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                darkBg
                  ? 'bg-white/12 text-white hover:bg-[#E5534B]'
                  : 'bg-white text-[#E5534B] hover:bg-[#E5534B]/12'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="hidden"
        />
      </div>
    </div>
  );
}

export function ChurchSettingsSection({
  activeSubTab,
  onChangeSubTab,
  isBranchAdmin = false,
}: {
  activeSubTab: ChurchSubTab;
  onChangeSubTab: (tab: ChurchSubTab) => void;
  isBranchAdmin?: boolean;
}) {
  const [saved, setSaved] = useState<ChurchSettingsState>(
    INITIAL_CHURCH_SETTINGS
  );
  const [draft, setDraft] = useState<ChurchSettingsState>(
    INITIAL_CHURCH_SETTINGS
  );
  const [lastChanged, setLastChanged] = useState('Ama Owusu, 12 Dec');
  const [savedBanner, setSavedBanner] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const update = <K extends keyof ChurchSettingsState>(
    key: K,
    value: ChurchSettingsState[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    setSaved(draft);
    setLastChanged('Ama Owusu, Just now');
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 2600);
  };

  const handleDiscard = () => {
    setDraft(saved);
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <SettingsSubNav
        title="Church"
        items={CHURCH_NAV_ITEMS}
        activeId={activeSubTab}
        onSelect={(id) => onChangeSubTab(id as ChurchSubTab)}
      />

      <div className="min-w-0 flex-1 space-y-6 pb-20">
        {savedBanner && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3BA776]/14 px-4 py-2 text-[13px] font-bold text-[#237550]">
            <CheckCircle2 className="h-4 w-4" />
            Changes saved
          </div>
        )}

        {isBranchAdmin && (
          <div className="rounded-[16px] bg-[#F0A23B]/12 px-4 py-3 text-[13px] font-semibold text-[#78350F]">
            Branch Admin view · Read-only HQ defaults
          </div>
        )}

        {/* === 1. CHURCH PROFILE === */}
        {activeSubTab === 'church-profile' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-7">
              <SettingsCard
                title="Identity"
                tooltip="Shown on reports, member cards, and receipts across all 9 locations."
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <SettingField id="ch-name" label="Church name" required>
                      <input
                        id="ch-name"
                        type="text"
                        disabled={isBranchAdmin}
                        value={draft.name}
                        onChange={(e) => update('name', e.target.value)}
                        className={inputBaseClasses}
                      />
                    </SettingField>
                  </div>

                  <div className="sm:col-span-2">
                    <SettingField id="ch-motto" label="Motto">
                      <input
                        id="ch-motto"
                        type="text"
                        disabled={isBranchAdmin}
                        value={draft.motto}
                        onChange={(e) => update('motto', e.target.value)}
                        className={inputBaseClasses}
                      />
                    </SettingField>
                  </div>

                  <SettingField id="ch-denom" label="Denomination">
                    <input
                      id="ch-denom"
                      type="text"
                      disabled={isBranchAdmin}
                      value={draft.denomination}
                      onChange={(e) => update('denomination', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>

                  <SettingField id="ch-founding" label="Founding date">
                    <input
                      id="ch-founding"
                      type="date"
                      disabled={isBranchAdmin}
                      value={draft.foundingDate}
                      onChange={(e) => update('foundingDate', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>

                  <div className="sm:col-span-2">
                    <SettingField
                      id="ch-go"
                      label="General Overseer"
                      tooltip="Primary executive signatory for annual almanac and HQ approvals."
                    >
                      <input
                        id="ch-go"
                        type="text"
                        disabled={isBranchAdmin}
                        value={draft.generalOverseer}
                        onChange={(e) =>
                          update('generalOverseer', e.target.value)
                        }
                        className={inputBaseClasses}
                      />
                    </SettingField>
                  </div>
                </div>
              </SettingsCard>

              <SettingsCard
                title="Location"
                tooltip="GhanaPost GPS helps visitors and delivery teams navigate to Ahodwo HQ."
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <SettingField id="ch-addr" label="Address">
                      <input
                        id="ch-addr"
                        type="text"
                        disabled={isBranchAdmin}
                        value={draft.address}
                        onChange={(e) => update('address', e.target.value)}
                        className={inputBaseClasses}
                      />
                    </SettingField>
                  </div>
                  <SettingField
                    id="ch-gps"
                    label="Digital address"
                    tooltip="GhanaPost GPS format, e.g. AK-482-9104."
                  >
                    <input
                      id="ch-gps"
                      type="text"
                      disabled={isBranchAdmin}
                      value={draft.digitalAddress}
                      onChange={(e) => update('digitalAddress', e.target.value)}
                      className={`${inputBaseClasses} font-mono`}
                    />
                  </SettingField>
                  <SettingField id="ch-city" label="City">
                    <input
                      id="ch-city"
                      type="text"
                      disabled={isBranchAdmin}
                      value={draft.city}
                      onChange={(e) => update('city', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>
              </SettingsCard>
            </div>

            <div className="space-y-6 xl:col-span-5">
              <SettingsCard
                title="Church logo"
                tooltip="Upload a transparent PNG or SVG for dashboards and exports."
              >
                <LogoUploadSlot
                  label="Primary logo"
                  value={draft.logoPrimary}
                  onUpload={(url) => update('logoPrimary', url)}
                  onClear={() => update('logoPrimary', null)}
                />
              </SettingsCard>

              <SettingsCard title="Contact" tooltip="Public HQ details.">
                <div className="space-y-4">
                  <SettingField id="ch-phone" label="Phone">
                    <input
                      id="ch-phone"
                      type="tel"
                      disabled={isBranchAdmin}
                      value={draft.phone}
                      onChange={(e) => update('phone', e.target.value)}
                      className={`${inputBaseClasses} tabular-nums`}
                    />
                  </SettingField>
                  <SettingField id="ch-email" label="Email">
                    <input
                      id="ch-email"
                      type="email"
                      disabled={isBranchAdmin}
                      value={draft.email}
                      onChange={(e) => update('email', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                  <SettingField id="ch-web" label="Website">
                    <input
                      id="ch-web"
                      type="url"
                      disabled={isBranchAdmin}
                      value={draft.website}
                      onChange={(e) => update('website', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>
              </SettingsCard>

              <SettingsCard title="Social links">
                <div className="space-y-4">
                  <SettingField id="ch-fb" label="Facebook">
                    <input
                      id="ch-fb"
                      type="text"
                      disabled={isBranchAdmin}
                      value={draft.facebook}
                      onChange={(e) => update('facebook', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                  <SettingField id="ch-ig" label="Instagram">
                    <input
                      id="ch-ig"
                      type="text"
                      disabled={isBranchAdmin}
                      value={draft.instagram}
                      onChange={(e) => update('instagram', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                  <SettingField id="ch-yt" label="YouTube">
                    <input
                      id="ch-yt"
                      type="text"
                      disabled={isBranchAdmin}
                      value={draft.youtube}
                      onChange={(e) => update('youtube', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>
              </SettingsCard>
            </div>
          </div>
        )}

        {/* === 2. REGIONAL & DISPLAY === */}
        {activeSubTab === 'regional-display' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-7">
              <SettingsCard
                title="Locale"
                tooltip="Default country, timezone, and currency for new branches."
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <SettingField id="reg-country" label="Country">
                    <select
                      id="reg-country"
                      disabled={isBranchAdmin}
                      value={draft.country}
                      onChange={(e) => update('country', e.target.value)}
                      className={inputBaseClasses}
                    >
                      <option value="Ghana">Ghana</option>
                      <option value="Nigeria">Nigeria</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United States">United States</option>
                    </select>
                  </SettingField>

                  <SettingField id="reg-tz" label="Timezone">
                    <select
                      id="reg-tz"
                      disabled={isBranchAdmin}
                      value={draft.timezone}
                      onChange={(e) => update('timezone', e.target.value)}
                      className={inputBaseClasses}
                    >
                      <option value="Africa/Accra">Africa/Accra (GMT)</option>
                      <option value="Africa/Lagos">Africa/Lagos (WAT)</option>
                      <option value="Europe/London">Europe/London (GMT/BST)</option>
                    </select>
                  </SettingField>

                  <SettingField id="reg-curr" label="Currency">
                    <select
                      id="reg-curr"
                      disabled={isBranchAdmin}
                      value={draft.currency}
                      onChange={(e) => update('currency', e.target.value)}
                      className={inputBaseClasses}
                    >
                      <option value="GHS">GHS (Ghana Cedi)</option>
                      <option value="USD">USD (US Dollar)</option>
                      <option value="GBP">GBP (British Pound)</option>
                    </select>
                  </SettingField>

                  <div className="space-y-1.5">
                    <span className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                      Language
                    </span>
                    <GfSegmented
                      options={['English', 'Twi'] as const}
                      value={draft.language}
                      onChange={(val) => update('language', val)}
                      columns={2}
                      size="sm"
                    />
                  </div>
                </div>
              </SettingsCard>

              <SettingsCard
                title="Dates & year"
                tooltip="Controls calendar layout, report dates, and annual finance rollups."
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <span className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                      Date format
                    </span>
                    <GfSegmented
                      options={['DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'] as const}
                      value={draft.dateFormat}
                      onChange={(val) => update('dateFormat', val)}
                      columns={3}
                      size="sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <span className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                        Week starts
                      </span>
                      <GfSegmented
                        options={['Sunday', 'Monday'] as const}
                        value={draft.firstDayOfWeek}
                        onChange={(val) => update('firstDayOfWeek', val)}
                        columns={2}
                        size="sm"
                      />
                    </div>

                    <SettingField id="reg-fy" label="Financial year">
                      <select
                        id="reg-fy"
                        disabled={isBranchAdmin}
                        value={draft.financialYearStart}
                        onChange={(e) =>
                          update('financialYearStart', e.target.value)
                        }
                        className={inputBaseClasses}
                      >
                        {MONTHS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </SettingField>
                  </div>
                </div>
              </SettingsCard>
            </div>

            {/* Live Locale Preview */}
            <div className="xl:col-span-5">
              <div className="gf-hero-gradient rounded-[20px] p-6 text-white">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A6CE39]">
                  Live preview
                </span>
                <h3 className="mt-1 text-[18px] font-bold text-white">
                  Display format
                </h3>

                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between rounded-[14px] bg-white/10 px-4 py-3 text-[13px]">
                    <span className="text-white/75">Date</span>
                    <span className="font-bold tabular-nums">
                      {DATE_FORMAT_SAMPLES[draft.dateFormat]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-[14px] bg-white/10 px-4 py-3 text-[13px]">
                    <span className="text-white/75">Amount</span>
                    <span className="font-bold tabular-nums">
                      {draft.currency} 18,450.00
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-[14px] bg-white/10 px-4 py-3 text-[13px]">
                    <span className="text-white/75">Timezone</span>
                    <span className="font-bold">{draft.timezone}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-[14px] bg-white/10 px-4 py-3 text-[13px]">
                    <span className="text-white/75">Year cycle</span>
                    <span className="font-bold">
                      Starts {draft.financialYearStart} 2027
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* === 3. BRANDING === */}
        {activeSubTab === 'branding' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-7">
              <SettingsCard
                title="Logo variants"
                tooltip="Used on light receipts, dark dashboards, and mobile home icons."
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <LogoUploadSlot
                    label="Primary"
                    value={draft.logoPrimary}
                    onUpload={(url) => update('logoPrimary', url)}
                    onClear={() => update('logoPrimary', null)}
                  />
                  <LogoUploadSlot
                    label="Reversed"
                    darkBg
                    value={draft.logoLight}
                    onUpload={(url) => update('logoLight', url)}
                    onClear={() => update('logoLight', null)}
                  />
                  <LogoUploadSlot
                    label="Icon mark"
                    value={draft.logoMark}
                    onUpload={(url) => update('logoMark', url)}
                    onClear={() => update('logoMark', null)}
                  />
                </div>
              </SettingsCard>

              <SettingsCard
                title="Colours"
                tooltip="Primary controls navigation and headers; accent highlights actions."
              >
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-2.5">
                    <span className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                      Primary colour
                    </span>
                    <div className="flex items-center gap-2">
                      {BRAND_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Set primary colour ${hex}`}
                          onClick={() => update('primaryColor', hex)}
                          className={`h-8 w-8 rounded-full transition-transform hover:scale-105 ${
                            draft.primaryColor === hex
                              ? 'ring-2 ring-[#A6CE39] ring-offset-2'
                              : ''
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <input
                      type="text"
                      aria-label="Primary colour hex"
                      value={draft.primaryColor}
                      onChange={(e) => update('primaryColor', e.target.value)}
                      className={`${inputBaseClasses} font-mono text-[13px]`}
                    />
                  </div>

                  <div className="space-y-2.5">
                    <span className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                      Accent colour
                    </span>
                    <div className="flex items-center gap-2">
                      {ACCENT_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Set accent colour ${hex}`}
                          onClick={() => update('accentColor', hex)}
                          className={`h-8 w-8 rounded-full transition-transform hover:scale-105 ${
                            draft.accentColor === hex
                              ? 'ring-2 ring-[#1B2A4E] ring-offset-2'
                              : ''
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <input
                      type="text"
                      aria-label="Accent colour hex"
                      value={draft.accentColor}
                      onChange={(e) => update('accentColor', e.target.value)}
                      className={`${inputBaseClasses} font-mono text-[13px]`}
                    />
                  </div>
                </div>
              </SettingsCard>

              <SettingsCard
                title="SMS signature"
                tooltip="Appended to outgoing SMS receipts and reminders."
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <SettingField id="br-sig" label="Signature">
                    <input
                      id="br-sig"
                      type="text"
                      maxLength={24}
                      value={draft.smsSignature}
                      onChange={(e) => update('smsSignature', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                  <SettingField id="br-tag" label="Header tagline">
                    <input
                      id="br-tag"
                      type="text"
                      value={draft.headerTagline}
                      onChange={(e) => update('headerTagline', e.target.value)}
                      className={inputBaseClasses}
                    />
                  </SettingField>
                </div>
              </SettingsCard>
            </div>

            {/* Live Previews */}
            <div className="space-y-6 xl:col-span-5">
              <div className="gf-card overflow-hidden">
                <div
                  className="px-6 py-5 text-white"
                  style={{ backgroundColor: draft.primaryColor }}
                >
                  <div className="flex items-center gap-3">
                    {draft.logoLight || draft.logoPrimary ? (
                      <img
                        src={draft.logoLight || draft.logoPrimary || ''}
                        alt="Header logo preview"
                        className="h-10 w-10 rounded-[10px] bg-white/10 object-contain p-1"
                      />
                    ) : (
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[13px] font-extrabold text-[#1B2A4E]"
                        style={{ backgroundColor: draft.accentColor }}
                      >
                        GF
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[16px] font-bold">
                        {draft.name}
                      </p>
                      <p className="truncate text-[11.5px] text-white/75">
                        {draft.headerTagline} · {draft.digitalAddress}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 p-6">
                  <div className="flex items-center justify-between text-xs text-[#8A919A]">
                    <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#2B4373]">
                      <Receipt className="h-3.5 w-3.5" />
                      Receipt preview
                    </span>
                    <span className="tabular-nums">
                      {DATE_FORMAT_SAMPLES[draft.dateFormat]}
                    </span>
                  </div>
                  <div className="rounded-[14px] bg-[#F2F4F8] p-4">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[#5C636B]">Tithe · MoMo</span>
                      <span className="font-bold tabular-nums text-[#1B2A4E]">
                        {draft.currency} 450.00
                      </span>
                    </div>
                    <p className="mt-2 text-[11.5px] italic text-[#8A919A]">
                      {draft.motto}
                    </p>
                  </div>
                </div>
              </div>

              <div className="gf-card p-6">
                <div className="mb-3 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-[#2B4373]">
                  <MessageSquare className="h-3.5 w-3.5" />
                  SMS preview
                </div>
                <div className="rounded-[18px] rounded-bl-[6px] bg-[#F2F4F8] p-4 text-[13px] leading-relaxed text-[#363F48]">
                  Akwaaba Ama! Thank you for giving {draft.currency} 450.00 on{' '}
                  {DATE_FORMAT_SAMPLES[draft.dateFormat]}. —{' '}
                  <strong className="text-[#1B2A4E]">
                    {draft.smsSignature || 'Gracefields'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        <SettingsAuditFooter lastChanged={lastChanged} />
      </div>

      <StickySaveBar
        dirty={dirty && !isBranchAdmin}
        onDiscard={handleDiscard}
        onSave={handleSave}
      />
    </div>
  );
}
