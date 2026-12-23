import { ChangeEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Link2,
  Phone,
  Sparkles,
  Upload,
  UserPlus,
  Video,
} from 'lucide-react';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import { Avatar } from '../components/attendance/attendanceUi';
import { downloadFile, parseCsv } from '../components/attendance/csv';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { IMPORT_DIRECTORY, IMPORT_SOURCES, ImportSource, SAMPLE_IMPORT_CSV } from '../data/attendanceData';

type Step = 1 | 2 | 3 | 4 | 5 | 6;
const STEPS = ['Source', 'Upload', 'Map columns', 'Match people', 'Preview', 'Summary'];

type FieldKey = 'name' | 'phone' | 'date' | 'service' | 'status' | 'joinTime' | 'duration';

const FIELDS: Record<ImportSource, { key: FieldKey; label: string; required: boolean; pattern: RegExp }[]> = {
  meetcount: [
    { key: 'name', label: 'Full name', required: true, pattern: /name/i },
    { key: 'phone', label: 'Phone', required: false, pattern: /phone|mobile|tel/i },
    { key: 'date', label: 'Service date', required: true, pattern: /date/i },
    { key: 'service', label: 'Service', required: false, pattern: /service/i },
    { key: 'status', label: 'Status', required: false, pattern: /attend|status/i },
  ],
  zoom: [
    { key: 'name', label: 'Full name', required: true, pattern: /name/i },
    { key: 'phone', label: 'Phone', required: false, pattern: /phone|mobile|tel/i },
    { key: 'joinTime', label: 'Join time', required: true, pattern: /join/i },
    { key: 'duration', label: 'Duration (min)', required: true, pattern: /duration|minutes/i },
  ],
};

type Person = (typeof IMPORT_DIRECTORY)[number];
type MatchKind = 'phone' | 'name' | 'suggested' | 'none';
type Resolution = { kind: 'person'; personId: string } | { kind: 'visitor' } | { kind: 'skip' };

const digits = (s: string) => s.replace(/\D/g, '');
const norm = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, '').trim();

function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function matchPerson(name: string, phone: string): { kind: MatchKind; person?: Person } {
  const ph = digits(phone);
  if (ph.length >= 9) {
    const byPhone = IMPORT_DIRECTORY.find((p) => digits(p.phone) === ph);
    if (byPhone) return { kind: 'phone', person: byPhone };
  }
  const n = norm(name);
  const byName = IMPORT_DIRECTORY.find((p) => norm(p.name) === n);
  if (byName) return { kind: 'name', person: byName };
  // Every word in the file name is within one letter of a word in the directory name.
  const words = n.split(/\s+/).filter(Boolean);
  const suggested = IMPORT_DIRECTORY.find((p) => {
    const theirs = norm(p.name).split(/\s+/);
    return words.length > 1 && words.every((w) => theirs.some((t) => lev(w, t) <= 1));
  });
  if (suggested) return { kind: 'suggested', person: suggested };
  return { kind: 'none' };
}

/** "18/12/2026 05:01" → "18 Dec 2026". */
function zoomDate(join: string) {
  const [d, m, y] = join.split(' ')[0].split('/');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return d && m && y ? `${d.padStart(2, '0')} ${months[Number(m) - 1] ?? m} ${y}` : join;
}

const MATCH_BADGE: Record<MatchKind, { label: string; cls: string }> = {
  phone: { label: 'Matched by phone', cls: 'bg-[#3BA776]/12 text-[#246E4C]' },
  name: { label: 'Matched by name', cls: 'bg-[#5B84D6]/14 text-[#2B4C8F]' },
  suggested: { label: 'Check suggestion', cls: 'bg-[#F0A23B]/15 text-[#945B12]' },
  none: { label: 'Not matched', cls: 'bg-[#E5534B]/12 text-[#A42E27]' },
};

