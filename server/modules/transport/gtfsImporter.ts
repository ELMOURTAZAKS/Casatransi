import fs from 'node:fs';
import AdmZip from 'adm-zip';
import * as turf from '@turf/turf';
import {
  closeDb,
  getAgencies,
  getCalendarDates,
  getCalendars,
  getFeedInfo,
  getFrequencies,
  getRoutes,
  getShapes,
  getStops,
  getTrips,
  importGtfs,
  openDb,
} from 'gtfs';
import {
  closeSqliteDatabase,
  ensureEnrichmentSchema,
  openSqliteDatabase,
  resetEnrichmentSchema,
} from '../../db/sqliteClient.ts';
import {
  validateGtfsDataset,
  type GtfsValidationReport,
  type ParsedStopTimeRow,
} from './gtfsValidator.ts';

export const IMPORTER_SCHEMA_VERSION = 'v2-nodegtfs-casabus';

export interface GtfsProvenance {
  datasetId: string;
  title: string;
  sourceRepository: string;
  downloadUrl: string;
  mobilityDatabaseFeedId: string;
  mobilityDatabaseUrl: string;
  publisherName: string;
  publisherUrl: string;
  agencyName: string;
  agencyTimezone: string;
  repositoryLicense: string;
  usageNotes: string;
  feedVersion: string;
  validFrom: string;
  validUntil: string;
  downloadedAtIso: string;
  sha256: string;
  canonicalMobilityDataValidatorExecuted: boolean;
  canonicalValidatorNote: string;
}

