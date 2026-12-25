import { useMemo, useState } from 'react';
import {
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AssimPersonCard } from '../../data/assimilationData';
import {
  AkwaabaSubmission,
  normalizePhone,
  pickOutreachAssignee,
} from '../../data/akwaabaData';
import { InfoTooltip } from '../ui/InfoTooltip';
import { StatusPill } from '../ui';
import { useSettingValue } from '../../settings/useProcessRules';

interface BulkRow {
  id: string;
  name: string;
  phone: string;
  locality: string;
  howHeard: string;
  invitedBy: string;
  consent: boolean;
}

const makeEmptyRow = (seq: number): BulkRow => ({
  id: `bulk-${Date.now()}-${seq}`,
  name: '',
  phone: '',
  locality: 'Ahodwo',
  howHeard: 'Invited',
  invitedBy: '',
  consent: true,
});

const SAMPLE_SLIPS: Omit<BulkRow, 'id'>[] = [
  {
    name: 'Afia Koduah',
    phone: '024 612 8891',
    locality: 'Nhyiaeso',
    howHeard: 'Invited',
    invitedBy: 'Comfort Mensah',
    consent: true,
  },
  {
    name: 'Daniel Ofori',
    phone: '024 412 1001',
    locality: 'Nhyiaeso',
    howHeard: 'Walk-in',
    invitedBy: '',
    consent: true,
  },
  {
    name: 'Peter Appiah',
    phone: '055 301 7742',
    locality: 'Santasi',
    howHeard: 'Social',
    invitedBy: '',
    consent: true,
  },
];

interface AkwaabaBulkEntryProps {
  branch: string;
  people: AssimPersonCard[];
  onSaveBulk: (submissions: AkwaabaSubmission[]) => void;
}

