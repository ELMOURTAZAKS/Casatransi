import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

import {
  AlertTriangle,
  Check,
  Crosshair,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
} from 'lucide-react';
import { CASABLANCA_CENTER } from '../../data/casablancaNetwork';
import { getRouteColor, MAP_STYLES, type MapStyleId } from '../../design-system/tokens';
import {
  buildShapeMetrics,
  interpolateAlongShape,
  sliceShapeTrail,
  type ShapeMetrics,
} from '../../lib/gtfsInterpolation';
import { classifyDeviationStatus } from '../../lib/headwayMetrics';
import { formatDeviationSec, formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import type { IncidentItem, RoutePattern, Stop, VehicleObservation } from '../../types/transit';

interface CasablancaMapProps {
  patterns: RoutePattern[];
  stops: Stop[];
  observations: VehicleObservation[];
  incidents: IncidentItem[];
  selectedLineFilter: 'ALL' | 'L033' | 'L082' | 'L139';
  selectedPatternId: string;
  selectedVehicleId: string | null;
  followSelectedBus: boolean;
  simPlaying: boolean;
  simClockSec: number;
  readOnly?: boolean;
  locale?: 'fr' | 'ar';
  mapStyleOverride?: MapStyleId;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectStop?: (stopId: string) => void;
  onToggleFollow?: () => void;
  onTogglePlay?: () => void;
}

interface VehicleAnimState {
  vehicleId: string;
  patternId: string;
  lineCode: string;
  color: string;
  fromRatio: number;
  toRatio: number;
  startTs: number;
  durationMs: number;
  bearing: number;
}

const SCHEMATIC_BOUNDS = {
  minLng: -7.685,
  maxLng: -7.49,
  minLat: 33.542,
  maxLat: 33.62,
};

const STYLE_SWATCH: Record<MapStyleId, string> = {
  urban: 'linear-gradient(135deg, #ECE9E1 0%, #D9E6D8 55%, #B9D4E6 100%)',
  light: 'linear-gradient(135deg, #F6F7F5 0%, #E7EAE7 100%)',
  satellite: 'linear-gradient(135deg, #273D2F 0%, #1F3443 55%, #3A4B3C 100%)',
  dark: 'linear-gradient(135deg, #20252A 0%, #13171B 100%)',
  schematic: 'linear-gradient(135deg, #F4F5F2 0%, #FFF6CD 100%)',
};

export const CasablancaMap: React.FC<CasablancaMapProps> = ({
  patterns,
  stops,
  observations,
  incidents,
  selectedLineFilter,
  selectedPatternId,
  selectedVehicleId,
  followSelectedBus,
  simPlaying,
  simClockSec,
  readOnly = false,
  locale = 'fr',
  mapStyleOverride,
  onSelectVehicle,
  onSelectStop,
  onToggleFollow,
  onTogglePlay,
}) => {
  const isAr = locale === 'ar';
  const storeMapStyleId = useTransitStore((s) => s.mapStyleId);
  const setStoreMapStyleId = useTransitStore((s) => s.setMapStyleId);
  const activeStyleId = mapStyleOverride ?? storeMapStyleId;
  const activeStyleMeta = MAP_STYLES.find((s) => s.id === activeStyleId) ?? MAP_STYLES[0];

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const animMapRef = useRef<Map<string, VehicleAnimState>>(new Map());
  const onSelectVehicleRef = useRef(onSelectVehicle);
  const onSelectStopRef = useRef(onSelectStop);
  onSelectVehicleRef.current = onSelectVehicle;
  onSelectStopRef.current = onSelectStop;

  const [mapReady, setMapReady] = useState(false);
  const [tileError, setTileError] = useState<string | null>(null);
  const [showLayersMenu, setShowLayersMenu] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);

  const [layers, setLayers] = useState({
    routes: true,
    trails: true,
    stops: true,
    vehicles: true,
    alerts: true,
  });

  const isSchematic = activeStyleId === 'schematic';

  const visiblePatterns = useMemo(
    () =>
      patterns.filter(
        (p) =>
          p.status === 'active' &&
          (selectedLineFilter === 'ALL' || p.lineCode === selectedLineFilter)
      ),
    [patterns, selectedLineFilter]
  );

  const shapeMetricsMap = useMemo(() => {
    const map = new Map<string, ShapeMetrics>();
    for (const p of patterns) {
      map.set(p.id, buildShapeMetrics(p.geometry));
    }
    return map;
  }, [patterns]);

  const shapeMetricsRef = useRef(shapeMetricsMap);
  shapeMetricsRef.current = shapeMetricsMap;

  const visibleObservations = useMemo(
    () =>
      observations.filter(
        (o) => selectedLineFilter === 'ALL' || o.lineCode === selectedLineFilter
      ),
    [observations, selectedLineFilter]
  );

  // Initialize MapLibre GL JS with pre-mounted multi-style basemaps (instant zero-flicker style switch)
  useEffect(() => {
    if (!containerRef.current || isSchematic) return;
    let cancelled = false;
    let map: maplibregl.Map | null = null;

    const rasterStyles = MAP_STYLES.filter((s) => s.tiles.length > 0);
    const sources: Record<string, maplibregl.RasterSourceSpecification> = {};
    const basemapLayers: maplibregl.RasterLayerSpecification[] = [];

    for (const st of rasterStyles) {
      const srcId = `basemap-src-${st.id}`;
      sources[srcId] = {
        type: 'raster',
        tiles: st.tiles,
        tileSize: 256,
        attribution: st.attribution,
      };
      basemapLayers.push({
        id: `basemap-layer-${st.id}`,
        type: 'raster',
        source: srcId,
        minzoom: 0,
        maxzoom: 19,
        layout: {
          visibility: st.id === activeStyleId ? 'visible' : 'none',
        },
      });
    }

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        center: CASABLANCA_CENTER,
        zoom: 12.15,
        attributionControl: false,
        style: {
          version: 8,
          sources,
          layers: basemapLayers,
        },
      });

      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

      map.on('load', () => {
        if (cancelled || !map) return;

        // Route corridors (casing + line)
        map.addSource('routes-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'routes-casing',
          type: 'line',
          source: 'routes-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#FFFFFF',
            'line-width': ['case', ['get', 'isSelected'], 8, 5.5],
            'line-opacity': 0.9,
          },
        });
        map.addLayer({
          id: 'routes-line',
          type: 'line',
          source: 'routes-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['case', ['get', 'isSelected'], 4.8, 2.7],
            'line-opacity': ['case', ['get', 'isSelected'], 0.96, 0.7],
          },
        });

        // Animated trailing bus wakes along GTFS street curves (awesome-transit TripsLayer pattern)
        map.addSource('bus-trails-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'bus-trails-glow',
          type: 'line',
          source: 'bus-trails-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['case', ['get', 'isSelected'], 13, 9],
            'line-opacity': ['case', ['get', 'isSelected'], 0.32, 0.16],
          },
        });
        map.addLayer({
          id: 'bus-trails-line',
          type: 'line',
          source: 'bus-trails-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['case', ['get', 'isSelected'], 5.5, 3.6],
            'line-opacity': ['case', ['get', 'isSelected'], 0.96, 0.68],
          },
        });

        // Corridor stops
        map.addSource('stops-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'stops-circle',
          type: 'circle',
          source: 'stops-src',
          paint: {
            'circle-radius': 4.8,
            'circle-color': '#FFFFFF',
            'circle-stroke-color': '#1C2126',
            'circle-stroke-width': 2,
          },
        });

        map.on('click', 'stops-circle', (e: maplibregl.MapLayerMouseEvent) => {
          const stopId = e.features?.[0]?.properties?.id;
          if (stopId && onSelectStopRef.current) onSelectStopRef.current(String(stopId));
        });

        map.on('mouseenter', 'stops-circle', () => {
          if (map) map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'stops-circle', () => {
          if (map) map.getCanvas().style.cursor = '';
        });

        mapRef.current = map;
        setMapReady(true);

        const activeCoords =
          visiblePatterns.length > 0
            ? visiblePatterns.flatMap((p) => p.geometry)
            : patterns
                .filter((p) => p.status === 'active')
                .flatMap((p) => p.geometry);
        if (activeCoords.length > 0) {
          const initBounds = activeCoords.reduce(
            (acc, c) => acc.extend(c as [number, number]),
            new maplibregl.LngLatBounds(activeCoords[0], activeCoords[0])
          );
          map.fitBounds(initBounds, {
            padding: { top: 88, bottom: 86, left: 54, right: 54 },
            duration: 0,
            maxZoom: 12.6,
          });
        }
      });

      map.on('error', (ev: unknown) => {
        const msg = (ev as { error?: { message?: string } })?.error?.message ?? '';
        if (msg.includes('Failed to fetch') || msg.includes('tile') || msg.includes('WebGL')) {
          setTileError('Fond cartographique externe inaccessible — bascule schématique disponible.');
        }
      });

      const ro =
        typeof ResizeObserver !== 'undefined' && containerRef.current
          ? new ResizeObserver(() => {
              if (!cancelled && map) {
                map.resize();
              }
            })
          : null;
      if (ro && containerRef.current) {
        ro.observe(containerRef.current);
      }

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
      setTileError('Initialisation WebGL/MapLibre indisponible dans cet environnement.');
    }

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current.clear();
      animMapRef.current.clear();
      if (map) map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [isSchematic]);

  // Switch visible basemap raster layer instantaneously without destroying GeoJSON layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic) return;

    const rasterStyles = MAP_STYLES.filter((s) => s.tiles.length > 0);
    for (const st of rasterStyles) {
      const layerId = `basemap-layer-${st.id}`;
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', st.id === activeStyleId ? 'visible' : 'none');
      }
    }

    // Tune casing contrast subtly depending on basemap luminance
    if (map.getLayer('routes-casing')) {
      map.setPaintProperty(
        'routes-casing',
        'line-color',
        activeStyleMeta.isDark ? 'rgba(20, 24, 28, 0.88)' : '#FFFFFF'
      );
    }
  }, [mapReady, activeStyleId, activeStyleMeta.isDark, isSchematic]);

  // Update GeoJSON routes & stops
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const routeSource = map.getSource('routes-src') as maplibregl.GeoJSONSource | undefined;
    if (routeSource) {
      routeSource.setData({
        type: 'FeatureCollection',
        features: layers.routes
          ? visiblePatterns.map((p) => ({
              type: 'Feature',
              properties: {
                id: p.id,
                color: getRouteColor(p.lineCode),
                isSelected: p.id === selectedPatternId,
              },
              geometry: {
                type: 'LineString',
                coordinates: p.geometry,
              },
            }))
          : [],
      });
    }

    const stopSource = map.getSource('stops-src') as maplibregl.GeoJSONSource | undefined;
    if (stopSource) {
      const activeStopIds = new Set(visiblePatterns.flatMap((p) => p.stops.map((s) => s.stopId)));
      stopSource.setData({
        type: 'FeatureCollection',
        features: layers.stops
          ? stops
              .filter((s) => activeStopIds.has(s.id))
              .map((s) => ({
                type: 'Feature',
                properties: { id: s.id, name: s.nameFr },
                geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
              }))
          : [],
      });
    }
  }, [mapReady, visiblePatterns, stops, selectedPatternId, layers.routes, layers.stops]);

  // Synchronize Vehicle Markers & feed 60fps animation targets
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic) return;

    const activeIds = new Set(layers.vehicles ? visibleObservations.map((o) => o.vehicleId) : []);
    for (const [id, marker] of markersRef.current.entries()) {
      if (!activeIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
        animMapRef.current.delete(id);
      }
    }

    if (!layers.vehicles) {
      const trailSource = map.getSource('bus-trails-src') as maplibregl.GeoJSONSource | undefined;
      if (trailSource) {
        trailSource.setData({ type: 'FeatureCollection', features: [] });
      }
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const now = performance.now();

    for (const obs of visibleObservations) {
      const isSelected = obs.vehicleId === selectedVehicleId;
      const devStatus = classifyDeviationStatus(obs.scheduleDeviationSec);
      const lineColor = getRouteColor(obs.lineCode);
      const busNum = obs.vehicleId.replace('BUS-', '');
      const statusColor =
        devStatus === 'critical' ? '#B52D3D' : devStatus === 'warning' ? '#E8A857' : '#4FD8AE';

      const prevAnim = animMapRef.current.get(obs.vehicleId);
      let currentDisplayRatio = obs.progressRatio;
      if (prevAnim && prevAnim.patternId === obs.patternId) {
        const elapsed = now - prevAnim.startTs;
        const frac = prevAnim.durationMs > 0 ? Math.min(1, Math.max(0, elapsed / prevAnim.durationMs)) : 1;
        currentDisplayRatio = prevAnim.fromRatio + (prevAnim.toRatio - prevAnim.fromRatio) * frac;
        // Handle loop wraparound cleanly
        if (Math.abs(obs.progressRatio - currentDisplayRatio) > 0.25) {
          currentDisplayRatio = obs.progressRatio;
        }
      }

      animMapRef.current.set(obs.vehicleId, {
        vehicleId: obs.vehicleId,
        patternId: obs.patternId,
        lineCode: obs.lineCode,
        color: lineColor,
        fromRatio: currentDisplayRatio,
        toRatio: obs.progressRatio,
        startTs: now,
        durationMs: simPlaying && !readOnly && !prefersReducedMotion ? 1480 : 0,
        bearing: obs.bearing,
      });

      let marker = markersRef.current.get(obs.vehicleId);
      if (!marker) {
        const el = document.createElement('button');
        el.type = 'button';
        el.setAttribute('aria-label', `Véhicule ${obs.vehicleId} ligne ${obs.lineCode}`);
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelectVehicleRef.current(obs.vehicleId);
        });
        marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([obs.lng, obs.lat])
          .addTo(map);
        markersRef.current.set(obs.vehicleId, marker);
      }

      const el = marker.getElement();
      el.classList.add('cursor-pointer', 'focus:outline-none', 'group');
      el.style.zIndex = isSelected ? '28' : '14';
      el.innerHTML = `
        <div style="position:relative;display:inline-flex;flex-direction:column;align-items:center;">
          ${
            isSelected
              ? `<span class="ct-live-halo" style="position:absolute;top:-5px;width:44px;height:44px;border-radius:999px;border:2px solid #F5C400;pointer-events:none;"></span>`
              : ''
          }
          <div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
            <!-- Rotating directional heading cone aligned to road bearing -->
            <div data-bearing-arrow="1" style="
              position:absolute;inset:-6px;
              display:flex;align-items:flex-start;justify-content:center;
              transform:rotate(${Math.round(obs.bearing)}deg);
              pointer-events:none;
            ">
              <svg width="14" height="10" viewBox="0 0 14 10" fill="none">
                <path d="M7 0L12.5 9L7 6.8L1.5 9L7 0Z" fill="${isSelected ? '#1C2126' : lineColor}" stroke="#FFFFFF" stroke-width="1.2"/>
              </svg>
            </div>
            <!-- Transit Bus Icon Emblem -->
            <div style="
              position:relative;width:30px;height:30px;border-radius:999px;
              background:${isSelected ? '#F5C400' : lineColor};
              color:${isSelected ? '#1C2126' : '#FFFFFF'};
              border:2.5px solid #FFFFFF;
              box-shadow:0 4px 14px rgba(15, 20, 25, 0.34);
              display:flex;align-items:center;justify-content:center;
            ">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/>
                <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
                <circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>
              </svg>
              <span style="
                position:absolute;top:-2px;right:-2px;
                width:9px;height:9px;border-radius:999px;
                background:${statusColor};border:1.5px solid #FFFFFF;
              "></span>
            </div>
          </div>
          <!-- Compact Bus Number Tag -->
          <span style="
            margin-top:-2px;padding:1px 6px;border-radius:6px;
            background:${isSelected ? '#1C2126' : 'rgba(28, 33, 38, 0.90)'};
            color:${isSelected ? '#F5C400' : '#FFFFFF'};
            border:1px solid rgba(255,255,255,0.22);
            font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:700;
            line-height:1.25;letter-spacing:0.02em;
            box-shadow:0 2px 6px rgba(0,0,0,0.22);
            white-space:nowrap;
          ">${obs.lineCode.replace('L', '')}·${busNum}</span>
        </div>
      `;
    }

    if (followSelectedBus && selectedVehicleId) {
      const target = visibleObservations.find((o) => o.vehicleId === selectedVehicleId);
      if (target) {
        map.easeTo({ center: [target.lng, target.lat], duration: 750 });
      }
    }
  }, [
    mapReady,
    isSchematic,
    visibleObservations,
    selectedVehicleId,
    layers.vehicles,
    followSelectedBus,
    simPlaying,
    readOnly,
  ]);

  // Dedicated 60fps requestAnimationFrame geodesic interpolation & trailing wake loop (no React setState)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic || !layers.vehicles) return;

    let rafId = 0;
    let lastTrailUpdate = 0;

    const frame = (now: number) => {
      const trailFeatures: Array<{
        type: 'Feature';
        properties: { vehicleId: string; color: string; isSelected: boolean };
        geometry: { type: 'LineString'; coordinates: [number, number][] };
      }> = [];
      const shouldBuildTrails = layers.trails && now - lastTrailUpdate >= 45;

      for (const [vehicleId, anim] of animMapRef.current.entries()) {
        const marker = markersRef.current.get(vehicleId);
        const metrics = shapeMetricsRef.current.get(anim.patternId);
        if (!marker || !metrics || metrics.coords.length === 0) continue;

        const frac =
          anim.durationMs > 0
            ? Math.min(1, Math.max(0, (now - anim.startTs) / anim.durationMs))
            : 1;
        const displayRatio = anim.fromRatio + (anim.toRatio - anim.fromRatio) * frac;
        const pose = interpolateAlongShape(metrics, displayRatio);

        marker.setLngLat([pose.lng, pose.lat]);
        const arrowEl = marker
          .getElement()
          .querySelector<HTMLElement>('[data-bearing-arrow="1"]');
        if (arrowEl) {
          arrowEl.style.transform = `rotate(${Math.round(pose.bearing)}deg)`;
        }

        if (shouldBuildTrails) {
          const trailCoords = sliceShapeTrail(
            metrics,
            Math.max(0, displayRatio - 0.095),
            displayRatio
          );
          if (trailCoords.length >= 2) {
            trailFeatures.push({
              type: 'Feature',
              properties: {
                vehicleId,
                color: anim.color,
                isSelected: vehicleId === selectedVehicleId,
              },
              geometry: {
                type: 'LineString',
                coordinates: trailCoords,
              },
            });
          }
        }
      }

      if (shouldBuildTrails) {
        lastTrailUpdate = now;
        const trailSource = map.getSource('bus-trails-src') as maplibregl.GeoJSONSource | undefined;
        if (trailSource) {
          trailSource.setData({
            type: 'FeatureCollection',
            features: trailFeatures,
          });
        }
      }

      if (simPlaying && !readOnly) {
        rafId = requestAnimationFrame(frame);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [mapReady, isSchematic, layers.vehicles, layers.trails, simPlaying, readOnly, selectedVehicleId]);

  const handleFitRoute = () => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const pat = patterns.find((p) => p.id === selectedPatternId);
    const coords = pat ? pat.geometry : visiblePatterns.flatMap((p) => p.geometry);
    if (coords.length === 0) return;
    const bounds = coords.reduce(
      (acc, c) => acc.extend(c as [number, number]),
      new maplibregl.LngLatBounds(coords[0], coords[0])
    );
    map.fitBounds(bounds, {
      padding: { top: 88, bottom: 86, left: 54, right: 54 },
      duration: 500,
    });
  };

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.zoomTo(map.getZoom() + delta, { duration: 220 });
  };

  const projectSchematic = (lng: number, lat: number) => {
    const x =
      ((lng - SCHEMATIC_BOUNDS.minLng) / (SCHEMATIC_BOUNDS.maxLng - SCHEMATIC_BOUNDS.minLng)) *
        920 +
      40;
    const y =
      ((SCHEMATIC_BOUNDS.maxLat - lat) / (SCHEMATIC_BOUNDS.maxLat - SCHEMATIC_BOUNDS.minLat)) *
        520 +
      40;
    return { x, y };
  };

  return (
    <div
      data-testid="control-map-surface"
      className="relative flex-1 min-h-[280px] bg-[#ECEFEA] overflow-hidden select-none"
    >
      {/* Real MapLibre Canvas */}
      {!isSchematic && <div ref={containerRef} className="absolute inset-0 w-full h-full" />}

      {/* Explicit Schematic Projection Mode */}
      {isSchematic && (
        <div className="absolute inset-0 bg-[#F4F5F2] flex flex-col">
          <div className="px-3 py-1.5 bg-[#FFF6CD] border-b border-[#E5D388] text-[11px] font-medium text-[#20252A] flex items-center justify-between">
            <span>
              Schéma géographique projeté (Casablanca 33.5731°N, 7.5898°O) — Fond tuilé masqué
            </span>
            <button
              type="button"
              onClick={() => {
                setTileError(null);
                setStoreMapStyleId('urban');
              }}
              className="underline font-semibold hover:text-[#14765A]"
            >
              Revenir au plan urbain
            </button>
          </div>
          <svg
            viewBox="0 0 1000 600"
            className="w-full h-full"
            aria-label="Projection schématique du réseau Casablanca"
          >
            {[150, 300, 450].map((y) => (
              <line key={y} x1="20" y1={y} x2="980" y2={y} stroke="#E2E6E2" strokeDasharray="3 4" />
            ))}
            {[200, 400, 600, 800].map((x) => (
              <line key={x} x1={x} y1="20" x2={x} y2="580" stroke="#E2E6E2" strokeDasharray="3 4" />
            ))}
            <text x="32" y="36" fill="#626D71" fontSize="11" fontFamily="IBM Plex Mono">
              Littoral Atlantique (Nord-Ouest) · Projection WGS84 linéaire
            </text>

            {layers.routes &&
              visiblePatterns.map((pat) => {
                const pts = pat.geometry
                  .map(([lng, lat]) => {
                    const p = projectSchematic(lng, lat);
                    return `${p.x},${p.y}`;
                  })
                  .join(' ');
                const isSel = pat.id === selectedPatternId;
                return (
                  <polyline
                    key={pat.id}
                    points={pts}
                    fill="none"
                    stroke={getRouteColor(pat.lineCode)}
                    strokeWidth={isSel ? 4.8 : 2.6}
                    strokeOpacity={isSel ? 1 : 0.65}
                    strokeLinejoin="round"
                  />
                );
              })}

            {layers.stops &&
              stops.map((st) => {
                const { x, y } = projectSchematic(st.lng, st.lat);
                return (
                  <g
                    key={st.id}
                    onClick={() => onSelectStop && onSelectStop(st.id)}
                    className="cursor-pointer"
                  >
                    <circle cx={x} cy={y} r={4.5} fill="#FFFFFF" stroke="#20252A" strokeWidth={1.75} />
                    <text x={x + 8} y={y + 3} fontSize="10" fill="#20252A" fontWeight="500">
                      {st.nameFr}
                    </text>
                  </g>
                );
              })}

            {layers.vehicles &&
              visibleObservations.map((obs) => {
                const { x, y } = projectSchematic(obs.lng, obs.lat);
                const isSel = obs.vehicleId === selectedVehicleId;
                return (
                  <g
                    key={obs.vehicleId}
                    onClick={() => onSelectVehicle(obs.vehicleId)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 20}
                      y={y - 12}
                      width="40"
                      height="24"
                      rx="8"
                      fill={isSel ? '#F5C400' : '#1C2126'}
                      stroke={isSel ? '#20252A' : getRouteColor(obs.lineCode)}
                      strokeWidth={2}
                    />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="IBM Plex Mono"
                      fontWeight="600"
                      fill={isSel ? '#20252A' : '#FFFFFF'}
                    >
                      {obs.vehicleId.replace('BUS-', '')}
                    </text>
                  </g>
                );
              })}
          </svg>
        </div>
      )}

      {/* Top Map Controls Row (Clean Compact Glass Bar) */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <div className="ct-glass rounded-[12px] px-3 py-1.5 text-[11px] font-medium text-[#20252A] flex items-center gap-2 whitespace-nowrap">
            <span className="font-semibold">
              {isAr ? 'تتبع GTFS' : 'GTFS Casablanca'}
            </span>
            <span className="text-[#9BA298]" aria-hidden="true">·</span>
            <span className="font-mono-tabular text-[#626D71]">
              {visibleObservations.length} {isAr ? 'حافلة' : 'bus'}
            </span>
            <span className="text-[#9BA298]" aria-hidden="true">·</span>
            <span className="font-mono-tabular font-semibold">{formatSecondsToHMS(simClockSec)}</span>
          </div>

          {tileError && !isSchematic && (
            <div className="rounded-[12px] border border-[#ECCBA6] bg-[#FDF3E7]/95 backdrop-blur-md px-3 py-1.5 text-[11px] text-[#A85A16] flex items-center gap-2 shadow-sm">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{tileError}</span>
              <button
                type="button"
                onClick={() => setStoreMapStyleId('schematic')}
                className="underline font-semibold"
              >
                Afficher schéma
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Unified Glass Control Strip */}
        <div className="ct-glass rounded-[12px] p-1 flex items-center gap-0.5 pointer-events-auto">
          {!readOnly && onTogglePlay && (
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={simPlaying ? 'Mettre en pause la simulation' : 'Démarrer la simulation'}
              className="h-7 px-2.5 rounded-[9px] hover:bg-black/[0.06] text-[#20252A] flex items-center gap-1.5 text-[12px] font-medium transition-colors"
            >
              {simPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span>Lecture</span>
                </>
              )}
            </button>
          )}

          {onToggleFollow && (
            <button
              type="button"
              onClick={onToggleFollow}
              aria-pressed={followSelectedBus}
              title="Suivre le véhicule sélectionné"
              className={`h-7 px-2.5 rounded-[9px] flex items-center gap-1.5 text-[12px] font-medium transition-colors ${
                followSelectedBus
                  ? 'bg-[#F5C400] text-[#1C2126] font-semibold'
                  : 'hover:bg-black/[0.06] text-[#20252A]'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span className="hidden xl:inline">Suivre</span>
            </button>
          )}

          {!isSchematic && (
            <button
              type="button"
              onClick={handleFitRoute}
              title="Ajuster la vue à la ligne sélectionnée"
              className="h-7 px-2.5 rounded-[9px] hover:bg-black/[0.06] text-[#20252A] flex items-center gap-1.5 text-[12px] font-medium transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span className="hidden xl:inline">Ajuster</span>
            </button>
          )}

          {/* Map Basemap Style Picker */}
          {!mapStyleOverride && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowStyleMenu((v) => !v);
                  setShowLayersMenu(false);
                }}
                aria-expanded={showStyleMenu}
                aria-label="Style de carte"
                className="h-7 px-2.5 rounded-[9px] hover:bg-black/[0.06] text-[#20252A] flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap transition-colors"
              >
                <span
                  className="w-3 h-3 rounded-[4px] border border-[#20252A]/20 shrink-0"
                  style={{ background: STYLE_SWATCH[activeStyleId] }}
                />
                <span>
                  {isAr
                    ? activeStyleId === 'urban'
                      ? 'خريطة حضرية'
                      : activeStyleId === 'satellite'
                        ? 'صور فضائية'
                        : activeStyleId === 'dark'
                          ? 'داكن'
                          : activeStyleId === 'light'
                            ? 'فاتح'
                            : 'مخطط GTFS'
                    : activeStyleMeta.labelFr}
                </span>
              </button>

              {showStyleMenu && (
                <div className="ct-glass-subtle absolute right-0 mt-2 w-52 rounded-[14px] p-1.5 shadow-lg space-y-0.5 text-[12px] z-30">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-[#626D71] border-b border-black/[0.06]">
                    {isAr ? 'نمط الخريطة' : 'Style cartographique'}
                  </div>
                  {MAP_STYLES.map((st) => {
                    const active = st.id === activeStyleId;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setStoreMapStyleId(st.id);
                          setTileError(null);
                          setShowStyleMenu(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-[9px] flex items-center justify-between gap-2 text-left transition-colors ${
                          active
                            ? 'bg-[#FFF6CD] text-[#20252A] font-semibold'
                            : 'hover:bg-black/[0.05] text-[#20252A]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-[5px] border border-[#20252A]/20 shrink-0"
                            style={{ background: STYLE_SWATCH[st.id] }}
                          />
                          <span>{st.labelFr}</span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-[#14765A]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Layers Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowLayersMenu((v) => !v);
                setShowStyleMenu(false);
              }}
              aria-expanded={showLayersMenu}
              aria-label="Couches cartographiques"
              className="h-7 px-2.5 rounded-[9px] hover:bg-black/[0.06] text-[#20252A] flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap transition-colors"
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span>{isAr ? 'الطبقات' : 'Couches'}</span>
            </button>

            {showLayersMenu && (
              <div className="ct-glass-subtle absolute right-0 mt-2 w-56 rounded-[14px] p-2.5 shadow-lg space-y-1 text-[12px] z-30">
                <div className="font-semibold text-[#20252A] pb-1.5 border-b border-black/[0.06]">
                  {isAr ? 'الطبقات المعروضة' : 'Couches affichées'}
                </div>
                {(
                  [
                    ['routes', 'Tracés GTFS de lignes'],
                    ['trails', 'Sillages actifs (60 fps)'],
                    ['stops', 'Arrêts du corridor'],
                    ['vehicles', 'Véhicules simulés'],
                    ['alerts', 'Marqueurs d’incidents'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 cursor-pointer py-1 px-1.5 rounded-[8px] hover:bg-black/[0.04]"
                  >
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={(e) => setLayers((prev) => ({ ...prev, [key]: e.target.checked }))}
                      className="rounded border-[#DDE1DE]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
                {!mapStyleOverride && (
                  <div className="pt-1.5 border-t border-black/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        setStoreMapStyleId(isSchematic ? 'urban' : 'schematic');
                        setShowLayersMenu(false);
                      }}
                      className="w-full text-left px-2 py-1 rounded-[8px] hover:bg-black/[0.04] text-[#286395] font-medium flex items-center gap-1.5"
                    >
                      <MapIcon className="w-3.5 h-3.5" />
                      <span>{isSchematic ? 'Revenir aux tuiles carte' : 'Basculer schéma GTFS'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {!isSchematic && (
            <div className="flex items-center pl-1 ml-0.5 border-l border-black/[0.08]">
              <button
                type="button"
                onClick={() => handleZoom(0.75)}
                aria-label="Zoom avant"
                className="h-7 w-7 rounded-[8px] flex items-center justify-center hover:bg-black/[0.06] text-[#20252A]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(-0.75)}
                aria-label="Zoom arrière"
                className="h-7 w-7 rounded-[8px] flex items-center justify-center hover:bg-black/[0.06] text-[#20252A]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Incident Alert Pills Overlay (clear of bottom-right attribution) */}
      {layers.alerts && (
        <div className="absolute bottom-2.5 left-3 right-[195px] z-10 flex flex-wrap gap-1.5 max-w-[460px]">
          {incidents
            .filter(
              (inc) =>
                (inc.status === 'open' || inc.status === 'acknowledged') &&
                (selectedLineFilter === 'ALL' || inc.lineCode === selectedLineFilter)
            )
            .map((inc) => (
              <button
                key={inc.id}
                type="button"
                onClick={() => inc.vehicleId && onSelectVehicle(inc.vehicleId)}
                className="ct-glass rounded-[10px] border border-[#ECC1C6] hover:bg-[#FCECEF] px-2.5 py-1 text-[11px] font-medium text-[#20252A] flex items-center gap-1.5 max-w-full transition-colors"
              >
                <Crosshair className="w-3 h-3 text-[#B52D3D] shrink-0" />
                <span className="font-mono-tabular font-semibold shrink-0">{inc.lineCode}</span>
                <span className="truncate max-w-[180px]">{inc.titleFr}</span>
                {inc.vehicleId && (
                  <span className="font-mono-tabular text-[#626D71] shrink-0">
                    (
                    {formatDeviationSec(
                      observations.find((o) => o.vehicleId === inc.vehicleId)
                        ?.scheduleDeviationSec ?? 0
                    )}
                    )
                  </span>
                )}
              </button>
            ))}
        </div>
      )}
    </div>
  );
};
