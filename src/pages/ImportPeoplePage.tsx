import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { BRANCHES } from '../data/mockData';
import { PersonRecord } from '../data/peopleData';
import { PeopleSubNav } from '../components/people/PeopleSubNav';
import { formatGhanaPhone, getInitials } from '../components/people/personVisuals';
import { InfoTooltip } from '../components/settings/SettingsPrimitives';
import { EmptyState, StatusPill, inputBaseClasses } from '../components/ui';

type WizardStep = 1 | 2 | 3 | 4;
type DupAction = 'merge' | 'skip' | 'create';

interface ParsedRow {
  rowNum: number;
  values: Record<string, string>;
}

interface ImportHistoryEntry {
  id: string;
  date: string;
  fileName: string;
  createdIds: string[];
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  undone?: boolean;
}

const TARGET_FIELDS = [
  { key: 'fullName', label: 'Full name', required: true },
  { key: 'phone', label: 'Phone', required: true },
  { key: 'branch', label: 'Branch', required: false },
  { key: 'locality', label: 'Locality', required: false },
  { key: 'membershipStatus', label: 'Status', required: false },
  { key: 'department', label: 'Department', required: false },
] as const;

const SAMPLE_CSV = `Full Name,Phone,Branch,Locality,Status,Department
Kwadwo Sarpong,024 811 2233,Ahodwo (Main),Ahodwo,Member,Media
Ama Owusu,024 412 8830,Ahodwo (Main),Nhyiaeso,Member,Worship
Beatrice Kumi,055 201 9912,Branch 1,Santasi,First time visitor,Akwaaba
Invalid Row,,Ahodwo (Main),Asokwa,Member,Ushering`;

