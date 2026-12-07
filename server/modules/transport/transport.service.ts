import { getIsoWeekdayIndex, toGtfsDateCompact } from './gtfsTime.ts';
import type {
  BusLineDetailDto,
  BusLineSummaryDto,
  PatternStopDetailDto,
  RoutePatternDetailDto,
  ScheduledTripDto,
} from './transport.dto.ts';
import type { PatternRow, RouteRow, TransportRepository } from './transport.repository.ts';

function normalizeHexColor(raw: string | null | undefined, fallback = '#2872AB'): string {
  if (!raw) return fallback;
  const clean = raw.trim().replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return fallback;
  return `#${clean.toUpperCase()}`;
}

function getModeLabel(routeType: number): string {
  if (routeType === 0) return 'Tramway';
  if (routeType === 3) return 'Bus urbain';
  return `Mode ${routeType}`;
}

export class TransportService {
  private readonly repo: TransportRepository;

  constructor(repo: TransportRepository) {
    this.repo = repo;
  }

  getRepository(): TransportRepository {
    return this.repo;
  }

  getNetworkMeta() {
    const { provenance, validation } = this.repo.getImportMetadata();
    const calendars = this.repo.listCalendars();
    return {
      provenance,
      validation,
      calendars,
    };
  }

  resolveActiveServiceIds(options: { serviceId?: string; date?: string }): string[] | undefined {
    if (options.serviceId && options.serviceId !== 'ALL') {
      return [options.serviceId];
    }
    if (options.date) {
      const compact = toGtfsDateCompact(options.date);
      const weekday = getIsoWeekdayIndex(options.date);
      if (compact && weekday !== null) {
        return this.repo.getActiveServiceIdsForCompactDate(compact, weekday);
      }
    }
    return undefined;
  }

  listLines(filters: {
    search?: string;
    serviceId?: string;
    date?: string;
  }): {
    totalCatalogCount: number;
    activeServiceIdsFilter: string[] | null;
    lines: BusLineSummaryDto[];
  } {
    const routes = this.repo.listRoutes();
    const allPatterns = this.repo.listAllPatterns();
    const tripStats = this.repo.getRouteTripStats();
    const activeServiceIds = this.resolveActiveServiceIds(filters);
    const routeCountsOnDate =
      activeServiceIds !== undefined
        ? this.repo.getRouteValidTripCountsByService(activeServiceIds)
        : undefined;
    const patternCountsOnDate =
      activeServiceIds !== undefined
        ? this.repo.getPatternTripCountsByService(activeServiceIds)
        : undefined;

    const patternsByRoute = new Map<string, PatternRow[]>();
    for (const p of allPatterns) {
      let arr = patternsByRoute.get(p.route_id);
      if (!arr) {
        arr = [];
        patternsByRoute.set(p.route_id, arr);
      }
      arr.push(p);
    }

    const q = filters.search?.trim().toLowerCase() ?? '';
    const stopMatchedRoutes = q ? this.repo.getRouteIdsMatchingStopQuery(q) : null;

    const allSummaries: BusLineSummaryDto[] = routes.map((r) =>
      this.toLineSummary(
        r,
        patternsByRoute.get(r.route_id) ?? [],
        tripStats.get(r.route_id),
        activeServiceIds,
        routeCountsOnDate?.get(r.route_id),
        patternCountsOnDate
      )
    );

    const filtered = allSummaries.filter((line) => {
      if (!q) return true;
      return (
        line.routeId.toLowerCase().includes(q) ||
        line.shortName.toLowerCase().includes(q) ||
        line.longName.toLowerCase().includes(q) ||
        line.directions.some((d) => d.headsign.toLowerCase().includes(q)) ||
        (stopMatchedRoutes?.has(line.routeId) ?? false)
      );
    });

    return {
      totalCatalogCount: allSummaries.length,
      activeServiceIdsFilter: activeServiceIds ?? null,
      lines: filtered,
    };
  }

