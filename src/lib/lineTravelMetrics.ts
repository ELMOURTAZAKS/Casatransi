import { computeCommonStopHeadway, type CommonStopHeadway } from './headwayMetrics';
import type { RoutePattern, StopPassageEvent, VehicleObservation } from '../types/transit';

export interface PatternStopTravelMetric {
  stopId: string;
  sequence: number;
  distanceMeters: number;
  segmentDistanceMeters: number;
  scheduledOffsetSec: number;
  scheduledSegmentSec: number;
  observedSegmentAvgSec: number | null;
  observedSegmentSampleCount: number;
  scheduledToTerminalSec: number;
  observedToTerminalAvgSec: number | null;
  observedToTerminalSampleCount: number;
  observedAvgDwellSec: number | null;
  observedAvgBoardings: number | null;
}

export interface PatternTravelBreakdown {
  patternId: string;
  totalDistanceMeters: number;
  scheduledTripDurationSec: number;
  observedTripDurationAvgSec: number | null;
  observedTripSampleCount: number;
  scheduledCommercialSpeedKmh: number | null;
  stops: PatternStopTravelMetric[];
}

export interface PatternOperationalSummary {
  patternId: string;
  activeVehicleCount: number;
  meanOccupancyPct: number | null;
  maxOccupancyPct: number | null;
  peakVehicleId: string | null;
  measuredStopId: string | null;
  headway: CommonStopHeadway | null;
}

/**
 * Computes ordered stop-to-stop travel times, stop-to-terminal remaining times,
 * and complete trip duration for a route pattern.
 *
 * Observed metrics are computed strictly from completed StopPassageEvent pairs
 * belonging to the same tripId (with optional causal as-of boundary simClockSec).
 * Never fabricates averages when sample count is zero.
 */
export function computePatternStopTravelBreakdown(
  pattern: RoutePattern,
  stopEvents: StopPassageEvent[],
  simClockSec?: number
): PatternTravelBreakdown {
  const orderedStops = [...pattern.stops].sort((a, b) => a.sequence - b.sequence);
  if (orderedStops.length === 0) {
    return {
      patternId: pattern.id,
      totalDistanceMeters: 0,
      scheduledTripDurationSec: 0,
      observedTripDurationAvgSec: null,
      observedTripSampleCount: 0,
      scheduledCommercialSpeedKmh: null,
      stops: [],
    };
  }

  const relevantEvents = stopEvents.filter(
    (e) =>
      e.patternId === pattern.id &&
      (simClockSec === undefined || e.observedSec <= simClockSec)
  );

  // Map: tripId -> Map<sequence, StopPassageEvent>
  const eventsByTrip = new Map<string, Map<number, StopPassageEvent>>();
  // Map: sequence -> StopPassageEvent[]
  const eventsBySeq = new Map<number, StopPassageEvent[]>();

  for (const ev of relevantEvents) {
    let tripMap = eventsByTrip.get(ev.tripId);
    if (!tripMap) {
      tripMap = new Map<number, StopPassageEvent>();
      eventsByTrip.set(ev.tripId, tripMap);
    }
    tripMap.set(ev.sequence, ev);

    const seqList = eventsBySeq.get(ev.sequence) ?? [];
    seqList.push(ev);
    eventsBySeq.set(ev.sequence, seqList);
  }

  const firstStop = orderedStops[0];
  const terminalStop = orderedStops[orderedStops.length - 1];
  const totalDistanceMeters = Math.max(0, terminalStop.distanceMeters - firstStop.distanceMeters);
  const scheduledTripDurationSec = Math.max(
    0,
    terminalStop.scheduledOffsetSec - firstStop.scheduledOffsetSec
  );

  const scheduledCommercialSpeedKmh =
    scheduledTripDurationSec > 0 && totalDistanceMeters > 0
      ? Number(((totalDistanceMeters / 1000) / (scheduledTripDurationSec / 3600)).toFixed(1))
      : null;

  const stopMetrics: PatternStopTravelMetric[] = orderedStops.map((ps, idx) => {
    const prev = idx > 0 ? orderedStops[idx - 1] : null;
    const segmentDistanceMeters = prev
      ? Math.max(0, ps.distanceMeters - prev.distanceMeters)
      : 0;
    const scheduledSegmentSec = prev
      ? Math.max(0, ps.scheduledOffsetSec - prev.scheduledOffsetSec)
      : 0;
    const scheduledToTerminalSec = Math.max(
      0,
      terminalStop.scheduledOffsetSec - ps.scheduledOffsetSec
    );

    // Observed inter-stop segment duration (prev -> current)
    let observedSegmentAvgSec: number | null = null;
    let observedSegmentSampleCount = 0;
    if (prev) {
      const segDurations: number[] = [];
      for (const tripMap of eventsByTrip.values()) {
        const prevEv = tripMap.get(prev.sequence);
        const curEv = tripMap.get(ps.sequence);
        if (prevEv && curEv && curEv.observedSec >= prevEv.observedSec) {
          segDurations.push(curEv.observedSec - prevEv.observedSec);
        }
      }
      if (segDurations.length > 0) {
        observedSegmentSampleCount = segDurations.length;
        observedSegmentAvgSec = Math.round(
          segDurations.reduce((a, b) => a + b, 0) / segDurations.length
        );
      }
    }

    // Observed remaining time from this stop to terminal
    let observedToTerminalAvgSec: number | null = null;
    let observedToTerminalSampleCount = 0;
    if (ps.sequence === terminalStop.sequence) {
      observedToTerminalAvgSec = 0;
      observedToTerminalSampleCount = (eventsBySeq.get(terminalStop.sequence) ?? []).length;
    } else {
      const remDurations: number[] = [];
      for (const tripMap of eventsByTrip.values()) {
        const curEv = tripMap.get(ps.sequence);
        const termEv = tripMap.get(terminalStop.sequence);
        if (curEv && termEv && termEv.observedSec >= curEv.observedSec) {
          remDurations.push(termEv.observedSec - curEv.observedSec);
        }
      }
      if (remDurations.length > 0) {
        observedToTerminalSampleCount = remDurations.length;
        observedToTerminalAvgSec = Math.round(
          remDurations.reduce((a, b) => a + b, 0) / remDurations.length
        );
      }
    }

    const stopEvs = eventsBySeq.get(ps.sequence) ?? [];
    const observedAvgDwellSec =
      stopEvs.length > 0
        ? Math.round(stopEvs.reduce((acc, e) => acc + e.dwellSec, 0) / stopEvs.length)
        : null;
    const observedAvgBoardings =
      stopEvs.length > 0
        ? Math.round(stopEvs.reduce((acc, e) => acc + e.boardings, 0) / stopEvs.length)
        : null;

    return {
      stopId: ps.stopId,
      sequence: ps.sequence,
      distanceMeters: ps.distanceMeters,
      segmentDistanceMeters,
      scheduledOffsetSec: ps.scheduledOffsetSec,
      scheduledSegmentSec,
      observedSegmentAvgSec,
      observedSegmentSampleCount,
      scheduledToTerminalSec,
      observedToTerminalAvgSec,
      observedToTerminalSampleCount,
      observedAvgDwellSec,
      observedAvgBoardings,
    };
  });

  // Complete trip observed duration = first stop to terminal stop
  const fullTripDurations: number[] = [];
  for (const tripMap of eventsByTrip.values()) {
    const startEv = tripMap.get(firstStop.sequence);
    const endEv = tripMap.get(terminalStop.sequence);
    if (startEv && endEv && endEv.observedSec >= startEv.observedSec) {
      fullTripDurations.push(endEv.observedSec - startEv.observedSec);
    }
  }

  const observedTripDurationAvgSec =
    fullTripDurations.length > 0
      ? Math.round(fullTripDurations.reduce((a, b) => a + b, 0) / fullTripDurations.length)
      : null;

  return {
    patternId: pattern.id,
    totalDistanceMeters,
    scheduledTripDurationSec,
    observedTripDurationAvgSec,
    observedTripSampleCount: fullTripDurations.length,
    scheduledCommercialSpeedKmh,
    stops: stopMetrics,
  };
}

