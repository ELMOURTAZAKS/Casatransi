import * as turf from '@turf/turf';

/**
 * Turf.js-backed geodesic polyline distance, bearing, and smooth vehicle interpolation
 * along GTFS shapes.txt coordinates.
 */

export interface ShapeMetrics {
  coords: [number, number][];
  cumulativeMeters: number[];
  totalMeters: number;
}

export function haversineMeters(a: [number, number], b: [number, number]): number {
  return turf.distance(turf.point(a), turf.point(b), { units: 'meters' });
}

export function computeBearingDeg(a: [number, number], b: [number, number]): number {
  const brng = turf.bearing(turf.point(a), turf.point(b));
  return (brng + 360) % 360;
}

export function buildShapeMetrics(coords: [number, number][]): ShapeMetrics {
  if (coords.length === 0) {
    return { coords: [], cumulativeMeters: [], totalMeters: 0 };
  }
  const cumulativeMeters: number[] = [0];
  let acc = 0;
  for (let i = 1; i < coords.length; i++) {
    acc += haversineMeters(coords[i - 1], coords[i]);
    cumulativeMeters.push(acc);
  }
  return {
    coords,
    cumulativeMeters,
    totalMeters: acc,
  };
}

export interface InterpolatedPose {
  lng: number;
  lat: number;
  bearing: number;
  distanceMeters: number;
}

/**
 * Interpolates exact [lng, lat] and road-tangent bearing at normalized arc-length ratio [0, 1].
 */
export function interpolateAlongShape(
  metrics: ShapeMetrics,
  ratio: number
): InterpolatedPose {
  const { coords, cumulativeMeters, totalMeters } = metrics;
  if (coords.length === 0) {
    return { lng: -7.5898, lat: 33.5731, bearing: 0, distanceMeters: 0 };
  }
  if (coords.length === 1 || totalMeters <= 0) {
    return { lng: coords[0][0], lat: coords[0][1], bearing: 0, distanceMeters: 0 };
  }

  const clamped = Math.max(0, Math.min(1, ratio));
  const targetM = clamped * totalMeters;

  let segIdx = 0;
  for (let i = 1; i < cumulativeMeters.length; i++) {
    if (cumulativeMeters[i] >= targetM) {
      segIdx = i - 1;
      break;
    }
    segIdx = i - 1;
  }

  const segStartM = cumulativeMeters[segIdx];
  const segEndM = cumulativeMeters[segIdx + 1];
  const segLen = segEndM - segStartM;
  const t = segLen > 0 ? (targetM - segStartM) / segLen : 0;

  const p1 = coords[segIdx];
  const p2 = coords[segIdx + 1];
  return {
    lng: p1[0] + (p2[0] - p1[0]) * t,
    lat: p1[1] + (p2[1] - p1[1]) * t,
    bearing: computeBearingDeg(p1, p2),
    distanceMeters: targetM,
  };
}

/**
 * Slices a sub-polyline along the GTFS shape between startRatio and endRatio
 * (used for rendering smooth animated trailing vehicle wakes on the road track).
 */
export function sliceShapeTrail(
  metrics: ShapeMetrics,
  startRatio: number,
  endRatio: number
): [number, number][] {
  const { coords, totalMeters } = metrics;
  if (coords.length < 2 || totalMeters <= 0) return [];

  const r0 = Math.max(0, Math.min(1, startRatio));
  const r1 = Math.max(r0, Math.min(1, endRatio));
  if (r1 - r0 < 0.001) return [];

  const sliced = turf.lineSliceAlong(
    turf.lineString(coords),
    r0 * totalMeters,
    r1 * totalMeters,
    { units: 'meters' }
  );
  return sliced.geometry.coordinates as [number, number][];
}
