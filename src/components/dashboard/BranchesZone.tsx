import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import {
  ArrowUpDown,
  ChevronRight,
  List,
  Map as MapIcon,
  MapPin,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { BRANCH_REGISTRY } from '../../settings/branches';
import {
  BRANCH_PERFORMANCE,
  BranchPerformanceRow,
} from '../../data/leadershipData';
import { StatusPill } from '../ui';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

interface BranchesZoneProps {
  selectedBranchId: string;
  searchQuery: string;
  loading: boolean;
  onBranchSelect: (branchId: string) => void;
  onNavigate: (path: string) => void;
}

type SortKey =
  | 'name'
  | 'members'
  | 'avgSunday'
  | 'firstTimeVisitors'
  | 'monthlyIncomeGhs'
  | 'followUpCompletion';

type RankingMetric = 'attendance' | 'growth' | 'giving' | 'followUp';

const RANKING_OPTIONS: { id: RankingMetric; label: string }[] = [
  { id: 'attendance', label: 'Attendance' },
  { id: 'growth', label: 'Growth' },
  { id: 'giving', label: 'Giving' },
  { id: 'followUp', label: 'Follow up' },
];

const AVATAR_TONES = [
  'bg-[#1B2A4E] text-white',
  'bg-[#2B4373] text-white',
  'bg-[#A6CE39] text-[#1B2A4E]',
  'bg-[#3BA776] text-white',
  'bg-[#5B6B8C] text-white',
];

/** Branch cards a phone shows before "Show all". */
const PHONE_BRANCHES = 3;

function formatGhs(amount: number): string {
  return `GHS ${amount.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;
}

function formatCompactGhs(amount: number): string {
  if (amount >= 1000) return `GHS ${(amount / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `GHS ${amount}`;
}

function reportStatusLabel(status: BranchPerformanceRow['reportStatus']): string {
  if (status === 'Submitted') return 'Submitted';
  if (status === 'Pending') return 'Due today';
  return 'Late';
}

function reportStatusVariant(
  status: BranchPerformanceRow['reportStatus'],
): 'active' | 'warning' | 'danger' {
  if (status === 'Submitted') return 'active';
  if (status === 'Pending') return 'warning';
  return 'danger';
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Rev\.|Pastor|Mrs\.|Mr\.|Elder|Sister)\s+/i, '');
  const parts = cleaned.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? parts[0]?.[1] ?? ''}`.toUpperCase();
}

function getBranchGrowthPct(br: BranchPerformanceRow): number {
  return Math.round((br.newMembers / Math.max(1, br.members)) * 1000) / 10;
}

function getEightWeekSparkline(br: BranchPerformanceRow, seedIndex: number) {
  const factors = [0.89, 0.91, 0.9, 0.94, 0.93, 0.97, 0.98, 1];
  return factors.map((f, i) => {
    const wave = ((seedIndex + i) % 3 - 1) * 0.025;
    const isOverdueDrop = br.reportStatus === 'Overdue' && i >= 6 ? -0.05 : 0;
    return { w: i + 1, v: Math.max(20, Math.round(br.avgSunday * (f + wave + isOverdueDrop))) };
  });
}

function parseCoords(mapPin: string): [number, number] | null {
  const parts = mapPin.split(',').map((s) => Number.parseFloat(s.trim()));
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  return [parts[0], parts[1]];
}

function BranchMiniMap({
  selectedBranchId,
  onBranchSelect,
}: {
  selectedBranchId: string;
  onBranchSelect: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onBranchSelect);
  onSelectRef.current = onBranchSelect;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [6.6666, -1.6163],
      zoom: 12,
      scrollWheelZoom: false,
      zoomAnimation: false,
      markerZoomAnimation: false,
      attributionControl: true,
    });
    // Same tiles as the Homecells map (GroupsMap): CARTO basemaps now need an API key.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    const bounds: [number, number][] = [];
    BRANCH_REGISTRY.forEach((br) => {
      const coords = parseCoords(br.gps);
      if (coords) bounds.push(coords);
    });
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [24, 24], animate: false });
    }

    return () => {
      map.stop();
      map.off();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer || !mapRef.current) return;
    layer.clearLayers();

    BRANCH_REGISTRY.forEach((br) => {
      const coords = parseCoords(br.gps);
      if (!coords) return;
      const isHq = br.type === 'Main';
      const isSelected = selectedBranchId === br.id;
      const icon = L.divIcon({
        className: 'gf-leaflet-div-icon',
        html: `<div class="gf-pin-wrap ${isSelected ? 'gf-pin-selected' : ''}">
          ${
            isHq
              ? `<div class="gf-pin-hq"><span class="gf-pin-hq-dot"></span>HQ</div>`
              : `<div class="gf-pin-badge gf-pin-active">${br.code}</div>`
          }
          <span class="gf-pin-chip ${isHq ? 'gf-pin-chip-hq' : ''}">${br.name}</span>
        </div>`,
        iconSize: [96, 56],
        iconAnchor: [48, 20],
      });

      // Names show on hover or when selected (index.css), so close branches no longer pile up labels.
      L.marker(coords, { icon, riseOnHover: true, zIndexOffset: isSelected ? 1000 : isHq ? 500 : 0, title: br.name, alt: br.name })
        .addTo(layer)
        .on('click', () => onSelectRef.current(br.id));
    });
  }, [selectedBranchId]);

  return (
    <div
      ref={containerRef}
      className="gf-branch-map h-[380px] w-full overflow-hidden rounded-[12px] border border-[#C9D2E0] bg-[#EEF1F7]"
    />
  );
}

export function BranchesZone({
  selectedBranchId,
  searchQuery,
  loading,
  onBranchSelect,
}: BranchesZoneProps) {
  const [mapView, setMapView] = useState<'map' | 'list'>('map');
  const [sortKey, setSortKey] = useState<SortKey>('members');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [rankMetric, setRankMetric] = useState<RankingMetric>('attendance');
  const [allBranches, setAllBranches] = useState(false);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const openBranchDashboard = (branchId: string) => {
    const next = branchId === selectedBranchId ? 'all' : branchId;
    onBranchSelect(next);
    if (next !== 'all') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BRANCH_PERFORMANCE.filter(
      (b) =>
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.location.toLowerCase().includes(q) ||
        b.residentPastor.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const sortedRows = useMemo(() => {
    return [...filteredBranches].sort(
      (a: BranchPerformanceRow, b: BranchPerformanceRow) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        const cmp =
          typeof av === 'string' && typeof bv === 'string'
            ? av.localeCompare(bv)
            : Number(av) - Number(bv);
        return sortDir === 'asc' ? cmp : -cmp;
      },
    );
  }, [filteredBranches, sortDir, sortKey]);

  const rankingData = useMemo(() => {
    const getVal = (b: BranchPerformanceRow) => {
      switch (rankMetric) {
        case 'attendance':
          return b.avgSunday;
        case 'growth':
          return getBranchGrowthPct(b);
        case 'giving':
          return b.monthlyIncomeGhs;
        case 'followUp':
          return b.followUpCompletion;
      }
    };
    const formatVal = (b: BranchPerformanceRow) => {
      switch (rankMetric) {
        case 'attendance':
          return b.avgSunday.toLocaleString();
        case 'growth':
          return `+${getBranchGrowthPct(b)}%`;
        case 'giving':
          return formatCompactGhs(b.monthlyIncomeGhs);
        case 'followUp':
          return `${b.followUpCompletion}%`;
      }
    };
    const ordered = [...BRANCH_PERFORMANCE].sort((a, b) => getVal(b) - getVal(a));
    return {
      top3: ordered.slice(0, 3).map((b) => ({ br: b, display: formatVal(b) })),
      bottom3: ordered
        .slice(-3)
        .reverse()
        .map((b) => ({ br: b, display: formatVal(b) })),
    };
  }, [rankMetric]);

  const sortHeader = (label: string, key: SortKey, align: 'left' | 'right' = 'right') => (
    <th className={`py-3 ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <button
        type="button"
        onClick={() => handleSort(key)}
        className={`inline-flex items-center gap-1 text-[12px] font-semibold transition-colors hover:text-[#1B2A4E] ${
          sortKey === key ? 'text-[#1B2A4E]' : 'text-[#5C636B]'
        }`}
      >
        {label}
        <ArrowUpDown className="h-3 w-3" />
      </button>
    </th>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton className="h-[220px]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <CardSkeleton className="h-[420px] lg:col-span-8" />
          <CardSkeleton className="h-[420px] lg:col-span-4" />
        </div>
        <CardSkeleton className="h-[420px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Row 1: branch cards with 8-week sparkline. Phones show the first three, then "Show all". */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 wide:grid-cols-4">
        {filteredBranches.map((br, idx) => {
          const isMain = br.id === 'ahodwo';
          const isSelected = selectedBranchId === br.id;
          const sparkData = getEightWeekSparkline(br, idx);
          const strokeColor =
            br.reportStatus === 'Overdue'
              ? '#E5534B'
              : br.reportStatus === 'Pending'
                ? '#F0A23B'
                : isMain
                  ? '#A6CE39'
                  : '#2B4373';
          const gradId = `br-spark-${br.id}`;

          return (
            <button
              key={br.id}
              type="button"
              onClick={() => openBranchDashboard(br.id)}
              className={`gf-dash-card gf-dash-card-hover flex-col justify-between gap-4 p-5 text-left transition-all ${
                isSelected ? 'ring-2 ring-[#1B2A4E]' : ''
              } ${idx >= PHONE_BRANCHES && !allBranches ? 'hidden sm:flex' : 'flex'}`}
            >
              {/* Top: Branch name, Main badge, Report status */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[15px] font-bold text-[#1B2A4E]">
                      {br.name}
                    </span>
                    {isMain && (
                      <span className="rounded-full bg-[#A6CE39] px-2 py-0.5 text-[10px] font-extrabold text-[#1B2A4E]">
                        Main
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#8A919A]">
                    {br.location}
                  </p>
                </div>

                <StatusPill
                  label={reportStatusLabel(br.reportStatus)}
                  variant={reportStatusVariant(br.reportStatus)}
                />
              </div>

              {/* Pastor row */}
              <div className="flex items-center gap-2.5 border-y border-[#D6DCE8] py-2.5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${AVATAR_TONES[idx % AVATAR_TONES.length]}`}
                >
                  {getInitials(br.residentPastor)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-[#1B2A4E]">
                    {br.residentPastor}
                  </p>
                  <p className="text-[10.5px] font-medium text-[#8A919A]">
                    Branch pastor
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8A919A]" />
              </div>

              {/* 3 compact stat tiles */}
              <div className="grid grid-cols-3 gap-2">
                <div className="gf-dash-tile px-2.5 py-2">
                  <p className="text-[10px] font-medium text-[#8A919A]">Members</p>
                  <p className="mt-0.5 text-[13.5px] font-bold tabular-nums text-[#1B2A4E]">
                    {br.members}
                  </p>
                </div>
                <div className="gf-dash-tile px-2.5 py-2">
                  <p className="text-[10px] font-medium text-[#8A919A]">Avg attend</p>
                  <p className="mt-0.5 text-[13.5px] font-bold tabular-nums text-[#1B2A4E]">
                    {br.avgSunday}
                  </p>
                </div>
                <div className="gf-dash-tile px-2.5 py-2">
                  <p className="text-[10px] font-medium text-[#8A919A]">Giving</p>
                  <p className="mt-0.5 truncate text-[13px] font-bold tabular-nums text-[#1B2A4E]">
                    {Math.round(br.monthlyIncomeGhs / 1000)}k
                  </p>
                </div>
              </div>

              {/* 8-week sparkline */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[10.5px] font-semibold">
                  <span className="text-[#8A919A]">8-week attendance</span>
                  <span className="inline-flex items-center gap-0.5 text-[#1F6B4A]">
                    {br.reportStatus === 'Overdue' ? (
                      <TrendingDown className="h-3 w-3 text-[#B42318]" />
                    ) : (
                      <TrendingUp className="h-3 w-3 text-[#3BA776]" />
                    )}
                    <span
                      className={
                        br.reportStatus === 'Overdue' ? 'text-[#B42318]' : ''
                      }
                    >
                      {br.reportStatus === 'Overdue'
                        ? '-4%'
                        : `+${getBranchGrowthPct(br)}%`}
                    </span>
                  </span>
                </div>
                <div className="h-[36px] w-full" aria-hidden="true">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={sparkData}
                      margin={{ top: 2, right: 2, left: 2, bottom: 2 }}
                    >
                      <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={strokeColor} stopOpacity={0.22} />
                          <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <Area
                        type="monotone"
                        dataKey="v"
                        stroke={strokeColor}
                        strokeWidth={2}
                        fill={`url(#${gradId})`}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </button>
          );
        })}
      </div>
      {filteredBranches.length > PHONE_BRANCHES && (
        <button
          type="button"
          onClick={() => setAllBranches((v) => !v)}
          aria-expanded={allBranches}
          className="-mt-3 w-full rounded-full border border-[#DDE0E6] bg-white py-2.5 text-[13px] font-bold text-[#1B2A4E] sm:hidden"
        >
          {allBranches ? 'Show fewer' : `Show all ${filteredBranches.length} branches`}
        </button>
      )}

      {/* Row 2: Branch comparison sortable table (8/12) + Ranking card (4/12) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="gf-dash-card p-6 lg:col-span-8">
          <CardHeader
            title="Branch comparison"
            action={
              selectedBranchId !== 'all' ? (
                <button
                  type="button"
                  onClick={() => onBranchSelect('all')}
                  className="rounded-full border border-[#A6CE39]/40 bg-[#F1F8E0] px-3 py-1 text-[11.5px] font-bold text-[#1B2A4E] hover:bg-[#A6CE39]/35"
                >
                  Show all 9
                </button>
              ) : (
                <span className="text-[12px] font-medium text-[#8A919A]">
                  Click row to scope
                </span>
              )
            }
          />

          {/* Desktop sortable table */}
          <div className="hidden overflow-x-auto rounded-[12px] border border-[#C9D2E0] md:block gf-scroll">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#D6DCE8] bg-[#F7F8FB]">
                  <th className="w-11 py-3 pl-4 text-[12px] font-semibold text-[#5C636B]">
                    #
                  </th>
                  {sortHeader('Branch', 'name', 'left')}
                  {sortHeader('Members', 'members')}
                  {sortHeader('Attendance', 'avgSunday')}
                  {sortHeader('Visitors', 'firstTimeVisitors')}
                  {sortHeader('Giving', 'monthlyIncomeGhs')}
                  {sortHeader('Follow up %', 'followUpCompletion')}
                  <th className="py-3 pr-4 text-right text-[12px] font-semibold text-[#5C636B]">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((br, idx) => {
                  const active = br.id === selectedBranchId;
                  return (
                    <tr
                      key={br.id}
                      onClick={() => openBranchDashboard(br.id)}
                      className={`h-14 cursor-pointer border-b border-[#D6DCE8] last:border-b-0 transition-colors ${
                        active ? 'bg-[#F1F8E0]/60' : 'hover:bg-[#F7F8FB]'
                      }`}
                    >
                      <td className="pl-4 text-[13px] font-bold tabular-nums text-[#8A919A]">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td>
                        <p className="text-[13.5px] font-semibold text-[#1B2A4E]">
                          {br.name}
                        </p>
                        <p className="text-[11px] font-medium text-[#8A919A]">
                          {br.location}
                        </p>
                      </td>
                      <td className="text-right text-[13.5px] font-semibold tabular-nums text-[#363F48]">
                        {br.members.toLocaleString()}
                      </td>
                      <td className="text-right text-[13.5px] tabular-nums text-[#363F48]">
                        {br.avgSunday.toLocaleString()}
                      </td>
                      <td className="text-right text-[13.5px] tabular-nums text-[#363F48]">
                        {br.firstTimeVisitors}
                      </td>
                      <td className="text-right text-[13.5px] font-bold tabular-nums text-[#1B2A4E]">
                        {formatGhs(br.monthlyIncomeGhs)}
                      </td>
                      <td className="text-right text-[13.5px] font-bold tabular-nums text-[#2B4373]">
                        {br.followUpCompletion}%
                      </td>
                      <td className="pr-4 text-right">
                        <StatusPill
                          label={reportStatusLabel(br.reportStatus)}
                          variant={reportStatusVariant(br.reportStatus)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {sortedRows.map((br, idx) => (
              <button
                key={br.id}
                type="button"
                onClick={() => openBranchDashboard(br.id)}
                className={`flex flex-col gap-3 rounded-[12px] border p-4 text-left ${
                  br.id === selectedBranchId
                    ? 'border-[#A6CE39] bg-[#F1F8E0]'
                    : 'border-[#C9D2E0] bg-[#F7F8FB]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[#1B2A4E]">
                      {String(idx + 1).padStart(2, '0')} · {br.name}
                    </p>
                    <p className="text-[11px] font-medium text-[#8A919A]">
                      {br.location}
                    </p>
                  </div>
                  <StatusPill
                    label={reportStatusLabel(br.reportStatus)}
                    variant={reportStatusVariant(br.reportStatus)}
                  />
                </div>
                <div className="grid grid-cols-4 gap-2 border-t border-[#D6DCE8] pt-2.5 text-[12px]">
                  <div>
                    <p className="text-[10px] text-[#8A919A]">Members</p>
                    <p className="font-bold tabular-nums text-[#1B2A4E]">
                      {br.members}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#8A919A]">Attend</p>
                    <p className="font-bold tabular-nums text-[#1B2A4E]">
                      {br.avgSunday}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#8A919A]">Follow up</p>
                    <p className="font-bold tabular-nums text-[#1B2A4E]">
                      {br.followUpCompletion}%
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-[#8A919A]">Giving</p>
                    <p className="font-bold tabular-nums text-[#1B2A4E]">
                      {Math.round(br.monthlyIncomeGhs / 1000)}k
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Ranking card: Top 3 & Bottom 3 */}
        <section className="gf-dash-card flex flex-col p-6 lg:col-span-4">
          <CardHeader title="Ranking" />

          <div
            role="tablist"
            aria-label="Ranking metric"
            className="mb-4 grid grid-cols-2 gap-1 rounded-[12px] border border-[#C9D2E0] bg-[#F7F8FB] p-1 sm:grid-cols-4 lg:grid-cols-2"
          >
            {RANKING_OPTIONS.map((opt) => {
              const active = rankMetric === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRankMetric(opt.id)}
                  className={`rounded-[8px] px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
                    active
                      ? 'bg-[#1B2A4E] text-white'
                      : 'text-[#5C636B] hover:text-[#1B2A4E]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 space-y-4">
            {/* Top 3 */}
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#1F6B4A]">
                Top 3
              </p>
              <ul className="divide-y divide-[#D6DCE8] rounded-[12px] border border-[#C9D2E0] bg-[#F7F8FB]">
                {rankingData.top3.map(({ br, display }, idx) => (
                  <li key={`top-${br.id}`}>
                    <button
                      type="button"
                      onClick={() => openBranchDashboard(br.id)}
                      className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-2 text-left transition-colors hover:bg-[#EFF2F8]"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11.5px] font-extrabold tabular-nums ${
                          idx === 0
                            ? 'bg-[#A6CE39] text-[#1B2A4E]'
                            : 'bg-[#1B2A4E] text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-[#1B2A4E]">
                          {br.name}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[#8A919A]">
                          {br.location}
                        </p>
                      </div>
                      <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-[#1F6B4A]">
                        {display}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Bottom 3 */}
            <div className="border-t border-[#D6DCE8] pt-4">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#B42318]">
                Bottom 3
              </p>
              <ul className="divide-y divide-[#D6DCE8] rounded-[12px] border border-[#C9D2E0] bg-[#F7F8FB]">
                {rankingData.bottom3.map(({ br, display }, idx) => (
                  <li key={`bot-${br.id}`}>
                    <button
                      type="button"
                      onClick={() => openBranchDashboard(br.id)}
                      className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-2 text-left transition-colors hover:bg-[#EFF2F8]"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E5534B]/14 text-[11.5px] font-extrabold tabular-nums text-[#B42318]">
                        {BRANCH_PERFORMANCE.length - idx}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-[#1B2A4E]">
                          {br.name}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[#8A919A]">
                          {br.location}
                        </p>
                      </div>
                      <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-[#B42318]">
                        {display}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* Row 3: Branch map with pins around Kumasi, toggle Map | List */}
      <section className="gf-dash-card p-6">
        <CardHeader
          title="Branch map"
          action={
            <div className="inline-flex rounded-full border border-[#C9D2E0] bg-[#F7F8FB] p-0.5">
              <button
                type="button"
                onClick={() => setMapView('map')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] font-bold transition-colors ${
                  mapView === 'map'
                    ? 'bg-[#1B2A4E] text-white'
                    : 'text-[#5C636B] hover:text-[#1B2A4E]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map
              </button>
              <button
                type="button"
                onClick={() => setMapView('list')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] font-bold transition-colors ${
                  mapView === 'list'
                    ? 'bg-[#1B2A4E] text-white'
                    : 'text-[#5C636B] hover:text-[#1B2A4E]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>
          }
        />

        {mapView === 'map' ? (
          <BranchMiniMap
            selectedBranchId={selectedBranchId}
            onBranchSelect={openBranchDashboard}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BRANCH_REGISTRY.map((br) => {
              const active = selectedBranchId === br.id;
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => openBranchDashboard(br.id)}
                  className={`flex items-start justify-between gap-3 rounded-[12px] border p-4 text-left transition-colors ${
                    active
                      ? 'border-[#1B2A4E] bg-[#F1F8E0]/60'
                      : 'border-[#C9D2E0] bg-[#F7F8FB] hover:border-[#93A3BC] hover:bg-[#EFF2F8]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[14px] font-bold text-[#1B2A4E]">
                        {br.name}
                      </span>
                      {br.type === 'Main' && (
                        <span className="rounded-full bg-[#A6CE39] px-2 py-0.5 text-[10px] font-extrabold text-[#1B2A4E]">
                          Main
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1 truncate text-[12px] font-medium text-[#5C636B]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2B4373]" />
                      {br.address}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#8A919A]">
                      {br.ghanaPost} · {br.zone}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#C9D2E0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E]">
                    {br.members}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
