import type { DatabaseSync } from 'node:sqlite';
import * as turf from '@turf/turf';
import type { TransportService } from '../transport/transport.service.ts';
import type { TripRow } from '../transport/transport.repository.ts';
import type { IncidentsRepository } from '../incidents/incidents.repository.ts';
import type { IncidentDto } from '../incidents/incidents.dto.ts';

export interface HourlyFrequencyBucket {
  hour: number;
  hourLabel: string;
  departureCount: number;
  consecutiveHeadwayMin: number | null;
  hourlyRateHeadwayMin: number | null;
  avgHeadwayMin: number | null;
}

export interface LineFrequencyProfileDto {
  routeId: string;
  patternId: string;
  serviceIdsFilter: string[];
  calendarScopeLabel: string;
  totalDepartures: number;
  firstDepartureSec: number | null;
  lastDepartureSec: number | null;
  peakHeadwayMin: number | null;
  overallAvgHeadwayMin: number | null;
  emptyReason: string | null;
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

export interface TripDetailStopRowDto {
  sequence: number;
  stopId: string;
  stopCode: string | null;
  stopName: string;
  lat: number;
  lng: number;
  arrivalSec: number;
  departureSec: number;
  dwellSec: number;
  runningFromPrevSec: number;
  distanceMeters: number | null;
  isPassed: boolean;
  isNext: boolean;
}

export interface TripDetailDto {
  tripId: string;
  routeId: string;
  shortName: string;
  longName: string;
  colorHex: string;
  serviceId: string;
  directionId: number;
  headsign: string;
  patternId: string | null;
  isValidMonotonic: boolean;
  startSec: number;
  endSec: number;
  durationSec: number;
  runningDurationSec: number;
  dwellTotalSec: number;
  totalDistanceMeters: number;
  clockSec: number;
  statusAtClock: 'scheduled_not_started' | 'in_service_theoretical' | 'completed_theoretical';
  progressRatio: number;
  position: {
    lat: number;
    lng: number;
    bearing: number;
  } | null;
  previousStop: TripDetailStopRowDto | null;
  nextStop: TripDetailStopRowDto | null;
  terminalStop: TripDetailStopRowDto | null;
  etaToNextStopSec: number | null;
  etaToTerminalSec: number | null;
  geometry: [number, number][];
  stopTimes: TripDetailStopRowDto[];
  linkedIncidents: IncidentDto[];
  telemetryHonesty: {
    telemetryAvailable: false;
    sourceLabel: string;
    physicalVehicleId: null;
    plateNumber: null;
    realSpeedKmh: null;
    occupancyPct: null;
    note: string;
  };
}

export class SchedulingService {
  private readonly db: DatabaseSync;
  private readonly transportService: TransportService;
  private incidentsRepo: IncidentsRepository | null;

  constructor(
    db: DatabaseSync,
    transportService: TransportService,
    incidentsRepo: IncidentsRepository | null = null
  ) {
    this.db = db;
    this.transportService = transportService;
    this.incidentsRepo = incidentsRepo;
  }

