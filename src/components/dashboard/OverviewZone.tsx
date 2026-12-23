import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarClock,
  Check,
  FileSpreadsheet,
  PhoneMissed,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  ATTENDANCE_SEGMENTS,
  ApprovalItem,
  AttendanceSegment,
  AttendanceTrendPoint,
  NEEDS_ATTENTION_ITEMS,
  NeedsAttentionEntry,
} from '../../data/leadershipData';
import { StatusPill } from '../ui';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

interface OverviewZoneProps {
  attendanceTrend: AttendanceTrendPoint[];
  periodLabel: string;
  segment: AttendanceSegment;
  onSegmentChange: (segment: AttendanceSegment) => void;
  approvals: ApprovalItem[];
  loading: boolean;
  onReviewApproval: (approval: ApprovalItem) => void;
  onActionToast: (message: string) => void;
  onNavigate: (path: string) => void;
}

interface LatestDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  dataLength: number;
  fill: string;
}

function LatestPointDot({ cx, cy, index, dataLength, fill }: LatestDotProps) {
  if (cx === undefined || cy === undefined || index !== dataLength - 1) {
    return null;
  }
  return (
    <circle cx={cx} cy={cy} r={5} fill={fill} stroke="#FFFFFF" strokeWidth={2.5} />
  );
}

function AttentionIcon({ kind }: { kind: NeedsAttentionEntry['kind'] }) {
  switch (kind) {
    case 'schedule':
      return <CalendarClock className="h-4.5 w-4.5" />;
    case 'finance':
      return <FileSpreadsheet className="h-4.5 w-4.5" />;
    case 'followup':
      return <PhoneMissed className="h-4.5 w-4.5" />;
    case 'membership':
      return <UserCheck className="h-4.5 w-4.5" />;
    case 'pastoral':
      return <ShieldAlert className="h-4.5 w-4.5" />;
  }
}

const TONE_CLASSES: Record<NeedsAttentionEntry['tone'], { bg: string; text: string }> = {
  navy: { bg: 'bg-[#E8ECF5]', text: 'text-[#1B2A4E]' },
  warning: { bg: 'bg-[#F0A23B]/[0.15]', text: 'text-[#945B12]' },
  danger: { bg: 'bg-[#E5534B]/[0.12]', text: 'text-[#B42318]' },
  accent: { bg: 'bg-[#F1F8E0]', text: 'text-[#3F5D0A]' },
};

