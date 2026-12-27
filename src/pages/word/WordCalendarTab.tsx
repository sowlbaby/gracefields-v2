import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Sparkles,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import {
  addDaysIso,
  cloneFromLastYearAsDraft,
  countDaysReadyAhead,
  fillDateFromReserve,
  getCalendarDayMarks,
  moveDevotionalDate,
  todayIso,
  useWordMgmt,
} from '../../word/management';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function monthCells(year: number, monthIndex: number): (string | null)[] {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const offset = (first.getUTCDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/**
 * M1. Management Calendar: month view showing 3 marks per day (devotional, verse, reading)
 * with status in words and icon, < 14 days ready warning, drag-to-move, special days,
 * and Fill from Reserve / Last year.
 */
export function WordCalendarTab() {
  const { state, update } = useWordMgmt();
  const { user } = useSettings();
  const today = todayIso();

  const [viewYear, setViewYear] = useState(Number(today.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(Number(today.slice(5, 7)) - 1);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [dragDevId, setDragDevId] = useState<string | null>(null);
  const [moveTargetDate, setMoveTargetDate] = useState<string>(addDaysIso(today, 1));
  const [feedback, setFeedback] = useState<string | null>(null);

  const cells = useMemo(() => monthCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const readyAhead = useMemo(() => countDaysReadyAhead(state, today), [state, today]);
  const selectedMarks = getCalendarDayMarks(state, selectedDate);
  const reserveCount = state.devotionals.filter((d) => d.status === 'Reserve').length;

  const monthLabel = new Date(Date.UTC(viewYear, viewMonth, 1)).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const shiftMonth = (delta: -1 | 1) => {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  };

  const handleDropOnDate = (targetDate: string) => {
    if (!dragDevId) return;
    setDragDevId(null);
    update((cur) => {
      const moving = cur.devotionals.find((d) => d.id === dragDevId);
      if (!moving || moving.date === targetDate) return cur;
      const occupied = cur.devotionals.some((d) => d.date === targetDate && d.id !== moving.id);
      if (occupied) {
        setFeedback(`${targetDate} already has a devotional. Choose an empty date.`);
        return cur;
      }
      setFeedback(`Moved "${moving.title}" to ${targetDate}.`);
      return {
        ...cur,
        devotionals: cur.devotionals.map((d) =>
          d.id === moving.id ? moveDevotionalDate(d, targetDate) : d,
        ),
      };
    });
  };

  const handleFillReserve = (date: string) => {
    const res = fillDateFromReserve(state, date);
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    update(() => res.state);
    setFeedback(`Placed reserve devotional "${res.placed.title}" on ${date}.`);
  };

  const handleFillFromLastYear = (date: string) => {
    const past = state.devotionals.find((d) => d.status === 'Scheduled' || d.status === 'Published' || d.status === 'Reserve');
    if (!past) {
      setFeedback('No earlier devotional is available to copy.');
      return;
    }
    const draft = cloneFromLastYearAsDraft(past, date, user.id);
    update((cur) => ({ ...cur, devotionals: [...cur.devotionals, draft] }));
    setFeedback(`Copied "${past.title}" to ${date} as a Draft. It must be approved before publishing.`);
  };

  return (
    <div className="space-y-6">
      {/* Readiness warning when < 14 days are ready */}
      {readyAhead < 14 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6C27A] bg-[#FFF8E8] p-4"
          data-word-readiness-warning
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8A5A00]" aria-hidden="true" />
            <div>
              <p className="text-[14px] font-bold text-[#1B2A4E]">
                Only {readyAhead} day{readyAhead === 1 ? '' : 's'} ready ahead (target: 14 days)
              </p>
              <p className="text-[13px] text-[#5C636B]">
                Approve queued devotionals or fill upcoming dates from your reserve bank ({reserveCount} ready).
              </p>
            </div>
          </div>
          <Link
            to="/word/devotionals"
            className="inline-flex h-10 items-center rounded-xl bg-[#1B2A4E] px-4 text-[13px] font-semibold text-white"
          >
            Review queue
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-[#CBE7E4] bg-[#E1F3F1] p-4 text-[14px] font-semibold text-[#1B2A4E]">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          {readyAhead} consecutive days ready ahead.
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-[#DDE0E6] bg-white px-4 py-3 text-[13px] font-medium text-[#1B2A4E]">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Month Grid */}
        <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDE0E6] text-[#1B2A4E] hover:bg-[#F5F6F8]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="min-w-[160px] text-center text-[18px] font-bold text-[#1B2A4E]">
                {monthLabel}
              </h2>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDE0E6] text-[#1B2A4E] hover:bg-[#F5F6F8]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[12px] text-[#5C636B]">
              Drag a devotional chip onto an empty day to move it.
            </p>
          </div>

          <div className="grid grid-cols-7 gap-2 pb-2 text-center text-[12px] font-semibold uppercase text-[#5C636B]">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {cells.map((date, idx) => {
              if (!date) {
                return <div key={`empty-${idx}`} className="min-h-[108px] rounded-xl bg-[#F8F9FB]" />;
              }
              const m = getCalendarDayMarks(state, date);
              const isSelected = date === selectedDate;
              const isToday = date === today;
              return (
                <div
                  key={date}
                  onClick={() => {
                    setSelectedDate(date);
                    setMoveTargetDate(addDaysIso(date, 1));
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDate(date)}
                  className={`flex min-h-[108px] cursor-pointer flex-col gap-1 rounded-xl border p-2 text-left transition-colors ${
                    isSelected
                      ? 'border-[#1B2A4E] bg-[#F3F6FB]'
                      : 'border-[#DDE0E6] bg-white hover:border-[#94A3B8]'
                  }`}
                  data-cal-day={date}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[12px] font-bold ${
                        isToday
                          ? 'rounded-full bg-[#1B2A4E] px-1.5 py-0.5 text-white'
                          : 'text-[#1B2A4E]'
                      }`}
                    >
                      {Number(date.slice(8))}
                    </span>
                    {m.special && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#E1F3F1] px-1 py-0.5 text-[10px] font-semibold text-[#1B2A4E]">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        {m.special.label.split(' ')[0]}
                      </span>
                    )}
                  </div>

                  {/* Mark 1: Devotional */}
                  <div
                    draggable={Boolean(m.devotional)}
                    onDragStart={() => m.devotional && setDragDevId(m.devotional.id)}
                    className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      m.devotionalReady
                        ? 'bg-[#E1F3F1] text-[#1B2A4E]'
                        : m.devotional
                          ? 'bg-[#FFF3DC] text-[#8A5A00]'
                          : 'bg-[#F5F6F8] text-[#5C636B]'
                    }`}
                  >
                    {m.devotionalReady ? (
                      <CheckCircle2 className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">Dev: {m.devotionalLabel}</span>
                  </div>

                  {/* Mark 2: Memory verse */}
                  <div
                    className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      m.verseReady
                        ? 'bg-[#E1F3F1] text-[#1B2A4E]'
                        : m.verse
                          ? 'bg-[#FFF3DC] text-[#8A5A00]'
                          : 'bg-[#F5F6F8] text-[#5C636B]'
                    }`}
                  >
                    {m.verseReady ? (
                      <CheckCircle2 className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">Verse: {m.verseLabel}</span>
                  </div>

                  {/* Mark 3: Reading */}
                  <div
                    className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      m.readingReady ? 'bg-[#E1F3F1] text-[#1B2A4E]' : 'bg-[#F5F6F8] text-[#5C636B]'
                    }`}
                  >
                    <BookOpen className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Read: {m.readingLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Day Inspector Panel */}
        <aside className="space-y-4 rounded-2xl border border-[#DDE0E6] bg-white p-6">
          <div className="flex items-center gap-2 border-b border-[#ECEEF2] pb-3">
            <CalendarIcon className="h-5 w-5 text-[#1B2A4E]" aria-hidden="true" />
            <div>
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">{selectedDate}</h3>
              {selectedMarks.special && (
                <p className="text-[12px] font-semibold text-[#1B2A4E]">
                  Special day: {selectedMarks.special.label}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 text-[13px]">
            <div className="rounded-xl border border-[#DDE0E6] p-3">
              <p className="text-[11px] font-bold uppercase text-[#5C636B]">Devotional</p>
              {selectedMarks.devotional ? (
                <>
                  <p className="mt-1 font-bold text-[#1B2A4E]">{selectedMarks.devotional.title}</p>
                  <p className="text-[12px] text-[#5C636B]">
                    {selectedMarks.devotional.writer} · {selectedMarks.devotional.status}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={moveTargetDate}
                      onChange={(e) => setMoveTargetDate(e.target.value)}
                      className="h-9 rounded-lg border border-[#DDE0E6] px-2 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedMarks.devotional) return;
                        setDragDevId(selectedMarks.devotional.id);
                        update((cur) => {
                          const occupied = cur.devotionals.some(
                            (d) => d.date === moveTargetDate && d.id !== selectedMarks.devotional!.id,
                          );
                          if (occupied) {
                            setFeedback(`${moveTargetDate} already has a devotional.`);
                            return cur;
                          }
                          setFeedback(`Moved "${selectedMarks.devotional!.title}" to ${moveTargetDate}.`);
                          return {
                            ...cur,
                            devotionals: cur.devotionals.map((d) =>
                              d.id === selectedMarks.devotional!.id
                                ? moveDevotionalDate(d, moveTargetDate)
                                : d,
                            ),
                          };
                        });
                        setDragDevId(null);
                      }}
                      className="h-9 rounded-lg border border-[#DDE0E6] bg-white px-3 text-[12px] font-semibold text-[#1B2A4E]"
                    >
                      Move date
                    </button>
                  </div>
                </>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="text-[#5C636B]">No devotional scheduled.</p>
                  <button
                    type="button"
                    onClick={() => handleFillReserve(selectedDate)}
                    className="w-full rounded-lg bg-[#1B2A4E] px-3 py-2 text-[12px] font-semibold text-white"
                  >
                    Fill from reserve ({reserveCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFillFromLastYear(selectedDate)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#DDE0E6] bg-white px-3 py-2 text-[12px] font-semibold text-[#1B2A4E]"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy from last year (Draft)
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#DDE0E6] p-3">
              <p className="text-[11px] font-bold uppercase text-[#5C636B]">Memory verse</p>
              <p className="mt-1 font-semibold text-[#1B2A4E]">
                {selectedMarks.verse
                  ? `${selectedMarks.verse.ref} (${selectedMarks.verse.status})`
                  : 'Not assigned yet'}
              </p>
            </div>

            <div className="rounded-xl border border-[#DDE0E6] p-3">
              <p className="text-[11px] font-bold uppercase text-[#5C636B]">Bible reading</p>
              <p className="mt-1 font-semibold text-[#1B2A4E]">
                {state.readingSchedule[selectedDate] ?? 'Not assigned yet'}
              </p>
            </div>
          </div>

          <Link
            to="/word/devotionals"
            className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#DDE0E6] bg-white text-[13px] font-semibold text-[#1B2A4E]"
          >
            Write or approve devotionals
          </Link>
        </aside>
      </div>
    </div>
  );
}
