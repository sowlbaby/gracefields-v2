import { FormEvent, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DateBlock, EmptyState, Illustration, StatusPill } from '../../components/pwa';
import { SVC_TODAY, fmtDay } from '../../data/servicesData';
import { AttendanceRow, historyFor, monthGrid, sundaySummary } from '../../member/attendance';
import { useMemberAccount } from '../../member/useMemberApp';
import { useMemberCheckIn } from '../../member/useCheckIn';
import { askOffice } from '../../member/records';
import { ErrorText, Note, Primary, Secondary, TextButton, card, field, label, segBox, segBtn } from '../../components/member/memberUi';

const MARK_TONE: Record<AttendanceRow['mark'], 'ok' | 'info' | 'wait'> = { Present: 'ok', Absent: 'info', Excused: 'info' };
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

  if (!rows.length) return <div data-empty><EmptyState art="checkin" title="No services yet" detail="Your check ins will show here." /></div>;

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-attendance>
      <section className="relative isolate overflow-hidden rounded-p-hero bg-p-navy p-5 pr-[34%] text-p-on-navy" data-attendance-summary>
        <p className="text-p-title font-bold">{sum.text}</p>
        {sum.of > 0 && (
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-p-blue" role="progressbar" aria-valuemin={0} aria-valuemax={sum.of} aria-valuenow={sum.present} aria-label={sum.text}>
            <div className="h-full rounded-full bg-p-lemon" style={{ width: `${Math.round((sum.present / sum.of) * 100)}%` }} />
          </div>
        )}
        <p className="mt-2 text-p-label font-medium text-p-on-navy-quiet">Thank you for being part of the church family.</p>
        <Illustration name="checkin" large className="absolute bottom-0 right-3 -z-10 h-[110px] w-auto max-w-[32%]" />
      </section>
      {note && <Note>{note}</Note>}
      <div role="tablist" aria-label="Show as" className={segBox}>
        {(
          [
            ['list', 'List'],
            ['month', 'Month'],
          ] as const
        ).map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={segBtn(view === id)} data-attendance-view={id}>{l}</button>
        ))}
      </div>

      {view === 'month' ? (
        <section className={`${card} p-4`} aria-label="Month view" data-attendance-month>
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-p-page"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
            <h2 className="text-p-lead font-bold text-p-navy">{MONTHS[ym[1]]} {ym[0]}</h2>
            <button type="button" onClick={() => move(1)} aria-label="Next month" className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-p-page"><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-p-label font-bold text-p-quiet" aria-hidden="true">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
          </div>
          <ol className="mt-1 grid grid-cols-7 gap-1">
            {monthGrid(rows, ym[0], ym[1]).map((c, i) => {
              const present = c.marks.filter((m) => m === 'Present').length;
              const words = c.date ? `${fmtDay(c.date)}: ${c.marks.length ? `${present} of ${c.marks.length} present` : 'no service'}` : '';
              return (
                <li key={i} aria-label={words || undefined} aria-hidden={!c.date} className={`flex aspect-square flex-col items-center justify-center rounded-p-ctl text-p-body ${!c.date ? '' : present ? 'bg-p-soft-lemon font-bold text-p-ok' : c.marks.length ? 'bg-p-page text-p-quiet' : 'text-p-text'}`}>
                  {c.date ? Number(c.date.slice(8)) : ''}
                  {present > 0 && <span className="text-p-label" aria-hidden="true">✓{present > 1 ? present : ''}</span>}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-p-label text-p-quiet">Green days: you were there. ✓2 means Bible study and the service.</p>
        </section>
      ) : (
        <ul className="space-y-2" aria-label="By service">
          {rows.map((r) => (
            <li key={key(r)} className={`${card} p-4`} data-attendance-row={r.part}>
              <div className="flex items-start gap-3">
                <DateBlock iso={r.date} tone={r.mark === 'Present' ? 'navy' : 'blue'} />
                <div className="min-w-0 flex-1">
                  <p className="text-p-lead font-semibold text-p-navy">{r.service}{r.part !== 'Main service' ? ` · ${r.part}` : ''}</p>
                  <div className="mt-1.5"><StatusPill tone={MARK_TONE[r.mark]}>{r.mark === 'Absent' ? 'Not recorded' : r.mark}</StatusPill></div>
                </div>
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
