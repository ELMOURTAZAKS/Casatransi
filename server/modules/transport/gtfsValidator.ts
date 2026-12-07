import { parseGtfsTimeSec } from './gtfsTime.ts';

export interface GtfsValidationIssue {
  code: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  count: number;
  samples: string[];
}

export interface GtfsValidationReport {
  validatorName: string;
  canonicalMobilityDataValidatorExecuted: false;
  validatedAtIso: string;
  requiredFilesPresent: boolean;
  missingRequiredFiles: string[];
  optionalFilesPresent: string[];
  counts: {
    agencies: number;
    routes: number;
    stops: number;
    calendars: number;
    calendarDates: number;
    shapes: number;
    tripsTotal: number;
    tripsValidMonotonic: number;
    tripsNonMonotonic: number;
    tripsIncompleteStops: number;
    stopTimesTotal: number;
    overnightStopTimes: number;
    frequencies: number;
  };
  issues: GtfsValidationIssue[];
}

export interface ParsedStopTimeRow {
  trip_id: string;
  stop_sequence: number;
  stop_id: string;
  arrival_sec: number;
  departure_sec: number;
  arrival_time_str: string;
  departure_time_str: string;
}

export interface RawGtfsTables {
  presentFiles: string[];
  agencies: Record<string, string>[];
  calendars: Record<string, string>[];
  calendarDates: Record<string, string>[];
  feedInfo: Record<string, string>[];
  routes: Record<string, string>[];
  stops: Record<string, string>[];
  shapes: Record<string, string>[];
  trips: Record<string, string>[];
  stopTimes: Record<string, string>[];
  frequencies: Record<string, string>[];
}

export interface ValidatedTripEvaluation {
  tripId: string;
  isValidMonotonic: boolean;
  reason?: 'incomplete_stops' | 'invalid_time' | 'non_monotonic_time' | 'missing_stop_ref';
  orderedStopTimes: ParsedStopTimeRow[];
}

