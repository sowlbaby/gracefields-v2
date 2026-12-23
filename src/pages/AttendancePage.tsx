import { useState } from 'react';
import { CalendarCheck, Check } from 'lucide-react';
import { FormField, StatusPill, inputBaseClasses } from '../components/ui';

type AttTab = 'services' | 'rollcall' | 'headcount' | 'absentees';
type RollStatus = 'Present' | 'Absent' | 'Excused';

const SERVICES = [
  { id: 's1', date: '20 Dec 2026', name: 'Multiplied Grace', branch: 'Ahodwo (Main)', total: 678, method: 'Mixed' },
  { id: 's2', date: '16 Dec 2026', name: 'Nhyiaeso Cell 3', branch: 'Ahodwo (Main)', total: 14, method: 'Roll call' },
  { id: 's3', date: '13 Dec 2026', name: 'Multiplied Grace', branch: 'Branch 1', total: 224, method: 'Self check-in' },
  { id: 's4', date: '06 Dec 2026', name: 'Koinonia Service', branch: 'All 9 locations', total: 2130, method: 'Mixed' },
];

const INITIAL_ROLL = [
  { id: 'r1', name: 'Ama Owusu', initials: 'AO', status: 'Present' as RollStatus },
  { id: 'r2', name: 'Kwabena Boateng', initials: 'KB', status: 'Present' as RollStatus },
  { id: 'r3', name: 'Efua Mensah', initials: 'EM', status: 'Present' as RollStatus },
  { id: 'r4', name: 'Akosua Darko', initials: 'AD', status: 'Absent' as RollStatus },
  { id: 'r5', name: 'Yaw Boakye', initials: 'YB', status: 'Excused' as RollStatus },
];

