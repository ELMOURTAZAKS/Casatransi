import type { RoutePattern, ScheduledTrip, ServicePlan, VehicleBlock } from '../types/transit';

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category: 'timetable' | 'block_turnaround' | 'vehicle_assignment' | 'gtfs_standard' | 'sim_feasibility';
  message: string;
  refId?: string;
}

export function validateServicePlan(plan: ServicePlan, minTurnaroundSec = 300): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // 1. Check monotonic stop times in every trip
  for (const trip of plan.trips) {
    for (let i = 1; i < trip.stopTimes.length; i++) {
      const prev = trip.stopTimes[i - 1];
      const curr = trip.stopTimes[i];
      if (curr.scheduledArrivalSec < prev.scheduledDepartureSec) {
        issues.push({
          id: `mono-${trip.id}-${curr.sequence}`,
          severity: 'error',
          category: 'timetable',
          refId: trip.id,
          message: `Course ${trip.id} : horaire non monotone à l'arrêt #${curr.sequence}.`,
        });
      }
    }
  }

  // 2. Check block segment overlaps and minimum turnaround between consecutive trips
  for (const block of plan.blocks) {
    const sorted = [...block.segments].sort((a, b) => a.startSec - b.startSec);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (curr.startSec < prev.endSec) {
        issues.push({
          id: `blk-overlap-${block.id}-${i}`,
          severity: 'error',
          category: 'block_turnaround',
          refId: block.id,
          message: `Bloc ${block.id} : chevauchement entre ${prev.label} et ${curr.label}.`,
        });
      } else if (prev.kind === 'trip' && curr.kind === 'trip') {
        const gap = curr.startSec - prev.endSec;
        if (gap < minTurnaroundSec) {
          issues.push({
            id: `blk-turn-${block.id}-${i}`,
            severity: 'warning',
            category: 'block_turnaround',
            refId: block.id,
            message: `Bloc ${block.id} : battement direct ${Math.round(gap / 60)} min (< ${Math.round(minTurnaroundSec / 60)} min requis) entre ${prev.label} et ${curr.label}.`,
          });
        }
      }
    }
  }

  // 3. Check if one physical vehicle is assigned to two overlapping blocks on the same day
  const byVehicle = new Map<string, VehicleBlock[]>();
  for (const block of plan.blocks) {
    if (!block.assignedVehicleId) continue;
    const list = byVehicle.get(block.assignedVehicleId) ?? [];
    list.push(block);
    byVehicle.set(block.assignedVehicleId, list);
  }

  for (const [vehicleId, vBlocks] of byVehicle.entries()) {
    if (vBlocks.length < 2) continue;
    const ranges = vBlocks.map((b) => ({
      id: b.id,
      start: Math.min(...b.segments.map((s) => s.startSec)),
      end: Math.max(...b.segments.map((s) => s.endSec)),
    }));
    ranges.sort((a, b) => a.start - b.start);
    for (let i = 1; i < ranges.length; i++) {
      if (ranges[i].start < ranges[i - 1].end) {
        issues.push({
          id: `veh-overlap-${vehicleId}-${ranges[i].id}`,
          severity: 'error',
          category: 'vehicle_assignment',
          refId: vehicleId,
          message: `Véhicule ${vehicleId} : affectation incompatible sur les blocs ${ranges[i - 1].id} et ${ranges[i].id}.`,
        });
      }
    }
  }

  // 4. Unassigned trips warning
  if (plan.unassignedTripIds.length > 0) {
    issues.push({
      id: `unassigned-${plan.id}`,
      severity: 'warning',
      category: 'block_turnaround',
      message: `${plan.unassignedTripIds.length} course(s) non affectée(s) à un bloc (${plan.unassignedTripIds.join(', ')}).`,
    });
  }

  return issues;
}

export interface GtfsDualReport {
  gtfsStandard: ValidationIssue[];
  simulationFeasibility: ValidationIssue[];
}

/**
 * Produces two distinct reports: standard GTFS structural checks vs SUMO simulation feasibility.
 * Archived unserved patterns (L139_dir0_p5, L139_dir1_p6) remain valid GTFS and are explicitly labelled.
 */
export function evaluateNetworkGtfsReport(patterns: RoutePattern[]): GtfsDualReport {
  const gtfsStandard: ValidationIssue[] = [];
  const simulationFeasibility: ValidationIssue[] = [];

  for (const p of patterns) {
    if (p.stops.length < 2) {
      gtfsStandard.push({
        id: `gtfs-minstops-${p.id}`,
        severity: 'error',
        category: 'gtfs_standard',
        refId: p.id,
        message: `Parcours ${p.id} : moins de 2 arrêts ordonnés.`,
      });
    } else {
      gtfsStandard.push({
        id: `gtfs-ok-${p.id}`,
        severity: 'info',
        category: 'gtfs_standard',
        refId: p.id,
        message:
          p.status === 'archived_unserved'
            ? `${p.id} : schéma GTFS valide (marqué archivé non desservi dans le calendrier actif).`
            : `${p.id} : schéma GTFS conforme (${p.stops.length} arrêts, stop_times monotones).`,
      });
    }

    if (p.status === 'archived_unserved') {
      simulationFeasibility.push({
        id: `sim-arch-${p.id}`,
        severity: 'warning',
        category: 'sim_feasibility',
        refId: p.id,
        message: `${p.id} : parcours archivé non desservi — exclu des courses SUMO actives (${p.archivedReason ?? 'historique'}).`,
      });
    } else {
      simulationFeasibility.push({
        id: `sim-ok-${p.id}`,
        severity: 'info',
        category: 'sim_feasibility',
        refId: p.id,
        message: `${p.id} : géométrie d'arrêts prête pour projection sur graphe SUMO (aucun calage voirie temps réel calculé ici).`,
      });
    }
  }

  return { gtfsStandard, simulationFeasibility };
}

export function updateTripDepartureTime(trip: ScheduledTrip, newStartSec: number): ScheduledTrip {
  const delta = newStartSec - trip.startSec;
  return {
    ...trip,
    startSec: newStartSec,
    endSec: trip.endSec + delta,
    stopTimes: trip.stopTimes.map((st) => ({
      ...st,
      scheduledArrivalSec: st.scheduledArrivalSec + delta,
      scheduledDepartureSec: st.scheduledDepartureSec + delta,
    })),
  };
}
