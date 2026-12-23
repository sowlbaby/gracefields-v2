import { useMemo, useState } from 'react';
import {
  Cake,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronRight,
  Clock,
  Heart,
  HeartHandshake,
  MapPin,
  Send,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CELEBRATION_ITEMS,
  CelebrationTabId,
  DECEMBER_EVENT_DAYS,
  DECEMBER_TODAY,
  SERVICES_THIS_WEEK,
  UPCOMING_ITEMS,
  UpcomingTabId,
  WEEK_STRIP_DAYS,
} from '../../data/thisWeekData';
import { ProgressRing, StatusPill } from '../ui';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

interface ThisWeekZoneProps {
  selectedBranchId: string;
  loading: boolean;
  onActionToast: (message: string) => void;
  onNavigate: (path: string) => void;
}

const UPCOMING_TABS: { id: UpcomingTabId; label: string }[] = [
  { id: 'events', label: 'Events' },
  { id: 'services', label: 'Services' },
  { id: 'classes', label: 'Classes' },
];

const QUICK_ACTIONS = [
  { label: 'Visitor', path: '/visitors', icon: UserPlus, bg: 'bg-[#F1F8E0]', color: 'text-[#1B2A4E]' },
  { label: 'Attendance', path: '/attendance', icon: CalendarCheck, bg: 'bg-[#E8ECF5]', color: 'text-[#1B2A4E]' },
  { label: 'Member', path: '/people', icon: Users, bg: 'bg-[#E8ECF5]', color: 'text-[#2B4373]' },
  { label: 'Income', path: '/finance', icon: Wallet, bg: 'bg-[#3BA776]/14', color: 'text-[#1F6B4A]' },
  { label: 'Prayer', path: '/prayer', icon: HeartHandshake, bg: 'bg-[#F0A23B]/15', color: 'text-[#945B12]' },
  { label: 'Event', path: '/services', icon: CalendarPlus, bg: 'bg-[#1B2A4E]', color: 'text-[#A6CE39]' },
];

const AVATAR_TONES = [
  'bg-[#1B2A4E] text-white',
  'bg-[#2B4373] text-white',
  'bg-[#A6CE39] text-[#1B2A4E]',
  'bg-[#E8ECF5] text-[#1B2A4E]',
];

const MINI_CAL_WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MINI_CAL_CELLS: (number | null)[] = [
  null,
  ...Array.from({ length: 31 }, (_, i) => i + 1),
];

