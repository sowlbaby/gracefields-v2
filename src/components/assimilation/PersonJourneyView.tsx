import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Home,
  Phone,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import {
  ASSIM_STAGES,
  ASSIM_STAGE_MAP,
  AssimPersonCard,
  AssimStageId,
} from '../../data/assimilationData';
import {
  JourneyEventCategory,
  JourneyOverrides,
  buildPersonJourney,
} from '../../data/assimilationJourneyData';
import { InfoTooltip } from '../ui/InfoTooltip';
import { StatusPill } from '../ui';
import { STAGE_ICON_MAP, StagePill } from './AssimilationPrimitives';

interface PersonJourneyViewProps {
  person: AssimPersonCard;
  allPeople?: AssimPersonCard[];
  onSelectPerson?: (personId: string) => void;
  onBack?: () => void;
  onPrimaryAction?: (person: AssimPersonCard, targetStage?: AssimStageId) => void;
  overrides?: JourneyOverrides;
  compactHeader?: boolean;
}

const FILTER_OPTIONS: { id: 'all' | JourneyEventCategory; label: string }[] = [
  { id: 'all', label: 'All events' },
  { id: 'visits', label: 'Visits & calls' },
  { id: 'classes', label: 'Classes' },
  { id: 'milestones', label: 'Milestones' },
];