/**
 * Computes active occupancy and common-stop headway metrics for a specific pattern.
 */
export function computePatternHeadwayAndOccupancy(
  pattern: RoutePattern,
  observations: VehicleObservation[],
  stopEvents: StopPassageEvent[],
  simClockSec: number,
  preferredStopId?: string | null
): PatternOperationalSummary {
  const patternObs = observations.filter((o) => o.patternId === pattern.id);
  const activeVehicleCount = patternObs.length;

  let meanOccupancyPct: number | null = null;
  let maxOccupancyPct: number | null = null;
  let peakVehicleId: string | null = null;

  if (patternObs.length > 0) {
    meanOccupancyPct = Math.round(
      patternObs.reduce((acc, o) => acc + o.occupancyPct, 0) / patternObs.length
    );
    const peak = patternObs.reduce((best, cur) =>
      cur.occupancyPct > best.occupancyPct ? cur : best
    );
    maxOccupancyPct = peak.occupancyPct;
    peakVehicleId = peak.vehicleId;
  }

  let measuredStopId: string | null = null;
  if (preferredStopId && pattern.stops.some((s) => s.stopId === preferredStopId)) {
    measuredStopId = preferredStopId;
  } else if (pattern.stops.length > 0) {
    measuredStopId = pattern.stops[Math.min(2, pattern.stops.length - 1)].stopId;
  }

  const headway = measuredStopId
    ? computeCommonStopHeadway(
        stopEvents,
        pattern.id,
        measuredStopId,
        pattern.targetHeadwaySec,
        simClockSec
      )
    : null;

  return {
    patternId: pattern.id,
    activeVehicleCount,
    meanOccupancyPct,
    maxOccupancyPct,
    peakVehicleId,
    measuredStopId,
    headway,
  };
}