export function ThisWeekZone({
  selectedBranchId,
  loading,
  onActionToast,
  onNavigate,
}: ThisWeekZoneProps) {
  const [upcomingTab, setUpcomingTab] = useState<UpcomingTabId>('events');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [calDay, setCalDay] = useState<number>(DECEMBER_TODAY);
  const [celTab, setCelTab] = useState<CelebrationTabId>('birthdays');
  const [sentIds, setSentIds] = useState<string[]>([]);

  const filteredUpcoming = useMemo(() => {
    const byTabAndBranch = UPCOMING_ITEMS.filter((item) => {
      if (item.tab !== upcomingTab) return false;
      if (selectedBranchId === 'all') return true;
      return item.branchId === 'all' || item.branchId === selectedBranchId;
    });

    if (selectedDay === null) return byTabAndBranch.slice(0, 5);
    return byTabAndBranch
      .filter((item) => Number(item.dayNum) === selectedDay)
      .slice(0, 5);
  }, [selectedBranchId, selectedDay, upcomingTab]);

  const filteredCelebrations = useMemo(() => {
    return CELEBRATION_ITEMS.filter((c) => {
      if (c.type !== celTab) return false;
      if (selectedBranchId === 'all') return true;
      return c.branchId === selectedBranchId;
    }).slice(0, 5);
  }, [celTab, selectedBranchId]);

  const filteredServices = useMemo(() => {
    return SERVICES_THIS_WEEK.filter((s) => {
      if (selectedBranchId === 'all') return true;
      return s.branchId === 'all' || s.branchId === selectedBranchId;
    }).slice(0, 5);
  }, [selectedBranchId]);

  const handleSendWish = (id: string, name: string) => {
    if (sentIds.includes(id)) return;
    setSentIds((prev) => [...prev, id]);
    onActionToast(`SMS wish sent to ${name}`);
  };

  return (
    <div className="space-y-6">
      {/* Top row: Upcoming events (8/12) + Mini calendar & Celebrations (4/12) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {loading ? (
          <CardSkeleton className="h-[520px] lg:col-span-8" />
        ) : (
          <section id="card-upcoming-events" className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-8">
            <div>
              <CardHeader
                title="Upcoming events"
                action={
                  <div
                    role="tablist"
                    aria-label="Upcoming schedule tabs"
                    className="inline-flex rounded-full border border-[#C9D2E0] bg-[#F7F8FB] p-0.5"
                  >
                    {UPCOMING_TABS.map((t) => {
                      const active = upcomingTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setUpcomingTab(t.id);
                            setSelectedDay(null);
                          }}
                          className={`rounded-full px-3.5 py-1 text-[12px] font-bold transition-colors ${
                            active
                              ? 'bg-[#1B2A4E] text-white'
                              : 'text-[#5C636B] hover:text-[#1B2A4E]'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                }
              />

              {/* Week strip */}
              <div className="gf-no-scrollbar mb-5 flex items-center gap-2 overflow-x-auto pb-1">
                {WEEK_STRIP_DAYS.map((d) => {
                  const isSelected = selectedDay === d.date;
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() =>
                        setSelectedDay((prev) => (prev === d.date ? null : d.date))
                      }
                      className={`flex min-w-[58px] flex-1 flex-col items-center gap-1 rounded-[12px] border py-2.5 transition-colors ${
                        isSelected
                          ? 'border-[#8FB528] bg-[#A6CE39] text-[#1B2A4E]'
                          : d.isToday
                            ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white'
                            : 'border-[#C9D2E0] bg-[#F7F8FB] text-[#363F48] hover:border-[#93A3BC] hover:bg-[#EFF2F8]'
                      }`}
                    >
                      <span
                        className={`text-[10.5px] font-bold uppercase tracking-[0.04em] ${
                          isSelected
                            ? 'text-[#1B2A4E]/80'
                            : d.isToday
                              ? 'text-white/75'
                              : 'text-[#8A919A]'
                        }`}
                      >
                        {d.day}
                      </span>
                      <span className="text-[15px] font-extrabold tabular-nums leading-none">
                        {d.date}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          d.busy
                            ? isSelected
                              ? 'bg-[#1B2A4E]'
                              : d.isToday
                                ? 'bg-[#A6CE39]'
                                : 'bg-[#2B4373]'
                            : 'bg-transparent'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              {filteredUpcoming.length === 0 ? (
                <div className="gf-dash-tile flex flex-col items-center justify-center py-12 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#2B4373]">
                    <CalendarClock className="h-6 w-6" />
                  </span>
                  <p className="mt-3 text-[14px] font-semibold text-[#1B2A4E]">
                    Nothing scheduled
                  </p>
                  {selectedDay !== null && (
                    <button
                      type="button"
                      onClick={() => setSelectedDay(null)}
                      className="mt-3 rounded-full border border-[#C3CCD9] bg-white px-4 py-1.5 text-[12px] font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                    >
                      Show all days
                    </button>
                  )}
                </div>
              ) : (
                <ul className="gf-no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 sm:block sm:divide-y sm:divide-[#D6DCE8] sm:overflow-visible sm:pb-0">
                  {filteredUpcoming.map((item) => (
                    <li
                      key={item.id}
                      className="w-[272px] shrink-0 snap-start rounded-[12px] border border-[#C9D2E0] bg-[#F7F8FB] p-3 sm:w-auto sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigate('/services')}
                        className="group flex min-h-[68px] w-full flex-col gap-3 text-left transition-colors sm:flex-row sm:flex-nowrap sm:items-center sm:gap-4 sm:py-3"
                      >
                        <div
                          className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[12px] ${
                            item.accent
                              ? 'bg-[#1B2A4E] text-white'
                              : 'border border-[#C3CCD9] bg-[#F7F8FB] text-[#1B2A4E]'
                          }`}
                        >
                          <span className="text-[16px] font-extrabold leading-none tabular-nums">
                            {item.dayNum}
                          </span>
                          <span
                            className={`mt-0.5 text-[9px] font-bold uppercase tracking-[0.06em] ${
                              item.accent ? 'text-[#A6CE39]' : 'text-[#2B4373]'
                            }`}
                          >
                            {item.month}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-[#1B2A4E] group-hover:text-[#2B4373]">
                            {item.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#8A919A]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              {item.time}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {item.venue}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden rounded-full border border-[#C9D2E0] bg-[#F7F8FB] px-2.5 py-1 text-[11px] font-semibold text-[#2B4373] sm:inline-flex">
                            {item.branchLabel}
                          </span>

                          <div
                            className="flex items-center -space-x-2"
                            aria-hidden="true"
                          >
                            {item.attendees.slice(0, 3).map((init, idx) => (
                              <span
                                key={`${item.id}-${init}-${idx}`}
                                className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ring-2 ring-white ${AVATAR_TONES[idx % AVATAR_TONES.length]}`}
                              >
                                {init}
                              </span>
                            ))}
                            <span className="flex h-7 items-center justify-center rounded-full border border-[#C9D2E0] bg-[#F7F8FB] px-2 text-[10px] font-bold tabular-nums text-[#1B2A4E] ring-2 ring-white">
                              +{item.extraCount}
                            </span>
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#D6DCE8] pt-3.5">
              <span className="text-[12px] font-medium text-[#8A919A]">
                {selectedDay !== null ? `Filtered: ${selectedDay} Dec` : 'December 2026'}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
              >
                See all
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

        {/* Side column: Mini calendar + Celebrations */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          {loading ? (
            <CardSkeleton className="h-[220px]" />
          ) : (
            <section className="gf-dash-card p-6">
              <CardHeader
                title="December 2026"
                action={
                  <span className="rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
                    Today {DECEMBER_TODAY}
                  </span>
                }
              />

              <div className="grid grid-cols-7 gap-y-1 text-center text-[10.5px] font-bold text-[#8A919A]">
                {MINI_CAL_WEEKDAYS.map((wd, idx) => (
                  <span key={`${wd}-${idx}`} className="py-1">
                    {wd}
                  </span>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1 text-center">
                {MINI_CAL_CELLS.map((day, idx) => {
                  if (day === null) {
                    return <span key={`blank-${idx}`} className="h-7" />;
                  }
                  const hasEvent = DECEMBER_EVENT_DAYS.has(day);
                  const isToday = day === DECEMBER_TODAY;
                  const isActive = day === calDay;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setCalDay(day)}
                      className={`relative flex h-7 flex-col items-center justify-center rounded-full text-[11.5px] font-bold tabular-nums transition-colors ${
                        isToday
                          ? 'bg-[#1B2A4E] text-white'
                          : isActive
                            ? 'bg-[#A6CE39] text-[#1B2A4E]'
                            : 'text-[#363F48] hover:bg-[#F2F4F8]'
                      }`}
                    >
                      <span>{day}</span>
                      {hasEvent && !isToday && (
                        <span
                          className={`absolute bottom-0.5 h-1 w-1 rounded-full ${
                            isActive ? 'bg-[#1B2A4E]' : 'bg-[#A6CE39]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {loading ? (
            <CardSkeleton className="h-[290px]" />
          ) : (
            <section id="card-celebrations" className="gf-dash-card flex flex-1 flex-col justify-between p-6">
              <div>
                <CardHeader
                  title="Celebrations"
                  action={
                    <button
                      type="button"
                      onClick={() => onNavigate('/communication')}
                      className="text-[12px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
                    >
                      See all
                    </button>
                  }
                />

                <div
                  role="tablist"
                  aria-label="Celebrations tabs"
                  className="mb-3 grid grid-cols-2 rounded-full border border-[#C9D2E0] bg-[#F7F8FB] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={celTab === 'birthdays'}
                    onClick={() => setCelTab('birthdays')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-bold transition-colors ${
                      celTab === 'birthdays'
                        ? 'bg-[#1B2A4E] text-white'
                        : 'text-[#5C636B] hover:text-[#1B2A4E]'
                    }`}
                  >
                    <Cake className="h-3.5 w-3.5" />
                    Birthdays
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={celTab === 'anniversaries'}
                    onClick={() => setCelTab('anniversaries')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-bold transition-colors ${
                      celTab === 'anniversaries'
                        ? 'bg-[#1B2A4E] text-white'
                        : 'text-[#5C636B] hover:text-[#1B2A4E]'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    Anniversaries
                  </button>
                </div>

                {filteredCelebrations.length === 0 ? (
                  <div className="gf-dash-tile flex flex-col items-center justify-center py-8 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F8E0] text-[#1B2A4E]">
                      {celTab === 'birthdays' ? (
                        <Cake className="h-5 w-5" />
                      ) : (
                        <Heart className="h-5 w-5" />
                      )}
                    </span>
                    <p className="mt-2.5 text-[13px] font-semibold text-[#1B2A4E]">
                      No {celTab} this week
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[#D6DCE8]">
                    {filteredCelebrations.map((person) => {
                      const sent = sentIds.includes(person.id);
                      return (
                        <li
                          key={person.id}
                          className="flex min-h-[56px] items-center gap-2.5 py-2"
                        >
                          <span
                            className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                              person.isToday
                                ? 'bg-[#1B2A4E] text-[#A6CE39]'
                                : 'bg-[#2B4373] text-white'
                            }`}
                          >
                            {person.initials}
                            {person.isToday && (
                              <span
                                className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E]"
                                aria-hidden="true"
                              >
                                <Sparkles className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold text-[#1B2A4E]">
                              {person.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#8A919A]">
                              <span className="truncate">{person.branchLabel}</span>
                              <span>·</span>
                              <span
                                className={`shrink-0 ${
                                  person.isToday ? 'font-bold text-[#3F5D0A]' : ''
                                }`}
                              >
                                {person.dateChip}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={sent}
                            onClick={() => handleSendWish(person.id, person.name)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                              sent
                                ? 'bg-[#3BA776]/14 text-[#1F6B4A]'
                                : 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]'
                            }`}
                          >
                            {sent ? (
                              <>
                                <Check className="h-3 w-3" strokeWidth={3} />
                                Sent
                              </>
                            ) : (
                              <>
                                <Send className="h-3 w-3" />
                                Wish
                              </>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="mt-3 border-t border-[#D6DCE8] pt-3 text-[12px] font-semibold text-[#5C636B]">
                12 this week
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Bottom row: Services this week (8/12) + Quick actions (4/12) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {loading ? (
          <CardSkeleton className="h-[260px] lg:col-span-8" />
        ) : (
          <section className="gf-dash-card p-6 lg:col-span-8">
            <CardHeader
              title="Services this week"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
                >
                  See all
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              }
            />

            <ul className="divide-y divide-[#D6DCE8]">
              {filteredServices.map((srv) => {
                const fillPct = Math.round(
                  (srv.rosterFilled / srv.rosterTotal) * 100,
                );
                const statusVariant =
                  srv.status === 'Approved'
                    ? 'active'
                    : srv.status === 'Awaiting approval'
                      ? 'warning'
                      : 'neutral';
                return (
                  <li key={srv.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate('/services')}
                      className="flex min-h-[56px] w-full flex-wrap items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[#F7F8FB] sm:flex-nowrap"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-bold text-white"
                          title={srv.preacher}
                        >
                          {srv.preacherInitials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold text-[#1B2A4E]">
                            {srv.name}
                          </p>
                          <p className="truncate text-[11.5px] font-medium text-[#8A919A]">
                            {srv.schedule} · {srv.branchLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-4">
                        <StatusPill label={srv.status} variant={statusVariant} />
                        <div className="flex items-center gap-2">
                          <ProgressRing
                            value={fillPct}
                            size={32}
                            strokeWidth={4}
                            progressColor={
                              fillPct === 100 ? '#3BA776' : '#A6CE39'
                            }
                            label={`${srv.name} roster`}
                          />
                          <span className="w-[50px] text-[11.5px] font-bold tabular-nums text-[#1B2A4E]">
                            {srv.rosterFilled}/{srv.rosterTotal}
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {loading ? (
          <CardSkeleton className="h-[260px] lg:col-span-4" />
        ) : (
          <section className="gf-dash-card flex flex-col p-6 lg:col-span-4">
            <CardHeader title="Quick actions" />

            <div className="grid flex-1 grid-cols-3 gap-3">
              {QUICK_ACTIONS.map((qa) => {
                const Icon = qa.icon;
                return (
                  <button
                    key={qa.label}
                    type="button"
                    onClick={() => onNavigate(qa.path)}
                    className="gf-dash-tile flex flex-col items-center justify-center gap-2 px-2 py-4 transition-colors hover:border-[#93A3BC] hover:bg-[#EFF2F8]"
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${qa.bg} ${qa.color}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-[12px] font-semibold text-[#1B2A4E]">
                      {qa.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