export function AkwaabaBulkEntry({
  branch,
  people,
  onSaveBulk,
}: AkwaabaBulkEntryProps) {
  const localities = useSettingValue<string[]>('lists.localities');
  const referrals = useSettingValue<string[]>('lists.referral');
  const effectiveBranch = branch === 'All branches' ? 'Ahodwo (Main)' : branch;
  const [rows, setRows] = useState<BulkRow[]>([
    makeEmptyRow(1),
    makeEmptyRow(2),
    makeEmptyRow(3),
  ]);

  const updateRow = <K extends keyof BulkRow>(
    id: string,
    key: K,
    value: BulkRow[K]
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: value } : row))
    );
  };

  const addRow = () => setRows((prev) => [...prev, makeEmptyRow(prev.length + 1)]);
  const removeRow = (id: string) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));

  const loadSamples = () => {
    setRows(
      SAMPLE_SLIPS.map((slip, idx) => ({
        id: `sample-${Date.now()}-${idx}`,
        ...slip,
      }))
    );
  };

  const matchByRow = useMemo(() => {
    const map: Record<string, AssimPersonCard | null> = {};
    rows.forEach((r) => {
      const digits = normalizePhone(r.phone);
      map[r.id] =
        digits.length >= 9
          ? people.find((p) => normalizePhone(p.phone) === digits) ?? null
          : null;
    });
    return map;
  }, [rows, people]);

  const validRows = rows.filter(
    (r) =>
      r.consent &&
      normalizePhone(r.phone).length >= 9 &&
      (r.name.trim().length > 0 || Boolean(matchByRow[r.id]))
  );

  const handleSaveAll = () => {
    if (validRows.length === 0) return;

    const submissions: AkwaabaSubmission[] = validRows.map((r) => {
      const existing = matchByRow[r.id];
      const assignee = existing
        ? { name: existing.assignedTo, initials: existing.assignedInitials }
        : pickOutreachAssignee(r.locality);
      const nextVisit = existing
        ? existing.progressLabel.includes('visit')
          ? existing.progressDone + 1
          : 2
        : 1;

      return {
        mode: existing ? 'returning' : 'new',
        existingId: existing?.id,
        name: existing ? existing.name : r.name.trim(),
        phone: r.phone.trim(),
        whatsapp: r.phone.trim(),
        locality: existing ? existing.locality : r.locality,
        branch: existing ? existing.branch : effectiveBranch,
        howHeard: r.howHeard,
        invitedBy: r.invitedBy.trim(),
        prayerRequest: '',
        assignedTo: assignee.name,
        assignedInitials: assignee.initials,
        nextVisitCount: nextVisit,
      };
    });

    onSaveBulk(submissions);
    setRows([makeEmptyRow(1), makeEmptyRow(2), makeEmptyRow(3)]);
  };

  return (
    <section className="gf-card space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-[17px] font-bold text-[#1B2A4E]">
            Paper form bulk entry
          </h3>
          <InfoTooltip text="Matches paper visitor slips for fast typing after service. Existing phone numbers update visit counts." />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadSamples}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#E8ECF5] px-4 text-[12px] font-bold text-[#1B2A4E] hover:bg-[#dce2f0]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load samples
          </button>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[12px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add row
          </button>
          <button
            type="button"
            disabled={validRows.length === 0}
            onClick={handleSaveAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-45"
          >
            <Save className="h-3.5 w-3.5" />
            Save all ({validRows.length})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-1 gf-scroll">
        <table className="w-full min-w-[920px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#D6DCE8] text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
              <th className="pb-3 pr-2">#</th>
              <th className="pb-3 pr-2">Full name</th>
              <th className="pb-3 pr-2">Phone</th>
              <th className="pb-3 pr-2">Locality</th>
              <th className="pb-3 pr-2">How heard</th>
              <th className="pb-3 pr-2">Invited by</th>
              <th className="pb-3 pr-2 text-center">Consent</th>
              <th className="pb-3 pr-2">Check</th>
              <th className="pb-3 text-right">Del</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D6DCE8]">
            {rows.map((row, idx) => {
              const existing = matchByRow[row.id];
              const ready =
                row.consent &&
                normalizePhone(row.phone).length >= 9 &&
                (row.name.trim().length > 0 || Boolean(existing));
              return (
                <tr key={row.id}>
                  <td className="py-2.5 pr-2 text-[12px] font-bold tabular-nums text-[#8A919A]">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-2.5 pr-2">
                    <input
                      type="text"
                      placeholder={existing ? existing.name : 'Visitor name'}
                      value={row.name}
                      onChange={(e) => updateRow(row.id, 'name', e.target.value)}
                      className="gf-input min-h-[38px] rounded-[10px] py-1.5 text-[12.5px]"
                    />
                  </td>
                  <td className="py-2.5 pr-2">
                    <input
                      type="tel"
                      placeholder="024 000 0000"
                      value={row.phone}
                      onChange={(e) => updateRow(row.id, 'phone', e.target.value)}
                      className="gf-input min-h-[38px] rounded-[10px] py-1.5 text-[12.5px] tabular-nums"
                    />
                  </td>
                  <td className="py-2.5 pr-2">
                    <select
                      value={row.locality}
                      onChange={(e) => updateRow(row.id, 'locality', e.target.value)}
                      className="gf-input min-h-[38px] rounded-[10px] py-1.5 text-[12.5px]"
                    >
                      {localities.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 pr-2">
                    <select
                      value={row.howHeard}
                      onChange={(e) => updateRow(row.id, 'howHeard', e.target.value)}
                      className="gf-input min-h-[38px] rounded-[10px] py-1.5 text-[12.5px]"
                    >
                      {referrals.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 pr-2">
                    <input
                      type="text"
                      placeholder="Optional"
                      value={row.invitedBy}
                      onChange={(e) => updateRow(row.id, 'invitedBy', e.target.value)}
                      className="gf-input min-h-[38px] rounded-[10px] py-1.5 text-[12.5px]"
                    />
                  </td>
                  <td className="py-2.5 pr-2 text-center">
                    <input
                      type="checkbox"
                      aria-label={`Consent for row ${idx + 1}`}
                      checked={row.consent}
                      onChange={(e) => updateRow(row.id, 'consent', e.target.checked)}
                      className="gf-checkbox"
                    />
                  </td>
                  <td className="py-2.5 pr-2">
                    {existing ? (
                      <StatusPill label="Returning" variant="warning" />
                    ) : ready ? (
                      <StatusPill label="Ready" variant="active" />
                    ) : (
                      <StatusPill label="Incomplete" variant="neutral" />
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      aria-label={`Remove row ${idx + 1}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F8] text-[#5C636B] hover:bg-[#E5534B]/12 hover:text-[#B42318]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
