import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { KUMASI_CENTRE } from '../../data/groupsData';

export interface MapPin {
  id: string;
  coords: [number, number];
  /** Short text inside the badge, e.g. member count. */
  badge: string;
  label: string;
  tone?: 'cell' | 'paused' | 'navy';
}

interface GroupsMapProps {
  pins: MapPin[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** When set, clicking the map drops or moves a pin. */
  onMapClick?: (coords: [number, number]) => void;
  className?: string;
  /** Re-fit the view to all pins whenever this key changes. */
  fitKey?: string;
}

const TONE_CLASS = { cell: 'gf-pin-cell', paused: 'gf-pin-plant', navy: 'gf-pin-active' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function pinIcon(pin: MapPin, selected: boolean) {
  return L.divIcon({
    className: 'gf-leaflet-div-icon',
    html: `<div class="gf-pin-wrap ${selected ? 'gf-pin-selected' : ''}" style="${selected ? 'transform: scale(1.16);' : ''}">
      <span class="gf-pin-badge ${TONE_CLASS[pin.tone ?? 'cell']}">${esc(pin.badge)}</span>
      <span class="gf-pin-chip">${esc(pin.label)}</span>
    </div>`,
    iconSize: [120, 52],
    iconAnchor: [60, 20],
  });
}

/** Leaflet map of Kumasi used by the Homecells view and the group wizard. */
export function GroupsMap({ pins, selectedId, onSelect, onMapClick, className = 'h-[480px]', fitKey }: GroupsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: KUMASI_CENTRE,
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false,
      zoomAnimation: false,
      markerZoomAnimation: false,
    });
    // CARTO basemaps now need an API key, so use the standard OpenStreetMap tiles.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => clickRef.current?.([+e.latlng.lat.toFixed(5), +e.latlng.lng.toFixed(5)]));
    mapRef.current = map;
    const timer = window.setTimeout(() => mapRef.current === map && map.invalidateSize({ animate: false }), 80);
    return () => {
      window.clearTimeout(timer);
      map.off();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const pin of pins) {
      const selected = pin.id === selectedId;
      const marker = L.marker(pin.coords, { icon: pinIcon(pin, selected), zIndexOffset: selected ? 1000 : 0, keyboard: true, title: pin.label });
      marker.on('click', () => onSelect?.(pin.id));
      layer.addLayer(marker);
    }
  }, [pins, selectedId, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || pins.length === 0) return;
    if (pins.length === 1) map.setView(pins[0].coords, Math.max(map.getZoom(), 14), { animate: false });
    else map.fitBounds(L.latLngBounds(pins.map((p) => p.coords)), { padding: [60, 60], maxZoom: 14, animate: false });
    // Only re-fit when the caller says the set changed, not on every selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  useEffect(() => {
    const map = mapRef.current;
    const pin = pins.find((p) => p.id === selectedId);
    if (map && pin && !onMapClick) map.panTo(pin.coords, { animate: true, duration: 0.4 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  return <div ref={containerRef} className={`gf-branch-map w-full bg-[#E8ECF5] ${onMapClick ? 'cursor-crosshair' : ''} ${className}`} />;
}