export function ImportAttendancePage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(1);
  const [source, setSource] = useState<ImportSource>('meetcount');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Partial<Record<FieldKey, number>>>({});
  const [resolutions, setResolutions] = useState<Record<number, Resolution>>({});
  const [minMinutes, setMinMinutes] = useState(10);
  const [error, setError] = useState('');

  const fields = FIELDS[source];
  const src = IMPORT_SOURCES.find((s) => s.id === source)!;

  const loadCsv = (name: string, text: string) => {
    const parsed = parseCsv(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      setError('That file has no rows. Check it is a CSV export.');
      return;
    }
    setError('');
    setFileName(name);
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    setResolutions({});
    const auto: Partial<Record<FieldKey, number>> = {};
    fields.forEach((f) => {
      const idx = parsed.headers.findIndex((h) => f.pattern.test(h));
      if (idx >= 0) auto[f.key] = idx;
    });
    setMapping(auto);
    setStep(3);
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((t) => loadCsv(file.name, t));
    e.target.value = '';
  };

  const cell = (row: string[], key: FieldKey) => (mapping[key] === undefined ? '' : (row[mapping[key]!] ?? ''));
  const mappingValid = fields.every((f) => !f.required || mapping[f.key] !== undefined);

  const analysed = useMemo(
    () =>
      rows.map((row, i) => {
        const name = cell(row, 'name');
        const phone = cell(row, 'phone');
        const duration = Number(cell(row, 'duration')) || 0;
        const tooShort = source === 'zoom' && duration < minMinutes;
        const status = source === 'zoom' ? 'Present' : /absent/i.test(cell(row, 'status')) ? 'Absent' : 'Present';
        return {
          i,
          name,
          phone,
          date: source === 'zoom' ? zoomDate(cell(row, 'joinTime')) : cell(row, 'date'),
          service: source === 'zoom' ? src.service : cell(row, 'service') || src.service,
          status,
          duration,
          tooShort,
          match: matchPerson(name, phone),
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, mapping, source, minMinutes],
  );

  const resolved = (r: (typeof analysed)[number]): Resolution | undefined => {
    if (resolutions[r.i]) return resolutions[r.i];
    if (r.match.kind === 'phone' || r.match.kind === 'name') return { kind: 'person', personId: r.match.person!.id };
    return undefined;
  };

  const considered = analysed.filter((r) => !r.tooShort);
  const needsAttention = considered.filter((r) => r.match.kind === 'suggested' || r.match.kind === 'none');
  const unresolved = needsAttention.filter((r) => !resolutions[r.i]).length;

  const finalRows = considered
    .map((r) => ({ r, res: resolved(r) }))
    .filter((x): x is { r: (typeof analysed)[number]; res: Resolution } => !!x.res && x.res.kind !== 'skip');

  const summary = {
    imported: finalRows.length,
    byPhone: considered.filter((r) => r.match.kind === 'phone' && !resolutions[r.i]).length,
    byName: considered.filter((r) => r.match.kind === 'name' && !resolutions[r.i]).length,
    manual: Object.values(resolutions).filter((x) => x.kind === 'person').length,
    visitors: Object.values(resolutions).filter((x) => x.kind === 'visitor').length,
    skipped: Object.values(resolutions).filter((x) => x.kind === 'skip').length,
    tooShort: analysed.filter((r) => r.tooShort).length,
  };

  const personFor = (res: Resolution) => (res.kind === 'person' ? IMPORT_DIRECTORY.find((p) => p.id === res.personId) : undefined);

  const reset = () => {
    setStep(1);
    setFileName('');
    setHeaders([]);
    setRows([]);
    setMapping({});
    setResolutions({});
  };

  const navButtons = (backTo: Step, next: { label: string; onClick: () => void; disabled?: boolean }) => (
    <div className="flex items-center justify-between gap-3 border-t border-[#EEF1F6] pt-5">
      <button
        type="button"
        onClick={() => setStep(backTo)}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>
      <button
        type="button"
        disabled={next.disabled}
        onClick={next.onClick}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {next.label}
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title="Import attendance"
        subtitle="Bring in historical MeetCount exports and Zoom participant lists"
        tooltip="Imported records are tagged Import in reports. People are matched by phone first, then by name."
      />

      {/* Stepper */}
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {STEPS.map((label, idx) => {
          const n = (idx + 1) as Step;
          return (
            <li
              key={label}
              aria-current={step === n ? 'step' : undefined}
              className={`rounded-[14px] px-3 py-3 text-[12.5px] font-bold ${
                step === n ? 'bg-[#1B2A4E] text-white' : step > n ? 'bg-[#F1F8E0] text-[#3F5D0A]' : 'gf-soft-shadow bg-white text-[#8A919A]'
              }`}
            >
              {n}. {label}
            </li>
          );
        })}
      </ol>

      {/* 1. Source */}
      {step === 1 && (
        <section className="gf-card space-y-5 p-6">
          <CardHeader title="Choose a source" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {IMPORT_SOURCES.map((s) => {
              const active = source === s.id;
              const Icon = s.id === 'zoom' ? Video : FileSpreadsheet;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSource(s.id)}
                  className={`flex items-start gap-4 rounded-[18px] border-2 p-5 text-left transition-colors ${
                    active ? 'border-[#A6CE39] bg-[#F1F8E0]/60' : 'border-[#E6EAF2] bg-white hover:border-[#C3CCD9]'
                  }`}
                >
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] ${active ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#E8ECF5] text-[#1B2A4E]'}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold text-[#1B2A4E]">{s.title}</span>
                    <span className="mt-0.5 block text-[12.5px] text-[#5C636B]">{s.description}</span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {s.fields.map((f) => (
                        <span key={f} className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#5C636B] ring-1 ring-[#E6EAF2]">
                          {f}
                        </span>
                      ))}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end border-t border-[#EEF1F6] pt-5">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* 2. Upload */}
      {step === 2 && (
        <section className="gf-card space-y-5 p-6 sm:p-8">
          <div className="space-y-4 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[18px] bg-[#E8ECF5] text-[#1B2A4E]">
              <Upload className="h-7 w-7" />
            </span>
            <div>
              <h3 className="text-[18px] font-bold text-[#1B2A4E]">Upload {src.title}</h3>
              <p className="mt-1 text-[13px] text-[#8A919A]">CSV file. Columns are detected automatically on the next step.</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">
                <Upload className="h-4 w-4" />
                Choose CSV
                <input type="file" accept=".csv,text/csv" onChange={handleFile} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => loadCsv(source === 'zoom' ? 'gem_prayer_participants.csv' : 'meetcount_export.csv', SAMPLE_IMPORT_CSV[source])}
                className="min-h-[44px] rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white"
              >
                Use sample file
              </button>
              <button
                type="button"
                onClick={() => downloadFile(`${source}_sample.csv`, SAMPLE_IMPORT_CSV[source])}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-5 text-[13px] font-semibold text-[#1B2A4E]"
              >
                <Download className="h-4 w-4" />
                Sample CSV
              </button>
            </div>
            {error && <p className="text-[13px] font-semibold text-[#A42E27]">{error}</p>}
          </div>
          <div className="flex justify-start border-t border-[#EEF1F6] pt-5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          </div>
        </section>
      )}

      {/* 3. Map columns */}
      {step === 3 && (
        <section className="gf-card space-y-5 p-6">
          <CardHeader
            title={`Map columns · ${fileName}`}
            action={<span className="text-[12px] font-semibold tabular-nums text-[#8A919A]">{rows.length} rows</span>}
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {fields.map((f) => (
              <label key={f.key} className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E8EBF1] bg-[#F7F8FB] p-3 pl-4">
                <span className="text-[13.5px] font-bold text-[#1B2A4E]">
                  {f.label}
                  {f.required && <span className="text-[#E5534B]"> *</span>}
                </span>
                <select
                  value={mapping[f.key] ?? ''}
                  onChange={(e) =>
                    setMapping((m) => ({ ...m, [f.key]: e.target.value === '' ? undefined : Number(e.target.value) }))
                  }
                  className="h-10 w-[200px] rounded-[10px] border border-[#DDE0E6] bg-white px-3 text-[13px] font-semibold text-[#1B2A4E] outline-none focus:border-[#A6CE39]"
                >
                  <option value="">Not in file</option>
                  {headers.map((h, idx) => (
                    <option key={h + idx} value={idx}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {source === 'zoom' && (
            <label className="flex flex-wrap items-center gap-3 rounded-[12px] bg-[#E8ECF5]/60 p-3 pl-4 text-[13px] font-semibold text-[#1B2A4E]">
              Count as present after
              <input
                type="number"
                min={0}
                value={minMinutes}
                onChange={(e) => setMinMinutes(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-20 rounded-[10px] border border-[#DDE0E6] bg-white text-center font-bold tabular-nums outline-none focus:border-[#A6CE39]"
              />
              minutes in the call
            </label>
          )}
          <div className="overflow-x-auto rounded-[12px] border border-[#EEF1F6]">
            <table className="w-full text-left text-[12.5px]">
              <thead>
                <tr className="bg-[#F7F8FB] text-[11px] font-bold uppercase tracking-wide text-[#8A919A]">
                  {headers.map((h, idx) => (
                    <th key={h + idx} className="px-3 py-2 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {rows.slice(0, 3).map((r, i) => (
                  <tr key={i}>
                    {headers.map((_, idx) => (
                      <td key={idx} className="px-3 py-2 whitespace-nowrap text-[#363F48]">
                        {r[idx] || <span className="text-[#C3CCD9]">empty</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {navButtons(2, { label: 'Match people', onClick: () => setStep(4), disabled: !mappingValid })}
        </section>
      )}

      {/* 4. Match people */}
      {step === 4 && (
        <section className="gf-card space-y-5 p-4 sm:p-6">
          <CardHeader
            title="Match people"
            action={
              <span className="text-[12px] font-semibold text-[#8A919A]">
                {considered.length - needsAttention.length} matched · {needsAttention.length} to resolve
              </span>
            }
          />
          {needsAttention.length > 0 && (
            <div className="space-y-3">
              <p className="text-[12.5px] font-bold tracking-wide text-[#945B12] uppercase">Resolve manually</p>
              {needsAttention.map((r) => {
                const res = resolutions[r.i];
                return (
                  <div key={r.i} className="rounded-[14px] border border-[#F0A23B]/40 bg-[#FDF8EF] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[14px] font-bold text-[#1B2A4E]">{r.name}</p>
                        <p className="text-[11.5px] text-[#5C636B]">{r.phone || 'No phone in file'} · {r.date}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${MATCH_BADGE[r.match.kind].cls}`}>
                        {MATCH_BADGE[r.match.kind].label}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {r.match.person && (
                        <button
                          type="button"
                          aria-pressed={res?.kind === 'person' && res.personId === r.match.person.id}
                          onClick={() => setResolutions((x) => ({ ...x, [r.i]: { kind: 'person', personId: r.match.person!.id } }))}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold ${
                            res?.kind === 'person' && res.personId === r.match.person.id
                              ? 'bg-[#1B2A4E] text-white'
                              : 'bg-white text-[#1B2A4E] ring-1 ring-[#DDE0E6]'
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Use {r.match.person.name}
                        </button>
                      )}
                      <select
                        aria-label={`Pick a person for ${r.name}`}
                        value={res?.kind === 'person' && res.personId !== r.match.person?.id ? res.personId : ''}
                        onChange={(e) =>
                          e.target.value && setResolutions((x) => ({ ...x, [r.i]: { kind: 'person', personId: e.target.value } }))
                        }
                        className="min-h-[40px] rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-semibold text-[#1B2A4E] outline-none"
                      >
                        <option value="">Pick someone else…</option>
                        {IMPORT_DIRECTORY.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {p.group}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-pressed={res?.kind === 'visitor'}
                        onClick={() => setResolutions((x) => ({ ...x, [r.i]: { kind: 'visitor' } }))}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold ${
                          res?.kind === 'visitor' ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#1B2A4E] ring-1 ring-[#DDE0E6]'
                        }`}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Add as visitor
                      </button>
                      <button
                        type="button"
                        aria-pressed={res?.kind === 'skip'}
                        onClick={() => setResolutions((x) => ({ ...x, [r.i]: { kind: 'skip' } }))}
                        className={`min-h-[40px] rounded-full px-4 text-[12.5px] font-bold ${
                          res?.kind === 'skip' ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#5C636B] ring-1 ring-[#DDE0E6]'
                        }`}
                      >
                        Skip
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div>
            <p className="mb-2 text-[12.5px] font-bold tracking-wide text-[#8A919A] uppercase">Matched automatically</p>
            <ul className="divide-y divide-[#EEF1F6]">
              {considered
                .filter((r) => r.match.kind === 'phone' || r.match.kind === 'name')
                .map((r) => (
                  <li key={r.i} className="flex items-center gap-3 py-2.5">
                    <Avatar initials={r.match.person!.initials} name={r.match.person!.name} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                        {r.name}
                        {norm(r.name) !== norm(r.match.person!.name) && (
                          <span className="font-semibold text-[#5C636B]"> → {r.match.person!.name}</span>
                        )}
                      </p>
                      <p className="truncate text-[11.5px] text-[#5C636B]">{r.match.person!.group}</p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${MATCH_BADGE[r.match.kind].cls}`}>
                      {r.match.kind === 'phone' ? <Phone className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                      <span className="hidden sm:inline">{MATCH_BADGE[r.match.kind].label}</span>
                    </span>
                  </li>
                ))}
            </ul>
          </div>
          {summary.tooShort > 0 && (
            <p className="rounded-[12px] bg-[#F2F4F8] px-4 py-3 text-[12.5px] text-[#5C636B]">
              {summary.tooShort} participant{summary.tooShort > 1 ? 's' : ''} left before {minMinutes} minutes and will not be counted.
            </p>
          )}
          {navButtons(3, {
            label: unresolved ? `Resolve ${unresolved} to continue` : 'Preview',
            onClick: () => setStep(5),
            disabled: unresolved > 0,
          })}
        </section>
      )}

      {/* 5. Preview */}
      {step === 5 && (
        <section className="gf-card space-y-5 p-4 sm:p-6">
          <CardHeader
            title="Preview"
            action={<span className="text-[12px] font-semibold text-[#8A919A]">{finalRows.length} records tagged Import</span>}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F7F8FB] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                  <th className="rounded-l-[10px] px-3 py-2.5">Person</th>
                  <th className="px-3 py-2.5">Service</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="rounded-r-[10px] px-3 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {finalRows.map(({ r, res }) => {
                  const p = personFor(res);
                  return (
                    <tr key={r.i} className="h-14">
                      <td className="px-3">
                        <span className="font-bold text-[#1B2A4E]">{p?.name ?? r.name}</span>
                        {res.kind === 'visitor' && (
                          <span className="ml-2 rounded-full bg-[#7A6FD6]/14 px-2 py-0.5 text-[10.5px] font-bold text-[#4F45A8]">New visitor</span>
                        )}
                      </td>
                      <td className="px-3 text-[#5C636B]">{r.service}</td>
                      <td className="px-3 whitespace-nowrap tabular-nums text-[#5C636B]">{r.date}</td>
                      <td className="px-3 text-right">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            r.status === 'Present' ? 'bg-[#3BA776]/12 text-[#246E4C]' : 'bg-[#E5534B]/12 text-[#A42E27]'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {navButtons(4, { label: `Import ${finalRows.length} records`, onClick: () => setStep(6), disabled: finalRows.length === 0 })}
        </section>
      )}

      {/* 6. Summary */}
      {step === 6 && (
        <section className="gf-card p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#3BA776]/14 text-[#246E4C]">
              <CheckCircle2 className="h-8 w-8" />
            </span>
            <h3 className="mt-4 text-[20px] font-bold text-[#1B2A4E]">{summary.imported} records imported</h3>
            <p className="mt-1 text-[13px] text-[#5C636B]">
              {src.service} · {fileName} · tagged Import in reports
            </p>
          </div>
          <dl className="mx-auto mt-6 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ['Matched by phone', summary.byPhone],
              ['Matched by name', summary.byName],
              ['Resolved manually', summary.manual],
              ['New visitors', summary.visitors],
              ['Skipped', summary.skipped],
              ['Too short', summary.tooShort],
            ].map(([label, value]) => (
              <div key={label} className="rounded-[14px] bg-[#F7F8FB] p-4 text-center">
                <dd className="text-[22px] font-extrabold tabular-nums text-[#1B2A4E]">{value}</dd>
                <dt className="text-[11.5px] font-semibold text-[#8A919A]">{label}</dt>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
            >
              Import another file
            </button>
            <button
              type="button"
              onClick={() => navigate('/attendance/reports')}
              className="min-h-[44px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              View reports
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
