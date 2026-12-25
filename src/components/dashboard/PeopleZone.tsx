import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Check, Home, PhoneCall } from 'lucide-react';
import { BRANCH_PERFORMANCE } from '../../data/leadershipData';
import {
  AGE_GROUP_STATS,
  CONSECUTIVE_ABSENTEES,
  RECENTLY_JOINED,
} from '../../data/growthPeopleData';
import { useDashboardAnalytics } from '../../analytics/useDashboardAnalytics';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

/** Activity statuses from Settings > Processes, with colour plus the name in the legend. */
const STATUS_COLOR: Record<string, string> = { Active: '#3BA776', 'At risk': '#F0A23B', Inactive: '#E5534B', Exempt: '#8A919A' };

interface PeopleZoneProps {
  selectedBranchId: string;
  loading: boolean;
  onActionToast: (message: string) => void;
  onNavigate: (path: string) => void;
}

export function PeopleZone({
  selectedBranchId,
  loading,
  onActionToast,
  onNavigate,
}: PeopleZoneProps) {
  const [followedIds, setFollowedIds] = useState<string[]>([]);

  const { absentees, recent, households } =
    useMemo(() => {
      const scoped =
        selectedBranchId === 'all'
          ? BRANCH_PERFORMANCE
          : BRANCH_PERFORMANCE.filter((b) => b.id === selectedBranchId);
      const members = scoped.reduce((s, b) => s + b.members, 0);

      const filteredAbsentees =
        selectedBranchId === 'all'
          ? CONSECUTIVE_ABSENTEES
          : CONSECUTIVE_ABSENTEES.filter((a) => a.branchId === selectedBranchId);

      const filteredRecent =
        selectedBranchId === 'all'
          ? RECENTLY_JOINED
          : RECENTLY_JOINED.filter((r) => r.branchId === selectedBranchId);

      return {
        absentees: filteredAbsentees.slice(0, 5),
        recent: filteredRecent.slice(0, 6),
        households: Math.max(12, Math.round(members * 0.226)),
      };
    }, [selectedBranchId]);

  // Activity status comes from the analytics service, using the rule in Settings > Processes.
  const a = useDashboardAnalytics('30d', selectedBranchId);
  const breakdown = useMemo(() => a.activity(), [a]);
  const activityData = (breakdown?.parts ?? []).map((p) => ({ name: p.label, value: p.value, color: STATUS_COLOR[p.key] }));
  const totalMembers = activityData.reduce((n, p) => n + p.value, 0);
  const activeShare = breakdown ? (() => {
    const active = activityData.find((p) => p.name === 'Active')?.value ?? 0;
    const counted = totalMembers - (activityData.find((p) => p.name === 'Exempt')?.value ?? 0);
    return counted ? Math.round((active / counted) * 100) : 0;
  })() : null;

  const handleFollowUp = (id: string, name: string) => {
    if (!followedIds.includes(id)) {
      setFollowedIds((prev) => [...prev, id]);
    }
    onActionToast(`Follow-up task queued for ${name}`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Activity status & Consecutive absentees */}
        {loading || a.loading ? (
          <CardSkeleton className="h-[400px] lg:col-span-8" />
        ) : (
          <section className="gf-dash-card p-6 lg:col-span-8">
            <CardHeader
              title="Activity status"
              action={
                <span className="rounded-full border border-[#C9D2E0] bg-[#F7F8FB] px-3 py-1 text-[11.5px] font-bold tabular-nums text-[#2B4373]">
                  {totalMembers.toLocaleString()} total
                </span>
              }
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
              {/* Donut + bordered legend tiles */}
              <div className="flex flex-col items-center gap-4 md:col-span-5">
                <div className="relative h-[180px] w-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={activityData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={80}
                        paddingAngle={3}
                        strokeWidth={0}
                        cornerRadius={6}
                      >
                        {activityData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => Number(v ?? 0).toLocaleString()}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #C3CCD9',
                          borderRadius: '12px',
                          boxShadow: '0 4px 12px rgba(27,42,78,0.08)',
                          fontSize: '12.5px',
                          color: '#1B2A4E',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[24px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                      {activeShare === null ? '–' : `${activeShare}%`}
                    </span>
                    <span className="mt-1 text-[11px] font-semibold text-[#8A919A]">
                      Active
                    </span>
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-2.5">
                  {activityData.map((sl) => (
                    <div
                      key={sl.name}
                      className="gf-dash-tile flex items-center justify-between px-3 py-2 text-[11.5px]"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-[#363F48]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: sl.color }}
                        />
                        {sl.name}
                      </span>
                      <span className="font-bold tabular-nums text-[#1B2A4E]">
                        {sl.value.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Consecutive absentees */}
              <div id="card-absentees" className="md:col-span-7 md:border-l md:border-[#D6DCE8] md:pl-6">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-[14px] font-semibold text-[#1B2A4E]">
                    Consecutive absentees
                  </h4>
                  <button
                    type="button"
                    onClick={() => onNavigate('/visitors')}
                    className="text-[12px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
                  >
                    See all
                  </button>
                </div>

                {absentees.length === 0 ? (
                  <div className="gf-dash-tile py-10 text-center text-[13px] font-semibold text-[#1B2A4E]">
                    No consecutive absentees
                  </div>
                ) : (
                  <ul className="divide-y divide-[#D6DCE8]">
                    {absentees.map((person) => {
                      const queued = followedIds.includes(person.id);
                      const isHigh = person.weeksMissed >= 3;
                      return (
                        <li
                          key={person.id}
                          className="flex min-h-[56px] items-center gap-3 py-2"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[10.5px] font-bold text-white">
                            {person.initials}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold text-[#1B2A4E]">
                              {person.name}
                            </p>
                            <p className="truncate text-[11px] font-medium text-[#8A919A]">
                              Owner: {person.assignedTo}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                              isHigh
                                ? 'bg-[#E5534B]/12 text-[#B42318]'
                                : 'bg-[#F0A23B]/18 text-[#945B12]'
                            }`}
                          >
                            {person.weeksMissed} wks
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleFollowUp(person.id, person.name)
                            }
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
                              queued
                                ? 'bg-[#3BA776]/14 text-[#1F6B4A]'
                                : 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]'
                            }`}
                          >
                            {queued ? (
                              <>
                                <Check className="h-3 w-3" strokeWidth={3} />
                                Queued
                              </>
                            ) : (
                              <>
                                <PhoneCall className="h-3 w-3" />
                                Follow up
                              </>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Demographics */}
        {loading ? (
          <CardSkeleton className="h-[400px] lg:col-span-4" />
        ) : (
          <section className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-4">
            <div>
              <CardHeader title="Demographics" />

              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between text-[12px] font-semibold">
                    <span className="text-[#1B2A4E]">Women 54%</span>
                    <span className="text-[#2B4373]">Men 46%</span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#EEF1F6]">
                    <div className="h-full bg-[#1B2A4E]" style={{ width: '54%' }} />
                    <div className="h-full bg-[#A6CE39]" style={{ width: '46%' }} />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-[12px] font-semibold text-[#8A919A]">
                    Age groups
                  </p>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#EEF1F6]">
                    {AGE_GROUP_STATS.map((ag) => (
                      <div
                        key={ag.label}
                        className="h-full"
                        style={{ width: `${ag.pct}%`, backgroundColor: ag.color }}
                        title={`${ag.label} ${ag.pct}%`}
                      />
                    ))}
                  </div>
                  <ul className="divide-y divide-[#D6DCE8] pt-1">
                    {AGE_GROUP_STATS.map((ag) => (
                      <li
                        key={ag.label}
                        className="flex items-center justify-between py-2 text-[12px]"
                      >
                        <span className="flex items-center gap-2 font-medium text-[#363F48]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: ag.color }}
                          />
                          {ag.label}
                        </span>
                        <span className="font-bold tabular-nums text-[#1B2A4E]">
                          {ag.pct}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="gf-dash-tile mt-5 flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E8ECF5] text-[#1B2A4E]">
                <Home className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[20px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                  {households.toLocaleString()}
                </p>
                <p className="mt-1 text-[11.5px] font-semibold text-[#8A919A]">
                  Households
                </p>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Recently joined */}
      {loading ? (
        <CardSkeleton className="h-[130px]" />
      ) : (
        <section className="gf-dash-card p-6">
          <CardHeader
            title="Recently joined"
            action={
              <button
                type="button"
                onClick={() => onNavigate('/people')}
                className="text-[12.5px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
              >
                See all
              </button>
            }
          />

          {recent.length === 0 ? (
            <p className="py-4 text-center text-[13px] font-semibold text-[#8A919A]">
              No new members in this branch yet
            </p>
          ) : (
            <div className="gf-no-scrollbar flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible xl:grid-cols-6">
              {recent.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onNavigate('/people')}
                  className="gf-dash-tile flex min-w-[150px] shrink-0 items-center gap-3 p-3 text-left transition-colors hover:border-[#93A3BC] hover:bg-[#EFF2F8] sm:min-w-0"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-bold text-[#A6CE39]">
                    {m.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-[#1B2A4E]">
                      {m.name}
                    </p>
                    <p className="truncate text-[11px] font-medium text-[#8A919A]">
                      {m.dept} · {m.joinedDate}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
