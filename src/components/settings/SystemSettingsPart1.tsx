import { Dispatch, FormEvent, SetStateAction, useState } from 'react';
import {
  Check,
  ChevronRight,
  FileSpreadsheet,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import {
  LookupsState,
  PhaseHSettingsState,
  WIDGET_ROLE_CHIPS,
} from '../../data/systemSettingsData';
import { GfSegmented, GfToggle, Modal, StatusPill, inputBaseClasses } from '../ui';
import { SettingField, SettingsCard } from './SettingsPrimitives';

interface Part1Props {
  draft: PhaseHSettingsState;
  setDraft: Dispatch<SetStateAction<PhaseHSettingsState>>;
  showToast: (msg: string) => void;
}

/* === 1. DASHBOARDS & TARGETS === */
export function TargetsSubTab({ draft, setDraft }: Part1Props) {
  return (
    <div className="space-y-6">
      <SettingsCard
        title="KPI targets"
        tooltip="Used to colour dashboard progress rings green, amber, or red."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(
            [
              ['followUp72hPct', 'Follow up in 72h'],
              ['sundayCheckInPct', 'Sunday check-in'],
              ['financeOnTimePct', 'Finance on time'],
            ] as const
          ).map(([key, label]) => (
            <div
              key={key}
              className="rounded-[16px] bg-[#F2F4F8] p-4 text-center"
            >
              <p className="text-[12px] font-bold text-[#2B4373]">{label}</p>
              <div className="mt-3 inline-flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      targets: {
                        ...p.targets,
                        [key]: Math.max(50, p.targets[key] - 5),
                      },
                    }))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                >
                  −
                </button>
                <span className="min-w-[52px] text-[20px] font-extrabold tabular-nums text-[#1B2A4E]">
                  {draft.targets[key]}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      targets: {
                        ...p.targets,
                        [key]: Math.min(100, p.targets[key] + 5),
                      },
                    }))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-[#1B2A4E] shadow-sm"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 max-w-md">
          <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
            Default dashboard period
          </p>
          <GfSegmented
            options={['Weekly', 'Monthly', 'Quarterly'] as const}
            value={draft.targets.defaultPeriod}
            onChange={(next) =>
              setDraft((p) => ({
                ...p,
                targets: { ...p.targets, defaultPeriod: next },
              }))
            }
            columns={3}
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Widget visibility by role">
        <div className="space-y-3">
          {draft.targets.widgets.map((w) => (
            <div key={w.id} className="rounded-[16px] bg-[#F6F8FC] p-4">
              <p className="text-[13.5px] font-bold text-[#1B2A4E]">{w.name}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {WIDGET_ROLE_CHIPS.map((role) => {
                  const on = w.visibleTo.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          targets: {
                            ...p.targets,
                            widgets: p.targets.widgets.map((item) =>
                              item.id === w.id
                                ? {
                                    ...item,
                                    visibleTo: on
                                      ? item.visibleTo.filter((r) => r !== role)
                                      : [...item.visibleTo, role],
                                  }
                                : item
                            ),
                          },
                        }))
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                        on
                          ? 'bg-[#1B2A4E] text-[#A6CE39]'
                          : 'bg-white text-[#8A919A]'
                      }`}
                    >
                      {role}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </SettingsCard>
    </div>
  );
}

/* === 2. SCHEDULED REPORTS === */
export function ReportsSubTab({ draft, setDraft, showToast }: Part1Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [recipients, setRecipients] = useState('Pastors & Admins');
  const [format, setFormat] = useState<'PDF' | 'Excel'>('PDF');
  const [day, setDay] = useState('Monday 08:00');

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setDraft((p) => ({
      ...p,
      reports: [
        ...p.reports,
        {
          id: `rp-${Date.now()}`,
          name: name.trim(),
          recipients: recipients.trim() || 'Admins',
          format,
          deliveryDay: day.trim() || 'Monday 08:00',
          active: true,
        },
      ],
    }));
    setName('');
    setOpen(false);
    showToast('Scheduled report added.');
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          Add schedule
        </button>
      </div>

      <SettingsCard title="Scheduled reports">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                <th className="pb-3 font-semibold">Report</th>
                <th className="pb-3 font-semibold">Recipients</th>
                <th className="pb-3 font-semibold">Format</th>
                <th className="pb-3 font-semibold">Delivery</th>
                <th className="pb-3 text-right font-semibold">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6DCE8]">
              {draft.reports.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 font-bold text-[#1B2A4E]">{r.name}</td>
                  <td className="py-3 text-[#5C636B]">{r.recipients}</td>
                  <td className="py-3">
                    <StatusPill
                      label={r.format}
                      variant={r.format === 'PDF' ? 'info' : 'active'}
                    />
                  </td>
                  <td className="py-3 text-[#8A919A]">{r.deliveryDay}</td>
                  <td className="py-3 text-right">
                    <input
                      type="checkbox"
                      aria-label={`Toggle ${r.name}`}
                      checked={r.active}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          reports: p.reports.map((item) =>
                            item.id === r.id
                              ? { ...item, active: e.target.checked }
                              : item
                          ),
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

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="Reports"
        title="Schedule report"
        icon={<FileSpreadsheet className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[40px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-rep-form"
              className="min-h-[40px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Save schedule
            </button>
          </>
        }
      >
        <form id="add-rep-form" onSubmit={handleAdd} className="space-y-4">
          <SettingField id="rp-name" label="Report title" required>
            <input
              id="rp-name"
              type="text"
              required
              placeholder="e.g. Monthly branch growth"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputBaseClasses}
            />
          </SettingField>
          <SettingField id="rp-rec" label="Recipients">
            <input
              id="rp-rec"
              type="text"
              value={recipients}
              onChange={(e) => setRecipients(e.target.value)}
              className={inputBaseClasses}
            />
          </SettingField>
          <div className="grid grid-cols-2 gap-3">
            <SettingField id="rp-fmt" label="Format">
              <select
                id="rp-fmt"
                value={format}
                onChange={(e) => setFormat(e.target.value as 'PDF' | 'Excel')}
                className={inputBaseClasses}
              >
                <option value="PDF">PDF</option>
                <option value="Excel">Excel</option>
              </select>
            </SettingField>
            <SettingField id="rp-day" label="Delivery day">
              <input
                id="rp-day"
                type="text"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className={inputBaseClasses}
              />
            </SettingField>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* === 3. MEMBER PORTAL === */
export function MemberPortalSubTab({ draft, setDraft }: Part1Props) {
  return (
    <SettingsCard
      title="Member self-service portal"
      tooltip="Controls features visible inside the mobile Member App."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(
          [
            ['allowSelfCheckIn', 'Self check-in (QR)'],
            ['allowOnlineGiving', 'Online giving'],
            ['allowPrayerRequests', 'Submit prayer requests'],
            ['allowPhotoUpload', 'Profile photo upload'],
            ['allowEditProfile', 'Edit contact details'],
            ['showAttendanceHistory', 'View attendance history'],
            ['showDirectory', 'Member directory'],
          ] as const
        ).map(([key, label]) => (
          <GfToggle
            key={key}
            checked={draft.portal[key]}
            onChange={(v) =>
              setDraft((p) => ({ ...p, portal: { ...p.portal, [key]: v } }))
            }
            label={label}
          />
        ))}
      </div>
    </SettingsCard>
  );
}

/* === 4. LOOKUPS === */
export function LookupsSubTab({ draft, setDraft }: Part1Props) {
  const [inputs, setInputs] = useState<Record<keyof LookupsState, string>>({
    titles: '',
    maritalStatuses: '',
    occupations: '',
    languages: '',
  });

  const sections: { key: keyof LookupsState; title: string }[] = [
    { key: 'titles', title: 'Titles' },
    { key: 'maritalStatuses', title: 'Marital status' },
    { key: 'occupations', title: 'Occupations' },
    { key: 'languages', title: 'Languages' },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      {sections.map(({ key, title }) => (
        <SettingsCard key={key} title={title}>
          <div className="flex flex-wrap gap-2">
            {draft.lookups[key].map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F4F8] px-3 py-1.5 text-[12.5px] font-bold text-[#1B2A4E]"
              >
                {item}
                <button
                  type="button"
                  aria-label={`Remove ${item}`}
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      lookups: {
                        ...p.lookups,
                        [key]: p.lookups[key].filter((x) => x !== item),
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
            onSubmit={(e) => {
              e.preventDefault();
              const val = inputs[key].trim();
              if (!val) return;
              setDraft((p) => ({
                ...p,
                lookups: { ...p.lookups, [key]: [...p.lookups[key], val] },
              }));
              setInputs((prev) => ({ ...prev, [key]: '' }));
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              placeholder={`Add ${title.toLowerCase()}...`}
              value={inputs[key]}
              onChange={(e) =>
                setInputs((prev) => ({ ...prev, [key]: e.target.value }))
              }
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
      ))}
    </div>
  );
}

/* === 5. IMPORT DATA (3-STEP WIZARD) === */
export function ImportDataSubTab({ draft, setDraft, showToast }: Part1Props) {
  const [step, setStep] = useState(1);
  const [target, setTarget] = useState<'Members' | 'Visitors' | 'Giving'>('Members');
  const [fileName, setFileName] = useState('gracefields_upload_2027.csv');

  const completeImport = () => {
    setDraft((p) => ({
      ...p,
      importHistory: [
        {
          id: `im-${Date.now()}`,
          fileName,
          target,
          rows: 142,
          date: '12 Dec 2027',
          status: 'Completed',
        },
        ...p.importHistory,
      ],
    }));
    setStep(1);
    showToast(`Imported 142 ${target.toLowerCase()} records.`);
  };

  return (
    <div className="space-y-6">
      <SettingsCard title="Import wizard">
        <div className="mb-5 flex items-center gap-2 rounded-[14px] bg-[#F2F4F8] p-2">
          {['1. Upload', '2. Map columns', '3. Review'].map((lbl, i) => {
            const idx = i + 1;
            const active = step === idx;
            const done = step > idx;
            return (
              <div
                key={lbl}
                className={`flex flex-1 items-center justify-center gap-2 rounded-[10px] py-2 text-[12px] font-bold ${
                  active
                    ? 'bg-[#1B2A4E] text-white'
                    : done
                      ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                      : 'text-[#8A919A]'
                }`}
              >
                {done && <Check className="h-3.5 w-3.5 text-[#3BA776]" />}
                {lbl}
              </div>
            );
          })}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <GfSegmented
              options={['Members', 'Visitors', 'Giving'] as const}
              value={target}
              onChange={setTarget}
              columns={3}
            />
            <div className="flex flex-col items-center rounded-[18px] border-2 border-dashed border-[#CBD4E4] bg-[#F6F8FC] px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E]">
                <Upload className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[14px] font-bold text-[#1B2A4E]">
                Ready: {fileName}
              </p>
              <input
                type="file"
                accept=".csv,.xlsx"
                className="mt-3 text-xs text-[#5C636B]"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setFileName(file.name);
                }}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
              >
                Map columns
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                ['CSV: Full Name', 'Field: Name'],
                ['CSV: Mobile', 'Field: Phone (024...)'],
                ['CSV: Campus', 'Field: Branch'],
                ['CSV: Joined', 'Field: Join date'],
              ].map(([src, dst]) => (
                <div
                  key={src}
                  className="flex items-center justify-between rounded-[12px] bg-[#F6F8FC] px-4 py-3 text-[12.5px]"
                >
                  <span className="font-semibold text-[#8A919A]">{src}</span>
                  <span className="font-bold text-[#1B2A4E]">→ {dst}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-full bg-[#F2F4F8] px-5 py-2 text-[13px] font-bold text-[#1B2A4E]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-full bg-[#A6CE39] px-6 py-2 text-[13px] font-bold text-[#1B2A4E]"
              >
                Preview rows
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-[16px] bg-[#F1F8E0] p-4 text-[13px] font-semibold text-[#1B2A4E]">
              Ready to import <strong>142 {target.toLowerCase()}</strong> from{' '}
              <strong>{fileName}</strong>. Duplicate phone numbers will be flagged.
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-full bg-[#F2F4F8] px-5 py-2 text-[13px] font-bold text-[#1B2A4E]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={completeImport}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 py-2 text-[13px] font-bold text-[#1B2A4E]"
              >
                <Check className="h-4 w-4" strokeWidth={2.5} />
                Run import
              </button>
            </div>
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="Recent imports">
        <div className="space-y-2.5">
          {draft.importHistory.map((im) => (
            <div
              key={im.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F6F8FC] p-4"
            >
              <div>
                <p className="font-bold text-[#1B2A4E]">{im.fileName}</p>
                <p className="text-xs text-[#8A919A]">
                  {im.target} · {im.rows} rows · {im.date}
                </p>
              </div>
              <StatusPill
                label={im.status}
                variant={im.status === 'Completed' ? 'active' : 'warning'}
              />
            </div>
          ))}
        </div>
      </SettingsCard>
    </div>
  );
}