  setIncidentsRepository(repo: IncidentsRepository | null): void {
    this.incidentsRepo = repo;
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

    const resolvedIds = this.transportService.resolveActiveServiceIds(options);

    // If caller gave an explicit date with zero active services, return 0 departures honestly
    let effectiveServiceIds: string[];
    let emptyReason: string | null = null;
    if (resolvedIds !== undefined) {
      effectiveServiceIds = resolvedIds;
      if (effectiveServiceIds.length === 0) {
        emptyReason = options.date
          ? `Aucun calendrier GTFS actif pour la date ${options.date}.`
          : 'Aucun calendrier sélectionné.';
      }
    } else {
      const defaultSvc = detail.line.serviceIds.includes('SVC_WEEKDAY')
        ? 'SVC_WEEKDAY'
        : detail.line.serviceIds[0];
      effectiveServiceIds = defaultSvc ? [defaultSvc] : [];
      if (effectiveServiceIds.length === 0) {
        emptyReason = 'Aucun calendrier disponible pour cette ligne.';
      }
    }

    const trips =
      effectiveServiceIds.length > 0
        ? (this.db
            .prepare(
              `SELECT start_sec FROM trip_enrichment
               WHERE pattern_id = ? AND is_valid_monotonic = 1 AND start_sec IS NOT NULL
                 AND service_id IN (${effectiveServiceIds.map(() => '?').join(',')})
               ORDER BY start_sec ASC`
            )
            .all(pattern.patternId, ...effectiveServiceIds) as { start_sec: number }[])
        : [];

    if (trips.length === 0 && !emptyReason) {
      emptyReason = `Aucune course planifiée pour ce sens sur ${effectiveServiceIds.join(', ')}.`;
    }

    const bucketStarts = new Map<number, number[]>();
    const minHour = trips.length > 0 ? Math.min(5, Math.floor(trips[0].start_sec / 3600)) : 5;
    const maxHour = trips.reduce((mx, t) => Math.max(mx, Math.floor(t.start_sec / 3600)), 23);

    for (let h = minHour; h <= Math.max(23, maxHour); h++) {
      bucketStarts.set(h, []);
    }
    for (const t of trips) {
      const h = Math.floor(t.start_sec / 3600);
      const list = bucketStarts.get(h) ?? [];
      list.push(t.start_sec);
      bucketStarts.set(h, list);
    }

    const allGapsMin: number[] = [];
    const gapsByHour = new Map<number, number[]>();
    for (let i = 1; i < trips.length; i++) {
      const gapMin = (trips[i].start_sec - trips[i - 1].start_sec) / 60;
      if (gapMin > 0 && gapMin <= 180) {
        allGapsMin.push(gapMin);
        const targetHour = Math.floor(trips[i].start_sec / 3600);
        const arr = gapsByHour.get(targetHour) ?? [];
        arr.push(gapMin);
        gapsByHour.set(targetHour, arr);
      }
    }

    const hourlyBuckets: HourlyFrequencyBucket[] = [...bucketStarts.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([hour, starts]) => {
        const count = starts.length;
        const hGaps = gapsByHour.get(hour) ?? [];
        const consecutiveHeadwayMin =
          hGaps.length > 0
            ? Math.round((hGaps.reduce((a, b) => a + b, 0) / hGaps.length) * 10) / 10
            : null;
        const hourlyRateHeadwayMin = count > 0 ? Math.round((60 / count) * 10) / 10 : null;
        const isNextDay = hour >= 24;
        const displayH = hour % 24;
        return {
          hour,
          hourLabel: isNextDay
            ? `${String(displayH).padStart(2, '0')}h (+1j)`
            : `${String(displayH).padStart(2, '0')}h`,
          departureCount: count,
          consecutiveHeadwayMin,
          hourlyRateHeadwayMin,
          avgHeadwayMin: consecutiveHeadwayMin ?? hourlyRateHeadwayMin,
        };
      });

    const overallAvgHeadwayMin =
      allGapsMin.length > 0
        ? Math.round((allGapsMin.reduce((a, b) => a + b, 0) / allGapsMin.length) * 10) / 10
        : null;

    const peakBuckets = hourlyBuckets.filter(
      (b) => b.consecutiveHeadwayMin !== null && b.departureCount >= 2
    );
    const peakHeadwayMin =
      peakBuckets.length > 0
        ? Math.min(...peakBuckets.map((b) => b.consecutiveHeadwayMin as number))
        : overallAvgHeadwayMin;

    const calendarScopeLabel =
      effectiveServiceIds.length > 0
        ? effectiveServiceIds.join(' · ')
        : 'Aucun service actif';

    return {
      routeId: detail.line.routeId,
      patternId: pattern.patternId,
      serviceIdsFilter: effectiveServiceIds,
      calendarScopeLabel,
      totalDepartures: trips.length,
      firstDepartureSec: trips[0]?.start_sec ?? null,
      lastDepartureSec: trips[trips.length - 1]?.start_sec ?? null,
      peakHeadwayMin,
      overallAvgHeadwayMin,
      emptyReason,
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
    serviceIdsUsed: string[];
    sourceKind: 'scheduled_gtfs_animation';
    note: string;
    vehicles: ScheduledAnimatedVehicleDto[];
  } {
    const resolvedIds = this.transportService.resolveActiveServiceIds(options);
    const serviceIdsUsed =
      resolvedIds !== undefined ? resolvedIds : ['SVC_WEEKDAY'];
    const serviceIdUsed = serviceIdsUsed[0] ?? 'NONE';
    const limit = Math.min(150, Math.max(1, options.limit ?? 80));

    if (serviceIdsUsed.length === 0) {
      return {
        clockSec: options.clockSec,
        serviceIdUsed: 'NONE',
        serviceIdsUsed: [],
        sourceKind: 'scheduled_gtfs_animation',
        note: options.date
          ? `Aucun service GTFS actif pour la date ${options.date}.`
          : 'Aucun calendrier GTFS actif pour les filtres sélectionnés.',
        vehicles: [],
      };
    }

    const svcPlaceholders = serviceIdsUsed.map(() => '?').join(',');
    const whereClauses = [
      'te.is_valid_monotonic = 1',
      `te.service_id IN (${svcPlaceholders})`,
      'te.start_sec <= ?',
      'te.end_sec >= ?',
    ];
    const params: (string | number)[] = [
      ...serviceIdsUsed,
      options.clockSec,
      options.clockSec,
    ];

    if (options.patternId) {
      whereClauses.push('te.pattern_id = ?');
      params.push(options.patternId);
    } else if (options.lineId && options.lineId !== 'ALL') {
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
         ORDER BY r.route_short_name, direction_id, te.start_sec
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
        serviceIdsUsed,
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
        if (options.clockSec >= sts[i].arrival_sec && options.clockSec <= sts[i + 1].arrival_sec) {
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
      const segFrac =
        options.clockSec <= curStop.departure_sec
          ? 0
          : Math.max(0, Math.min(1, (options.clockSec - curStop.departure_sec) / segDur));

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
      serviceIdsUsed,
      sourceKind: 'scheduled_gtfs_animation',
      note: 'Animation horaire théorique dérivée exclusivement des horaires et tracés GTFS statiques (non issue de GPS temps réel ni de simulation SUMO).',
      vehicles,
    };
  }

  getTripDetail(tripId: string, clockSec: number): TripDetailDto | null {
    const repo = this.transportService.getRepository();
    const trip = repo.getTripDetailRow(tripId);
    if (!trip) return null;

    const rawStops = repo.getStopTimesForTripDetailed(trip.trip_id);
    const geometry: [number, number][] = trip.geometry_json
      ? (JSON.parse(trip.geometry_json) as [number, number][])
      : rawStops.map((s) => [s.lng, s.lat]);

    const startSec = trip.start_sec ?? rawStops[0]?.departureSec ?? 0;
    const endSec = trip.end_sec ?? rawStops[rawStops.length - 1]?.arrivalSec ?? startSec;
    const durationSec = Math.max(0, endSec - startSec);
    const dwellTotalSec = rawStops.reduce((acc, s, idx) => {
      if (idx === 0 || idx === rawStops.length - 1) return acc;
      return acc + s.dwellSec;
    }, 0);
    const runningDurationSec = Math.max(0, durationSec - dwellTotalSec);

    let statusAtClock: TripDetailDto['statusAtClock'] = 'in_service_theoretical';
    if (clockSec < startSec) statusAtClock = 'scheduled_not_started';
    else if (clockSec > endSec) statusAtClock = 'completed_theoretical';

    let nextIdx = rawStops.findIndex((s) => s.arrivalSec >= clockSec);
    if (statusAtClock === 'completed_theoretical') {
      nextIdx = rawStops.length - 1;
    } else if (nextIdx < 0) {
      nextIdx = Math.max(0, rawStops.length - 1);
    }

    const stopTimes: TripDetailStopRowDto[] = rawStops.map((s, idx) => {
      const runningFromPrevSec =
        idx === 0 ? 0 : Math.max(0, s.arrivalSec - rawStops[idx - 1].departureSec);
      const isPassed =
        statusAtClock === 'completed_theoretical'
          ? true
          : statusAtClock === 'scheduled_not_started'
            ? false
            : s.departureSec < clockSec;
      const isNext =
        statusAtClock === 'in_service_theoretical' && idx === nextIdx;
      return {
        sequence: s.sequence,
        stopId: s.stopId,
        stopCode: s.stopCode,
        stopName: s.stopName,
        lat: s.lat,
        lng: s.lng,
        arrivalSec: s.arrivalSec,
        departureSec: s.departureSec,
        dwellSec: s.dwellSec,
        runningFromPrevSec,
        distanceMeters: s.distanceMeters,
        isPassed,
        isNext,
      };
    });

    const terminalStop = stopTimes[stopTimes.length - 1] ?? null;
    const nextStop =
      statusAtClock === 'completed_theoretical' ? null : (stopTimes[nextIdx] ?? null);
    const previousStop =
      statusAtClock === 'scheduled_not_started'
        ? null
        : statusAtClock === 'completed_theoretical'
          ? terminalStop
          : stopTimes[Math.max(0, nextIdx - 1)] ?? null;

    let position: TripDetailDto['position'] = null;
    let progressRatio =
      statusAtClock === 'completed_theoretical'
        ? 1
        : statusAtClock === 'scheduled_not_started'
          ? 0
          : durationSec > 0
            ? Math.max(0, Math.min(1, (clockSec - startSec) / durationSec))
            : 0;

    if (geometry.length >= 2 && rawStops.length >= 2) {
      const line = turf.lineString(geometry);
      const lineLenM = turf.length(line, { units: 'meters' });
      if (lineLenM > 0) {
        let distAlongM = 0;
        if (statusAtClock === 'completed_theoretical') {
          distAlongM = lineLenM;
        } else if (statusAtClock === 'in_service_theoretical') {
          let curIdx = 0;
          for (let i = 0; i < rawStops.length - 1; i++) {
            if (clockSec >= rawStops[i].arrivalSec && clockSec <= rawStops[i + 1].arrivalSec) {
              curIdx = i;
              break;
            }
            if (clockSec > rawStops[i + 1].arrivalSec) {
              curIdx = Math.min(rawStops.length - 2, i + 1);
            }
          }
          const cur = rawStops[curIdx];
          const nxt = rawStops[Math.min(rawStops.length - 1, curIdx + 1)];
          const segDur = Math.max(1, nxt.arrivalSec - cur.departureSec);
          const segFrac =
            clockSec <= cur.departureSec
              ? 0
              : Math.max(0, Math.min(1, (clockSec - cur.departureSec) / segDur));
          const dStart = cur.distanceMeters ?? (curIdx / Math.max(1, rawStops.length - 1)) * lineLenM;
          const dEnd = nxt.distanceMeters ?? ((curIdx + 1) / Math.max(1, rawStops.length - 1)) * lineLenM;
          distAlongM = Math.max(0, Math.min(lineLenM, dStart + (dEnd - dStart) * segFrac));
          progressRatio = Math.max(0, Math.min(1, distAlongM / lineLenM));
        }
        const ptNow = turf.along(line, distAlongM, { units: 'meters' });
        const ptAhead = turf.along(line, Math.min(lineLenM, distAlongM + 25), { units: 'meters' });
        const bearing =
          distAlongM + 5 < lineLenM ? Math.round((turf.bearing(ptNow, ptAhead) + 360) % 360) : 0;
        position = {
          lat: ptNow.geometry.coordinates[1],
          lng: ptNow.geometry.coordinates[0],
          bearing,
        };
      }
    }

    const colorHex =
      trip.route_color && /^[0-9A-Fa-f]{6}$/.test(trip.route_color)
        ? `#${trip.route_color.toUpperCase()}`
        : '#2872AB';

    const linkedIncidents = this.incidentsRepo
      ? this.incidentsRepo.listActiveForContext({
          routeId: trip.route_id,
          tripId: trip.trip_id,
          limit: 15,
        })
      : [];

    return {
      tripId: trip.trip_id,
      routeId: trip.route_id,
      shortName: trip.route_short_name,
      longName: trip.route_long_name,
      colorHex,
      serviceId: trip.service_id,
      directionId: trip.direction_id,
      headsign: trip.trip_headsign ?? terminalStop?.stopName ?? '',
      patternId: trip.pattern_id,
      isValidMonotonic: trip.is_valid_monotonic === 1,
      startSec,
      endSec,
      durationSec,
      runningDurationSec,
      dwellTotalSec,
      totalDistanceMeters: trip.total_distance_meters ?? 0,
      clockSec,
      statusAtClock,
      progressRatio,
      position,
      previousStop,
      nextStop,
      terminalStop,
      etaToNextStopSec: nextStop ? Math.max(0, nextStop.arrivalSec - clockSec) : null,
      etaToTerminalSec:
        terminalStop && statusAtClock !== 'completed_theoretical'
          ? Math.max(0, terminalStop.arrivalSec - clockSec)
          : null,
      geometry,
      stopTimes,
      linkedIncidents,
      telemetryHonesty: {
        telemetryAvailable: false,
        sourceLabel: 'Horaire théorique GTFS (aucune balise GPS connectée)',
        physicalVehicleId: null,
        plateNumber: null,
        realSpeedKmh: null,
        occupancyPct: null,
        note: 'Course théorique issue du catalogue GTFS. Aucune immatriculation physique, vitesse GPS instantanée ou charge passagers n’est fabriquée.',
      },
    };
  }
}
