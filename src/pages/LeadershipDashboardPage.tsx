import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarCheck,
  CalendarClock,
  Check,
  FileSpreadsheet,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ApprovalItem,
  BRANCH_PERFORMANCE,
  DATE_RANGE_OPTIONS,
  DateRangeId,
  INITIAL_APPROVALS,
  getAttendanceTrend,
} from '../data/leadershipData';
import { BRANCHES } from '../data/mockData';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  FormField,
  Modal,
  ProgressRing,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';

const HERO_PERIODS: { id: DateRangeId; label: string }[] = [
  { id: '30d', label: '30 days' },
  { id: '12w', label: '12 weeks' },
  { id: 'quarter', label: 'Quarter' },
];

const SHORT_ATTENTION_ITEMS: {
  id: string;
  shortTitle: string;
  category: 'Schedule' | 'Finance' | 'Membership';
  iconBg: string;
  iconColor: string;
}[] = [
  {
    id: 'ap-1',
    shortTitle: 'Sun 27 schedule',
    category: 'Schedule',
    iconBg: 'bg-[#E8ECF5]',
    iconColor: 'text-[#1B2A4E]',
  },
  {
    id: 'ap-2',
    shortTitle: 'Branch 4 finance',
    category: 'Finance',
    iconBg: 'bg-[#F0A23B]/[0.14]',
    iconColor: 'text-[#945B12]',
  },
  {
    id: 'ap-5',
    shortTitle: 'Passing out cohort',
    category: 'Membership',
    iconBg: 'bg-[#F1F8E0]',
    iconColor: 'text-[#1B2A4E]',
  },
];

