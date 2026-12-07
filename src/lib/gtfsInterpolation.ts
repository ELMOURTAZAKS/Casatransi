/**
 * MobilityData / awesome-transit inspired polyline distance & smooth vehicle interpolation
 * (comparable to Transit-Map / TRAVIC continuous arc-length tracking along GTFS shapes.txt).
 */

export interface ShapeMetrics {
  coords: [number, number][];
  cumulativeMeters: number[];
  totalMeters: number;
}

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(a: [number, number], b: [number, number]): number {
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * s2 * s2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeBearingDeg(a: [number, number], b: [number, number]): number {
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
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
  const { coords, cumulativeMeters, totalMeters } = metrics;
  if (coords.length < 2 || totalMeters <= 0) return [];

  const r0 = Math.max(0, Math.min(1, startRatio));
  const r1 = Math.max(r0, Math.min(1, endRatio));
  if (r1 - r0 < 0.001) return [];

  const d0 = r0 * totalMeters;
  const d1 = r1 * totalMeters;

  const pStart = interpolateAlongShape(metrics, r0);
  const pEnd = interpolateAlongShape(metrics, r1);
  const result: [number, number][] = [[pStart.lng, pStart.lat]];

  for (let i = 0; i < coords.length; i++) {
    const d = cumulativeMeters[i];
    if (d > d0 && d < d1) {
      result.push(coords[i]);
    }
  }
  result.push([pEnd.lng, pEnd.lat]);
  return result;
}
