import { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Landmark,
  Layers,
  MapPin,
  Users,
  Wallet,
} from 'lucide-react';
import { RichBranchRecord } from '../../data/branchSettingsData';
import { GfToggle, ProgressRing, StatusPill, inputBaseClasses } from '../ui';
import {
  DangerZoneCard,
  SettingField,
  SettingsAuditFooter,
  SettingsCard,
} from './SettingsPrimitives';

type DetailTab =
  | 'overview'
  | 'services'
  | 'leaders'
  | 'departments'
  | 'finance'
  | 'accounts'
  | 'reporting'
  | 'members'
  | 'settings';

const DETAIL_TABS: { id: DetailTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'services', label: 'Services' },
  { id: 'leaders', label: 'Leaders' },
  { id: 'departments', label: 'Departments' },
  { id: 'finance', label: 'Finance' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'reporting', label: 'Reporting' },
  { id: 'members', label: 'Members' },
  { id: 'settings', label: 'Settings' },
];

export function BranchDetailView({
  branch,
  onBack,
  onUpdate,
  onCloseBranch,
}: {
  branch: RichBranchRecord;
  onBack: () => void;
  onUpdate: (updated: RichBranchRecord) => void;
  onCloseBranch: (id: string) => void;
}) {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [localName, setLocalName] = useState(branch.name);
  const [localCity, setLocalCity] = useState(branch.city);
  const [localGps, setLocalGps] = useState(branch.digitalAddress);
  const [autoReport, setAutoReport] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  return (
    <div className="space-y-6">
      {/* Header Band */}
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/12 px-4 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All branches
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#A6CE39] text-[14px] font-extrabold text-[#1B2A4E]">
                {branch.code.slice(-2)}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-[22px] font-bold text-white sm:text-[26px]">
                    {branch.name}
                  </h3>
                  {branch.isMain && (
                    <span className="rounded-full bg-[#A6CE39] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
                      Main
                    </span>
                  )}
                  <StatusPill
                    label={branch.status}
                    variant={
                      branch.status === 'Active'
                        ? 'active'
                        : branch.status === 'Church plant'
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                </div>
                <p className="mt-0.5 text-[13px] text-white/75">
                  {branch.pastor} · {branch.city}
                </p>
              </div>
            </div>
          </div>

          {toast && (
            <span className="inline-flex items-center gap-2 rounded-full bg-[#A6CE39] px-4 py-2 text-[12.5px] font-bold text-[#1B2A4E]">
              <CheckCircle2 className="h-4 w-4" />
              {toast}
            </span>
          )}
        </div>

        {/* Quick stats */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Members', value: branch.membersCount.toLocaleString('en-GH') },
            { label: 'Active rate', value: `${branch.activeRate}%` },
            { label: 'Avg Sunday', value: branch.avgSundayAttendance.toLocaleString('en-GH') },
            { label: 'Capacity', value: branch.capacity.toLocaleString('en-GH') },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[16px] bg-white/10 px-4 py-3"
            >
              <p className="text-[22px] font-bold tabular-nums text-white">
                {stat.value}
              </p>
              <p className="text-[11.5px] font-medium text-white/70">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 9 Horizontal pill tabs */}
      <div className="gf-scroll flex gap-2 overflow-x-auto pb-1">
        {DETAIL_TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] shrink-0 rounded-full px-4 text-[13px] font-semibold transition-colors ${
                active
                  ? 'bg-[#1B2A4E] text-white shadow-[0_4px_12px_rgba(27,42,78,0.18)]'
                  : 'bg-white text-[#5C636B] shadow-[0_4px_14px_rgba(27,42,78,0.05)] hover:bg-[#E8ECF5] hover:text-[#1B2A4E]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SettingsCard title="Location" className="lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[14px] bg-[#F2F4F8] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A919A]">
                  Address
                </p>
                <p className="mt-1 text-[14px] font-semibold text-[#1B2A4E]">
                  {branch.address}
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F2F4F8] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A919A]">
                  GhanaPost GPS
                </p>
                <p className="mt-1 font-mono text-[14px] font-bold text-[#1B2A4E]">
                  {branch.digitalAddress}
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F2F4F8] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A919A]">
                  Zone
                </p>
                <p className="mt-1 text-[14px] font-semibold text-[#1B2A4E]">
                  {branch.zone}
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F2F4F8] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A919A]">
                  Opened
                </p>
                <p className="mt-1 text-[14px] font-semibold tabular-nums text-[#1B2A4E]">
                  {branch.dateOpened}
                </p>
              </div>
            </div>
          </SettingsCard>

          <SettingsCard title="Health snapshot" className="lg:col-span-5">
            <div className="flex items-center justify-between rounded-[16px] bg-[#F2F4F8] p-5">
              <div>
                <p className="text-[13px] font-medium text-[#8A919A]">
                  Active members
                </p>
                <p className="mt-1 text-[28px] font-bold tabular-nums text-[#1B2A4E]">
                  {branch.activeRate}%
                </p>
              </div>
              <ProgressRing
                value={branch.activeRate}
                size={68}
                strokeWidth={6}
                progressColor="#A6CE39"
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {branch.homecellAreas.map((area) => (
                <span
                  key={area}
                  className="inline-flex items-center gap-1 rounded-full bg-[#E8ECF5] px-3 py-1 text-xs font-semibold text-[#1B2A4E]"
                >
                  <MapPin className="h-3 w-3" />
                  {area}
                </span>
              ))}
            </div>
          </SettingsCard>
        </div>
      )}

      {tab === 'services' && (
        <SettingsCard title="Service schedule">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {branch.services.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
                    <CalendarClock className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-bold text-[#1B2A4E]">{s.name}</p>
                    <p className="text-xs text-[#8A919A]">{s.day}</p>
                  </div>
                </div>
                <StatusPill label={s.time} variant="accent" />
              </div>
            ))}
          </div>
        </SettingsCard>
      )}

      {tab === 'leaders' && (
        <SettingsCard title="Branch leadership">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { role: 'Branch pastor', name: branch.pastor },
              { role: 'Branch admin', name: branch.admin },
              { role: 'Treasurer', name: branch.treasurer },
              { role: 'Secretary', name: branch.secretary },
            ].map((item) => (
              <div
                key={item.role}
                className="rounded-[16px] bg-[#F2F4F8] p-4 text-center"
              >
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1B2A4E] text-xs font-bold text-[#A6CE39]">
                  {item.name
                    .split(' ')
                    .filter((w) => !w.includes('.'))
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')}
                </span>
                <p className="mt-3 text-[14px] font-bold text-[#1B2A4E]">
                  {item.name}
                </p>
                <p className="text-xs text-[#8A919A]">{item.role}</p>
              </div>
            ))}
          </div>
        </SettingsCard>
      )}

      {tab === 'departments' && (
        <SettingsCard title="Departments & ministries">
          {branch.departments.length === 0 ? (
            <p className="text-[13px] text-[#8A919A]">No departments yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {branch.departments.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white text-[#1B2A4E]">
                      <Layers className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-bold text-[#1B2A4E]">{d.name}</p>
                      <p className="text-xs text-[#8A919A]">{d.leader}</p>
                    </div>
                  </div>
                  <StatusPill label={`${d.count} members`} variant="info" />
                </div>
              ))}
            </div>
          )}
        </SettingsCard>
      )}

      {tab === 'finance' && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {[
            { label: 'Monthly income', value: branch.monthlyIncomeGhs, tint: 'bg-[#F1F8E0]' },
            { label: 'Monthly expense', value: branch.monthlyExpenseGhs, tint: 'bg-[#E5534B]/12' },
            { label: 'Net surplus', value: branch.monthlyIncomeGhs - branch.monthlyExpenseGhs, tint: 'bg-[#E8ECF5]' },
          ].map((card) => (
            <div key={card.label} className="gf-card flex items-center gap-4 p-6">
              <span className={`flex h-12 w-12 items-center justify-center rounded-[14px] text-[#1B2A4E] ${card.tint}`}>
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[22px] font-bold tabular-nums text-[#1B2A4E]">
                  {branch.currency} {card.value.toLocaleString('en-GH')}
                </p>
                <p className="text-xs font-medium text-[#8A919A]">{card.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'accounts' && (
        <SettingsCard title="Masked accounts">
          {branch.accounts.length === 0 ? (
            <p className="text-[13px] text-[#8A919A]">No accounts linked yet.</p>
          ) : (
            <div className="space-y-3">
              {branch.accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F2F4F8] p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#1B2A4E] text-[#A6CE39]">
                      <Landmark className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-bold text-[#1B2A4E]">{acc.accountName}</p>
                      <p className="font-mono text-xs text-[#8A919A]">
                        {acc.provider} · {acc.maskedNumber}
                      </p>
                    </div>
                  </div>
                  <StatusPill
                    label={`${branch.currency} ${acc.openingBalance.toLocaleString('en-GH')}`}
                    variant="active"
                  />
                </div>
              ))}
            </div>
          )}
        </SettingsCard>
      )}

      {tab === 'reporting' && (
        <SettingsCard
          title="Weekly reporting"
          tooltip="Branch treasurers submit income and expense summaries before the deadline."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-[14px] bg-[#F2F4F8] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A919A]">
                Deadline
              </p>
              <p className="mt-1 font-bold text-[#1B2A4E]">
                {branch.weeklyDeadline}
              </p>
            </div>
            <div className="rounded-[14px] bg-[#F2F4F8] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A919A]">
                Timezone
              </p>
              <p className="mt-1 font-bold text-[#1B2A4E]">{branch.timezone}</p>
            </div>
          </div>
          <div className="mt-4">
            <GfToggle
              checked={autoReport}
              onChange={setAutoReport}
              label="Auto-remind Treasurer"
              description="Send Monday SMS reminder"
            />
          </div>
        </SettingsCard>
      )}

      {tab === 'members' && (
        <SettingsCard title="Member summary">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-[#F2F4F8] p-5">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E]">
                <Users className="h-6 w-6" />
              </span>
              <div>
                <p className="text-[24px] font-bold tabular-nums text-[#1B2A4E]">
                  {branch.membersCount.toLocaleString('en-GH')}
                </p>
                <p className="text-xs text-[#8A919A]">Registered members</p>
              </div>
            </div>
            <StatusPill label={`${branch.activeRate}% active`} variant="active" />
          </div>
        </SettingsCard>
      )}

      {tab === 'settings' && (
        <div className="space-y-6">
          <SettingsCard title="Branch details">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SettingField id="bd-name" label="Branch name">
                <input
                  id="bd-name"
                  type="text"
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="bd-city" label="City">
                <input
                  id="bd-city"
                  type="text"
                  value={localCity}
                  onChange={(e) => setLocalCity(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="bd-gps" label="Digital address">
                <input
                  id="bd-gps"
                  type="text"
                  value={localGps}
                  onChange={(e) => setLocalGps(e.target.value)}
                  className={`${inputBaseClasses} font-mono`}
                />
              </SettingField>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    ...branch,
                    name: localName,
                    city: localCity,
                    digitalAddress: localGps,
                  });
                  showToast('Branch updated.');
                }}
                className="min-h-[42px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
              >
                Save branch
              </button>
            </div>
          </SettingsCard>

          <DangerZoneCard
            title="Merge branch"
            actionLabel="Merge into Main"
            confirmName={branch.name}
            tooltip="Combines members and finance history into Ahodwo (Main)."
            onConfirm={() => showToast(`Merge queued for ${branch.name}.`)}
          />

          {!branch.isMain && (
            <DangerZoneCard
              title="Close branch"
              actionLabel="Close branch"
              confirmName={branch.name}
              tooltip="Marks this branch inactive and freezes new check-ins."
              onConfirm={() => onCloseBranch(branch.id)}
            />
          )}
        </div>
      )}

      <SettingsAuditFooter />
    </div>
  );
}