function formatGhs(amount: number): string {
  return `GHS ${amount.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;
}

function formatCompactGhs(amount: number): string {
  if (amount >= 1000) {
    return `${Math.round(amount / 1000)}k`;
  }
  return `${amount}`;
}

interface CustomDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  dataLength: number;
  fill: string;
  stroke?: string;
}

function LatestPointDot({
  cx,
  cy,
  index,
  dataLength,
  fill,
  stroke = '#FFFFFF',
}: CustomDotProps) {
  if (cx === undefined || cy === undefined || index !== dataLength - 1) {
    return null;
  }
  return (
    <circle
      cx={cx}
      cy={cy}
      r={5.5}
      fill={fill}
      stroke={stroke}
      strokeWidth={2.5}
    />
  );
}

export function LeadershipDashboardPage() {
  const navigate = useNavigate();
  const { selectedBranchId, setSelectedBranchId, searchQuery } = useAuthRole();

  const [periodId, setPeriodId] = useState<DateRangeId>('12w');
  const [approvals, setApprovals] = useState<ApprovalItem[]>(INITIAL_APPROVALS);
  const [activeApproval, setActiveApproval] = useState<ApprovalItem | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const activeRange =
    DATE_RANGE_OPTIONS.find((r) => r.id === periodId) ?? DATE_RANGE_OPTIONS[1];

  const scopedBranches = useMemo(() => {
    if (selectedBranchId === 'all') return BRANCH_PERFORMANCE;
    return BRANCH_PERFORMANCE.filter((b) => b.id === selectedBranchId);
  }, [selectedBranchId]);

  const metrics = useMemo(() => {
    const members = scopedBranches.reduce((sum, b) => sum + b.members, 0);
    const activeWeighted = scopedBranches.reduce(
      (sum, b) => sum + b.members * b.activeRate,
      0,
    );
    const active = members > 0 ? Math.round(activeWeighted / members) : 0;
    const attendance = scopedBranches.reduce((sum, b) => sum + b.avgSunday, 0);
    const income = scopedBranches.reduce(
      (sum, b) => sum + b.monthlyIncomeGhs,
      0,
    );
    const followUp =
      scopedBranches.length > 0
        ? Math.round(
            scopedBranches.reduce((sum, b) => sum + b.followUpCompletion, 0) /
              scopedBranches.length,
          )
        : 0;
    const submittedCount = scopedBranches.filter(
      (b) => b.reportStatus === 'Submitted',
    ).length;
    const financePct =
      scopedBranches.length > 0
        ? Math.round((submittedCount / scopedBranches.length) * 100)
        : 0;
    const checkIn = Math.min(98, Math.round((attendance / (members * 0.75)) * 100));

    return {
      members,
      attendance,
      income,
      active,
      followUp,
      financePct,
      checkIn,
    };
  }, [scopedBranches]);

  const attendanceTrend = useMemo(
    () => getAttendanceTrend(selectedBranchId, activeRange),
    [activeRange, selectedBranchId],
  );

  // 3 clean legend rows for the dark Giving donut card (Reference 2 style)
  const givingSlices = useMemo(() => {
    const tithes = Math.round(metrics.income * 0.44);
    const offerings = Math.round(metrics.income * 0.31);
    const other = Math.max(0, metrics.income - tithes - offerings);
    return [
      { name: 'Tithes', value: tithes, pct: 44, color: '#A6CE39' },
      { name: 'Offerings', value: offerings, pct: 31, color: '#FFFFFF' },
      { name: 'Other', value: other, pct: 25, color: '#6E8DC4' },
    ];
  }, [metrics.income]);

  const attentionRows = useMemo(() => {
    return SHORT_ATTENTION_ITEMS.map((meta) => ({
      ...meta,
      approval: approvals.find((a) => a.id === meta.id),
    })).filter((row): row is typeof row & { approval: ApprovalItem } =>
      Boolean(row.approval),
    );
  }, [approvals]);

  const branchRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BRANCH_PERFORMANCE.filter(
      (b) =>
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.location.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const handleDecision = (id: string, nextStatus: 'approved' | 'returned') => {
    setApprovals((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: nextStatus } : item,
      ),
    );
    setActiveApproval(null);
    setReviewNote('');
  };

  const kpiCards = [
    {
      id: 'members',
      label: 'Members',
      value: metrics.members.toLocaleString(),
      trend: '+4.2%',
      icon: Users,
      tileBg: 'bg-[#E8ECF5]',
      tileColor: 'text-[#1B2A4E]',
      path: '/people',
    },
    {
      id: 'attendance',
      label: 'Sunday attendance',
      value: metrics.attendance.toLocaleString(),
      trend: '+5.8%',
      icon: CalendarCheck,
      tileBg: 'bg-[#F1F8E0]',
      tileColor: 'text-[#1B2A4E]',
      path: '/attendance',
    },
    {
      id: 'income',
      label: 'Income',
      value: formatGhs(metrics.income),
      trend: '+3.6%',
      icon: Wallet,
      tileBg: 'bg-[#1B2A4E]',
      tileColor: 'text-[#A6CE39]',
      path: '/finance',
    },
  ];

  const targetTiles = [
    { title: 'Follow up', value: metrics.followUp, color: '#A6CE39', path: '/visitors' },
    { title: 'Check in', value: metrics.checkIn, color: '#1B2A4E', path: '/attendance' },
    { title: 'Finance', value: metrics.financePct, color: '#F0A23B', path: '/finance' },
    { title: 'Active', value: metrics.active, color: '#3BA776', path: '/people' },
  ];

  return (
    <div className="space-y-6">
      {/* === 1. HERO BAND (Reference 3 + Reference 2) + OVERLAPPING KPI CARDS (Reference 1) === */}
      <section aria-label="Church overview">
        <div className="gf-hero-gradient relative overflow-hidden rounded-[28px] px-6 pt-7 pb-20 text-white sm:px-9 sm:pt-8 sm:pb-24">
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-lg space-y-5">
              <div className="space-y-2">
                <span className="inline-flex items-center rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-white/85">
                  Sample data
                </span>
                <p className="text-lg font-medium leading-relaxed text-white/90 sm:text-xl">
                  Welcome back to Ahodwo &amp; 8 branches.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Branch selector pill */}
                <label htmlFor="hero-branch-select" className="sr-only">
                  Branch
                </label>
                <select
                  id="hero-branch-select"
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="gf-select-hero h-10 rounded-full border border-white/15 bg-white/12 pl-4 pr-10 text-[13px] font-semibold text-white transition-colors hover:bg-white/18 focus:border-[#A6CE39] focus:outline-none focus:ring-4 focus:ring-[#A6CE39]/25"
                >
                  {BRANCHES.map((branch) => (
                    <option
                      key={branch.id}
                      value={branch.id}
                      className="text-[#1B2A4E]"
                    >
                      {branch.name}
                    </option>
                  ))}
                </select>

                {/* Period toggle pill */}
                <div
                  role="group"
                  aria-label="Period"
                  className="inline-flex items-center rounded-full bg-white/12 p-1"
                >
                  {HERO_PERIODS.map((p) => {
                    const active = periodId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPeriodId(p.id)}
                        className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
                          active
                            ? 'bg-[#A6CE39] text-[#1B2A4E]'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Warm flat community illustration (Reference 2) */}
            <div className="hidden shrink-0 lg:block">
              <img
                src="/src/assets/images/gracefields_welcome_illustration_1797956190365.jpg"
                alt="Welcoming Gracefields community"
                className="h-[172px] w-[230px] rounded-[20px] object-cover"
              />
            </div>
          </div>
        </div>

        {/* Overlapping 3 KPI cards (Reference 1 recipe: Icon tile | divider | big number + label + trend chip) */}
        <div className="relative z-20 mx-2 -mt-12 grid grid-cols-1 gap-6 sm:mx-5 md:grid-cols-3">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => navigate(card.path)}
                className="gf-card gf-card-hover flex items-center gap-5 p-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
              >
                <span
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] ${card.tileBg} ${card.tileColor}`}
                  aria-hidden="true"
                >
                  <Icon className="h-6 w-6" />
                </span>

                <span
                  className="h-11 w-px shrink-0 bg-[#E6EAF2]"
                  aria-hidden="true"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-[#1B2A4E] xl:text-[32px]">
                      {card.value}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#3BA776]/[0.12] px-2.5 py-1 text-xs font-bold tabular-nums text-[#246E4C]">
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      {card.trend}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] font-medium text-[#8A919A]">
                    {card.label}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* === 2. ROW 2: Attendance (2/3) + Dark Giving Ring Card (1/3) === */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Attendance smooth area chart */}
        <section className="gf-card p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-[16px] font-semibold text-[#1B2A4E]">
              Attendance
            </h2>
            <div className="flex items-center gap-5 text-[13px] font-medium text-[#363F48]">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1B2A4E]" />
                Worship
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#A6CE39]" />
                Small groups
              </span>
            </div>
          </div>

          <div className="mt-6 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={attendanceTrend}
                margin={{ top: 10, right: 14, left: -12, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="worshipFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1B2A4E" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="#1B2A4E" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="groupsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A6CE39" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#A6CE39" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#E8ECF5"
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
                    border: 'none',
                    borderRadius: '14px',
                    boxShadow: '0 8px 24px rgba(27,42,78,0.12)',
                    fontSize: '13px',
                    color: '#1B2A4E',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="worship"
                  name="Worship"
                  stroke="#1B2A4E"
                  strokeWidth={3}
                  strokeLinecap="round"
                  fill="url(#worshipFill)"
                  dot={(props) => (
                    <LatestPointDot
                      {...props}
                      dataLength={attendanceTrend.length}
                      fill="#1B2A4E"
                    />
                  )}
                  activeDot={{ r: 6, fill: '#1B2A4E', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="smallGroups"
                  name="Small groups"
                  stroke="#A6CE39"
                  strokeWidth={3}
                  strokeLinecap="round"
                  fill="url(#groupsFill)"
                  dot={(props) => (
                    <LatestPointDot
                      {...props}
                      dataLength={attendanceTrend.length}
                      fill="#A6CE39"
                    />
                  )}
                  activeDot={{ r: 6, fill: '#A6CE39', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Dark Giving feature card (Reference 2 style) */}
        <section
          className="gf-hero-gradient flex flex-col justify-between rounded-[20px] p-6 text-white lg:col-span-4"
          style={{ boxShadow: '0 10px 28px rgba(27, 42, 78, 0.14)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-white">Giving</h2>
            <button
              type="button"
              onClick={() => navigate('/finance')}
              className="rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-[#A6CE39] transition-colors hover:bg-white/20"
            >
              View
            </button>
          </div>

          <div className="relative mx-auto my-4 h-[190px] w-[190px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={givingSlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={64}
                  outerRadius={86}
                  paddingAngle={3}
                  strokeWidth={0}
                  cornerRadius={8}
                >
                  {givingSlices.map((slice) => (
                    <Cell key={slice.name} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => formatGhs(Number(v ?? 0))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: 'none',
                    borderRadius: '12px',
                    fontSize: '13px',
                    color: '#1B2A4E',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[12px] font-medium text-white/65">
                GHS
              </span>
              <span className="tabular-nums text-[22px] font-bold leading-tight text-white">
                {formatCompactGhs(metrics.income)}
              </span>
            </div>
          </div>

          <ul className="space-y-3">
            {givingSlices.map((slice) => (
              <li
                key={slice.name}
                className="flex items-center justify-between text-[13px]"
              >
                <span className="flex items-center gap-2.5 font-medium text-white/85">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  {slice.name}
                </span>
                <span className="tabular-nums font-bold text-white">
                  {formatGhs(slice.value)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* === 3. ROW 3: Targets 2x2 Ring Tiles (2/3) + Needs Attention 3 Items (1/3) === */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Targets */}
        <section className="space-y-4 lg:col-span-8">
          <h2 className="px-1 text-[16px] font-semibold text-[#1B2A4E]">
            Targets
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {targetTiles.map((tile) => (
              <button
                key={tile.title}
                type="button"
                onClick={() => navigate(tile.path)}
                className="gf-card gf-card-hover flex items-center justify-between gap-4 p-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
              >
                <div>
                  <p className="text-[16px] font-semibold text-[#1B2A4E]">
                    {tile.title}
                  </p>
                  <p className="mt-1 tabular-nums text-[30px] font-bold leading-none text-[#1B2A4E]">
                    {tile.value}%
                  </p>
                </div>
                <ProgressRing
                  value={tile.value}
                  size={62}
                  strokeWidth={6}
                  progressColor={tile.color}
                  label={tile.title}
                />
              </button>
            ))}
          </div>
        </section>

        {/* Needs attention (max 3 items) */}
        <section className="space-y-4 lg:col-span-4">
          <h2 className="px-1 text-[16px] font-semibold text-[#1B2A4E]">
            Needs attention
          </h2>
          <div className="space-y-4">
            {attentionRows.map((item) => {
              const Icon =
                item.category === 'Schedule'
                  ? CalendarClock
                  : item.category === 'Finance'
                    ? FileSpreadsheet
                    : UserCheck;
              const isPending = item.approval.status === 'pending';

              return (
                <div
                  key={item.id}
                  className="gf-card gf-card-hover flex items-center gap-4 p-4"
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] ${item.iconBg} ${item.iconColor}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#1B2A4E]">
                    {item.shortTitle}
                  </p>
                  {isPending ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveApproval(item.approval);
                        setReviewNote('');
                      }}
                      className="shrink-0 rounded-full bg-[#A6CE39] px-4 py-2 text-xs font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
                    >
                      Review
                    </button>
                  ) : (
                    <StatusPill
                      label={
                        item.approval.status === 'approved'
                          ? 'Approved'
                          : 'Returned'
                      }
                      variant={
                        item.approval.status === 'approved'
                          ? 'active'
                          : 'neutral'
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* === 4. ROW 4: Clean Airy Branches Table (desktop) / Cards (mobile) === */}
      <section className="gf-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
          <div className="flex items-center gap-3">
            <h2 className="text-[16px] font-semibold text-[#1B2A4E]">
              Branches
            </h2>
            {/* Avatar stack where people/branches are counted */}
            <div className="flex -space-x-2" aria-hidden="true">
              {['DM', 'SO', 'IB', 'ED'].map((init, idx) => (
                <span
                  key={init}
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ring-2 ring-white ${
                    idx === 0
                      ? 'bg-[#1B2A4E] text-white'
                      : idx === 1
                        ? 'bg-[#2B4373] text-white'
                        : idx === 2
                          ? 'bg-[#A6CE39] text-[#1B2A4E]'
                          : 'bg-[#E8ECF5] text-[#1B2A4E]'
                  }`}
                >
                  {init}
                </span>
              ))}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F4F8] text-[11px] font-bold text-[#1B2A4E] ring-2 ring-white">
                +5
              </span>
            </div>
          </div>

          {selectedBranchId !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedBranchId('all')}
              className="gf-soft-shadow rounded-full bg-[#F2F4F8] px-4 py-2 text-xs font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5]"
            >
              Show all
            </button>
          )}
        </div>

        {/* Desktop Table (numbered rows, no vertical lines, 56px height) */}
        <div className="hidden overflow-x-auto md:block gf-scroll">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="text-[13px] font-semibold text-[#8A919A]">
                <th className="w-12 pb-3 pl-3">#</th>
                <th className="pb-3">Branch</th>
                <th className="pb-3 text-right">Members</th>
                <th className="pb-3 text-right">Attendance</th>
                <th className="pb-3 text-right">Giving</th>
                <th className="pb-3 pr-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {branchRows.map((branch, idx) => {
                const selected = branch.id === selectedBranchId;
                return (
                  <tr
                    key={branch.id}
                    onClick={() =>
                      setSelectedBranchId(selected ? 'all' : branch.id)
                    }
                    className={`h-14 cursor-pointer border-t border-[#F2F4F8] transition-colors ${
                      selected ? 'bg-[#F1F8E0]/55' : 'hover:bg-[#F4F6FA]'
                    }`}
                  >
                    <td className="pl-3 text-[13px] font-bold tabular-nums text-[#8A919A]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="text-[14px] font-semibold text-[#1B2A4E]">
                      {branch.name}
                    </td>
                    <td className="text-right text-[14px] font-semibold tabular-nums text-[#363F48]">
                      {branch.members.toLocaleString()}
                    </td>
                    <td className="text-right text-[14px] tabular-nums text-[#363F48]">
                      {branch.avgSunday.toLocaleString()}
                    </td>
                    <td className="text-right text-[14px] font-semibold tabular-nums text-[#1B2A4E]">
                      {formatGhs(branch.monthlyIncomeGhs)}
                    </td>
                    <td className="pr-3 text-right">
                      <StatusPill
                        label={branch.reportStatus}
                        variant={
                          branch.reportStatus === 'Submitted'
                            ? 'active'
                            : branch.reportStatus === 'Pending'
                              ? 'warning'
                              : 'danger'
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards (no crowded horizontal tables on phone) */}
        <div className="grid grid-cols-1 gap-3 md:hidden">
          {branchRows.map((branch, idx) => (
            <button
              key={branch.id}
              type="button"
              onClick={() =>
                setSelectedBranchId(
                  branch.id === selectedBranchId ? 'all' : branch.id,
                )
              }
              className="flex flex-col gap-3 rounded-[16px] bg-[#F2F4F8] p-4 text-left"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-[#1B2A4E]">
                  {String(idx + 1).padStart(2, '0')} · {branch.name}
                </span>
                <StatusPill
                  label={branch.reportStatus}
                  variant={
                    branch.reportStatus === 'Submitted'
                      ? 'active'
                      : branch.reportStatus === 'Pending'
                        ? 'warning'
                        : 'danger'
                  }
                />
              </div>
              <div className="grid grid-cols-3 gap-2 text-[13px]">
                <div>
                  <p className="text-xs text-[#8A919A]">Members</p>
                  <p className="font-bold tabular-nums text-[#1B2A4E]">
                    {branch.members.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8A919A]">Attendance</p>
                  <p className="font-bold tabular-nums text-[#1B2A4E]">
                    {branch.avgSunday.toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#8A919A]">Giving</p>
                  <p className="font-bold tabular-nums text-[#1B2A4E]">
                    {formatCompactGhs(branch.monthlyIncomeGhs)}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Approval review modal */}
      <Modal
        open={Boolean(activeApproval)}
        onClose={() => setActiveApproval(null)}
        eyebrow="Leadership Approval"
        title={activeApproval?.title ?? 'Review'}
        description={activeApproval?.meta}
        footer={
          activeApproval && (
            <>
              <button
                type="button"
                onClick={() => handleDecision(activeApproval.id, 'returned')}
                className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48] transition-colors hover:bg-[#F2F4F8]"
              >
                Return
              </button>
              <button
                type="button"
                onClick={() => handleDecision(activeApproval.id, 'approved')}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
              >
                <Check className="h-4 w-4" strokeWidth={2.5} />
                Approve
              </button>
            </>
          )
        }
      >
        {activeApproval && (
          <div className="space-y-4">
            <p className="rounded-[14px] bg-[#F2F4F8] p-4 text-[13px] leading-relaxed text-[#363F48]">
              {activeApproval.details}
            </p>
            <FormField id="approval-note" label="Comment (optional)">
              <textarea
                id="approval-note"
                rows={3}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add a short note..."
                className={inputBaseClasses}
              />
            </FormField>
          </div>
        )}
      </Modal>
    </div>
  );
}