export function PersonJourneyView({
  person,
  allPeople,
  onSelectPerson,
  onBack,
  onPrimaryAction,
  overrides,
  compactHeader = false,
}: PersonJourneyViewProps) {
  const [category, setCategory] = useState<'all' | JourneyEventCategory>('all');
  const [stageFilter, setStageFilter] = useState<AssimStageId | null>(null);

  const journey = useMemo(
    () => buildPersonJourney(person, overrides),
    [person, overrides]
  );

  const currentIdx = ASSIM_STAGES.findIndex((s) => s.id === person.stage);
  const currentStage = ASSIM_STAGE_MAP[person.stage];
  const isStalled = person.daysInStage > (person.stallLimit ?? currentStage.stallLimitDays);

  const visibleEvents = useMemo(
    () =>
      journey.events.filter((ev) => {
        if (category !== 'all' && ev.category !== category) return false;
        if (stageFilter && ev.stageId !== stageFilter) return false;
        return true;
      }),
    [journey.events, category, stageFilter]
  );

  return (
    <div className="space-y-6">
      {/* === Person Switcher & Header Bar === */}
      {!compactHeader && (
        <div className="gf-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to pipeline board"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F2F4F8] text-[#1B2A4E] transition-colors hover:bg-[#E8ECF5]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[14px] font-extrabold text-white">
              {person.initials}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-[19px] font-bold text-[#1B2A4E]">
                  {person.name}
                </h3>
                <StagePill stageId={person.stage} />
                {isStalled && (
                  <StatusPill
                    label={`Stalled ${person.daysInStage}d`}
                    variant="danger"
                  />
                )}
                {person.exceptionRequested && (
                  <StatusPill label="Exception" variant="warning" />
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] font-medium text-[#8A919A]">
                <span>{person.branch}</span>
                <span>·</span>
                <span>{person.locality}</span>
                <span className="inline-flex items-center gap-1 tabular-nums text-[#2B4373]">
                  <Phone className="h-3 w-3" />
                  {person.phone}
                </span>
              </div>
            </div>
          </div>

          {allPeople && onSelectPerson && (
            <label className="flex shrink-0 items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#8A919A]">
                Person
              </span>
              <select
                aria-label="Select person journey"
                value={person.id}
                onChange={(e) => {
                  setStageFilter(null);
                  onSelectPerson(e.target.value);
                }}
                className="gf-input min-h-[40px] w-auto rounded-full py-1.5 pl-4 pr-9 text-[12.5px] font-bold"
              >
                {allPeople.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {ASSIM_STAGE_MAP[p.stage].shortLabel}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {/* === Horizontal 8-Stage Stepper === */}
      <section className="gf-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-bold text-[#1B2A4E]">
              Pathway progress
            </h3>
            <InfoTooltip text="Click any completed or current stage to filter timeline events below." />
          </div>
          <div className="flex items-center gap-2">
            {stageFilter && (
              <button
                type="button"
                onClick={() => setStageFilter(null)}
                className="rounded-full bg-[#E8ECF5] px-3 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#dce2f0]"
              >
                Clear filter
              </button>
            )}
            <span className="rounded-full bg-[#F1F8E0] px-3 py-1 text-[11.5px] font-bold tabular-nums text-[#3F5D0A]">
              Stage {currentIdx + 1} of {ASSIM_STAGES.length}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2 gf-scroll">
          <div className="flex min-w-[880px] items-start">
            {ASSIM_STAGES.map((stage, idx) => {
              const Icon = STAGE_ICON_MAP[stage.icon];
              const isCompleted = idx < currentIdx;
              const isCurrent = idx === currentIdx;
              const isFuture = idx > currentIdx;
              const isFiltered = stageFilter === stage.id;
              const dateLabel = journey.stageDates[stage.id];
              const isLemon = stage.id === 'threshing';

              return (
                <div key={stage.id} className="relative flex flex-1 flex-col items-center">
                  {/* Connector line to next stage */}
                  {idx < ASSIM_STAGES.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="absolute left-1/2 top-5 h-[3px] w-full rounded-full"
                      style={{
                        backgroundColor: isCompleted ? stage.color : '#E6EAF2',
                      }}
                    />
                  )}

                  {/* Stage Node Button */}
                  <button
                    type="button"
                    disabled={isFuture}
                    onClick={() =>
                      setStageFilter((prev) =>
                        prev === stage.id ? null : stage.id
                      )
                    }
                    className={`relative z-10 flex flex-col items-center rounded-[14px] px-2 py-1 transition-all ${
                      isFuture
                        ? 'cursor-default opacity-55'
                        : 'cursor-pointer hover:bg-[#F6F8FC]'
                    } ${isFiltered ? 'bg-[#F1F8E0]' : ''}`}
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full transition-transform ${
                        isCurrent ? 'scale-110 ring-4 ring-[#1B2A4E]/12' : ''
                      }`}
                      style={{
                        backgroundColor: isFuture ? '#F2F4F8' : stage.color,
                        color: isFuture
                          ? '#8A919A'
                          : isLemon
                            ? '#1B2A4E'
                            : '#FFFFFF',
                        boxShadow: isCurrent
                          ? '0 6px 18px rgba(27,42,78,0.18)'
                          : undefined,
                      }}
                    >
                      {isCompleted ? (
                        <Check className="h-4.5 w-4.5" strokeWidth={3} />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </span>

                    <span
                      className={`mt-2.5 text-center text-[11.5px] font-bold leading-tight ${
                        isFuture ? 'text-[#8A919A]' : 'text-[#1B2A4E]'
                      }`}
                    >
                      {stage.shortLabel}
                    </span>

                    <span
                      className={`mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        isCurrent
                          ? 'bg-[#1B2A4E] text-white'
                          : isCompleted
                            ? 'bg-[#F1F8E0] text-[#3F5D0A]'
                            : 'text-[#8A919A]'
                      }`}
                    >
                      {isCurrent ? 'Current' : dateLabel || '—'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* === Timeline + Side Card Grid === */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Vertical Timeline */}
        <section className="gf-card p-6 lg:col-span-8">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                Journey timeline
              </h3>
              <span className="rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#2B4373]">
                {visibleEvents.length}
              </span>
            </div>

            {/* Category filter chips */}
            <div className="flex flex-wrap gap-1.5">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                    category === opt.id
                      ? 'bg-[#1B2A4E] text-white'
                      : 'bg-[#F2F4F8] text-[#5C636B] hover:bg-[#E8ECF5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {visibleEvents.length === 0 ? (
            <div className="rounded-[16px] bg-[#F2F4F8] py-12 text-center text-[13px] font-semibold text-[#8A919A]">
              No events match filter
            </div>
          ) : (
            <div className="relative space-y-4">
              {/* Vertical rail */}
              <div
                aria-hidden="true"
                className="absolute bottom-4 left-[19px] top-4 w-[2px] rounded-full bg-[#E8ECF5]"
              />

              {visibleEvents.map((ev) => {
                const stg = ASSIM_STAGE_MAP[ev.stageId];
                const Icon = STAGE_ICON_MAP[stg.icon];
                return (
                  <div key={ev.id} className="relative flex items-start gap-4">
                    {/* Node icon */}
                    <span
                      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ring-4 ring-white ${stg.tintBg} ${stg.tintText}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    {/* Event card */}
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 rounded-[16px] bg-[#F6F8FC] px-4 py-3 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                            {ev.title}
                          </p>
                          {ev.isAutomation && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F8E0] px-2 py-0.5 text-[10px] font-bold text-[#3F5D0A]">
                              <Sparkles className="h-2.5 w-2.5" />
                              Auto
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[12px] text-[#8A919A]">
                          {ev.meta}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="text-[11px] font-semibold tabular-nums text-[#8A919A]">
                          {ev.date}
                        </span>
                        <StatusPill
                          label={ev.badgeLabel}
                          variant={ev.badgeVariant}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Next Step + Care & Links Side Cards */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Next Step Primary Action Card */}
          <section className="gf-card overflow-hidden">
            <div className="gf-hero-gradient px-6 py-5 text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#A6CE39]">
                  Next step
                </span>
                <span className="rounded-full bg-white/14 px-2.5 py-0.5 text-[10.5px] font-bold text-white tabular-nums">
                  {person.progressLabel}
                </span>
              </div>
              <h4 className="mt-2 text-[19px] font-bold leading-snug text-white">
                {journey.nextStepTitle}
              </h4>
              <p className="mt-1 text-[12.5px] text-white/75">
                {journey.nextStepMeta}
              </p>
            </div>
            <div className="p-5">
              <button
                type="button"
                onClick={() =>
                  onPrimaryAction?.(person, journey.nextStepTargetStage)
                }
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
              >
                {journey.nextStepActionLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Care & Links Card */}
          <section className="gf-card space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h4 className="text-[15px] font-bold text-[#1B2A4E]">
                Care &amp; links
              </h4>
              <InfoTooltip text="Assigned Outreach owner, Homecell by locality, and mentor allocation." />
            </div>

            <div className="space-y-3">
              {/* Assigned Outreach */}
              <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[#F6F8FC] p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2B4373] text-[11px] font-bold text-white">
                    {journey.assignedInitials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                      Outreach owner
                    </p>
                    <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                      {journey.assignedOutreach}
                    </p>
                  </div>
                </div>
                <UserCheck className="h-4 w-4 shrink-0 text-[#3BA776]" />
              </div>

              {/* Mentor (Phase 2) */}
              <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[#F6F8FC] p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#2B4373]">
                    <Users className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                      Mentor
                    </p>
                    <p className="truncate text-[13.5px] font-semibold text-[#5C636B]">
                      {journey.mentorName}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#8A5CF6]/14 px-2 py-0.5 text-[10px] font-bold text-[#5B21B6]">
                  Phase 2
                </span>
              </div>

              {/* Homecell */}
              <div className="flex items-center gap-3 rounded-[14px] bg-[#F6F8FC] p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#F1F8E0] text-[#3F5D0A]">
                  <Home className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                    Homecell
                  </p>
                  <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                    {journey.homecell}
                  </p>
                </div>
              </div>

              {/* Invited By */}
              <div className="flex items-center gap-3 rounded-[14px] bg-[#F6F8FC] p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#F0A23B]/14 text-[#9A5B06]">
                  <UserPlus className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                    Invited by
                  </p>
                  <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">
                    {journey.invitedBy}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Compact Automations Signal */}
          <section className="gf-card p-5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#8A919A]">
              <Zap className="h-3.5 w-3.5 text-[#A6CE39]" />
              Active triggers
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['Welcome SMS', '72h SLA', 'Lesson reminders', 'Stalled alert'].map(
                (chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F8FC] px-2.5 py-1 text-[11px] font-semibold text-[#2B4373]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#A6CE39]" />
                    {chip}
                  </span>
                )
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