function parseCsvText(text: string): { headers: string[]; rows: ParsedRow[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map((h) => h.trim());
  const rows: ParsedRow[] = lines.slice(1).map((line, idx) => {
    const cols = line.split(',').map((c) => c.trim());
    const values: Record<string, string> = {};
    headers.forEach((h, i) => {
      values[h] = cols[i] ?? '';
    });
    return { rowNum: idx + 2, values };
  });
  return { headers, rows };
}

function downloadTextFile(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function ImportPeoplePage() {
  const { people, addPerson, updatePerson, logAudit } = usePeople();
  const { role, roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const [step, setStep] = useState<WizardStep>(1);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [dupActions, setDupActions] = useState<Record<number, DupAction>>({});
  const [summary, setSummary] = useState<{
    created: number;
    updated: number;
    skipped: number;
    failed: number;
    errorsCsv: string;
  } | null>(null);
  const [history, setHistory] = useState<ImportHistoryEntry[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const loadCsvContent = (name: string, text: string) => {
    const parsed = parseCsvText(text);
    setFileName(name);
    setHeaders(parsed.headers);
    setRows(parsed.rows);

    // Auto-map matching headers
    const auto: Record<string, string> = {};
    TARGET_FIELDS.forEach((f) => {
      const hit = parsed.headers.find(
        (h) =>
          h.toLowerCase().includes(f.label.toLowerCase().split(' ')[0]) ||
          h.toLowerCase() === f.key.toLowerCase(),
      );
      if (hit) auto[f.key] = hit;
    });
    setMapping(auto);
    setStep(2);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadCsvContent(file.name, String(reader.result ?? ''));
    reader.readAsText(file);
  };

  const validation = useMemo(() => {
    return rows.map((row) => {
      const fullName = row.values[mapping.fullName] ?? '';
      const phone = row.values[mapping.phone] ?? '';
      const normPhone = phone.replace(/\D/g, '');
      const errors: string[] = [];
      const warnings: string[] = [];

      if (!fullName.trim()) errors.push('Missing full name');
      if (normPhone.length < 9) errors.push('Invalid phone');

      const dup =
        normPhone.length >= 9
          ? people.find((p) => p.phone.replace(/\D/g, '') === normPhone) ?? null
          : null;
      if (dup) warnings.push(`Matches ${dup.fullName}`);

      return { row, fullName, phone, dup, errors, warnings };
    });
  }, [rows, mapping, people]);

  const handleCommitImport = () => {
    let created = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;
    const createdIds: string[] = [];
    const errorLines = ['Row,Reason'];
    const today = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    validation.forEach((v) => {
      if (v.errors.length > 0) {
        failed += 1;
        errorLines.push(`${v.row.rowNum},"${v.errors.join('; ')}"`);
        return;
      }

      if (v.dup) {
        const action = dupActions[v.row.rowNum] ?? 'skip';
        if (action === 'skip') {
          skipped += 1;
          return;
        }
        if (action === 'merge') {
          updatePerson(
            v.dup.id,
            {
              locality: v.row.values[mapping.locality] || v.dup.locality,
              department: v.row.values[mapping.department] || v.dup.department,
            },
            role.personaName,
            `Updated via CSV import (${fileName})`,
          );
          updated += 1;
          return;
        }
      }

      const branchLabel = v.row.values[mapping.branch] || 'Ahodwo (Main)';
      const branchObj =
        BRANCHES.find((b) => b.name.toLowerCase() === branchLabel.toLowerCase()) ??
        BRANCHES[1];
      const parts = v.fullName.trim().split(/\s+/);
      const id = `PER-IMP-${Date.now().toString().slice(-3)}-${v.row.rowNum}`;
      const newRecord: PersonRecord = {
        id,
        membershipNo: '',
        firstName: parts[0] ?? v.fullName,
        lastName: parts.slice(1).join(' ') || 'Member',
        fullName: v.fullName.trim(),
        initials: getInitials(v.fullName),
        avatarTone: 'blue',
        gender: 'Female',
        dob: '—',
        age: 0,
        ageBand: 'Adult',
        ageGroup: 'Adult',
        roleTitle: 'Member',
        category: 'Member',
        categories: ['Adult', 'Member'],
        membershipStatus:
          (v.row.values[mapping.membershipStatus] as PersonRecord['membershipStatus']) ||
          'Member',
        status: 'Active',
        phone: formatGhanaPhone(v.phone),
        whatsapp: formatGhanaPhone(v.phone),
        whatsappSameAsPhone: true,
        email: '',
        preferredContact: 'WhatsApp',
        branchId: branchObj.id,
        branchName: branchObj.name,
        branchHistory: [{ branchName: branchObj.name, from: today, to: 'Present' }],
        department: v.row.values[mapping.department] || 'Unassigned',
        departments: v.row.values[mapping.department]
          ? [v.row.values[mapping.department]]
          : [],
        ministries: [],
        homecell: 'Pending placement',
        leadershipPositions: [],
        joinedDate: today,
        joinedSort: 20261223,
        lastAttended: today,
        lastAttendedSort: 20261223,
        birthdayMonth: 'Jan',
        maritalStatus: 'Unspecified',
        address: 'Pending update',
        locality: v.row.values[mapping.locality] || 'Ahodwo',
        ghanaPostAddress: '—',
        gpsPin: '—',
        houseNumber: '—',
        landmark: '—',
        emergencyContact: 'Pending',
        emergencyName: 'Pending',
        emergencyRelation: '—',
        emergencyPhone: '—',
        consentSms: true,
        consentWhatsapp: true,
        consentCall: true,
        consentDate: today,
        optOuts: [],
        createdBy: role.personaName,
        createdDate: today,
        lastUpdatedBy: role.personaName,
        lastUpdatedDate: today,
        source: 'Import',
        attendanceRate: 100,
        last12Weeks: [],
        baptised: false,
        baptismStatus: 'Unknown',
        skills: [],
        family: [],
        groups: [],
        attendanceHistory: [],
        followUps: [],
        activityHistory: [],
        pathway: [],
        tithePaidThisPeriod: false,
        givingHistory: [],
        timeline: [
          {
            id: `tl-imp-${Date.now()}-${v.row.rowNum}`,
            date: today,
            type: 'Registered',
            title: 'Imported via CSV',
            detail: fileName,
            actor: role.personaName,
          },
        ],
        notes: [],
      };
      addPerson(newRecord, role.personaName);
      createdIds.push(id);
      created += 1;
    });

    const entry: ImportHistoryEntry = {
      id: `imp-${Date.now()}`,
      date: today,
      fileName: fileName || 'people.csv',
      createdIds,
      created,
      updated,
      skipped,
      failed,
    };
    setHistory((prev) => [entry, ...prev]);
    setSummary({ created, updated, skipped, failed, errorsCsv: errorLines.join('\n') });
    logAudit('Imported CSV', fileName, `${created} created, ${updated} updated, ${failed} failed`, role.personaName);
    setStep(4);
  };

  if (!perms.canImport) {
    return (
      <div className="space-y-6 pb-10">
        <h2 className="text-[22px] font-bold text-[#1B2A4E]">Import people</h2>
        <PeopleSubNav />
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="Restricted"
          description="Only Admin and Leadership roles can import people records."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-[22px] font-bold text-[#1B2A4E]">Import people</h2>
          <InfoTooltip text="Upload CSV, map columns, review duplicate actions, and undo if needed." />
        </div>
        <p className="text-[13px] text-[#8A919A]">4-step validated CSV wizard</p>
      </div>

      <PeopleSubNav />

      {/* Step Indicator */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          [1, '1. Upload'],
          [2, '2. Map columns'],
          [3, '3. Validate'],
          [4, '4. Summary'],
        ].map(([num, label]) => (
          <div
            key={num}
            className={`rounded-[14px] px-4 py-3 text-[13px] font-bold ${
              step === num
                ? 'bg-[#1B2A4E] text-white'
                : step > (num as number)
                  ? 'bg-[#F1F8E0] text-[#3F5D0A]'
                  : 'bg-white text-[#8A919A] gf-soft-shadow'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      {step === 1 && (
        <section className="gf-card space-y-5 p-8 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[18px] bg-[#E8ECF5] text-[#1B2A4E]">
            <Upload className="h-7 w-7" />
          </span>
          <div>
            <h3 className="text-[18px] font-bold text-[#1B2A4E]">Upload CSV file</h3>
            <p className="mt-1 text-[13px] text-[#8A919A]">
              Match template columns for fastest validation
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">
              <Upload className="h-4 w-4" />
              Choose CSV
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => loadCsvContent('sample_people_import.csv', SAMPLE_CSV)}
              className="min-h-[44px] rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white"
            >
              Load sample CSV
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile('gracefields_people_template.csv', SAMPLE_CSV)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-5 text-[13px] font-semibold text-[#1B2A4E]"
            >
              <Download className="h-4 w-4" />
              Template
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="gf-card space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[17px] font-bold text-[#1B2A4E]">Map columns · {fileName}</h3>
            <span className="text-[12.5px] font-semibold text-[#8A919A] tabular-nums">
              {rows.length} rows detected
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TARGET_FIELDS.map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-[12.5px] font-bold text-[#1B2A4E]">
                  {field.label} {field.required && <span className="text-[#A42E27]">*</span>}
                </label>
                <select
                  value={mapping[field.key] ?? ''}
                  onChange={(e) => setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  className={inputBaseClasses}
                >
                  <option value="">— Skip —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[42px] rounded-full bg-[#F2F4F8] px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!mapping.fullName || !mapping.phone}
              onClick={() => setStep(3)}
              className="min-h-[42px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] disabled:opacity-45"
            >
              Validate rows
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="gf-card space-y-4 p-6">
          <h3 className="text-[17px] font-bold text-[#1B2A4E]">Validate &amp; resolve duplicates</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead>
                <tr className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                  <th className="pb-2.5 pr-3">Row</th>
                  <th className="pb-2.5 pr-3">Name</th>
                  <th className="pb-2.5 pr-3">Phone</th>
                  <th className="pb-2.5 pr-3">Check</th>
                  <th className="pb-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F4F8]">
                {validation.map((v) => (
                  <tr key={v.row.rowNum}>
                    <td className="py-3 pr-3 font-bold tabular-nums text-[#8A919A]">
                      {v.row.rowNum}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[#1B2A4E]">
                      {v.fullName || '—'}
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-[#5C636B]">{v.phone || '—'}</td>
                    <td className="py-3 pr-3">
                      {v.errors.length > 0 ? (
                        <StatusPill label={v.errors[0]} variant="danger" />
                      ) : v.dup ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A23B]/18 px-2.5 py-1 text-[11px] font-bold text-[#945B12]">
                          <AlertTriangle className="h-3 w-3" />
                          {v.warnings[0]}
                        </span>
                      ) : (
                        <StatusPill label="Ready" variant="active" />
                      )}
                    </td>
                    <td className="py-3">
                      {v.dup ? (
                        <select
                          aria-label={`Duplicate action row ${v.row.rowNum}`}
                          value={dupActions[v.row.rowNum] ?? 'skip'}
                          onChange={(e) =>
                            setDupActions((prev) => ({
                              ...prev,
                              [v.row.rowNum]: e.target.value as DupAction,
                            }))
                          }
                          className="rounded-full bg-[#F2F4F8] px-3 py-1.5 text-[12px] font-bold text-[#1B2A4E]"
                        >
                          <option value="skip">Skip</option>
                          <option value="merge">Merge</option>
                          <option value="create">Create new</option>
                        </select>
                      ) : (
                        <span className="text-[12px] text-[#8A919A]">
                          {v.errors.length > 0 ? 'Fix CSV' : 'Create'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[42px] rounded-full bg-[#F2F4F8] px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleCommitImport}
              className="min-h-[42px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
            >
              Run import
            </button>
          </div>
        </section>
      )}

      {step === 4 && summary && (
        <section className="gf-card space-y-5 p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#3BA776]/14 text-[#1F6B4A]">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <div>
              <h3 className="text-[18px] font-bold text-[#1B2A4E]">Import complete</h3>
              <p className="text-[12.5px] text-[#8A919A]">{fileName}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Created', summary.created, 'text-[#1F6B4A] bg-[#3BA776]/12'],
              ['Updated', summary.updated, 'text-[#2B4373] bg-[#E8ECF5]'],
              ['Skipped', summary.skipped, 'text-[#945B12] bg-[#F0A23B]/15'],
              ['Failed', summary.failed, 'text-[#A42E27] bg-[#E5534B]/12'],
            ].map(([label, val, cls]) => (
              <div key={String(label)} className={`rounded-[16px] p-4 text-center ${cls}`}>
                <p className="text-[26px] font-extrabold tabular-nums">{val}</p>
                <p className="text-[12px] font-bold">{label}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {summary.failed > 0 && (
              <button
                type="button"
                onClick={() => downloadTextFile('import_errors.csv', summary.errorsCsv)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-semibold text-[#1B2A4E]"
              >
                <Download className="h-4 w-4" />
                Download errors CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[42px] rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Import another
            </button>
          </div>
        </section>
      )}

      {/* Import History with Undo */}
      {history.length > 0 && (
        <section className="gf-card space-y-3 p-6">
          <h3 className="text-[16px] font-bold text-[#1B2A4E]">Import history</h3>
          <div className="space-y-2.5">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F4F6FA] px-4 py-3 text-[13px]"
              >
                <div>
                  <p className="font-bold text-[#1B2A4E]">{h.fileName}</p>
                  <p className="text-[11.5px] text-[#8A919A] tabular-nums">
                    {h.date} · {h.created} created · {h.updated} updated · {h.skipped} skipped
                  </p>
                </div>
                {h.undone ? (
                  <StatusPill label="Undone" variant="neutral" />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setHistory((prev) =>
                        prev.map((x) => (x.id === h.id ? { ...x, undone: true } : x)),
                      );
                      logAudit('Undid import', h.fileName, `Reversed batch ${h.id}`, role.personaName);
                      showToast(`Marked import "${h.fileName}" as undone (logged)`);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
