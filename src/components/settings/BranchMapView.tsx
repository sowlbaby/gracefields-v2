import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowUpRight,
  Clock,
  GitBranch,
  Layers,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Users,
} from 'lucide-react';
import { BranchStatus, RichBranchRecord } from '../../data/branchSettingsData';
import { StatusPill } from '../ui';

type MapStyleId = 'clean' | 'street' | 'aerial';

interface TilePreset {
  id: MapStyleId;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
}

const TILE_PRESETS: Record<MapStyleId, TilePreset> = {
  clean: {
    id: 'clean',
    label: 'Clean',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
  street: {
    id: 'street',
    label: 'Street',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
  aerial: {
    id: 'aerial',
    label: 'Aerial',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
};

function parseCoords(mapPin: string): [number, number] | null {
  const parts = mapPin.split(',').map((s) => Number.parseFloat(s.trim()));
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  return [parts[0], parts[1]];
}

function statusVariant(status: BranchStatus) {
  if (status === 'Active') return 'active' as const;
  if (status === 'Church plant') return 'warning' as const;
  return 'neutral' as const;
}

function createBranchIcon(
  branch: RichBranchRecord,
  isSelected: boolean
): L.DivIcon {
  const codeShort = branch.code.slice(-2);
  const labelText = branch.isMain ? 'Ahodwo HQ' : branch.name;

  if (branch.isMain) {
    const scale = isSelected ? 'transform: scale(1.12);' : '';
    const html = `
      <div class="gf-pin-wrap ${isSelected ? 'gf-pin-selected' : ''}" style="${scale}">
        <span class="gf-pin-pulse"></span>
        <span class="gf-pin-hq">
          <span class="gf-pin-hq-dot"></span>
          <span>HQ</span>
        </span>
        <span class="gf-pin-chip gf-pin-chip-hq">${labelText}</span>
      </div>
    `;
    return L.divIcon({
      className: 'gf-leaflet-div-icon',
      html,
      iconSize: [110, 56],
      iconAnchor: [55, 22],
    });
  }

  const toneClass =
    branch.status === 'Church plant'
      ? 'gf-pin-plant'
      : branch.status === 'Inactive'
        ? 'gf-pin-inactive'
        : 'gf-pin-active';

  const scale = isSelected ? 'transform: scale(1.16);' : '';
  const html = `
    <div class="gf-pin-wrap ${isSelected ? 'gf-pin-selected' : ''}" style="${scale}">
      <span class="gf-pin-badge ${toneClass}">${codeShort}</span>
      <span class="gf-pin-chip">${labelText}</span>
    </div>
  `;

  return L.divIcon({
    className: 'gf-leaflet-div-icon',
    html,
    iconSize: [96, 52],
    iconAnchor: [48, 20],
  });
}

interface BranchMapViewProps {
  branches: RichBranchRecord[];
  allBranches: RichBranchRecord[];
  onSelectBranch: (id: string) => void;
}

export function BranchMapView({
  branches,
  allBranches,
  onSelectBranch,
}: BranchMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const linesLayerRef = useRef<L.LayerGroup | null>(null);

  const [mapStyle, setMapStyle] = useState<MapStyleId>('clean');
  const [showLines, setShowLines] = useState(true);
  const [activeId, setActiveId] = useState<string>(
    branches[0]?.id ?? 'ahodwo'
  );

  // Mapped coordinate lookup across all branches for parent lines
  const coordLookup = useMemo(() => {
    const map = new Map<string, [number, number]>();
    for (const b of allBranches) {
      const c = parseCoords(b.mapPin);
      if (c) map.set(b.name, c);
    }
    return map;
  }, [allBranches]);

  const plottedBranches = useMemo(
    () =>
      branches
        .map((branch) => ({ branch, coords: parseCoords(branch.mapPin) }))
        .filter(
          (item): item is { branch: RichBranchRecord; coords: [number, number] } =>
            item.coords !== null
        ),
    [branches]
  );

  // Keep selected branch valid when search/status filters change
  useEffect(() => {
    if (!plottedBranches.length) return;
    if (!plottedBranches.some((p) => p.branch.id === activeId)) {
      setActiveId(plottedBranches[0].branch.id);
    }
  }, [plottedBranches, activeId]);

  const activeBranch = useMemo(
    () =>
      plottedBranches.find((p) => p.branch.id === activeId)?.branch ??
      plottedBranches[0]?.branch ??
      null,
    [plottedBranches, activeId]
  );

  const stats = useMemo(() => {
    const activeCount = plottedBranches.filter(
      (p) => p.branch.status === 'Active'
    ).length;
    const plantCount = plottedBranches.filter(
      (p) => p.branch.status === 'Church plant'
    ).length;
    const totalMembers = plottedBranches.reduce(
      (sum, p) => sum + p.branch.membersCount,
      0
    );
    return {
      total: plottedBranches.length,
      activeCount,
      plantCount,
      totalMembers,
    };
  }, [plottedBranches]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [6.6666, -1.6163],
      zoom: 11,
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
      zoomAnimation: false,
      markerZoomAnimation: false,
    });

    const preset = TILE_PRESETS.clean;
    tileLayerRef.current = L.tileLayer(preset.url, {
      attribution: preset.attribution,
      maxZoom: preset.maxZoom,
    }).addTo(map);

    linesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Slight delay so container dimensions settle cleanly inside tabs
    const timer = window.setTimeout(() => {
      if (mapRef.current === map) {
        map.invalidateSize({ animate: false });
      }
    }, 80);

    return () => {
      window.clearTimeout(timer);
      map.stop();
      map.off();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      linesLayerRef.current = null;
    };
  }, []);

  // Switch tile preset
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const preset = TILE_PRESETS[mapStyle];
    tileLayerRef.current = L.tileLayer(preset.url, {
      attribution: preset.attribution,
      maxZoom: preset.maxZoom,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [mapStyle]);

  // Fit bounds when filtered branch set changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || plottedBranches.length === 0) return;
    const bounds = L.latLngBounds(plottedBranches.map((p) => p.coords));
    map.fitBounds(bounds, { padding: [70, 70], maxZoom: 13, animate: false });
  }, [plottedBranches]);

  // Render network lines + branch markers
  useEffect(() => {
    const linesGroup = linesLayerRef.current;
    const markersGroup = markersLayerRef.current;
    const map = mapRef.current;
    if (!linesGroup || !markersGroup || !map) return;

    linesGroup.clearLayers();
    markersGroup.clearLayers();

    if (showLines) {
      for (const { branch, coords } of plottedBranches) {
        if (branch.isMain) continue;
        const parentCoords =
          coordLookup.get(branch.parentBranch) ??
          coordLookup.get('Ahodwo (Main)');
        if (!parentCoords) continue;

        const isHighlighted = branch.id === activeId;
        const line = L.polyline([parentCoords, coords], {
          color: isHighlighted
            ? '#A6CE39'
            : mapStyle === 'aerial'
              ? '#FFFFFF'
              : '#2B4373',
          weight: isHighlighted ? 3 : 1.8,
          opacity: isHighlighted ? 0.95 : mapStyle === 'aerial' ? 0.45 : 0.25,
          dashArray: isHighlighted ? undefined : '5 7',
          lineCap: 'round',
        });
        linesGroup.addLayer(line);
      }
    }

    for (const { branch, coords } of plottedBranches) {
      const isSelected = branch.id === activeId;
      const marker = L.marker(coords, {
        icon: createBranchIcon(branch, isSelected),
        zIndexOffset: isSelected ? 1000 : branch.isMain ? 500 : 100,
      });

      marker.on('click', () => {
        setActiveId(branch.id);
        map.flyTo(coords, Math.max(map.getZoom(), 12.5), {
          duration: 0.65,
        });
      });

      markersGroup.addLayer(marker);
    }
  }, [plottedBranches, activeId, showLines, coordLookup, mapStyle]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map || plottedBranches.length === 0) return;
    const bounds = L.latLngBounds(plottedBranches.map((p) => p.coords));
    map.fitBounds(bounds, { padding: [70, 70], maxZoom: 13 });
  };

  const handleJumpTo = (branch: RichBranchRecord) => {
    const coords = parseCoords(branch.mapPin);
    setActiveId(branch.id);
    if (mapRef.current && coords) {
      mapRef.current.flyTo(coords, Math.max(mapRef.current.getZoom(), 12.5), {
        duration: 0.65,
      });
    }
  };

  const nextService = activeBranch?.services?.[0];

  return (
    <div className="space-y-4">
      <div className="gf-card isolate relative overflow-hidden rounded-[24px] p-0">
        {/* Map container */}
        <div
          ref={containerRef}
          className="gf-branch-map h-[540px] w-full bg-[#E8ECF5] sm:h-[580px]"
          aria-label="Gracefields Chapel planted branches map"
        />

        {/* Soft subtle top gradient wash for floating pill legibility */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[400] h-24 bg-gradient-to-b from-[#1B2A4E]/12 to-transparent" />

        {/* === Top Left: Floating Stats Strip === */}
        <div className="pointer-events-none absolute left-4 top-4 z-[450] flex flex-wrap items-center gap-2">
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-[12px] font-bold text-[#1B2A4E] shadow-[0_8px_24px_rgba(27,42,78,0.12)] backdrop-blur-md">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B2A4E] text-[#A6CE39]">
              <GitBranch className="h-3.5 w-3.5" />
            </span>
            <span className="tabular-nums">{stats.total}</span>
            <span className="font-semibold text-[#8A919A]">planted</span>
          </div>

          <div className="pointer-events-auto hidden items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-[12px] font-bold text-[#1B2A4E] shadow-[0_8px_24px_rgba(27,42,78,0.12)] backdrop-blur-md sm:inline-flex">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3BA776]" />
            <span className="tabular-nums">{stats.activeCount}</span>
            <span className="font-semibold text-[#8A919A]">active</span>
            <span className="mx-1 h-3 w-px bg-[#E3E8F2]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#F0A23B]" />
            <span className="tabular-nums">{stats.plantCount}</span>
            <span className="font-semibold text-[#8A919A]">plants</span>
          </div>

          <div className="pointer-events-auto hidden items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2 text-[12px] font-bold text-[#1B2A4E] shadow-[0_8px_24px_rgba(27,42,78,0.12)] backdrop-blur-md md:inline-flex">
            <Users className="h-3.5 w-3.5 text-[#2B4373]" />
            <span className="tabular-nums">
              {stats.totalMembers.toLocaleString('en-GH')}
            </span>
            <span className="font-semibold text-[#8A919A]">members</span>
          </div>
        </div>

        {/* === Top Right: Map Style & Controls === */}
        <div className="absolute right-4 top-4 z-[450] flex flex-wrap items-center justify-end gap-2">
          <div className="inline-flex rounded-full bg-white/95 p-1 shadow-[0_8px_24px_rgba(27,42,78,0.12)] backdrop-blur-md">
            {(Object.values(TILE_PRESETS) as TilePreset[]).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setMapStyle(preset.id)}
                className={`min-h-[30px] rounded-full px-3 text-[11.5px] font-bold transition-colors ${
                  mapStyle === preset.id
                    ? 'bg-[#1B2A4E] text-white'
                    : 'text-[#5C636B] hover:text-[#1B2A4E]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowLines((v) => !v)}
            title="Toggle HQ connection lines"
            className={`inline-flex h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[11.5px] font-bold shadow-[0_8px_24px_rgba(27,42,78,0.12)] backdrop-blur-md transition-colors ${
              showLines
                ? 'bg-[#A6CE39] text-[#1B2A4E]'
                : 'bg-white/95 text-[#5C636B] hover:text-[#1B2A4E]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Network</span>
          </button>

          <button
            type="button"
            onClick={handleFitAll}
            title="Fit all branches"
            aria-label="Fit all branches"
            className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/95 text-[#1B2A4E] shadow-[0_8px_24px_rgba(27,42,78,0.12)] backdrop-blur-md transition-colors hover:bg-[#1B2A4E] hover:text-white"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>

        {/* === Custom Floating Zoom Controls (Left Middle) === */}
        <div className="absolute left-4 top-20 z-[450] flex flex-col overflow-hidden rounded-full bg-white/95 p-1 shadow-[0_8px_24px_rgba(27,42,78,0.12)] backdrop-blur-md">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => mapRef.current?.zoomIn()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#1B2A4E] hover:bg-[#F2F4F8]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <span className="mx-auto my-0.5 h-px w-4 bg-[#E6EAF2]" />
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => mapRef.current?.zoomOut()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#1B2A4E] hover:bg-[#F2F4F8]"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        {/* === Bottom Left: Floating Selected Branch Card === */}
        {activeBranch && (
          <div className="absolute bottom-4 left-4 right-4 z-[450] sm:right-auto sm:w-[330px]">
            <article className="rounded-[20px] bg-white/95 p-4 shadow-[0_14px_38px_rgba(27,42,78,0.18)] backdrop-blur-md">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-[12px] font-extrabold ${
                      activeBranch.isMain
                        ? 'bg-[#1B2A4E] text-[#A6CE39]'
                        : activeBranch.status === 'Church plant'
                          ? 'bg-[#F0A23B]/20 text-[#9A5B06]'
                          : 'bg-[#E8ECF5] text-[#1B2A4E]'
                    }`}
                  >
                    {activeBranch.isMain ? 'HQ' : activeBranch.code.slice(-2)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="truncate text-[15px] font-bold text-[#1B2A4E]">
                        {activeBranch.name}
                      </h4>
                      {activeBranch.isMain && (
                        <span className="rounded-full bg-[#A6CE39] px-2 py-0.5 text-[9.5px] font-bold text-[#1B2A4E]">
                          Main
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] font-medium text-[#8A919A]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {activeBranch.city} · {activeBranch.digitalAddress}
                    </p>
                  </div>
                </div>
                <StatusPill
                  label={activeBranch.status}
                  variant={statusVariant(activeBranch.status)}
                />
              </div>

              {/* Micro stats */}
              <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-[14px] bg-[#F2F4F8] p-2.5 text-center">
                <div>
                  <p className="text-[14px] font-extrabold tabular-nums text-[#1B2A4E]">
                    {activeBranch.membersCount}
                  </p>
                  <p className="text-[10.5px] font-semibold text-[#8A919A]">
                    Members
                  </p>
                </div>
                <div className="border-x border-[#E3E8F2]">
                  <p className="text-[14px] font-extrabold tabular-nums text-[#1B2A4E]">
                    {activeBranch.avgSundayAttendance}
                  </p>
                  <p className="text-[10.5px] font-semibold text-[#8A919A]">
                    Avg Sun
                  </p>
                </div>
                <div>
                  <p className="text-[14px] font-extrabold tabular-nums text-[#3BA776]">
                    {activeBranch.activeRate}%
                  </p>
                  <p className="text-[10.5px] font-semibold text-[#8A919A]">
                    Active
                  </p>
                </div>
              </div>

              {/* Pastor + service + action */}
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[10.5px] font-bold text-[#A6CE39]">
                    {activeBranch.pastorInitials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-bold text-[#1B2A4E]">
                      {activeBranch.pastor}
                    </p>
                    <p className="flex items-center gap-1 text-[10.5px] font-medium text-[#8A919A]">
                      <Clock className="h-2.5 w-2.5" />
                      {nextService
                        ? `${nextService.day.slice(0, 3)} ${nextService.time}`
                        : activeBranch.zone}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectBranch(activeBranch.id)}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-[#A6CE39] px-3.5 text-[12px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
                >
                  Open
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          </div>
        )}

        {/* === Legend Pill (Bottom Right Desktop) === */}
        <div className="pointer-events-none absolute bottom-9 right-4 z-[440] hidden items-center gap-3 rounded-full bg-white/90 px-3.5 py-1.5 text-[11px] font-semibold text-[#363F48] shadow-[0_6px_18px_rgba(27,42,78,0.1)] backdrop-blur-md lg:inline-flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1B2A4E] ring-2 ring-[#A6CE39]" />
            Main HQ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1B2A4E]" />
            Branch
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F0A23B]" />
            Plant
          </span>
        </div>
      </div>

      {/* === Horizontal Quick-Jump Branch Rail === */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 gf-scroll">
        <span className="inline-flex shrink-0 items-center gap-1.5 px-2 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#8A919A]">
          <Navigation className="h-3.5 w-3.5 text-[#2B4373]" />
          Jump
        </span>
        {plottedBranches.map(({ branch }) => {
          const isCurrent = branch.id === activeBranch?.id;
          return (
            <button
              key={branch.id}
              type="button"
              onClick={() => handleJumpTo(branch)}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-full px-3.5 text-[12px] font-bold transition-all ${
                isCurrent
                  ? 'bg-[#1B2A4E] text-white shadow-[0_6px_16px_rgba(27,42,78,0.18)]'
                  : 'bg-white text-[#363F48] gf-soft-shadow hover:bg-[#E8ECF5] hover:text-[#1B2A4E]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  branch.isMain
                    ? 'bg-[#A6CE39]'
                    : branch.status === 'Church plant'
                      ? 'bg-[#F0A23B]'
                      : branch.status === 'Inactive'
                        ? 'bg-[#8A919A]'
                        : isCurrent
                          ? 'bg-[#A6CE39]'
                          : 'bg-[#2B4373]'
                }`}
              />
              {branch.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
