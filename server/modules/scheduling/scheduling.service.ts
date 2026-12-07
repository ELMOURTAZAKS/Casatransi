import type { DatabaseSync } from 'node:sqlite';
import * as turf from '@turf/turf';
import type { TransportService } from '../transport/transport.service.ts';
import type { TripRow } from '../transport/transport.repository.ts';

export interface HourlyFrequencyBucket {
  hour: number;
  hourLabel: string;
  departureCount: number;
  avgHeadwayMin: number | null;
}

export interface LineFrequencyProfileDto {
  routeId: string;
  patternId: string;
  serviceIdsFilter: string[] | null;
  totalDepartures: number;
  firstDepartureSec: number | null;
  lastDepartureSec: number | null;
  peakHeadwayMin: number | null;
  overallAvgHeadwayMin: number | null;
  hourlyBuckets: HourlyFrequencyBucket[];
}

export interface ScheduledAnimatedVehicleDto {
  vehicleKey: string;
  tripId: string;
  routeId: string;
  shortName: string;
  colorHex: string;
  patternId: string;
  directionId: number;
  headsign: string;
  serviceId: string;
  clockSec: number;
  tripStartSec: number;
  tripEndSec: number;
  progressRatio: number;
  lat: number;
  lng: number;
  bearing: number;
  currentStopSeq: number;
  currentStopName: string;
  nextStopSeq: number;
  nextStopName: string;
  nextStopArrivalSec: number;
  terminalArrivalSec: number;
  etaToNextStopSec: number;
  etaToTerminalSec: number;
  sourceKind: 'scheduled_gtfs_animation';
  isLiveGps: false;
  isSimulatedSumo: false;
}

export class SchedulingService {
  private readonly db: DatabaseSync;
  private readonly transportService: TransportService;

  constructor(db: DatabaseSync, transportService: TransportService) {
    this.db = db;
    this.transportService = transportService;
  }

  getLineFrequencyProfile(
    lineId: string,
    options: { patternId?: string; serviceId?: string; date?: string }
  ): LineFrequencyProfileDto | null {
    const detail = this.transportService.getLineDetail(lineId, options);
    if (!detail) return null;

    const pattern =
      (options.patternId
        ? detail.patterns.find((p) => p.patternId === options.patternId)
        : detail.patterns[0]) ?? null;
    if (!pattern) return null;

    const serviceIds = this.transportService.resolveActiveServiceIds(options);
    let trips: { start_sec: number }[];
    if (serviceIds && serviceIds.length > 0) {
      const ph = serviceIds.map(() => '?').join(',');
      trips = this.db
        .prepare(
          `SELECT start_sec FROM trip_enrichment
           WHERE pattern_id = ? AND is_valid_monotonic = 1 AND start_sec IS NOT NULL AND service_id IN (${ph})
           ORDER BY start_sec ASC`
        )
        .all(pattern.patternId, ...serviceIds) as { start_sec: number }[];
    } else {
      const defaultSvc = detail.line.serviceIds.includes('SVC_WEEKDAY')
        ? 'SVC_WEEKDAY'
        : detail.line.serviceIds[0];
      trips = defaultSvc
        ? (this.db
            .prepare(
              `SELECT start_sec FROM trip_enrichment
               WHERE pattern_id = ? AND is_valid_monotonic = 1 AND start_sec IS NOT NULL AND service_id = ?
               ORDER BY start_sec ASC`
            )
            .all(pattern.patternId, defaultSvc) as { start_sec: number }[])
        : [];
    }

    const bucketCounts = new Map<number, number>();
    const minHour = 5;
    const maxHour = trips.reduce((mx, t) => Math.max(mx, Math.floor(t.start_sec / 3600)), 23);

    for (let h = minHour; h <= Math.max(23, maxHour); h++) {
      bucketCounts.set(h, 0);
    }
    for (const t of trips) {
      const h = Math.floor(t.start_sec / 3600);
      bucketCounts.set(h, (bucketCounts.get(h) ?? 0) + 1);
    }

    const hourlyBuckets: HourlyFrequencyBucket[] = [...bucketCounts.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([hour, count]) => ({
        hour,
        hourLabel: `${String(hour).padStart(2, '0')}h`,
        departureCount: count,
        avgHeadwayMin: count > 0 ? Math.round((60 / count) * 10) / 10 : null,
      }));

    const gapsMin: number[] = [];
    for (let i = 1; i < trips.length; i++) {
      const g = (trips[i].start_sec - trips[i - 1].start_sec) / 60;
      if (g > 0 && g <= 180) gapsMin.push(g);
    }

    const overallAvgHeadwayMin =
      gapsMin.length > 0
        ? Math.round((gapsMin.reduce((a, b) => a + b, 0) / gapsMin.length) * 10) / 10
        : null;
    const peakBuckets = hourlyBuckets.filter((b) => b.avgHeadwayMin !== null && b.departureCount >= 2);
    const peakHeadwayMin =
      peakBuckets.length > 0
        ? Math.min(...peakBuckets.map((b) => b.avgHeadwayMin as number))
        : overallAvgHeadwayMin;

    const effectiveFilter =
      serviceIds ??
      (detail.line.serviceIds.includes('SVC_WEEKDAY')
        ? ['SVC_WEEKDAY']
        : detail.line.serviceIds.slice(0, 1));

    return {
      routeId: detail.line.routeId,
      patternId: pattern.patternId,
      serviceIdsFilter: effectiveFilter,
      totalDepartures: trips.length,
      firstDepartureSec: trips[0]?.start_sec ?? null,
      lastDepartureSec: trips[trips.length - 1]?.start_sec ?? null,
      peakHeadwayMin,
      overallAvgHeadwayMin,
      hourlyBuckets,
    };
  }