function medianNumber(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function orientShapeToStops(
  shapeCoords: [number, number][],
  stopCoords: [number, number][]
): [number, number][] {
  if (shapeCoords.length < 2 || stopCoords.length < 2) return shapeCoords;
  const firstStop = turf.point(stopCoords[0]);
  const lastStop = turf.point(stopCoords[stopCoords.length - 1]);
  const firstShape = turf.point(shapeCoords[0]);
  const lastShape = turf.point(shapeCoords[shapeCoords.length - 1]);

  const forwardScore =
    turf.distance(firstShape, firstStop, { units: 'meters' }) +
    turf.distance(lastShape, lastStop, { units: 'meters' });
  const reverseScore =
    turf.distance(lastShape, firstStop, { units: 'meters' }) +
    turf.distance(firstShape, lastStop, { units: 'meters' });

  return reverseScore < forwardScore ? [...shapeCoords].reverse() : shapeCoords;
}

function hasCachedValidImport(sqlitePath: string, expectedSha256: string): {
  provenance: GtfsProvenance;
  validation: GtfsValidationReport;
} | null {
  if (!fs.existsSync(sqlitePath)) return null;
  try {
    const db = openSqliteDatabase(sqlitePath);
    const tables = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('import_metadata','route_patterns','trip_enrichment','routes','stops','trips','stop_times')"
      )
      .all() as { name: string }[];
    if (tables.length < 7) return null;

    const existingSig = db
      .prepare('SELECT value_json FROM import_metadata WHERE key = ?')
      .get('import_signature') as { value_json: string } | undefined;
    const existingValidation = db
      .prepare('SELECT value_json FROM import_metadata WHERE key = ?')
      .get('validation_report') as { value_json: string } | undefined;
    const existingProv = db
      .prepare('SELECT value_json FROM import_metadata WHERE key = ?')
      .get('provenance') as { value_json: string } | undefined;

    if (!existingSig || !existingValidation || !existingProv) return null;

    const parsedSig = JSON.parse(existingSig.value_json) as {
      schemaVersion: string;
      sha256: string;
    };
    if (
      parsedSig.schemaVersion === IMPORTER_SCHEMA_VERSION &&
      parsedSig.sha256 === expectedSha256
    ) {
      return {
        provenance: JSON.parse(existingProv.value_json) as GtfsProvenance,
        validation: JSON.parse(existingValidation.value_json) as GtfsValidationReport,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export async function ensureGtfsImported(options: {
  feedZipPath: string;
  provenancePath: string;
  sqlitePath: string;
  forceReimport?: boolean;
}): Promise<{
  provenance: GtfsProvenance;
  validation: GtfsValidationReport;
  fromCache: boolean;
}> {
  const provenanceRaw = fs.readFileSync(options.provenancePath, 'utf-8');
  const provenance = JSON.parse(provenanceRaw) as GtfsProvenance;

  if (!options.forceReimport) {
    const cached = hasCachedValidImport(options.sqlitePath, provenance.sha256);
    if (cached) {
      return {
        provenance: cached.provenance,
        validation: cached.validation,
        fromCache: true,
      };
    }
  }

  // Close node:sqlite handle before node-gtfs writes standard GTFS tables via better-sqlite3
  closeSqliteDatabase();

  const nodeGtfsReport = await importGtfs({
    sqlitePath: options.sqlitePath,
    agencies: [{ path: options.feedZipPath }],
    ignoreDuplicates: true,
    ignoreErrors: true,
    includeImportReport: true,
    logLevel: 'silent',
  });

  // Read normalized GTFS tables via BlinkTagInc/node-gtfs query APIs
  const gtfsDb = openDb({ sqlitePath: options.sqlitePath });
  const agencies = getAgencies({}, undefined, undefined, { db: gtfsDb });
  const calendars = getCalendars({}, undefined, undefined, { db: gtfsDb });
  const calendarDates = getCalendarDates({}, undefined, undefined, { db: gtfsDb });
  const feedInfo = getFeedInfo({}, undefined, undefined, { db: gtfsDb });
  const routes = getRoutes({}, undefined, undefined, { db: gtfsDb });
  const stops = getStops({}, undefined, undefined, { db: gtfsDb });
  const shapes = getShapes({}, undefined, [['shape_pt_sequence', 'ASC']], { db: gtfsDb });
  const trips = getTrips({}, undefined, undefined, { db: gtfsDb });
  const frequencies = getFrequencies({}, undefined, undefined, { db: gtfsDb });
  closeDb(gtfsDb);

  const zip = new AdmZip(options.feedZipPath);
  const presentFiles = zip.getEntries().map((e) => e.entryName);

  const db = openSqliteDatabase(options.sqlitePath);
  ensureEnrichmentSchema(db);

  // Bulk-read stop_times loaded by node-gtfs for fast validation & pattern building
  const stopTimesDbRows = db
    .prepare(
      `SELECT trip_id, stop_sequence, COALESCE(stop_id, '') as stop_id,
              COALESCE(arrival_time, '') as arrival_time,
              COALESCE(departure_time, '') as departure_time
       FROM stop_times
       ORDER BY trip_id, stop_sequence`
    )
    .all() as {
    trip_id: string;
    stop_sequence: number;
    stop_id: string;
    arrival_time: string;
    departure_time: string;
  }[];

  const { report, tripEvaluations } = validateGtfsDataset({
    presentFiles,
    agencies: agencies.map((a) => ({
      agency_id: a.agency_id ?? '1',
      agency_name: a.agency_name,
      agency_timezone: a.agency_timezone,
    })),
    calendars: calendars.map((c) => ({
      service_id: c.service_id,
      monday: String(c.monday),
      tuesday: String(c.tuesday),
      wednesday: String(c.wednesday),
      thursday: String(c.thursday),
      friday: String(c.friday),
      saturday: String(c.saturday),
      sunday: String(c.sunday),
      start_date: String(c.start_date),
      end_date: String(c.end_date),
    })),
    calendarDates: calendarDates.map((cd) => ({
      service_id: cd.service_id,
      date: String(cd.date),
      exception_type: String(cd.exception_type),
    })),
    feedInfo: feedInfo.map((fi) => ({
      feed_publisher_name: fi.feed_publisher_name,
      feed_publisher_url: fi.feed_publisher_url,
      feed_lang: fi.feed_lang,
      feed_version: fi.feed_version ?? '',
    })),
    routes: routes.map((r) => ({
      route_id: r.route_id,
      route_short_name: r.route_short_name ?? r.route_id,
      route_long_name: r.route_long_name ?? '',
      route_type: String(r.route_type),
    })),
    stops: stops.map((s) => ({
      stop_id: s.stop_id,
      stop_name: s.stop_name ?? s.stop_id,
      stop_lat: String(s.stop_lat ?? ''),
      stop_lon: String(s.stop_lon ?? ''),
    })),
    shapes: shapes.map((sh) => ({
      shape_id: sh.shape_id,
      shape_pt_lat: String(sh.shape_pt_lat),
      shape_pt_lon: String(sh.shape_pt_lon),
      shape_pt_sequence: String(sh.shape_pt_sequence),
    })),
    trips: trips.map((t) => ({
      trip_id: t.trip_id,
      route_id: t.route_id,
      service_id: t.service_id,
      direction_id: String(t.direction_id ?? 0),
      shape_id: t.shape_id ?? '',
      trip_headsign: t.trip_headsign ?? '',
    })),
    stopTimes: stopTimesDbRows.map((st) => ({
      trip_id: st.trip_id,
      stop_sequence: String(st.stop_sequence),
      stop_id: st.stop_id,
      arrival_time: st.arrival_time,
      departure_time: st.departure_time,
    })),
    frequencies: frequencies.map((f) => ({
      trip_id: f.trip_id,
      start_time: f.start_time,
      end_time: f.end_time,
      headway_secs: String(f.headway_secs),
    })),
  });

  report.validatorName = 'node-gtfs (v4.21) + CasaTransit Structural Validator';

  // Stop coordinate lookup
  const stopCoordMap = new Map<string, [number, number]>();
  const stopNameMap = new Map<string, string>();
  for (const s of stops) {
    stopNameMap.set(s.stop_id, s.stop_name ?? s.stop_id);
    if (typeof s.stop_lat === 'number' && typeof s.stop_lon === 'number') {
      stopCoordMap.set(s.stop_id, [s.stop_lon, s.stop_lat]);
    }
  }

  // Group shapes ordered by sequence
  const shapeCoordsById = new Map<string, [number, number][]>();
  for (const sh of shapes) {
    let arr = shapeCoordsById.get(sh.shape_id);
    if (!arr) {
      arr = [];
      shapeCoordsById.set(sh.shape_id, arr);
    }
    arr.push([sh.shape_pt_lon, sh.shape_pt_lat]);
  }

  interface PatternAccumulator {
    routeId: string;
    directionId: number;
    headsign: string;
    shapeId: string;
    stopIds: string[];
    tripStopTimes: ParsedStopTimeRow[][];
    tripIds: string[];
  }

  const patternAccByKey = new Map<string, PatternAccumulator>();
  const variantCounterByRouteDir = new Map<string, number>();

  for (const trip of trips) {
    const ev = tripEvaluations.get(trip.trip_id);
    if (!ev || !ev.isValidMonotonic) continue;

    const dir = Number(trip.direction_id ?? 0) || 0;
    const stopIds = ev.orderedStopTimes.map((st) => st.stop_id);
    const sigKey = `${trip.route_id}::${dir}::${stopIds.join('|')}`;

    let acc = patternAccByKey.get(sigKey);
    if (!acc) {
      acc = {
        routeId: trip.route_id,
        directionId: dir,
        headsign: trip.trip_headsign || '',
        shapeId: trip.shape_id || '',
        stopIds,
        tripStopTimes: [],
        tripIds: [],
      };
      patternAccByKey.set(sigKey, acc);
    }
    acc.tripStopTimes.push(ev.orderedStopTimes);
    acc.tripIds.push(trip.trip_id);
  }

  const tripToPatternId = new Map<string, string>();
  interface BuiltPattern {
    patternId: string;
    routeId: string;
    directionId: number;
    headsign: string;
    shapeId: string | null;
    validTripCount: number;
    totalDistanceMeters: number;
    medianDurationSec: number;
    geometry: [number, number][];
    stops: {
      stopSequence: number;
      stopId: string;
      distanceMeters: number;
      scheduledOffsetSec: number;
      segmentSec: number;
    }[];
  }
  const builtPatterns: BuiltPattern[] = [];

  for (const acc of patternAccByKey.values()) {
    const rdKey = `${acc.routeId}_dir${acc.directionId}`;
    const vIdx = (variantCounterByRouteDir.get(rdKey) ?? 0) + 1;
    variantCounterByRouteDir.set(rdKey, vIdx);
    const patternId = `${acc.routeId}_dir${acc.directionId}_v${vIdx}`;

    for (const tid of acc.tripIds) {
      tripToPatternId.set(tid, patternId);
    }

    const stopCoords: [number, number][] = acc.stopIds
      .map((sid) => stopCoordMap.get(sid))
      .filter((c): c is [number, number] => Boolean(c));

    const rawShape = acc.shapeId ? shapeCoordsById.get(acc.shapeId) : undefined;
    const baseGeometry =
      rawShape && rawShape.length >= 2
        ? orientShapeToStops(rawShape, stopCoords)
        : stopCoords;

    const lineFeature =
      baseGeometry.length >= 2 ? turf.lineString(baseGeometry) : null;
    const totalLineLenM = lineFeature
      ? Math.round(turf.length(lineFeature, { units: 'meters' }))
      : 0;

    const offsetLists: number[][] = acc.stopIds.map(() => []);
    const tripDurations: number[] = [];

    for (const rows of acc.tripStopTimes) {
      const startSec = rows[0].departure_sec;
      const endSec = rows[rows.length - 1].arrival_sec;
      tripDurations.push(Math.max(0, endSec - startSec));
      for (let i = 0; i < rows.length; i++) {
        offsetLists[i].push(Math.max(0, rows[i].arrival_sec - startSec));
      }
    }

    let prevOffset = 0;
    let prevDist = 0;
    const patternStops = acc.stopIds.map((stopId, idx) => {
      const medOffset = Math.max(prevOffset, medianNumber(offsetLists[idx]));
      const segmentSec = idx === 0 ? 0 : Math.max(0, medOffset - prevOffset);
      prevOffset = medOffset;

      let distMeters = prevDist;
      const sc = stopCoordMap.get(stopId);
      if (idx === 0) {
        distMeters = 0;
      } else if (idx === acc.stopIds.length - 1 && totalLineLenM > 0) {
        distMeters = Math.max(prevDist, totalLineLenM);
      } else if (lineFeature && sc) {
        const snapped = turf.nearestPointOnLine(lineFeature, turf.point(sc), {
          units: 'meters',
        });
        const loc = Number(snapped.properties?.location ?? prevDist);
        distMeters = Math.max(prevDist, Math.min(totalLineLenM, Math.round(loc)));
      }
      prevDist = distMeters;

      return {
        stopSequence: idx + 1,
        stopId,
        distanceMeters: distMeters,
        scheduledOffsetSec: medOffset,
        segmentSec,
      };
    });

    const lastStop = patternStops[patternStops.length - 1];
    const headsign =
      acc.headsign ||
      (lastStop ? stopNameMap.get(lastStop.stopId) ?? 'Terminus' : 'Terminus');

    builtPatterns.push({
      patternId,
      routeId: acc.routeId,
      directionId: acc.directionId,
      headsign,
      shapeId: acc.shapeId || null,
      validTripCount: acc.tripIds.length,
      totalDistanceMeters: totalLineLenM || (lastStop?.distanceMeters ?? 0),
      medianDurationSec: medianNumber(tripDurations),
      geometry: baseGeometry,
      stops: patternStops,
    });
  }

  resetEnrichmentSchema(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    const insertMeta = db.prepare(
      'INSERT INTO import_metadata (key, value_json) VALUES (?, ?)'
    );
    insertMeta.run(
      'import_signature',
      JSON.stringify({
        schemaVersion: IMPORTER_SCHEMA_VERSION,
        sha256: provenance.sha256,
        importedAtIso: new Date().toISOString(),
        nodeGtfsErrors: nodeGtfsReport.errors.length,
        nodeGtfsWarnings: nodeGtfsReport.warnings.length,
      })
    );
    insertMeta.run('provenance', JSON.stringify(provenance));
    insertMeta.run('validation_report', JSON.stringify(report));
    insertMeta.run('feed_info', JSON.stringify(feedInfo[0] ?? null));

    const insPattern = db.prepare(
      'INSERT INTO route_patterns (pattern_id, route_id, direction_id, headsign, shape_id, stop_count, valid_trip_count, total_distance_meters, median_duration_sec, geometry_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const insPatternStop = db.prepare(
      'INSERT INTO pattern_stops (pattern_id, stop_sequence, stop_id, distance_meters, scheduled_offset_sec, segment_sec) VALUES (?, ?, ?, ?, ?, ?)'
    );

    for (const pat of builtPatterns) {
      insPattern.run(
        pat.patternId,
        pat.routeId,
        pat.directionId,
        pat.headsign,
        pat.shapeId,
        pat.stops.length,
        pat.validTripCount,
        pat.totalDistanceMeters,
        pat.medianDurationSec,
        JSON.stringify(pat.geometry)
      );
      for (const ps of pat.stops) {
        insPatternStop.run(
          pat.patternId,
          ps.stopSequence,
          ps.stopId,
          ps.distanceMeters,
          ps.scheduledOffsetSec,
          ps.segmentSec
        );
      }
    }

    const insTripEnrich = db.prepare(
      'INSERT INTO trip_enrichment (trip_id, route_id, service_id, direction_id, pattern_id, start_sec, end_sec, stop_count, is_valid_monotonic) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const trip of trips) {
      const ev = tripEvaluations.get(trip.trip_id);
      const rows = ev?.orderedStopTimes ?? [];
      const isValid = ev?.isValidMonotonic ? 1 : 0;
      const startSec = rows.length > 0 ? rows[0].departure_sec : null;
      const endSec = rows.length > 0 ? rows[rows.length - 1].arrival_sec : null;
      insTripEnrich.run(
        trip.trip_id,
        trip.route_id,
        trip.service_id,
        Number(trip.direction_id ?? 0) || 0,
        tripToPatternId.get(trip.trip_id) ?? null,
        startSec,
        endSec,
        rows.length,
        isValid
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    provenance,
    validation: report,
    fromCache: false,
  };
}