  getLineDetail(
    lineId: string,
    options: { serviceId?: string; date?: string } = {}
  ): BusLineDetailDto | null {
    const route = this.repo.getRouteById(lineId);
    if (!route) return null;

    const patternRows = this.repo.listPatternsByRoute(route.route_id);
    const tripStats = this.repo.getRouteTripStats().get(route.route_id);
    const activeServiceIds = this.resolveActiveServiceIds(options);
    const routeCountsOnDate =
      activeServiceIds !== undefined
        ? this.repo.getRouteValidTripCountsByService(activeServiceIds)
        : undefined;
    const patternCountsOnDate =
      activeServiceIds !== undefined
        ? this.repo.getPatternTripCountsByService(activeServiceIds)
        : undefined;

    const summary = this.toLineSummary(
      route,
      patternRows,
      tripStats,
      activeServiceIds,
      routeCountsOnDate?.get(route.route_id),
      patternCountsOnDate
    );

    const patterns: RoutePatternDetailDto[] = patternRows.map((pat) => {
      const psRows = this.repo.getPatternStops(pat.pattern_id);
      const geometry = JSON.parse(pat.geometry_json) as [number, number][];
      const bounds = this.repo.getPatternDepartureBounds(pat.pattern_id, activeServiceIds);
      const totalDurationSec =
        psRows.length > 0 ? psRows[psRows.length - 1].scheduled_offset_sec : pat.median_duration_sec;

      const stops: PatternStopDetailDto[] = psRows.map((ps, idx) => {
        const prevDist = idx > 0 ? psRows[idx - 1].distance_meters : 0;
        const segmentDist = idx === 0 ? 0 : Math.max(0, ps.distance_meters - prevDist);
        return {
          sequence: ps.stop_sequence,
          stopId: ps.stop_id,
          stopCode: ps.stop_code,
          stopName: ps.stop_name,
          lat: ps.stop_lat,
          lng: ps.stop_lon,
          distanceMeters: ps.distance_meters,
          segmentDistanceMeters: segmentDist,
          scheduledOffsetSec: ps.scheduled_offset_sec,
          scheduledSegmentSec: ps.segment_sec,
          scheduledToTerminalSec: Math.max(0, totalDurationSec - ps.scheduled_offset_sec),
          observedSegmentAvgSec: null,
          observedToTerminalAvgSec: null,
          observedAvailabilityNote:
            'Indisponible — aucune archive AVL/GPS historique connectée',
        };
      });

      const speedKmh =
        pat.total_distance_meters > 0 && pat.median_duration_sec > 0
          ? Number(
              (
                (pat.total_distance_meters / 1000) /
                (pat.median_duration_sec / 3600)
              ).toFixed(1)
            )
          : null;

      return {
        patternId: pat.pattern_id,
        routeId: pat.route_id,
        directionId: pat.direction_id,
        headsign: pat.headsign,
        shapeId: pat.shape_id,
        stopCount: pat.stop_count,
        validTripCount: pat.valid_trip_count,
        validTripCountOnDate: bounds.validTripCount,
        totalDistanceMeters: pat.total_distance_meters,
        medianDurationSec: pat.median_duration_sec,
        scheduledCommercialSpeedKmh: speedKmh,
        firstDepartureSec: bounds.firstDepartureSec,
        lastDepartureSec: bounds.lastDepartureSec,
        geometry,
        stops,
      };
    });

    return {
      line: summary,
      patterns,
      calendars: this.repo.listCalendars(),
      activeServiceIdsFilter: activeServiceIds ?? null,
      dataHonesty: {
        scheduleSource: 'GTFS_STATIC_CASABUS',
        observedHistoricalAvailable: false,
        observedHistoricalNote:
          'Durées et distances issues exclusivement du GTFS statique Casablanca (mdb-3463). Aucune moyenne historique observée AVL n’est simulée ou substituée.',
      },
    };
  }

