import type { OperationalStatus, StopPassageEvent } from '../types/transit';

export interface CommonStopHeadway {
  stopId: string;
  patternId: string;
  targetHeadwaySec: number;
  measuredHeadwaySec: number | null;
  leadingVehicleId: string | null;
  trailingVehicleId: string | null;
  deltaFromTargetSec: number | null;
  classification: 'nominal' | 'bunching_warning' | 'bunching_critical' | 'gap_warning' | 'gap_critical' | 'insufficient_data';
}

/**
 * Computes measured headway strictly at a common stop from observed stop passage events.
 * Never infers headway from spatial marker distances.
 */
export function computeCommonStopHeadway(
  events: StopPassageEvent[],
  patternId: string,
  stopId: string,
  targetHeadwaySec: number,
  asOfSec: number
): CommonStopHeadway {
  const matching = events
    .filter((e) => e.patternId === patternId && e.stopId === stopId && e.observedSec <= asOfSec)
    .sort((a, b) => b.observedSec - a.observedSec);

  if (matching.length < 2) {
    return {
      stopId,
      patternId,
      targetHeadwaySec,
      measuredHeadwaySec: null,
      leadingVehicleId: matching[0]?.vehicleId ?? null,
      trailingVehicleId: null,
      deltaFromTargetSec: null,
      classification: 'insufficient_data',
    };
  }

  const latest = matching[0];
  const previous = matching[1];
  const measured = latest.observedSec - previous.observedSec;
  const delta = measured - targetHeadwaySec;

  let classification: CommonStopHeadway['classification'] = 'nominal';
  if (measured <= targetHeadwaySec * 0.45) {
    classification = 'bunching_critical';
  } else if (measured <= targetHeadwaySec * 0.65) {
    classification = 'bunching_warning';
  } else if (measured >= targetHeadwaySec * 1.65) {
    classification = 'gap_critical';
  } else if (measured >= targetHeadwaySec * 1.35) {
    classification = 'gap_warning';
  }

  return {
    stopId,
    patternId,
    targetHeadwaySec,
    measuredHeadwaySec: measured,
    leadingVehicleId: previous.vehicleId,
    trailingVehicleId: latest.vehicleId,
    deltaFromTargetSec: delta,
    classification,
  };
}

export function classifyDeviationStatus(deviationSec: number): OperationalStatus {
  const abs = Math.abs(deviationSec);
  if (abs >= 420) return 'critical'; // >= 7 min
  if (abs >= 180) return 'warning'; // >= 3 min
  return 'normal';
}