  /**
   * Computes scheduled timetable vehicle positions along GTFS street shapes
   * using Turf.js geodesic interpolation between consecutive scheduled stop times.
   * Explicitly tagged as theoretical schedule animation (never live GPS).
   */
  getScheduledAnimatedVehicles(options: {
    lineId?: string;
    patternId?: string;
    serviceId?: string;
    date?: string;
    clockSec: number;
    limit?: number;
  }): {
    clockSec: number;
    serviceIdUsed: string;
    sourceKind: 'scheduled_gtfs_animation';
    note: string;
    vehicles: ScheduledAnimatedVehicleDto[];
  } {
    const resolvedIds = this.transportService.resolveActiveServiceIds(options);
    const serviceIdUsed = resolvedIds?.[0] ?? 'SVC_WEEKDAY';
    const limit = Math.min(80, Math.max(1, options.limit ?? 50));

    const whereClauses = [
      'te.is_valid_monotonic = 1',
      'te.service_id = ?',
      'te.start_sec <= ?',
      'te.end_sec >= ?',
    ];
    const params: (string | number)[] = [serviceIdUsed, options.clockSec, options.clockSec];

    if (options.patternId) {
      whereClauses.push('te.pattern_id = ?');
      params.push(options.patternId);
    } else if (options.lineId) {
      whereClauses.push('UPPER(te.route_id) = UPPER(?)');
      params.push(options.lineId);
    }

    const activeTrips = this.db
      .prepare(
        `SELECT t.trip_id, t.route_id, t.service_id, COALESCE(t.direction_id, 0) as direction_id,
                t.trip_headsign, te.pattern_id, te.start_sec, te.end_sec,
                COALESCE(r.route_short_name, r.route_id) as route_short_name, r.route_color,
                rp.geometry_json, rp.total_distance_meters
         FROM trip_enrichment te
         JOIN trips t ON te.trip_id = t.trip_id
         JOIN routes r ON t.route_id = r.route_id
         JOIN route_patterns rp ON te.pattern_id = rp.pattern_id
         WHERE ${whereClauses.join(' AND ')}
         ORDER BY t.route_id, direction_id, te.start_sec
         LIMIT ?`
      )
      .all(...params, limit) as unknown as (TripRow & {
      route_short_name: string;
      route_color: string | null;
      geometry_json: string;
      total_distance_meters: number;
    })[];

    if (activeTrips.length === 0) {
      return {
        clockSec: options.clockSec,
        serviceIdUsed,
        sourceKind: 'scheduled_gtfs_animation',
        note: 'Animation horaire théorique GTFS (aucune course planifiée active à cet instant).',
        vehicles: [],
      };
    }

    const tripIds = activeTrips.map((t) => t.trip_id);
    const ph = tripIds.map(() => '?').join(',');
    const stopTimesRows = this.db
      .prepare(
        `SELECT st.trip_id, st.stop_sequence, COALESCE(st.stop_id, '') as stop_id,
                COALESCE(s.stop_name, st.stop_id, '') as stop_name,
                COALESCE(st.arrival_timestamp, 0) as arrival_sec,
                COALESCE(st.departure_timestamp, 0) as departure_sec,
                ps.distance_meters
         FROM stop_times st
         JOIN stops s ON st.stop_id = s.stop_id
         JOIN trip_enrichment te ON st.trip_id = te.trip_id
         LEFT JOIN pattern_stops ps ON ps.pattern_id = te.pattern_id AND ps.stop_id = st.stop_id AND ps.stop_sequence = st.stop_sequence
         WHERE st.trip_id IN (${ph})
         ORDER BY st.trip_id, st.stop_sequence`
      )
      .all(...tripIds) as {
      trip_id: string;
      stop_sequence: number;
      stop_id: string;
      stop_name: string;
      arrival_sec: number;
      departure_sec: number;
      distance_meters: number | null;
    }[];

    const stByTrip = new Map<string, typeof stopTimesRows>();
    for (const row of stopTimesRows) {
      let arr = stByTrip.get(row.trip_id);
      if (!arr) {
        arr = [];
        stByTrip.set(row.trip_id, arr);
      }
      arr.push(row);
    }

    const vehicles: ScheduledAnimatedVehicleDto[] = [];

    for (const trip of activeTrips) {
      const sts = stByTrip.get(trip.trip_id);
      if (!sts || sts.length < 2) continue;

      const geometry = JSON.parse(trip.geometry_json) as [number, number][];
      if (geometry.length < 2) continue;
      const line = turf.lineString(geometry);
      const lineLenM = turf.length(line, { units: 'meters' });
      if (lineLenM <= 0) continue;

      let curIdx = 0;
      for (let i = 0; i < sts.length - 1; i++) {
        if (options.clockSec >= sts[i].departure_sec && options.clockSec <= sts[i + 1].arrival_sec) {
          curIdx = i;
          break;
        }
        if (options.clockSec > sts[i + 1].arrival_sec) {
          curIdx = Math.min(sts.length - 2, i + 1);
        }
      }

      const curStop = sts[curIdx];
      const nextStop = sts[Math.min(sts.length - 1, curIdx + 1)];
      const terminalStop = sts[sts.length - 1];

      const segDur = Math.max(1, nextStop.arrival_sec - curStop.departure_sec);
      const segFrac = Math.max(
        0,
        Math.min(1, (options.clockSec - curStop.departure_sec) / segDur)
      );

      const dStart =
        curStop.distance_meters ??
        (curIdx / Math.max(1, sts.length - 1)) * lineLenM;
      const dEnd =
        nextStop.distance_meters ??
        ((curIdx + 1) / Math.max(1, sts.length - 1)) * lineLenM;

      const distAlongM = Math.max(
        0,
        Math.min(lineLenM, dStart + (dEnd - dStart) * segFrac)
      );
      const progressRatio = Math.max(0, Math.min(1, distAlongM / lineLenM));

      const ptNow = turf.along(line, distAlongM, { units: 'meters' });
      const ptAhead = turf.along(
        line,
        Math.min(lineLenM, distAlongM + 25),
        { units: 'meters' }
      );
      const bearingDeg =
        distAlongM + 5 < lineLenM
          ? (turf.bearing(ptNow, ptAhead) + 360) % 360
          : 0;

      const colorHex =
        trip.route_color && /^[0-9A-Fa-f]{6}$/.test(trip.route_color)
          ? `#${trip.route_color.toUpperCase()}`
          : '#2872AB';

      vehicles.push({
        vehicleKey: `SCH-${trip.trip_id}`,
        tripId: trip.trip_id,
        routeId: trip.route_id,
        shortName: trip.route_short_name,
        colorHex,
        patternId: trip.pattern_id ?? '',
        directionId: trip.direction_id,
        headsign: trip.trip_headsign ?? '',
        serviceId: trip.service_id,
        clockSec: options.clockSec,
        tripStartSec: trip.start_sec ?? sts[0].departure_sec,
        tripEndSec: trip.end_sec ?? terminalStop.arrival_sec,
        progressRatio,
        lat: ptNow.geometry.coordinates[1],
        lng: ptNow.geometry.coordinates[0],
        bearing: Math.round(bearingDeg),
        currentStopSeq: curStop.stop_sequence,
        currentStopName: curStop.stop_name,
        nextStopSeq: nextStop.stop_sequence,
        nextStopName: nextStop.stop_name,
        nextStopArrivalSec: nextStop.arrival_sec,
        terminalArrivalSec: terminalStop.arrival_sec,
        etaToNextStopSec: Math.max(0, nextStop.arrival_sec - options.clockSec),
        etaToTerminalSec: Math.max(0, terminalStop.arrival_sec - options.clockSec),
        sourceKind: 'scheduled_gtfs_animation',
        isLiveGps: false,
        isSimulatedSumo: false,
      });
    }

    return {
      clockSec: options.clockSec,
      serviceIdUsed,
      sourceKind: 'scheduled_gtfs_animation',
      note: 'Animation horaire théorique dérivée exclusivement des horaires et tracés GTFS statiques (non issue de GPS temps réel ni de simulation SUMO).',
      vehicles,
    };
  }
}