  getLineSchedule(
    lineId: string,
    options: { patternId?: string; serviceId?: string; date?: string; limit?: number }
  ): {
    routeId: string;
    patternId: string | null;
    serviceIdsFilter: string[] | null;
    trips: ScheduledTripDto[];
  } | null {
    const route = this.repo.getRouteById(lineId);
    if (!route) return null;

    const patternRows = this.repo.listPatternsByRoute(route.route_id);
    const chosenPattern =
      (options.patternId
        ? patternRows.find((p) => p.pattern_id === options.patternId)
        : patternRows[0]) ?? null;
    if (!chosenPattern) {
      return {
        routeId: route.route_id,
        patternId: null,
        serviceIdsFilter: null,
        trips: [],
      };
    }

    const activeServiceIds = this.resolveActiveServiceIds(options);
    const tripRows = this.repo.listValidTripsForPattern(
      chosenPattern.pattern_id,
      activeServiceIds,
      options.limit ?? 240
    );
    const stopTimesMap = this.repo.getStopTimesForTrips(tripRows.map((t) => t.trip_id));

    const trips: ScheduledTripDto[] = tripRows.map((t) => {
      const stopTimes = stopTimesMap.get(t.trip_id) ?? [];
      const durationSec = Math.max(0, (t.end_sec ?? 0) - (t.start_sec ?? 0));
      const dwellTotalSec = stopTimes.reduce((acc, st, i) => {
        if (i === 0 || i === stopTimes.length - 1) return acc;
        return acc + st.dwellSec;
      }, 0);
      return {
        tripId: t.trip_id,
        routeId: t.route_id,
        serviceId: t.service_id,
        directionId: t.direction_id,
        patternId: t.pattern_id ?? chosenPattern.pattern_id,
        headsign: t.trip_headsign ?? chosenPattern.headsign,
        startSec: t.start_sec ?? 0,
        endSec: t.end_sec ?? 0,
        durationSec,
        runningDurationSec: Math.max(0, durationSec - dwellTotalSec),
        dwellTotalSec,
        stopTimes,
      };
    });

    return {
      routeId: route.route_id,
      patternId: chosenPattern.pattern_id,
      serviceIdsFilter: activeServiceIds ?? null,
      trips,
    };
  }

  searchStops(query: string, limit = 80) {
    return this.repo.searchStops(query, limit);
  }

  private toLineSummary(
    route: RouteRow,
    patterns: PatternRow[],
    stats: { totalTrips: number; validTrips: number; serviceIds: Set<string> } | undefined,
    activeServiceIds: string[] | undefined,
    routeValidTripsOnDate: number | undefined,
    patternCountsOnDate: Map<string, number> | undefined
  ): BusLineSummaryDto {
    const dirIds = new Set(patterns.map((p) => p.direction_id));
    const primary = patterns[0];
    const totalTrips = stats?.totalTrips ?? 0;
    const validTrips = stats?.validTrips ?? 0;
    const serviceIds = stats ? [...stats.serviceIds].sort() : [];
    const activeOnSelectedService =
      activeServiceIds === undefined
        ? validTrips > 0
        : activeServiceIds.length > 0 &&
          activeServiceIds.some((sid) => serviceIds.includes(sid)) &&
          (routeValidTripsOnDate ?? 0) > 0;

    return {
      routeId: route.route_id,
      shortName: route.route_short_name,
      longName: route.route_long_name,
      routeType: route.route_type,
      modeLabel: getModeLabel(route.route_type),
      colorHex: normalizeHexColor(route.route_color),
      textColorHex: normalizeHexColor(route.route_text_color, '#FFFFFF'),
      agencyName: route.agency_name ?? 'Alsa (CasaBus)',
      patternCount: patterns.length,
      directionCount: dirIds.size,
      validTripCount: validTrips,
      validTripCountOnDate:
        activeServiceIds !== undefined ? (routeValidTripsOnDate ?? 0) : validTrips,
      totalTripCount: totalTrips,
      flaggedTripCount: Math.max(0, totalTrips - validTrips),
      primaryDistanceMeters: primary?.total_distance_meters ?? 0,
      primaryDurationSec: primary?.median_duration_sec ?? 0,
      activeOnSelectedService,
      serviceIds,
      directions: patterns.map((p) => ({
        directionId: p.direction_id,
        headsign: p.headsign,
        patternId: p.pattern_id,
        stopCount: p.stop_count,
        distanceMeters: p.total_distance_meters,
        medianDurationSec: p.median_duration_sec,
        validTripCount: p.valid_trip_count,
        validTripCountOnDate:
          patternCountsOnDate !== undefined
            ? (patternCountsOnDate.get(p.pattern_id) ?? 0)
            : p.valid_trip_count,
      })),
    };
  }
}
