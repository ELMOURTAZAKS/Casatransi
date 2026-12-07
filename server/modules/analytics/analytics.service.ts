import type { DatabaseSync } from 'node:sqlite';
import type { TransportService } from '../transport/transport.service.ts';
import type { SchedulingService } from '../scheduling/scheduling.service.ts';
import type { IncidentsRepository } from '../incidents/incidents.repository.ts';
import type { IncidentDto, IncidentsSummaryDto } from '../incidents/incidents.dto.ts';
import {
  formatCompactDateFr,
  isIsoDateWithinGtfsRange,
} from '../transport/gtfsTime.ts';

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
  serviceIdsFilter: string[] | null;
  emptyReason: string | null;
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
  scheduledSampleCount: number;
  observedSampleCount: 0;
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

export interface NetworkOverviewHourlyPointDto {
  hour: number;
  hourLabel: string;
  departuresCount: number;
  activeTripsCount: number;
}

export interface NetworkOverviewLineRowDto {
  routeId: string;
  shortName: string;
  longName: string;
  colorHex: string;
  textColorHex: string;
  directionsCount: number;
  stopsCount: number;
  primaryDistanceKm: number;
  primaryDurationMin: number;
  scheduledTripsOnDate: number;
  activeTripsAtClock: number;
  avgConsecutiveHeadwayMin: number | null;
  firstDepartureSec: number | null;
  lastDepartureSec: number | null;
  serviceStatus: 'active_now' | 'scheduled_today' | 'no_service_on_date';
}

export interface NetworkOverviewDto {
  operatingDate: string;
  clockSec: number;
  serviceIdFilter: string | null;
  activeServiceIds: string[];
  feedValidity: {
    validFrom: string;
    validUntil: string;
    validFromDisplay: string;
    validUntilDisplay: string;
    isWithinFeedValidity: boolean;
    isHistoricalExpiredVsToday: boolean;
    validityNote: string;
  };
  kpis: {
    totalRoutesCount: number;
    totalStopsCount: number;
    scheduledTripsCount: number;
    activeTripsAtClockCount: number;
    activeLinesCount: number;
    linesWithServiceOnDateCount: number;
    openIncidentsCount: number;
    criticalIncidentsCount: number;
  };
  telemetryStatus: {
    available: false;
    label: string;
    note: string;
  };
  punctualityStatus: {
    available: false;
    label: string;
    note: string;
  };
  incidentsSummary: IncidentsSummaryDto;
  recentIncidents: IncidentDto[];
  hourlyProfile: NetworkOverviewHourlyPointDto[];
  lines: NetworkOverviewLineRowDto[];
}

export class AnalyticsService {
  private readonly db: DatabaseSync;
  private readonly transportService: TransportService;
  private readonly schedulingService: SchedulingService;
  private incidentsRepo: IncidentsRepository | null;

  constructor(
    db: DatabaseSync,
    transportService: TransportService,
    schedulingService: SchedulingService,
    incidentsRepo: IncidentsRepository | null = null
  ) {
    this.db = db;
    this.transportService = transportService;
    this.schedulingService = schedulingService;
    this.incidentsRepo = incidentsRepo;
  }

