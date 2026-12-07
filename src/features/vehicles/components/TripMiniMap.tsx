import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { getContrastTextColor, getRouteColor, MAP_STYLES } from '../../../design-system/tokens';
import { useTransitStore } from '../../../store/useTransitStore';
import type { TripDetailStopRowDto } from '../../../types/api';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

interface TripMiniMapProps {
  routeId: string;
  shortName: string;
  colorHex: string;
  geometry: [number, number][];
  stops: TripDetailStopRowDto[];
  position: { lat: number; lng: number; bearing: number } | null;
}

export const TripMiniMap: React.FC<TripMiniMapProps> = ({
  routeId,
  shortName,
  colorHex,
  geometry,
  stops,
  position,
}) => {
  const mapStyleId = useTransitStore((s) => s.mapStyleId);
  const isSchematic = mapStyleId === 'schematic';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const routeColor = getRouteColor(routeId, colorHex);
  const routeFg = getContrastTextColor(routeColor);

  useEffect(() => {
    if (!containerRef.current || isSchematic) return;
    let cancelled = false;
    let map: maplibregl.Map | null = null;
    const styleMeta = MAP_STYLES.find((s) => s.id === mapStyleId) ?? MAP_STYLES[0];
    const tiles = styleMeta.tiles.length > 0 ? styleMeta.tiles : MAP_STYLES[0].tiles;

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        center: [-7.5898, 33.5731],
        zoom: 12,
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            'trip-basemap': {
              type: 'raster',
              tiles,
              tileSize: 256,
              attribution: styleMeta.attribution,
            },
          },
          layers: [
            {
              id: 'trip-basemap-layer',
              type: 'raster',
              source: 'trip-basemap',
            },
          ],
        },
      });
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

      map.on('load', () => {
        if (cancelled || !map) return;
        map.addSource('trip-route-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'trip-route-casing',
          type: 'line',
          source: 'trip-route-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 7 },
        });
        map.addLayer({
          id: 'trip-route-line',
          type: 'line',
          source: 'trip-route-src',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': routeColor, 'line-width': 4 },
        });

        map.addSource('trip-stops-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'trip-stops-circle',
          type: 'circle',
          source: 'trip-stops-src',
          paint: {
            'circle-radius': ['case', ['get', 'isNext'], 6.5, 4.2],
            'circle-color': [
              'case',
              ['get', 'isNext'],
              '#F5C400',
              ['get', 'isPassed'],
              routeColor,
              '#FFFFFF',
            ],
            'circle-stroke-color': '#1C2126',
            'circle-stroke-width': 1.8,
          },
        });

        mapRef.current = map;
        setMapReady(true);
      });

      return () => {
        cancelled = true;
        markerRef.current?.remove();
        markerRef.current = null;
        if (map) map.remove();
        mapRef.current = null;
        setMapReady(false);
      };
    } catch {
      return undefined;
    }
  }, [isSchematic, mapStyleId, routeColor]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isSchematic) return;

    const routeSrc = map.getSource('trip-route-src') as maplibregl.GeoJSONSource | undefined;
    const coords =
      geometry.length >= 2
        ? geometry
        : stops.map((s) => [s.lng, s.lat] as [number, number]);

    if (routeSrc && coords.length >= 2) {
      routeSrc.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords },
          },
        ],
      });
      const bounds = coords.reduce(
        (acc, c) => acc.extend(c),
        new maplibregl.LngLatBounds(coords[0], coords[0])
      );
      map.fitBounds(bounds, { padding: 40, duration: 250, maxZoom: 13.8 });
    }

    const stopsSrc = map.getSource('trip-stops-src') as maplibregl.GeoJSONSource | undefined;
    if (stopsSrc) {
      stopsSrc.setData({
        type: 'FeatureCollection',
        features: stops.map((s) => ({
          type: 'Feature',
          properties: { isNext: s.isNext, isPassed: s.isPassed },
          geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
        })),
      });
    }

    if (position) {
      if (!markerRef.current) {
        const el = document.createElement('div');
        el.innerHTML = `<div style="padding:3px 8px;border-radius:9px;background:${routeColor};color:${routeFg};border:2px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.3);font-family:'IBM Plex Mono',monospace;font-size:11px;font-weight:700;">${shortName}</div>`;
        markerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([position.lng, position.lat])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([position.lng, position.lat]);
      }
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [mapReady, isSchematic, geometry, stops, position, routeColor, routeFg, shortName]);

  if (isSchematic) {
    const pts = (geometry.length >= 2 ? geometry : stops.map((s) => [s.lng, s.lat] as [number, number]));
    const lngs = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    const minLng = Math.min(...lngs, -7.68);
    const maxLng = Math.max(...lngs, -7.49);
    const minLat = Math.min(...lats, 33.54);
    const maxLat = Math.max(...lats, 33.62);
    const spanLng = Math.max(0.005, maxLng - minLng);
    const spanLat = Math.max(0.005, maxLat - minLat);
    const project = (lng: number, lat: number) => ({
      x: ((lng - minLng) / spanLng) * 520 + 40,
      y: ((maxLat - lat) / spanLat) * 220 + 30,
    });

    return (
      <svg viewBox="0 0 600 280" className="w-full h-[260px] bg-[#F4F5F2]">
        <polyline
          points={pts.map(([lng, lat]) => {
            const p = project(lng, lat);
            return `${p.x},${p.y}`;
          }).join(' ')}
          fill="none"
          stroke={routeColor}
          strokeWidth={3.5}
        />
        {stops.map((s) => {
          const p = project(s.lng, s.lat);
          return (
            <circle
              key={`${s.sequence}-${s.stopId}`}
              cx={p.x}
              cy={p.y}
              r={s.isNext ? 5.5 : 3.5}
              fill={s.isNext ? '#F5C400' : s.isPassed ? routeColor : '#FFFFFF'}
              stroke="#1C2126"
              strokeWidth={1.5}
            />
          );
        })}
        {position && (() => {
          const p = project(position.lng, position.lat);
          return <circle cx={p.x} cy={p.y} r={8} fill="#F5C400" stroke="#1C2126" strokeWidth={2.5} />;
        })()}
      </svg>
    );
  }

  return <div ref={containerRef} className="w-full h-[260px] bg-[#ECEFEA]" />;
};
