import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  Check,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
} from 'lucide-react';
import {
  getContrastTextColor,
  getRouteColor,
  MAP_STYLES,
  type MapStyleId,
} from '../../../design-system/tokens';
import {
  buildShapeMetrics,
  interpolateAlongShape,
  sliceShapeTrail,
  type ShapeMetrics,
} from '../../../lib/gtfsInterpolation';
import { formatSecondsToHMS } from '../../../lib/timeFormat';
import { useTransitStore } from '../../../store/useTransitStore';
import type {
  RoutePatternDetailDto,
  ScheduledAnimatedVehicleDto,
} from '../../../types/api';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

interface LineMapPanelProps {
  pattern: RoutePatternDetailDto;
  lineColorHex: string;
  vehicles: ScheduledAnimatedVehicleDto[];
  clockSec: number;
  playing: boolean;
  speedMultiplier: 1 | 5 | 15;
  selectedStopId: string | null;
  selectedStopSeq?: number | null;
  selectedVehicleKey: string | null;
  onSelectStop: (stopId: string, stopSeq?: number) => void;
  onSelectVehicle: (vehicleKey: string) => void;
  onTogglePlay: () => void;
  onSetClockSec: (sec: number) => void;
  onSetSpeedMultiplier: (s: 1 | 5 | 15) => void;
}

interface VehicleAnimState {
  vehicleKey: string;
  fromRatio: number;
  toRatio: number;
  startTs: number;
  durationMs: number;
}

const STYLE_SWATCH: Record<MapStyleId, string> = {
  urban: 'linear-gradient(135deg, #ECE9E1 0%, #D9E6D8 55%, #B9D4E6 100%)',
  light: 'linear-gradient(135deg, #F6F7F5 0%, #E7EAE7 100%)',
  satellite: 'linear-gradient(135deg, #273D2F 0%, #1F3443 55%, #3A4B3C 100%)',
  dark: 'linear-gradient(135deg, #20252A 0%, #13171B 100%)',
  schematic: 'linear-gradient(135deg, #F4F5F2 0%, #FFF6CD 100%)',
};

const CLOCK_PRESETS = [
  { label: '07:30', sec: 7 * 3600 + 30 * 60 },
  { label: '08:30', sec: 8 * 3600 + 30 * 60 },
  { label: '12:30', sec: 12 * 3600 + 30 * 60 },
  { label: '17:30', sec: 17 * 3600 + 30 * 60 },
  { label: '20:30', sec: 20 * 3600 + 30 * 60 },
];

