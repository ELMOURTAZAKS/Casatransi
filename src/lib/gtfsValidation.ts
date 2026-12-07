import type { RoutePattern, Stop } from '../types/transit';
import { haversineMeters } from './gtfsInterpolation';

export interface GtfsPatternValidation {
  patternId: string;
  lineCode: RoutePattern['lineCode'];
  status: RoutePattern['status'];
  stopCount: number;
  shapeVertexCount: number;
  routeLengthKm: number;
  avgStopSpacingM: number;
  monotonicDistances: boolean;
  hasShapeGeometry: boolean;
  warnings: string[];
}

export interface GtfsFeedSummary {
  totalPatterns: number;
  activePatterns: number;
  archivedPatterns: number;
  totalStops: number;
  totalShapeVertices: number;
  totalCorridorKm: number;
  validCount: number;
  warningCount: number;
  patternReports: GtfsPatternValidation[];
}

/**
 * Deterministic GTFS feed validation inspired by MobilityData gtfs-validator:
 * checks shape continuity, monotonic stop distances, and active/archived status.
 */
export function validateGtfsFeed(
  patterns: RoutePattern[],
  stops: Stop[]
): GtfsFeedSummary {
  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const patternReports: GtfsPatternValidation[] = [];

  for (const pat of patterns) {
    const warnings: string[] = [];
    const hasShapeGeometry = pat.geometry.length >= 2;

    if (!hasShapeGeometry) {
      warnings.push('Géométrie shapes.txt absente ou insuffisante (< 2 sommets)');
    }

    let shapeLengthM = 0;
    for (let i = 1; i < pat.geometry.length; i++) {
      shapeLengthM += haversineMeters(pat.geometry[i - 1], pat.geometry[i]);
    }

    let monotonicDistances = true;
    for (let i = 0; i < pat.stops.length; i++) {
      const ps = pat.stops[i];
      if (!stopMap.has(ps.stopId)) {
        warnings.push(`Arrêt référencé manquant dans stops.txt (${ps.stopId})`);
      }
      if (i > 0 && ps.distanceMeters <= pat.stops[i - 1].distanceMeters) {
        monotonicDistances = false;
      }
    }

    if (!monotonicDistances) {
      warnings.push('Distances cumulées stop_times non strictement croissantes');
    }

    if (pat.stops.length < 2) {
      warnings.push('Parcours avec moins de 2 arrêts');
    }

    const lastStopDistM =
      pat.stops.length > 0 ? pat.stops[pat.stops.length - 1].distanceMeters : 0;
    const effectiveLengthM = shapeLengthM > 0 ? shapeLengthM : lastStopDistM;
    const avgStopSpacingM =
      pat.stops.length > 1 ? Math.round(effectiveLengthM / (pat.stops.length - 1)) : 0;

    patternReports.push({
      patternId: pat.id,
      lineCode: pat.lineCode,
      status: pat.status,
      stopCount: pat.stops.length,
      shapeVertexCount: pat.geometry.length,
      routeLengthKm: Number((effectiveLengthM / 1000).toFixed(2)),
      avgStopSpacingM,
      monotonicDistances,
      hasShapeGeometry,
      warnings,
    });
  }

  const activePatterns = patterns.filter((p) => p.status === 'active').length;
  const archivedPatterns = patterns.filter((p) => p.status === 'archived_unserved').length;
  const totalShapeVertices = patterns.reduce((acc, p) => acc + p.geometry.length, 0);
  const totalCorridorKm = Number(
    patternReports
      .filter((r) => r.status === 'active')
      .reduce((acc, r) => acc + r.routeLengthKm, 0)
      .toFixed(1)
  );

  return {
    totalPatterns: patterns.length,
    activePatterns,
    archivedPatterns,
    totalStops: stops.length,
    totalShapeVertices,
    totalCorridorKm,
    validCount: patternReports.filter((r) => r.warnings.length === 0).length,
    warningCount: patternReports.filter((r) => r.warnings.length > 0).length,
    patternReports,
  };
}
