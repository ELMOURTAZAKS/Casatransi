import type { VehicleObservation } from '../types/transit';

export interface ReconstructedVehicleState {
  vehicleId: string;
  observation: VehicleObservation | null;
  ageSec: number | null;
  state: 'observed' | 'stale' | 'not_observed_yet';
}

/**
 * Reconstructs vehicle states strictly from observations at or before replayClockSec.
 * Never interpolates or fabricates positions when observations are absent or stale.
 */
export function reconstructReplayFleetState(
  vehicleIds: string[],
  observations: VehicleObservation[],
  replayClockSec: number,
  staleThresholdSec = 180
): ReconstructedVehicleState[] {
  return vehicleIds.map((vehicleId) => {
    const valid = observations
      .filter((o) => o.vehicleId === vehicleId && o.timestampSec <= replayClockSec)
      .sort((a, b) => b.timestampSec - a.timestampSec);

    if (valid.length === 0) {
      return {
        vehicleId,
        observation: null,
        ageSec: null,
        state: 'not_observed_yet',
      };
    }

    const latest = valid[0];
    const ageSec = replayClockSec - latest.timestampSec;
    return {
      vehicleId,
      observation: latest,
      ageSec,
      state: ageSec > staleThresholdSec ? 'stale' : 'observed',
    };
  });
}
