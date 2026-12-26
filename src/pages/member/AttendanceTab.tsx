import { FormEvent, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SVC_TODAY, fmtDay } from '../../data/servicesData';
import { AttendanceRow, historyFor, monthGrid, sundaySummary } from '../../member/attendance';
import { useMemberAccount } from '../../member/useMemberApp';
import { useMemberCheckIn } from '../../member/useCheckIn';
import { askOffice } from '../../member/records';
import { ErrorText, Note, Primary, Secondary, TextButton, card, field, label } from '../../components/member/memberUi';

const MARK_STYLE: Record<AttendanceRow['mark'], string> = {
  Present: 'bg-[#EEF6DA] text-[#3D5A0A]',
  Absent: 'bg-[#F2F4F8] text-[#5C636B]',
  Excused: 'bg-[#E8ECF5] text-[#2B4373]',
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** M6. Month view and list, Bible study separate, a simple summary and "This looks wrong". */
export function AttendanceTab() {
  const a = useMemberAccount();
  const { sessions, stateFor } = useMemberCheckIn();
  // Today's check ins show straight away. Bible study belongs to the service it comes before.
  const today = sessions
    .filter((s) => stateFor(s) === 'already')
    .map((s) => ({ service: s.part === 'bible' ? sessions.find((x) => x.serviceId === s.serviceId && x.part === 'main')?.name ?? 'Midweek Service' : s.name, part: s.part === 'bible' ? ('Bible study' as const) : ('Main service' as const) }));
  const rows = historyFor(a, SVC_TODAY, today);
  const sum = sundaySummary(rows);
  const [view, setView] = useState<'list' | 'month'>('list');
  const [ym, setYm] = useState(() => [Number(SVC_TODAY.slice(0, 4)), Number(SVC_TODAY.slice(5, 7)) - 1]);
  const [wrong, setWrong] = useState<string | null>(null);
  const [what, setWhat] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const key = (r: AttendanceRow) => `${r.date}|${r.service}|${r.part}`;

  const send = (e: FormEvent) => {
    e.preventDefault();
    const r = rows.find((x) => key(x) === wrong)!;
    if (what.trim().length < 3) return setError('Tell us what looks wrong.');
    const why = askOffice(a.userId, 'correction', `${fmtDay(r.date)} ${r.service} (${r.part}), shown as ${r.mark}: ${what}`);
    if (why) return setError(why);
    setWrong(null);
    setWhat('');
    setError('');
    setNote('Sent. The church office will check it and correct it if needed.');
  };
  const move = (d: number) => setYm(([y, m]) => (m + d < 0 ? [y - 1, 11] : m + d > 11 ? [y + 1, 0] : [y, m + d]));

  if (!rows.length) return <p className={`${card} p-5 text-[16px] text-[#5C636B]`} data-empty>No services yet. Your check ins will show here.</p>;

  return (
    <div className="space-y-4" data-member-attendance>
      <section className={`${card} p-5`} data-attendance-summary>
        <p className="text-[22px] font-bold text-[#1B2A4E]">{sum.text}</p>
        <p className="text-[15px] text-[#5C636B]">Thank you for being part of the church family.</p>
      </section>
      {note && <Note>{note}</Note>}
      <div role="tablist" aria-label="Show as" className="grid grid-cols-2 gap-1 rounded-full border border-[#DDE0E6] bg-white p-1">
        {(
          [
            ['list', 'List'],
            ['month', 'Month'],
          ] as const
        ).map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`min-h-[44px] rounded-full text-[16px] font-bold ${view === id ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E]'}`} data-attendance-view={id}>{l}</button>
        ))}
      </div>

      {view === 'month' ? (
        <section className={`${card} p-4`} aria-label="Month view" data-attendance-month>
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-[#F2F4F8]"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
            <h2 className="text-[18px] font-bold text-[#1B2A4E]">{MONTHS[ym[1]]} {ym[0]}</h2>
            <button type="button" onClick={() => move(1)} aria-label="Next month" className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-[#F2F4F8]"><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[13px] font-bold text-[#5C636B]" aria-hidden="true">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
          </div>
          <ol className="mt-1 grid grid-cols-7 gap-1">
            {monthGrid(rows, ym[0], ym[1]).map((c, i) => {
              const present = c.marks.filter((m) => m === 'Present').length;
              const words = c.date ? `${fmtDay(c.date)}: ${c.marks.length ? `${present} of ${c.marks.length} present` : 'no service'}` : '';
              return (
                <li key={i} aria-label={words || undefined} aria-hidden={!c.date} className={`flex aspect-square flex-col items-center justify-center rounded-[10px] text-[15px] ${!c.date ? '' : present ? 'bg-[#EEF6DA] font-bold text-[#3D5A0A]' : c.marks.length ? 'bg-[#F2F4F8] text-[#5C636B]' : 'text-[#363F48]'}`}>
                  {c.date ? Number(c.date.slice(8)) : ''}
                  {present > 0 && <span className="text-[11px]" aria-hidden="true">✓{present > 1 ? present : ''}</span>}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[14px] text-[#5C636B]">Green days: you were there. ✓2 means Bible study and the service.</p>
        </section>
      ) : (
        <ul className="space-y-2" aria-label="By service">
          {rows.map((r) => (
            <li key={key(r)} className={`${card} p-4`} data-attendance-row={r.part}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[16px] font-bold text-[#1B2A4E]">{r.service}{r.part !== 'Main service' ? ` · ${r.part}` : ''}</p>
                  <p className="text-[15px] text-[#5C636B]">{fmtDay(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-[14px] font-bold ${MARK_STYLE[r.mark]}`}>{r.mark === 'Absent' ? 'Not recorded' : r.mark}</span>
              </div>
              {wrong === key(r) ? (
                <form onSubmit={send} className="mt-3 space-y-3" noValidate data-wrong-form>
                  <label htmlFor="wrong-what" className={label}>What is wrong?</label>
                  <input id="wrong-what" value={what} onChange={(e) => setWhat(e.target.value)} className={field} placeholder="For example: I was there" />
                  <ErrorText>{error}</ErrorText>
                  <Primary type="submit" data-wrong-send>Send</Primary>
                  <Secondary onClick={() => setWrong(null)}>Cancel</Secondary>
                </form>
              ) : (
                <TextButton className="-ml-3" onClick={() => { setWrong(key(r)); setWhat(''); setError(''); }} data-looks-wrong>This looks wrong</TextButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
