import type { TransportService } from '../transport/transport.service.ts';
import type { SchedulingService } from '../scheduling/scheduling.service.ts';

export interface StringlineTripSeriesDto {
  tripId: string;
  serviceId: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  points: {
    sequence: number;
    stopId: string;
    stopName: string;
    arrivalSec: number;
    departureSec: number;
  }[];
}

export interface LineStringlineAnalyticsDto {
  routeId: string;
  patternId: string;
  headsign: string;
  stops: { sequence: number; stopId: string; stopName: string; distanceMeters: number }[];
  trips: StringlineTripSeriesDto[];
  sourceKind: 'scheduled_gtfs_only';
  note: string;
}

export interface LineTravelProfileAnalyticsDto {
  routeId: string;
  patternId: string;
  totalDistanceMeters: number;
  medianDurationSec: number;
  scheduledCommercialSpeedKmh: number | null;
  stops: {
    sequence: number;
    stopId: string;
    stopName: string;
    distanceKm: number;
    cumulativeScheduledMin: number;
    segmentScheduledMin: number;
    segmentSpeedKmh: number | null;
    toTerminalScheduledMin: number;
  }[];
  frequencyProfile: ReturnType<SchedulingService['getLineFrequencyProfile']>;
  observedHistoricalAvailable: false;
}

export class AnalyticsService {
  private readonly transportService: TransportService;
  private readonly schedulingService: SchedulingService;

  constructor(transportService: TransportService, schedulingService: SchedulingService) {
    this.transportService = transportService;
    this.schedulingService = schedulingService;
  }

  getNetworkSummary() {
    const meta = this.transportService.getNetworkMeta();
    const catalog = this.transportService.listLines({});
    const sortedByTrips = [...catalog.lines].sort((a, b) => b.validTripCount - a.validTripCount);
    const sortedByDist = [...catalog.lines].sort(
      (a, b) => b.primaryDistanceMeters - a.primaryDistanceMeters
    );

    return {
      totalRoutes: catalog.totalCatalogCount,
      totalValidTrips: meta.validation?.counts.tripsValidMonotonic ?? 0,
      totalFlaggedTrips:
        (meta.validation?.counts.tripsNonMonotonic ?? 0) +
        (meta.validation?.counts.tripsIncompleteStops ?? 0),
      totalStops: meta.validation?.counts.stops ?? 0,
      topFrequentLines: sortedByTrips.slice(0, 8).map((l) => ({
        routeId: l.routeId,
        shortName: l.shortName,
        longName: l.longName,
        validTripCount: l.validTripCount,
        colorHex: l.colorHex,
      })),
      longestLines: sortedByDist.slice(0, 8).map((l) => ({
        routeId: l.routeId,
        shortName: l.shortName,
        longName: l.longName,
        distanceKm: Number((l.primaryDistanceMeters / 1000).toFixed(2)),
        durationMin: Math.round(l.primaryDurationSec / 60),
        colorHex: l.colorHex,
      })),
    };
  }

  getLineStringline(
    lineId: string,
    options: { patternId?: string; serviceId?: string; date?: string; limit?: number }
  ): LineStringlineAnalyticsDto | null {
    const detail = this.transportService.getLineDetail(lineId, options);
    if (!detail) return null;

    const pattern =
      (options.patternId
        ? detail.patterns.find((p) => p.patternId === options.patternId)
        : detail.patterns[0]) ?? null;
    if (!pattern) return null;

    const defaultSvc =
      options.serviceId || options.date
        ? undefined
        : detail.line.serviceIds.includes('SVC_WEEKDAY')
          ? 'SVC_WEEKDAY'
          : detail.line.serviceIds[0];

    const schedule = this.transportService.getLineSchedule(lineId, {
      patternId: pattern.patternId,
      serviceId: options.serviceId ?? defaultSvc,
      date: options.date,
      limit: options.limit ?? 140,
    });

    return {
      routeId: detail.line.routeId,
      patternId: pattern.patternId,
      headsign: pattern.headsign,
      stops: pattern.stops.map((s) => ({
        sequence: s.sequence,
        stopId: s.stopId,
        stopName: s.stopName,
        distanceMeters: s.distanceMeters,
      })),
      trips: (schedule?.trips ?? []).map((t) => ({
        tripId: t.tripId,
        serviceId: t.serviceId,
        startSec: t.startSec,
        endSec: t.endSec,
        durationSec: t.durationSec,
        points: t.stopTimes.map((st) => ({
          sequence: st.sequence,
          stopId: st.stopId,
          stopName: st.stopName,
          arrivalSec: st.arrivalSec,
          departureSec: st.departureSec,
        })),
      })),
      sourceKind: 'scheduled_gtfs_only',
      note: 'Diagramme espace-temps construit à partir des horaires théoriques GTFS validés (aucune course AVL observée connectée).',
    };
  }

  getLineTravelProfile(
    lineId: string,
    options: { patternId?: string; serviceId?: string; date?: string }
  ): LineTravelProfileAnalyticsDto | null {
    const detail = this.transportService.getLineDetail(lineId, options);
    if (!detail) return null;
    const pattern =
      (options.patternId
        ? detail.patterns.find((p) => p.patternId === options.patternId)
        : detail.patterns[0]) ?? null;
    if (!pattern) return null;

    const frequencyProfile = this.schedulingService.getLineFrequencyProfile(lineId, {
      patternId: pattern.patternId,
      serviceId: options.serviceId,
      date: options.date,
    });

    return {
      routeId: detail.line.routeId,
      patternId: pattern.patternId,
      totalDistanceMeters: pattern.totalDistanceMeters,
      medianDurationSec: pattern.medianDurationSec,
      scheduledCommercialSpeedKmh: pattern.scheduledCommercialSpeedKmh,
      stops: pattern.stops.map((s) => {
        const segSpeed =
          s.segmentDistanceMeters > 0 && s.scheduledSegmentSec > 0
            ? Number(
                (
                  (s.segmentDistanceMeters / 1000) /
                  (s.scheduledSegmentSec / 3600)
                ).toFixed(1)
              )
            : null;
        return {
          sequence: s.sequence,
          stopId: s.stopId,
          stopName: s.stopName,
          distanceKm: Number((s.distanceMeters / 1000).toFixed(2)),
          cumulativeScheduledMin: Number((s.scheduledOffsetSec / 60).toFixed(1)),
          segmentScheduledMin: Number((s.scheduledSegmentSec / 60).toFixed(1)),
          segmentSpeedKmh: segSpeed,
          toTerminalScheduledMin: Number((s.scheduledToTerminalSec / 60).toFixed(1)),
        };
      }),
      frequencyProfile,
      observedHistoricalAvailable: false,
    };
  }
}