export const LineMapPanel: React.FC<LineMapPanelProps> = ({
  pattern,
  lineColorHex,
  vehicles,
  clockSec,
  playing,
  speedMultiplier,
  selectedStopId,
  selectedStopSeq,
  selectedVehicleKey,
  onSelectStop,
  onSelectVehicle,
  onTogglePlay,
  onSetClockSec,
  onSetSpeedMultiplier,
}) => {
  const storeMapStyleId = useTransitStore((s) => s.mapStyleId);
  const setStoreMapStyleId = useTransitStore((s) => s.setMapStyleId);
  const activeStyleMeta = MAP_STYLES.find((s) => s.id === storeMapStyleId) ?? MAP_STYLES[0];
  const isSchematic = storeMapStyleId === 'schematic';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const animMapRef = useRef<Map<string, VehicleAnimState>>(new Map());
  const onSelectStopRef = useRef(onSelectStop);
  const onSelectVehicleRef = useRef(onSelectVehicle);
  onSelectStopRef.current = onSelectStop;
  onSelectVehicleRef.current = onSelectVehicle;

  const [mapReady, setMapReady] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);

  const routeColor = getRouteColor(pattern.routeId, lineColorHex);
  const routeTextColor = getContrastTextColor(routeColor);

  const shapeMetrics: ShapeMetrics = useMemo(
    () => buildShapeMetrics(pattern.geometry),
    [pattern.geometry]
  );
  const shapeMetricsRef = useRef(shapeMetrics);
  shapeMetricsRef.current = shapeMetrics;

  useEffect(() => {
    if (!containerRef.current || isSchematic) return;
    let cancelled = false;
    let map: maplibregl.Map | null = null;

    const rasterStyles = MAP_STYLES.filter((s) => s.tiles.length > 0);
    const sources: Record<string, maplibregl.RasterSourceSpecification> = {};
    const basemapLayers: maplibregl.RasterLayerSpecification[] = [];

    for (const st of rasterStyles) {
      const srcId = `line-basemap-src-${st.id}`;
      sources[srcId] = {
        type: 'raster',
        tiles: st.tiles,
        tileSize: 256,
        attribution: st.attribution,
      };
      basemapLayers.push({
        id: `line-basemap-layer-${st.id}`,
        type: 'raster',
        source: srcId,
        minzoom: 0,
        maxzoom: 19,
        layout: {
          visibility: st.id === storeMapStyleId ? 'visible' : 'none',
        },
      });
    }

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        center: [-7.5898, 33.5731],
        zoom: 12,
        attributionControl: false,
        style: { version: 8, sources, layers: basemapLayers },
      });
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

      map.on('load', () => {
        if (cancelled || !map) return;

        map.addSource('line-route-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'line-route-casing',
          type: 'line',
          source: 'line-route-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 7.5, 'line-opacity': 0.92 },
        });
        map.addLayer({
          id: 'line-route-stroke',
          type: 'line',
          source: 'line-route-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': ['get', 'color'], 'line-width': 4.5, 'line-opacity': 0.95 },
        });

        map.addSource('line-trails-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'line-trails-line',
          type: 'line',
          source: 'line-trails-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#F5C400',
            'line-width': 5.5,
            'line-opacity': 0.88,
          },
        });

        map.addSource('line-stops-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'line-stops-circle',
          type: 'circle',
          source: 'line-stops-src',
          paint: {
            'circle-radius': ['case', ['get', 'isSelected'], 7, 4.8],
            'circle-color': ['case', ['get', 'isSelected'], '#F5C400', '#FFFFFF'],
            'circle-stroke-color': '#1C2126',
            'circle-stroke-width': 2,
          },
        });

        map.on('click', 'line-stops-circle', (e: maplibregl.MapLayerMouseEvent) => {
          const props = e.features?.[0]?.properties;
          const sid = props?.stopId;
          const seq = props?.sequence !== undefined ? Number(props.sequence) : undefined;
          if (sid) onSelectStopRef.current(String(sid), Number.isFinite(seq) ? seq : undefined);
        });
        map.on('mouseenter', 'line-stops-circle', () => {
          if (map) map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'line-stops-circle', () => {
          if (map) map.getCanvas().style.cursor = '';
        });

        mapRef.current = map;
        setMapReady(true);
      });

      const ro =
        typeof ResizeObserver !== 'undefined' && containerRef.current
          ? new ResizeObserver(() => {
              if (!cancelled && map) map.resize();
            })
          : null;
      if (ro && containerRef.current) ro.observe(containerRef.current);

      return () => {
        cancelled = true;
        ro?.disconnect();
        markersRef.current.forEach((m) => m.remove());
        markersRef.current.clear();
        animMapRef.current.clear();
        if (map) map.remove();
        mapRef.current = null;
        setMapReady(false);
      };
    } catch {
      return undefined;
    }
  }, [isSchematic]);

  // Switch basemap visibility cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic) return;
    for (const st of MAP_STYLES.filter((s) => s.tiles.length > 0)) {
      const layerId = `line-basemap-layer-${st.id}`;
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', st.id === storeMapStyleId ? 'visible' : 'none');
      }
    }
    if (map.getLayer('line-route-casing')) {
      map.setPaintProperty(
        'line-route-casing',
        'line-color',
        activeStyleMeta.isDark ? 'rgba(20, 24, 28, 0.9)' : '#FFFFFF'
      );
    }
  }, [mapReady, storeMapStyleId, activeStyleMeta.isDark, isSchematic]);

  // Update route geometry, stops, and fit bounds when pattern changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic) return;

    const routeSrc = map.getSource('line-route-src') as maplibregl.GeoJSONSource | undefined;
    if (routeSrc && pattern.geometry.length >= 2) {
      routeSrc.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { color: routeColor },
            geometry: { type: 'LineString', coordinates: pattern.geometry },
          },
        ],
      });
    }

    const stopSrc = map.getSource('line-stops-src') as maplibregl.GeoJSONSource | undefined;
    if (stopSrc) {
      stopSrc.setData({
        type: 'FeatureCollection',
        features: pattern.stops.map((s) => ({
          type: 'Feature',
          properties: {
            stopId: s.stopId,
            sequence: s.sequence,
            name: s.stopName,
            isSelected:
              selectedStopSeq !== undefined && selectedStopSeq !== null
                ? s.sequence === selectedStopSeq && s.stopId === selectedStopId
                : s.stopId === selectedStopId,
          },
          geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
        })),
      });
    }
  }, [mapReady, isSchematic, pattern, routeColor, selectedStopId, selectedStopSeq]);

  // Fit bounds when pattern ID changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic || pattern.geometry.length === 0) return;
    const bounds = pattern.geometry.reduce(
      (acc, c) => acc.extend(c),
      new maplibregl.LngLatBounds(pattern.geometry[0], pattern.geometry[0])
    );
    map.fitBounds(bounds, {
      padding: { top: 56, bottom: 52, left: 40, right: 40 },
      duration: 450,
      maxZoom: 13.8,
    });
  }, [mapReady, isSchematic, pattern.patternId]);

  // Update scheduled vehicle markers & 60fps interpolation targets
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic) return;

    const activeKeys = new Set(vehicles.map((v) => v.vehicleKey));
    for (const [k, marker] of markersRef.current.entries()) {
      if (!activeKeys.has(k)) {
        marker.remove();
        markersRef.current.delete(k);
        animMapRef.current.delete(k);
      }
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const now = performance.now();

    for (const v of vehicles) {
      const isSel = v.vehicleKey === selectedVehicleKey;
      const prev = animMapRef.current.get(v.vehicleKey);
      let fromRatio = v.progressRatio;
      if (prev) {
        const frac = prev.durationMs > 0 ? Math.min(1, Math.max(0, (now - prev.startTs) / prev.durationMs)) : 1;
        fromRatio = prev.fromRatio + (prev.toRatio - prev.fromRatio) * frac;
        if (Math.abs(v.progressRatio - fromRatio) > 0.2) {
          fromRatio = v.progressRatio;
        }
      }

      animMapRef.current.set(v.vehicleKey, {
        vehicleKey: v.vehicleKey,
        fromRatio,
        toRatio: v.progressRatio,
        startTs: now,
        durationMs: playing && !reducedMotion ? 980 : 0,
      });

      let marker = markersRef.current.get(v.vehicleKey);
      if (!marker) {
        const el = document.createElement('button');
        el.type = 'button';
        el.setAttribute('aria-label', `Course planifiée ${v.tripId}`);
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelectVehicleRef.current(v.vehicleKey);
        });
        marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([v.lng, v.lat])
          .addTo(map);
        markersRef.current.set(v.vehicleKey, marker);
      }

      const el = marker.getElement();
      el.classList.add('cursor-pointer', 'focus:outline-none');
      el.style.zIndex = isSel ? '25' : '12';
      const shortTrip = v.tripId.split('-').pop() ?? v.shortName;
      el.innerHTML = `
        <div style="position:relative;display:inline-flex;flex-direction:column;align-items:center;">
          <div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
            <div data-bearing-arrow="1" style="
              position:absolute;inset:-5px;display:flex;align-items:flex-start;justify-content:center;
              transform:rotate(${v.bearing}deg);pointer-events:none;
            ">
              <svg width="12" height="9" viewBox="0 0 14 10" fill="none">
                <path d="M7 0L12.5 9L7 6.8L1.5 9L7 0Z" fill="${isSel ? '#1C2126' : routeColor}" stroke="#FFFFFF" stroke-width="1.2"/>
              </svg>
            </div>
            <div style="
              width:26px;height:26px;border-radius:999px;
              background:${isSel ? '#F5C400' : routeColor};
              color:${isSel ? '#1C2126' : routeTextColor};
              border:2px solid #FFFFFF;
              box-shadow:0 3px 10px rgba(15, 20, 25, 0.30);
              display:flex;align-items:center;justify-content:center;
            ">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/>
                <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
                <circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>
              </svg>
            </div>
          </div>
          <span style="
            margin-top:-2px;padding:1px 5px;border-radius:5px;
            background:#1C2126;color:${isSel ? '#F5C400' : '#FFFFFF'};
            font-family:'IBM Plex Mono',monospace;font-size:9.5px;font-weight:700;
            white-space:nowrap;border:1px solid rgba(255,255,255,0.2);
          ">#${shortTrip}</span>
        </div>
      `;
    }
  }, [mapReady, isSchematic, vehicles, selectedVehicleKey, playing, routeColor, routeTextColor]);

  // 60fps interpolation loop along Turf shape
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic) return;

    let rafId = 0;
    let lastTrailTs = 0;

    const frame = (now: number) => {
      const shouldTrails = now - lastTrailTs >= 50;
      const trailFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];

      for (const [key, anim] of animMapRef.current.entries()) {
        const marker = markersRef.current.get(key);
        const metrics = shapeMetricsRef.current;
        if (!marker || metrics.coords.length === 0) continue;

        const frac =
          anim.durationMs > 0
            ? Math.min(1, Math.max(0, (now - anim.startTs) / anim.durationMs))
            : 1;
        const ratio = anim.fromRatio + (anim.toRatio - anim.fromRatio) * frac;
        const pose = interpolateAlongShape(metrics, ratio);

        marker.setLngLat([pose.lng, pose.lat]);
        const arrowEl = marker.getElement().querySelector<HTMLElement>('[data-bearing-arrow="1"]');
        if (arrowEl) {
          arrowEl.style.transform = `rotate(${Math.round(pose.bearing)}deg)`;
        }

        if (shouldTrails) {
          const coords = sliceShapeTrail(metrics, Math.max(0, ratio - 0.075), ratio);
          if (coords.length >= 2) {
            trailFeatures.push({
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: coords },
            });
          }
        }
      }

      if (shouldTrails) {
        lastTrailTs = now;
        const src = map.getSource('line-trails-src') as maplibregl.GeoJSONSource | undefined;
        if (src) {
          src.setData({ type: 'FeatureCollection', features: trailFeatures });
        }
      }

      if (playing) {
        rafId = requestAnimationFrame(frame);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [mapReady, isSchematic, playing, vehicles]);

  const handleFit = () => {
    const map = mapRef.current;
    if (!map || !mapReady || pattern.geometry.length === 0) return;
    const bounds = pattern.geometry.reduce(
      (acc, c) => acc.extend(c),
      new maplibregl.LngLatBounds(pattern.geometry[0], pattern.geometry[0])
    );
    map.fitBounds(bounds, { padding: { top: 56, bottom: 52, left: 40, right: 40 }, duration: 400 });
  };

  // Schematic fallback bounds computed dynamically from pattern coordinates
  const schematicLayout = useMemo(() => {
    const coords = pattern.geometry.length > 0 ? pattern.geometry : [[-7.59, 33.57] as [number, number]];
    const lngs = coords.map((c) => c[0]);
    const lats = coords.map((c) => c[1]);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const spanLng = Math.max(0.005, maxLng - minLng);
    const spanLat = Math.max(0.005, maxLat - minLat);
    return (lng: number, lat: number) => ({
      x: ((lng - minLng) / spanLng) * 860 + 70,
      y: ((maxLat - lat) / spanLat) * 440 + 60,
    });
  }, [pattern.geometry]);

  return (
    <div className="ct-glass rounded-[16px] overflow-hidden flex flex-col">
      {/* Honest Scheduled-Animation Header Bar */}
      <div className="px-4 py-2.5 border-b border-black/[0.06] bg-white/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0 whitespace-nowrap">
          <span
            title="Animation horaire calculée sur le calendrier GTFS théorique (aucune donnée GPS)"
            className="inline-flex items-center rounded-[7px] bg-[#EAF2F8] border border-[#BBD3E6] px-2 py-0.5 font-semibold text-[#286395] whitespace-nowrap"
          >
            Animation horaire GTFS (non GPS)
          </span>
          <span className="font-mono-tabular font-semibold text-[#20252A]">
            {formatSecondsToHMS(clockSec)}
          </span>
          <span className="text-[#626D71] font-mono-tabular">
            · {vehicles.length} {vehicles.length > 1 ? 'courses' : 'course'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {CLOCK_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onSetClockSec(p.sec)}
              className={`h-6 px-2 rounded-[7px] font-mono-tabular text-[10px] font-medium transition-colors ${
                Math.abs(clockSec - p.sec) < 300
                  ? 'bg-[#1C2126] text-white'
                  : 'bg-black/[0.04] hover:bg-black/[0.08] text-[#626D71]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Map Viewport */}
      <div className="relative h-[320px] bg-[#ECEFEA] select-none overflow-hidden">
        {!isSchematic && <div ref={containerRef} className="absolute inset-0 w-full h-full" />}

        {isSchematic && (
          <svg viewBox="0 0 1000 560" className="w-full h-full bg-[#F4F5F2]">
            <polyline
              points={pattern.geometry
                .map(([lng, lat]) => {
                  const p = schematicLayout(lng, lat);
                  return `${p.x},${p.y}`;
                })
                .join(' ')}
              fill="none"
              stroke={routeColor}
              strokeWidth={4}
              strokeLinejoin="round"
            />
            {pattern.stops.map((s) => {
              const p = schematicLayout(s.lng, s.lat);
              const isSel =
                selectedStopSeq !== undefined && selectedStopSeq !== null
                  ? s.sequence === selectedStopSeq && s.stopId === selectedStopId
                  : s.stopId === selectedStopId;
              return (
                <circle
                  key={`${s.sequence}-${s.stopId}`}
                  cx={p.x}
                  cy={p.y}
                  r={isSel ? 6 : 4}
                  fill={isSel ? '#F5C400' : '#FFFFFF'}
                  stroke="#1C2126"
                  strokeWidth={1.75}
                  onClick={() => onSelectStop(s.stopId, s.sequence)}
                  className="cursor-pointer"
                />
              );
            })}
            {vehicles.map((v) => {
              const p = schematicLayout(v.lng, v.lat);
              return (
                <g
                  key={v.vehicleKey}
                  onClick={() => onSelectVehicle(v.vehicleKey)}
                  className="cursor-pointer"
                >
                  <circle cx={p.x} cy={p.y} r={9} fill="#F5C400" stroke="#1C2126" strokeWidth={2} />
                </g>
              );
            })}
          </svg>
        )}

        {/* Top-Right Compact Controls */}
        <div className="absolute top-2.5 right-2.5 z-10 ct-glass rounded-[11px] p-1 flex items-center gap-0.5 text-[11px]">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? 'Pause animation horaire' : 'Lire animation horaire'}
            className="h-7 px-2 rounded-[8px] hover:bg-black/[0.06] text-[#20252A] flex items-center gap-1 font-medium whitespace-nowrap"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Lire'}</span>
          </button>

          {([1, 5, 15] as const).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => onSetSpeedMultiplier(sp)}
              className={`h-7 px-1.5 rounded-[7px] font-mono-tabular font-semibold transition-colors ${
                speedMultiplier === sp
                  ? 'bg-[#F5C400] text-[#1C2126]'
                  : 'hover:bg-black/[0.06] text-[#626D71]'
              }`}
            >
              {sp}×
            </button>
          ))}

          {!isSchematic && (
            <button
              type="button"
              onClick={handleFit}
              title="Recentrer sur le tracé GTFS"
              className="h-7 w-7 rounded-[8px] hover:bg-black/[0.06] text-[#20252A] flex items-center justify-center"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Style Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStyleMenu((v) => !v)}
              aria-expanded={showStyleMenu}
              className="h-7 px-2 rounded-[8px] hover:bg-black/[0.06] text-[#20252A] flex items-center gap-1.5 font-medium whitespace-nowrap"
            >
              <span
                className="w-2.5 h-2.5 rounded-[3px] border border-black/20"
                style={{ background: STYLE_SWATCH[storeMapStyleId] }}
              />
              <span>{activeStyleMeta.labelFr}</span>
            </button>

            {showStyleMenu && (
              <div className="ct-glass-subtle absolute right-0 mt-1.5 w-44 rounded-[12px] p-1 shadow-lg space-y-0.5 z-30">
                {MAP_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setStoreMapStyleId(st.id);
                      setShowStyleMenu(false);
                    }}
                    className={`w-full px-2 py-1.5 rounded-[8px] flex items-center justify-between text-left ${
                      st.id === storeMapStyleId
                        ? 'bg-[#FFF6CD] font-semibold text-[#20252A]'
                        : 'hover:bg-black/[0.05] text-[#20252A]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-[4px] border border-black/20"
                        style={{ background: STYLE_SWATCH[st.id] }}
                      />
                      <span>{st.labelFr}</span>
                    </span>
                    {st.id === storeMapStyleId && <Check className="w-3.5 h-3.5 text-[#14765A]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isSchematic && (
            <div className="flex items-center pl-1 border-l border-black/[0.08]">
              <button
                type="button"
                onClick={() => mapRef.current?.zoomTo((mapRef.current?.getZoom() ?? 12) + 0.75, { duration: 200 })}
                aria-label="Zoom avant"
                className="h-7 w-6 rounded-[7px] hover:bg-black/[0.06] flex items-center justify-center"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomTo((mapRef.current?.getZoom() ?? 12) - 0.75, { duration: 200 })}
                aria-label="Zoom arrière"
                className="h-7 w-6 rounded-[7px] hover:bg-black/[0.06] flex items-center justify-center"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