export function AttendancePage() {
  const [tab, setTab] = useState<AttTab>('services');
  const [roll, setRoll] = useState(INITIAL_ROLL);
  const [savedRoll, setSavedRoll] = useState(false);

  const [men, setMen] = useState('185');
  const [women, setWomen] = useState('260');
  const [youth, setYouth] = useState('142');
  const [children, setChildren] = useState('68');
  const [visitors, setVisitors] = useState('23');
  const [headcountSaved, setHeadcountSaved] = useState(false);

  const totalHeadcount =
    (Number(men) || 0) +
    (Number(women) || 0) +
    (Number(youth) || 0) +
    (Number(children) || 0) +
    (Number(visitors) || 0);

  return (
    <div className="space-y-6">
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <CalendarCheck className="h-5 w-5" />
            </span>
            <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
              Attendance
            </h2>
            <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
              Sample data
            </span>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-full bg-white/12 p-1">
            {(
              [
                { id: 'services', label: 'Services' },
                { id: 'rollcall', label: 'Roll call' },
                { id: 'headcount', label: 'Headcount' },
                { id: 'absentees', label: 'Absentees' },
              ] as { id: AttTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-bold transition-colors ${
                  tab === t.id
                    ? 'bg-[#A6CE39] text-[#1B2A4E]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {tab === 'services' && (
        <section className="gf-card p-6">
          <h3 className="pb-4 text-[16px] font-semibold text-[#1B2A4E]">
            Recent services
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="text-[13px] font-semibold text-[#8A919A]">
                  <th className="w-10 pb-3">#</th>
                  <th className="pb-3">Service</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Branch</th>
                  <th className="pb-3">Method</th>
                  <th className="pb-3 text-right">Count</th>
                </tr>
              </thead>
              <tbody>
                {SERVICES.map((s, idx) => (
                  <tr key={s.id} className="h-14 border-t border-[#F2F4F8]">
                    <td className="text-[13px] font-bold tabular-nums text-[#8A919A]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="text-[14px] font-semibold text-[#1B2A4E]">
                      {s.name}
                    </td>
                    <td className="text-[14px] tabular-nums text-[#363F48]">
                      {s.date}
                    </td>
                    <td className="text-[14px] text-[#363F48]">{s.branch}</td>
                    <td>
                      <StatusPill label={s.method} variant="info" />
                    </td>
                    <td className="text-right text-[14px] font-bold tabular-nums text-[#1B2A4E]">
                      {s.total.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'rollcall' && (
        <section className="gf-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
              Multiplied Grace · Roll call
            </h3>
            <button
              type="button"
              onClick={() => setSavedRoll(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              {savedRoll ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={3} />
                  Saved
                </>
              ) : (
                'Save attendance'
              )}
            </button>
          </div>

          <div className="space-y-3">
            {roll.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-3 rounded-[16px] bg-[#F2F4F8] p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B2A4E] text-xs font-bold text-white">
                    {m.initials}
                  </span>
                  <span className="text-[14px] font-bold text-[#1B2A4E]">
                    {m.name}
                  </span>
                </div>
                <div className="flex gap-2">
                  {(['Present', 'Absent', 'Excused'] as RollStatus[]).map((st) => {
                    const active = m.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setSavedRoll(false);
                          setRoll((prev) =>
                            prev.map((r) => (r.id === m.id ? { ...r, status: st } : r)),
                          );
                        }}
                        className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition-colors ${
                          active
                            ? st === 'Present'
                              ? 'bg-[#3BA776] text-white'
                              : st === 'Absent'
                                ? 'bg-[#E5534B] text-white'
                                : 'bg-[#F0A23B] text-white'
                            : 'bg-white text-[#363F48]'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'headcount' && (
        <section className="gf-card max-w-2xl space-y-5 p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
              Headcount entry
            </h3>
            <span className="rounded-full bg-[#F1F8E0] px-4 py-1.5 text-[15px] font-bold tabular-nums text-[#1B2A4E]">
              Total: {totalHeadcount}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="hc-men" label="Men">
              <input id="hc-men" type="number" value={men} onChange={(e) => setMen(e.target.value)} className={inputBaseClasses} />
            </FormField>
            <FormField id="hc-women" label="Women">
              <input id="hc-women" type="number" value={women} onChange={(e) => setWomen(e.target.value)} className={inputBaseClasses} />
            </FormField>
            <FormField id="hc-youth" label="Youth">
              <input id="hc-youth" type="number" value={youth} onChange={(e) => setYouth(e.target.value)} className={inputBaseClasses} />
            </FormField>
            <FormField id="hc-children" label="Children">
              <input id="hc-children" type="number" value={children} onChange={(e) => setChildren(e.target.value)} className={inputBaseClasses} />
            </FormField>
            <FormField id="hc-visitors" label="Visitors">
              <input id="hc-visitors" type="number" value={visitors} onChange={(e) => setVisitors(e.target.value)} className={inputBaseClasses} />
            </FormField>
          </div>

          <button
            type="button"
            onClick={() => setHeadcountSaved(true)}
            className="min-h-[44px] rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
          >
            {headcountSaved ? 'Headcount saved' : 'Submit headcount'}
          </button>
        </section>
      )}

      {tab === 'absentees' && (
        <section className="gf-card p-6">
          <h3 className="pb-4 text-[16px] font-semibold text-[#1B2A4E]">
            Absentee report (2+ consecutive)
          </h3>
          <div className="space-y-3">
            {[
              { name: 'Akosua Darko', branch: 'Branch 4', missed: '3 Sundays', status: 'Overdue' },
              { name: 'Prince Kusi', branch: 'Branch 6', missed: '4 Sundays', status: 'In progress' },
              { name: 'Beatrice Amponsah', branch: 'Ahodwo (Main)', missed: '2 Sundays', status: 'Unassigned' },
            ].map((a) => (
              <div
                key={a.name}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[#F2F4F8] p-4"
              >
                <div>
                  <p className="text-[14px] font-bold text-[#1B2A4E]">{a.name}</p>
                  <p className="text-xs text-[#8A919A]">
                    {a.branch} · {a.missed}
                  </p>
                </div>
                <StatusPill
                  label={a.status}
                  variant={a.status === 'Overdue' ? 'danger' : a.status === 'In progress' ? 'info' : 'warning'}
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