export function OverviewZone({
  attendanceTrend,
  periodLabel,
  segment,
  onSegmentChange,
  approvals,
  loading,
  onReviewApproval,
  onActionToast,
  onNavigate,
}: OverviewZoneProps) {
  const worshipValues = attendanceTrend.map((d) => d.worship).filter((v) => v > 0);
  const avgWorship = worshipValues.length
    ? Math.round(worshipValues.reduce((a, b) => a + b, 0) / worshipValues.length)
    : 0;
  const avgGroups = attendanceTrend.length
    ? Math.round(
        attendanceTrend.reduce((a, b) => a + b.smallGroups, 0) /
          attendanceTrend.length,
      )
    : 0;
  const peakWorship = worshipValues.length ? Math.max(...worshipValues) : 0;

  const visibleItems = NEEDS_ATTENTION_ITEMS.slice(0, 5);
  const pendingCount = visibleItems.filter((item) => {
    if (!item.approvalId) return true;
    const match = approvals.find((a) => a.id === item.approvalId);
    return !match || match.status === 'pending';
  }).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main column (8/12): Attendance chart with legend in header row */}
      {loading ? (
        <CardSkeleton className="h-[440px] lg:col-span-8" />
      ) : (
        <section id="card-attendance" className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-8">
          <div>
            <CardHeader
              title="Attendance"
              action={
                <div className="flex flex-wrap items-center gap-4">
                  <div className="hidden items-center gap-4 text-[12px] font-semibold text-[#5C636B] sm:flex">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1B2A4E]" />
                      Worship
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#A6CE39]" />
                      Small groups
                    </span>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Attendance breakdown"
                    className="gf-no-scrollbar flex max-w-full items-center overflow-x-auto rounded-full border border-[#C9D2E0] bg-[#F7F8FB] p-0.5"
                  >
                    {ATTENDANCE_SEGMENTS.map((seg) => {
                      const active = segment === seg.id;
                      return (
                        <button
                          key={seg.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => onSegmentChange(seg.id)}
                          className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11.5px] font-bold transition-colors ${
                            active
                              ? 'bg-[#1B2A4E] text-white'
                              : 'text-[#5C636B] hover:text-[#1B2A4E]'
                          }`}
                        >
                          {seg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              }
            />

            <div className="mb-3 flex items-center justify-between text-[12px] font-semibold text-[#5C636B] sm:hidden">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1B2A4E]" />
                  Worship
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#A6CE39]" />
                  Small groups
                </span>
              </div>
              <span className="text-[11px] text-[#8A919A]">{periodLabel}</span>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={attendanceTrend}
                  margin={{ top: 10, right: 12, left: -14, bottom: 2 }}
                >
                  <defs>
                    <linearGradient id="ovWorshipFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1B2A4E" stopOpacity={0.14} />
                      <stop offset="100%" stopColor="#1B2A4E" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="ovGroupsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#A6CE39" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#A6CE39" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke="#D6DCE8"
                    strokeDasharray="4 4"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="week"
                    tick={{ fill: '#8A919A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    tick={{ fill: '#8A919A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #C3CCD9',
                      borderRadius: '12px',
                      boxShadow: '0 4px 12px rgba(27,42,78,0.08)',
                      fontSize: '12.5px',
                      color: '#1B2A4E',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="worship"
                    name="Worship"
                    stroke="#1B2A4E"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    fill="url(#ovWorshipFill)"
                    dot={(props) => (
                      <LatestPointDot
                        {...props}
                        dataLength={attendanceTrend.length}
                        fill="#1B2A4E"
                      />
                    )}
                    activeDot={{
                      r: 6,
                      fill: '#1B2A4E',
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="smallGroups"
                    name="Small groups"
                    stroke="#A6CE39"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    fill="url(#ovGroupsFill)"
                    dot={(props) => (
                      <LatestPointDot
                        {...props}
                        dataLength={attendanceTrend.length}
                        fill="#A6CE39"
                      />
                    )}
                    activeDot={{
                      r: 6,
                      fill: '#A6CE39',
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3 bordered internal stat tiles */}
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#D6DCE8] pt-4 sm:grid-cols-3">
            {[
              { label: 'Avg worship', value: avgWorship.toLocaleString() },
              { label: 'Avg groups', value: avgGroups.toLocaleString() },
              { label: 'Peak service', value: peakWorship.toLocaleString() },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => onNavigate('/attendance')}
                className="gf-dash-tile px-4 py-3 text-left transition-colors hover:border-[#93A3BC] hover:bg-[#EFF2F8]"
              >
                <p className="text-[11px] font-semibold text-[#8A919A]">
                  {stat.label}
                </p>
                <p className="mt-1 text-[18px] font-extrabold tabular-nums text-[#1B2A4E]">
                  {stat.value}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Side column (4/12): Needs attention */}
      {loading ? (
        <CardSkeleton className="h-[440px] lg:col-span-4" />
      ) : (
        <section id="card-needs-attention" className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-4">
          <div>
            <CardHeader
              title="Needs attention"
              action={
                <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#E5534B] px-2 text-[11px] font-extrabold tabular-nums text-white">
                  {pendingCount}
                </span>
              }
            />

            <ul className="divide-y divide-[#D6DCE8]">
              {visibleItems.map((item) => {
                const tone = TONE_CLASSES[item.tone];
                const approval = item.approvalId
                  ? approvals.find((a) => a.id === item.approvalId)
                  : undefined;
                const isResolved = approval && approval.status !== 'pending';

                return (
                  <li
                    key={item.id}
                    className="flex min-h-[56px] items-center gap-3 py-2"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${tone.bg} ${tone.text}`}
                      aria-hidden="true"
                    >
                      <AttentionIcon kind={item.kind} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-[#1B2A4E]">
                        {item.title}
                      </p>
                      <p className="truncate text-[11.5px] font-medium text-[#8A919A]">
                        {item.meta}
                      </p>
                    </div>

                    {isResolved ? (
                      <StatusPill
                        label={
                          approval.status === 'approved' ? 'Approved' : 'Returned'
                        }
                        variant={
                          approval.status === 'approved' ? 'active' : 'neutral'
                        }
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (item.kind === 'finance') {
                            onActionToast(
                              'Reminder sent to Branches 2, 4 & 6 treasurers',
                            );
                          } else if (approval) {
                            onReviewApproval(approval);
                          } else {
                            onNavigate(item.targetPath);
                          }
                        }}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E] ${
                          item.actionLabel === 'Approve' ||
                          item.actionLabel === 'Review'
                            ? 'bg-[#A6CE39] text-[#1B2A4E] hover:bg-[#96BC2F]'
                            : item.tone === 'danger'
                              ? 'bg-[#E5534B]/12 text-[#B42318] hover:bg-[#E5534B]/20'
                              : 'bg-[#E8ECF5] text-[#1B2A4E] hover:bg-[#DCE3F0]'
                        }`}
                      >
                        {item.actionLabel}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {pendingCount === 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-[12px] border border-[#A6CE39]/40 bg-[#F1F8E0] px-3.5 py-2.5 text-[12.5px] font-bold text-[#1B2A4E]">
              <Check className="h-4 w-4 text-[#3BA776]" strokeWidth={3} />
              All caught up
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="mt-4 w-full rounded-full border border-[#C3CCD9] bg-[#F7F8FB] py-2.5 text-[12.5px] font-semibold text-[#1B2A4E] transition-colors hover:bg-[#E8ECF5]"
          >
            See all
          </button>
        </section>
      )}
    </div>
  );
}