  setIncidentsRepository(repo: IncidentsRepository | null): void {
    this.incidentsRepo = repo;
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

  getNetworkOverview(options: {
    date?: string;
    clockSec?: number;
    serviceId?: string;
  }): NetworkOverviewDto {
    const meta = this.transportService.getNetworkMeta();
    const operatingDate = options.date ?? '2026-06-24';
    const clockSec = options.clockSec ?? 8 * 3600 + 30 * 60;
    const validFrom = meta.provenance?.validFrom ?? '20260508';
    const validUntil = meta.provenance?.validUntil ?? '20260629';
    const todayIso = new Date().toISOString().slice(0, 10);

    const isWithinFeedValidity = isIsoDateWithinGtfsRange(operatingDate, validFrom, validUntil);
    const isHistoricalExpiredVsToday = !isIsoDateWithinGtfsRange(todayIso, validFrom, validUntil);

    const resolvedIds = this.transportService.resolveActiveServiceIds({
      date: operatingDate,
      serviceId: options.serviceId,
    });
    const activeServiceIds = resolvedIds ?? [];

    const catalog = this.transportService.listLines({
      date: operatingDate,
      serviceId: options.serviceId,
    });

    const tripRows =
      activeServiceIds.length > 0
        ? (this.db
            .prepare(
              `SELECT route_id, start_sec, end_sec
               FROM trip_enrichment
               WHERE is_valid_monotonic = 1 AND start_sec IS NOT NULL AND end_sec IS NOT NULL
                 AND service_id IN (${activeServiceIds.map(() => '?').join(',')})
               ORDER BY route_id, start_sec ASC`
            )
            .all(...activeServiceIds) as { route_id: string; start_sec: number; end_sec: number }[])
        : [];

    const routeAgg = new Map<
      string,
      {
        starts: number[];
        activeNow: number;
        firstSec: number | null;
        lastSec: number | null;
      }
    >();

    let maxHour = 23;
    for (const tr of tripRows) {
      maxHour = Math.max(maxHour, Math.floor(tr.end_sec / 3600));
      let agg = routeAgg.get(tr.route_id);
      if (!agg) {
        agg = { starts: [], activeNow: 0, firstSec: null, lastSec: null };
        routeAgg.set(tr.route_id, agg);
      }
      agg.starts.push(tr.start_sec);
      if (tr.start_sec <= clockSec && tr.end_sec >= clockSec) {
        agg.activeNow += 1;
      }
      agg.firstSec = agg.firstSec === null ? tr.start_sec : Math.min(agg.firstSec, tr.start_sec);
      agg.lastSec = agg.lastSec === null ? tr.start_sec : Math.max(agg.lastSec, tr.start_sec);
    }

    const hourlyProfile: NetworkOverviewHourlyPointDto[] = [];
    for (let h = 5; h <= Math.min(27, maxHour); h++) {
      const hourStart = h * 3600;
      const hourEnd = (h + 1) * 3600;
      const midSec = hourStart + 1800;
      let departuresCount = 0;
      let activeTripsCount = 0;
      for (const tr of tripRows) {
        if (tr.start_sec >= hourStart && tr.start_sec < hourEnd) {
          departuresCount += 1;
        }
        if (tr.start_sec <= midSec && tr.end_sec >= midSec) {
          activeTripsCount += 1;
        }
      }
      const isNextDay = h >= 24;
      const dispH = h % 24;
      hourlyProfile.push({
        hour: h,
        hourLabel: isNextDay
          ? `${String(dispH).padStart(2, '0')}h (+1j)`
          : `${String(dispH).padStart(2, '0')}h`,
        departuresCount,
        activeTripsCount,
      });
    }

    const lines: NetworkOverviewLineRowDto[] = catalog.lines.map((line) => {
      const agg = routeAgg.get(line.routeId);
      const scheduledTripsOnDate = line.validTripCountOnDate;
      const activeTripsAtClock = agg?.activeNow ?? 0;

      // Compute mean consecutive departure gap (combining directions is separated by choosing primary direction or dividing by dirCount)
      let avgConsecutiveHeadwayMin: number | null = null;
      if (agg && agg.starts.length >= 2) {
        const gaps: number[] = [];
        for (let i = 1; i < agg.starts.length; i++) {
          const g = (agg.starts[i] - agg.starts[i - 1]) / 60;
          if (g > 0 && g <= 180) gaps.push(g);
        }
        if (gaps.length > 0) {
          const dirFactor = Math.max(1, line.directionCount);
          const meanGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
          avgConsecutiveHeadwayMin = Math.round(meanGap * dirFactor * 10) / 10;
        }
      }

      const serviceStatus: NetworkOverviewLineRowDto['serviceStatus'] =
        activeTripsAtClock > 0
          ? 'active_now'
          : scheduledTripsOnDate > 0
            ? 'scheduled_today'
            : 'no_service_on_date';

      return {
        routeId: line.routeId,
        shortName: line.shortName,
        longName: line.longName,
        colorHex: line.colorHex,
        textColorHex: line.textColorHex,
        directionsCount: line.directionCount,
        stopsCount: line.directions[0]?.stopCount ?? 0,
        primaryDistanceKm: Number((line.primaryDistanceMeters / 1000).toFixed(1)),
        primaryDurationMin: Math.round(line.primaryDurationSec / 60),
        scheduledTripsOnDate,
        activeTripsAtClock,
        avgConsecutiveHeadwayMin,
        firstDepartureSec: agg?.firstSec ?? null,
        lastDepartureSec: agg?.lastSec ?? null,
        serviceStatus,
      };
    });

    const activeTripsAtClockCount = lines.reduce((acc, l) => acc + l.activeTripsAtClock, 0);
    const activeLinesCount = lines.filter((l) => l.activeTripsAtClock > 0).length;
    const linesWithServiceOnDateCount = lines.filter((l) => l.scheduledTripsOnDate > 0).length;

    const incidentsSummary: IncidentsSummaryDto = this.incidentsRepo
      ? this.incidentsRepo.getSummary()
      : {
          total: 0,
          open: 0,
          acknowledged: 0,
          resolved: 0,
          closed: 0,
          activeTotal: 0,
          criticalActive: 0,
          warningActive: 0,
        };
    const recentIncidents = this.incidentsRepo
      ? this.incidentsRepo.listIncidents({ limit: 6 })
      : [];

    const validFromDisplay = formatCompactDateFr(validFrom);
    const validUntilDisplay = formatCompactDateFr(validUntil);

    const validityNote =
      activeServiceIds.length === 0
        ? `Aucun service GTFS actif le ${operatingDate}. Le jeu de données importé couvre exclusivement la période historique du ${validFromDisplay} au ${validUntilDisplay}.`
        : isWithinFeedValidity
          ? `Date d’exploitation ${operatingDate} couverte par le calendrier GTFS importé (${validFromDisplay} – ${validUntilDisplay}).`
          : `Date hors période GTFS (${validFromDisplay} – ${validUntilDisplay}).`;

    return {
      operatingDate,
      clockSec,
      serviceIdFilter: options.serviceId ?? null,
      activeServiceIds,
      feedValidity: {
        validFrom,
        validUntil,
        validFromDisplay,
        validUntilDisplay,
        isWithinFeedValidity,
        isHistoricalExpiredVsToday,
        validityNote,
      },
      kpis: {
        totalRoutesCount: catalog.totalCatalogCount,
        totalStopsCount: meta.validation?.counts.stops ?? 0,
        scheduledTripsCount: tripRows.length,
        activeTripsAtClockCount,
        activeLinesCount,
        linesWithServiceOnDateCount,
        openIncidentsCount: incidentsSummary.activeTotal,
        criticalIncidentsCount: incidentsSummary.criticalActive,
      },
      telemetryStatus: {
        available: false,
        label: 'Indisponible',
        note: 'Aucun flux AVL/GPS temps réel connecté : les comptages actifs reflètent uniquement les courses théoriques GTFS.',
      },
      punctualityStatus: {
        available: false,
        label: 'Indisponible',
        note: 'La ponctualité terrain nécessite des passages d’arrêts observés (AVL/GTFS-RT), non connectés.',
      },
      incidentsSummary,
      recentIncidents,
      hourlyProfile,
      lines,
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
      limit: options.limit ?? 200,
    });

    const trips = schedule?.trips ?? [];
    let emptyReason: string | null = null;
    if (trips.length === 0) {
      if (schedule?.serviceIdsFilter && schedule.serviceIdsFilter.length === 0) {
        emptyReason = options.date
          ? `Aucun calendrier GTFS actif le ${options.date}.`
          : 'Aucun service actif sélectionné.';
      } else {
        emptyReason = 'Aucune course planifiée trouvée pour ce sens sur le calendrier sélectionné.';
      }
    }

    return {
      routeId: detail.line.routeId,
      patternId: pattern.patternId,
      headsign: pattern.headsign,
      serviceIdsFilter: schedule?.serviceIdsFilter ?? null,
      emptyReason,
      stops: pattern.stops.map((s) => ({
        sequence: s.sequence,
        stopId: s.stopId,
        stopName: s.stopName,
        distanceMeters: s.distanceMeters,
      })),
      trips: trips.map((t) => ({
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
      note: 'Diagramme espace-temps construit à partir des horaires théoriques GTFS validés (aucune course observée connectée).',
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
      scheduledSampleCount: pattern.validTripCount,
      observedSampleCount: 0,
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
