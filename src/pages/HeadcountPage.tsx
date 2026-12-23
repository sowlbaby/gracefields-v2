import { useState } from 'react';
import { CheckCircle2, Hash, Sigma, TrendingUp, Users } from 'lucide-react';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import { EMPTY_HEADCOUNT, HeadcountForm, headcountTotal } from '../components/attendance/HeadcountForm';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { HEADCOUNT_FIELDS, SERVICE_INSTANCES } from '../data/attendanceData';

const SEGMENT_COLORS: Record<(typeof HEADCOUNT_FIELDS)[number]['key'], string> = {
  men: '#1B2A4E',
  women: '#A6CE39',
  youth: '#5B84D6',
  children: '#F0A23B',
  visitors: '#7A6FD6',
};

const SELECTABLE = SERVICE_INSTANCES.filter((s) => s.status !== 'Upcoming');

export function HeadcountPage() {
  const { role } = useAuthRole();
  const { headcounts, addHeadcount } = useAttendanceOps();
  const [serviceId, setServiceId] = useState(SELECTABLE[0]?.id ?? '');
  const [values, setValues] = useState(EMPTY_HEADCOUNT);
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const svc = SERVICE_INSTANCES.find((s) => s.id === serviceId);

  const totals = headcounts.map(headcountTotal);
  const kpis = [
    { label: 'Headcounts recorded', value: headcounts.length.toLocaleString('en-GH'), icon: Hash, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Latest total', value: (totals[0] ?? 0).toLocaleString('en-GH'), icon: Users, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    {
      label: 'Average total',
      value: Math.round(totals.reduce((a, b) => a + b, 0) / Math.max(1, totals.length)).toLocaleString('en-GH'),
      icon: Sigma,
      tint: 'bg-[#F1F8E0] text-[#4A6114]',
    },
    { label: 'Services by headcount', value: '4%', icon: TrendingUp, tint: 'bg-[#E3F4F2] text-[#1D6E66]' },
  ];

  const handleSave = () => {
    if (!svc) return;
    addHeadcount({ ...values, serviceName: svc.name, date: svc.date, branch: svc.branch, note: note.trim(), recordedBy: role.personaName });
    setToast(`Headcount saved · ${headcountTotal(values).toLocaleString('en-GH')} total`);
    window.setTimeout(() => setToast(null), 2800);
    setValues(EMPTY_HEADCOUNT);
    setNote('');
  };

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title="Headcount"
        subtitle="Only when individual check in is not possible"
        tooltip="Headcounts count people, not individuals, so they never feed participation scores or absentee detection."
        overlapBelow
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${kpi.tint}`}>
              <kpi.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{kpi.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{kpi.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <HeadcountForm
          className="lg:col-span-7"
          values={values}
          onChange={setValues}
          note={note}
          onNoteChange={setNote}
          onSubmit={handleSave}
          disabled={!svc}
          header={
            <label className="mb-4 block">
              <span className="text-[12px] font-bold text-[#5C636B]">Service</span>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 text-[14px] font-semibold text-[#1B2A4E] outline-none focus:border-[#A6CE39] focus:bg-white"
              >
                {SELECTABLE.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.date} · {s.branch}
                  </option>
                ))}
              </select>
            </label>
          }
        />

        <section className="gf-card p-6 lg:col-span-5">
          <CardHeader title="Recent headcounts" />
          <ul className="divide-y divide-[#EEF1F6]">
            {headcounts.map((h) => {
              const total = headcountTotal(h);
              return (
                <li key={h.id} className="py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{h.serviceName}</p>
                      <p className="truncate text-[11.5px] text-[#5C636B]">
                        {h.date} · {h.branch} · {h.recordedBy}
                      </p>
                    </div>
                    <span className="text-[18px] font-extrabold tabular-nums text-[#1B2A4E]">{total.toLocaleString('en-GH')}</span>
                  </div>
                  <div
                    className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-[#EEF1F6]"
                    aria-label={HEADCOUNT_FIELDS.map((f) => `${f.label} ${h[f.key]}`).join(', ')}
                  >
                    {HEADCOUNT_FIELDS.map((f) => (
                      <span
                        key={f.key}
                        title={`${f.label} ${h[f.key]}`}
                        style={{ width: `${(h[f.key] / Math.max(1, total)) * 100}%`, backgroundColor: SEGMENT_COLORS[f.key] }}
                      />
                    ))}
                  </div>
                  {h.note && <p className="mt-2 text-[11.5px] text-[#8A919A]">{h.note}</p>}
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-[#EEF1F6] pt-3">
            {HEADCOUNT_FIELDS.map((f) => (
              <span key={f.key} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C636B]">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SEGMENT_COLORS[f.key] }} />
                {f.label}
              </span>
            ))}
          </div>
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