export function validateGtfsDataset(raw: RawGtfsTables): {
  report: GtfsValidationReport;
  tripEvaluations: Map<string, ValidatedTripEvaluation>;
} {
  const required = ['agency.txt', 'routes.txt', 'stops.txt', 'trips.txt', 'stop_times.txt'];
  const missingRequiredFiles = required.filter((f) => !raw.presentFiles.includes(f));
  const hasCalendar =
    raw.presentFiles.includes('calendar.txt') || raw.presentFiles.includes('calendar_dates.txt');
  if (!hasCalendar) {
    missingRequiredFiles.push('calendar.txt|calendar_dates.txt');
  }

  const optionalFilesPresent = ['calendar_dates.txt', 'shapes.txt', 'frequencies.txt', 'feed_info.txt'].filter(
    (f) => raw.presentFiles.includes(f)
  );

  const routeIds = new Set(raw.routes.map((r) => r.route_id));
  const stopIds = new Set(raw.stops.map((s) => s.stop_id));
  const serviceIds = new Set([
    ...raw.calendars.map((c) => c.service_id),
    ...raw.calendarDates.map((c) => c.service_id),
  ]);
  const shapeIds = new Set(raw.shapes.map((s) => s.shape_id));

  // Stop coordinate sanity (Casablanca metro bounds check + global WGS84 bounds)
  let outOfMoroccoStops = 0;
  const outOfMoroccoSamples: string[] = [];
  for (const s of raw.stops) {
    const lat = Number.parseFloat(s.stop_lat);
    const lon = Number.parseFloat(s.stop_lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 32.5 || lat > 34.3 || lon < -8.5 || lon > -6.5) {
      outOfMoroccoStops++;
      if (outOfMoroccoSamples.length < 5) outOfMoroccoSamples.push(`${s.stop_id} (${s.stop_name})`);
    }
  }

  // Group stop_times by trip_id
  const stopTimesByTrip = new Map<string, ParsedStopTimeRow[]>();
  let invalidTimeRows = 0;
  let overnightStopTimes = 0;
  const invalidTimeSamples: string[] = [];

  for (const row of raw.stopTimes) {
    const arrSec = parseGtfsTimeSec(row.arrival_time);
    const depSec = parseGtfsTimeSec(row.departure_time);
    const seq = Number.parseInt(row.stop_sequence, 10);
    if (arrSec === null || depSec === null || !Number.isFinite(seq) || seq < 0) {
      invalidTimeRows++;
      if (invalidTimeSamples.length < 5) invalidTimeSamples.push(row.trip_id);
      continue;
    }
    if (arrSec >= 24 * 3600 || depSec >= 24 * 3600) {
      overnightStopTimes++;
    }
    let list = stopTimesByTrip.get(row.trip_id);
    if (!list) {
      list = [];
      stopTimesByTrip.set(row.trip_id, list);
    }
    list.push({
      trip_id: row.trip_id,
      stop_sequence: seq,
      stop_id: row.stop_id,
      arrival_sec: arrSec,
      departure_sec: depSec,
      arrival_time_str: row.arrival_time,
      departure_time_str: row.departure_time,
    });
  }

  let tripsValidMonotonic = 0;
  let tripsNonMonotonic = 0;
  let tripsIncompleteStops = 0;
  let orphanRouteTrips = 0;
  let orphanServiceTrips = 0;
  let orphanShapeTrips = 0;
  const nonMonoSamples: string[] = [];
  const incompleteSamples: string[] = [];

  const tripEvaluations = new Map<string, ValidatedTripEvaluation>();

  for (const trip of raw.trips) {
    if (!routeIds.has(trip.route_id)) orphanRouteTrips++;
    if (!serviceIds.has(trip.service_id)) orphanServiceTrips++;
    if (trip.shape_id && !shapeIds.has(trip.shape_id)) orphanShapeTrips++;

    const list = stopTimesByTrip.get(trip.trip_id) ?? [];
    list.sort((a, b) => a.stop_sequence - b.stop_sequence);

    if (list.length < 2) {
      tripsIncompleteStops++;
      if (incompleteSamples.length < 5) incompleteSamples.push(trip.trip_id);
      tripEvaluations.set(trip.trip_id, {
        tripId: trip.trip_id,
        isValidMonotonic: false,
        reason: 'incomplete_stops',
        orderedStopTimes: list,
      });
      continue;
    }

    let missingStopRef = false;
    let nonMono = false;
    for (let i = 0; i < list.length; i++) {
      if (!stopIds.has(list[i].stop_id)) {
        missingStopRef = true;
        break;
      }
      if (list[i].departure_sec < list[i].arrival_sec) {
        nonMono = true;
        break;
      }
      if (i > 0) {
        if (
          list[i].arrival_sec < list[i - 1].arrival_sec ||
          list[i].departure_sec < list[i - 1].departure_sec ||
          list[i].arrival_sec < list[i - 1].departure_sec
        ) {
          nonMono = true;
          break;
        }
      }
    }

    if (missingStopRef) {
      tripsIncompleteStops++;
      tripEvaluations.set(trip.trip_id, {
        tripId: trip.trip_id,
        isValidMonotonic: false,
        reason: 'missing_stop_ref',
        orderedStopTimes: list,
      });
      continue;
    }

    if (nonMono) {
      tripsNonMonotonic++;
      if (nonMonoSamples.length < 5) nonMonoSamples.push(trip.trip_id);
      tripEvaluations.set(trip.trip_id, {
        tripId: trip.trip_id,
        isValidMonotonic: false,
        reason: 'non_monotonic_time',
        orderedStopTimes: list,
      });
      continue;
    }

    tripsValidMonotonic++;
    tripEvaluations.set(trip.trip_id, {
      tripId: trip.trip_id,
      isValidMonotonic: true,
      orderedStopTimes: list,
    });
  }

  const issues: GtfsValidationIssue[] = [];
  if (missingRequiredFiles.length > 0) {
    issues.push({
      code: 'MISSING_REQUIRED_FILES',
      severity: 'error',
      message: `Fichiers GTFS requis manquants : ${missingRequiredFiles.join(', ')}`,
      count: missingRequiredFiles.length,
      samples: missingRequiredFiles,
    });
  }
  if (tripsNonMonotonic > 0) {
    issues.push({
      code: 'NON_MONOTONIC_STOP_TIMES',
      severity: 'warning',
      message:
        'Courses contenant des horaires décroissants ou incohérents dans stop_times.txt (exclues des calculs de durée et animations, conservées en audit).',
      count: tripsNonMonotonic,
      samples: nonMonoSamples,
    });
  }
  if (tripsIncompleteStops > 0) {
    issues.push({
      code: 'INCOMPLETE_TRIP_STOPS',
      severity: 'warning',
      message:
        'Courses comportant moins de 2 arrêts valides dans stop_times.txt (exclues des motifs de parcours).',
      count: tripsIncompleteStops,
      samples: incompleteSamples,
    });
  }
  if (outOfMoroccoStops > 0) {
    issues.push({
      code: 'STOP_COORDS_OUTSIDE_REGION',
      severity: 'warning',
      message: 'Arrêts situés hors de la zone géographique attendue de Casablanca.',
      count: outOfMoroccoStops,
      samples: outOfMoroccoSamples,
    });
  }
  if (orphanRouteTrips > 0 || orphanServiceTrips > 0 || orphanShapeTrips > 0 || invalidTimeRows > 0) {
    issues.push({
      code: 'REFERENTIAL_OR_FORMAT_ANOMALIES',
      severity: 'warning',
      message: `Anomalies référentielles/horaires détectées (routes=${orphanRouteTrips}, services=${orphanServiceTrips}, shapes=${orphanShapeTrips}, horaires=${invalidTimeRows}).`,
      count: orphanRouteTrips + orphanServiceTrips + orphanShapeTrips + invalidTimeRows,
      samples: invalidTimeSamples,
    });
  }
  issues.push({
    code: 'VALIDATOR_SCOPE_NOTICE',
    severity: 'info',
    message:
      'Validation structurelle TypeScript exécutée localement (node:sqlite + règles GTFS). Le validateur canonique Java MobilityData gtfs-validator n’a pas été exécuté dans cet environnement.',
    count: 1,
    samples: [],
  });

  return {
    report: {
      validatorName: 'CasaTransit Structural GTFS Validator (TypeScript)',
      canonicalMobilityDataValidatorExecuted: false,
      validatedAtIso: new Date().toISOString(),
      requiredFilesPresent: missingRequiredFiles.length === 0,
      missingRequiredFiles,
      optionalFilesPresent,
      counts: {
        agencies: raw.agencies.length,
        routes: raw.routes.length,
        stops: raw.stops.length,
        calendars: raw.calendars.length,
        calendarDates: raw.calendarDates.length,
        shapes: shapeIds.size,
        tripsTotal: raw.trips.length,
        tripsValidMonotonic,
        tripsNonMonotonic,
        tripsIncompleteStops,
        stopTimesTotal: raw.stopTimes.length,
        overnightStopTimes,
        frequencies: raw.frequencies.length,
      },
      issues,
    },
    tripEvaluations,
  };
}
