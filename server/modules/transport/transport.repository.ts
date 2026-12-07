import type { DatabaseSync } from 'node:sqlite';
import type { GtfsProvenance } from './gtfsImporter.ts';
import type { GtfsValidationReport } from './gtfsValidator.ts';
import type { CalendarInfoDto } from './transport.dto.ts';

export interface RouteRow {
  route_id: string;
  agency_id: string | null;
  route_short_name: string;
  route_long_name: string;
  route_type: number;
  route_color: string | null;
  route_text_color: string | null;
  agency_name: string | null;
}

export interface PatternRow {
  pattern_id: string;
  route_id: string;
  direction_id: number;
  headsign: string;
  shape_id: string | null;
  stop_count: number;
  valid_trip_count: number;
  total_distance_meters: number;
  median_duration_sec: number;
  geometry_json: string;
}

export interface PatternStopJoinedRow {
  pattern_id: string;
  stop_sequence: number;
  stop_id: string;
  stop_code: string | null;
  stop_name: string;
  stop_lat: number;
  stop_lon: number;
  distance_meters: number;
  scheduled_offset_sec: number;
  segment_sec: number;
}

export interface TripRow {
  trip_id: string;
  route_id: string;
  service_id: string;
  direction_id: number;
  trip_headsign: string | null;
  shape_id: string | null;
  pattern_id: string | null;
  start_sec: number | null;
  end_sec: number | null;
  stop_count: number;
  is_valid_monotonic: number;
}

export class TransportRepository {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  getImportMetadata(): {
    provenance: GtfsProvenance | null;
    validation: GtfsValidationReport | null;
  } {
    const provRow = this.db
      .prepare('SELECT value_json FROM import_metadata WHERE key = ?')
      .get('provenance') as { value_json: string } | undefined;
    const valRow = this.db
      .prepare('SELECT value_json FROM import_metadata WHERE key = ?')
      .get('validation_report') as { value_json: string } | undefined;

    return {
      provenance: provRow ? (JSON.parse(provRow.value_json) as GtfsProvenance) : null,
      validation: valRow ? (JSON.parse(valRow.value_json) as GtfsValidationReport) : null,
    };
  }

  listCalendars(): CalendarInfoDto[] {
    const rows = this.db
      .prepare(
        `SELECT service_id, monday, tuesday, wednesday, thursday, friday, saturday, sunday,
                CAST(start_date AS TEXT) as start_date, CAST(end_date AS TEXT) as end_date
         FROM calendar
         ORDER BY service_id`
      )
      .all() as {
      service_id: string;
      monday: number;
      tuesday: number;
      wednesday: number;
      thursday: number;
      friday: number;
      saturday: number;
      sunday: number;
      start_date: string;
      end_date: string;
    }[];

    return rows.map((r) => {
      let labelFr = r.service_id;
      if (r.service_id === 'SVC_WEEKDAY') labelFr = 'Lundi – Vendredi (Semaine)';
      else if (r.service_id === 'SVC_SATURDAY') labelFr = 'Samedi';
      else if (r.service_id === 'SVC_SUNDAY') labelFr = 'Dimanche';
      return {
        serviceId: r.service_id,
        labelFr,
        daysMask: {
          monday: r.monday === 1,
          tuesday: r.tuesday === 1,
          wednesday: r.wednesday === 1,
          thursday: r.thursday === 1,
          friday: r.friday === 1,
          saturday: r.saturday === 1,
          sunday: r.sunday === 1,
        },
        startDate: String(r.start_date),
        endDate: String(r.end_date),
      };
    });
  }

  getActiveServiceIdsForCompactDate(compactDate: string, weekdayIdx: number): string[] {
    const dayCol = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
    ][weekdayIdx];

    const baseRows = this.db
      .prepare(
        `SELECT service_id FROM calendar
         WHERE ${dayCol} = 1 AND CAST(start_date AS TEXT) <= ? AND CAST(end_date AS TEXT) >= ?`
      )
      .all(compactDate, compactDate) as { service_id: string }[];

    const active = new Set(baseRows.map((r) => r.service_id));
    const exceptions = this.db
      .prepare('SELECT service_id, exception_type FROM calendar_dates WHERE CAST(date AS TEXT) = ?')
      .all(compactDate) as { service_id: string; exception_type: number }[];

    for (const ex of exceptions) {
      if (ex.exception_type === 1) active.add(ex.service_id);
      if (ex.exception_type === 2) active.delete(ex.service_id);
    }
    return [...active];
  }

  listRoutes(): RouteRow[] {
    return this.db
      .prepare(
        `SELECT r.route_id, r.agency_id, COALESCE(r.route_short_name, r.route_id) as route_short_name,
                COALESCE(r.route_long_name, r.route_short_name, r.route_id) as route_long_name,
                r.route_type, r.route_color, r.route_text_color, a.agency_name
         FROM routes r
         LEFT JOIN agency a ON r.agency_id = a.agency_id
         ORDER BY route_short_name`
      )
      .all() as unknown as RouteRow[];
  }

  getRouteById(routeId: string): RouteRow | null {
    const row = this.db
      .prepare(
        `SELECT r.route_id, r.agency_id, COALESCE(r.route_short_name, r.route_id) as route_short_name,
                COALESCE(r.route_long_name, r.route_short_name, r.route_id) as route_long_name,
                r.route_type, r.route_color, r.route_text_color, a.agency_name
         FROM routes r
         LEFT JOIN agency a ON r.agency_id = a.agency_id
         WHERE UPPER(r.route_id) = UPPER(?)`
      )
      .get(routeId) as RouteRow | undefined;
    return row ?? null;
  }

  listAllPatterns(): PatternRow[] {
    return this.db
      .prepare(
        `SELECT pattern_id, route_id, direction_id, headsign, shape_id, stop_count,
                valid_trip_count, total_distance_meters, median_duration_sec, geometry_json
         FROM route_patterns
         ORDER BY route_id, direction_id, valid_trip_count DESC`
      )
      .all() as unknown as PatternRow[];
  }

  listPatternsByRoute(routeId: string): PatternRow[] {
    return this.db
      .prepare(
        `SELECT pattern_id, route_id, direction_id, headsign, shape_id, stop_count,
                valid_trip_count, total_distance_meters, median_duration_sec, geometry_json
         FROM route_patterns
         WHERE UPPER(route_id) = UPPER(?)
         ORDER BY direction_id, valid_trip_count DESC`
      )
      .all(routeId) as unknown as PatternRow[];
  }

  getPatternStops(patternId: string): PatternStopJoinedRow[] {
    return this.db
      .prepare(
        `SELECT ps.pattern_id, ps.stop_sequence, ps.stop_id, s.stop_code, s.stop_name,
                s.stop_lat, s.stop_lon, ps.distance_meters, ps.scheduled_offset_sec, ps.segment_sec
         FROM pattern_stops ps
         JOIN stops s ON ps.stop_id = s.stop_id
         WHERE ps.pattern_id = ?
         ORDER BY ps.stop_sequence`
      )
      .all(patternId) as unknown as PatternStopJoinedRow[];
  }

  getRouteTripStats(): Map<
    string,
    { totalTrips: number; validTrips: number; serviceIds: Set<string> }
  > {
    const rows = this.db
      .prepare(
        `SELECT route_id, service_id, COUNT(*) as total_cnt, SUM(is_valid_monotonic) as valid_cnt
         FROM trip_enrichment
         GROUP BY route_id, service_id`
      )
      .all() as {
      route_id: string;
      service_id: string;
      total_cnt: number;
      valid_cnt: number;
    }[];

    const map = new Map<
      string,
      { totalTrips: number; validTrips: number; serviceIds: Set<string> }
    >();
    for (const r of rows) {
      let cur = map.get(r.route_id);
      if (!cur) {
        cur = { totalTrips: 0, validTrips: 0, serviceIds: new Set() };
        map.set(r.route_id, cur);
      }
      cur.totalTrips += r.total_cnt;
      cur.validTrips += r.valid_cnt ?? 0;
      cur.serviceIds.add(r.service_id);
    }
    return map;
  }

  getRouteIdsMatchingStopQuery(queryLower: string): Set<string> {
    const likePattern = `%${queryLower}%`;
    const rows = this.db
      .prepare(
        `SELECT DISTINCT rp.route_id
         FROM pattern_stops ps
         JOIN route_patterns rp ON ps.pattern_id = rp.pattern_id
         JOIN stops s ON ps.stop_id = s.stop_id
         WHERE LOWER(s.stop_name) LIKE ? OR LOWER(COALESCE(s.stop_code, '')) LIKE ?`
      )
      .all(likePattern, likePattern) as { route_id: string }[];
    return new Set(rows.map((r) => r.route_id));
  }

  getPatternDepartureBounds(patternId: string, serviceIds?: string[]): {
    firstDepartureSec: number | null;
    lastDepartureSec: number | null;
  } {
    if (serviceIds && serviceIds.length > 0) {
      const placeholders = serviceIds.map(() => '?').join(',');
      const row = this.db
        .prepare(
          `SELECT MIN(start_sec) as min_sec, MAX(start_sec) as max_sec
           FROM trip_enrichment
           WHERE pattern_id = ? AND is_valid_monotonic = 1 AND service_id IN (${placeholders})`
        )
        .get(patternId, ...serviceIds) as { min_sec: number | null; max_sec: number | null } | undefined;
      return {
        firstDepartureSec: row?.min_sec ?? null,
        lastDepartureSec: row?.max_sec ?? null,
      };
    }

    const row = this.db
      .prepare(
        `SELECT MIN(start_sec) as min_sec, MAX(start_sec) as max_sec
         FROM trip_enrichment
         WHERE pattern_id = ? AND is_valid_monotonic = 1`
      )
      .get(patternId) as { min_sec: number | null; max_sec: number | null } | undefined;
    return {
      firstDepartureSec: row?.min_sec ?? null,
      lastDepartureSec: row?.max_sec ?? null,
    };
  }

  listValidTripsForPattern(
    patternId: string,
    serviceIds?: string[],
    limit = 250
  ): TripRow[] {
    if (serviceIds && serviceIds.length > 0) {
      const placeholders = serviceIds.map(() => '?').join(',');
      return this.db
        .prepare(
          `SELECT t.trip_id, t.route_id, t.service_id, COALESCE(t.direction_id, 0) as direction_id,
                  t.trip_headsign, t.shape_id, te.pattern_id, te.start_sec, te.end_sec,
                  te.stop_count, te.is_valid_monotonic
           FROM trip_enrichment te
           JOIN trips t ON te.trip_id = t.trip_id
           WHERE te.pattern_id = ? AND te.is_valid_monotonic = 1 AND te.service_id IN (${placeholders})
           ORDER BY te.start_sec ASC
           LIMIT ?`
        )
        .all(patternId, ...serviceIds, limit) as unknown as TripRow[];
    }
    return this.db
      .prepare(
        `SELECT t.trip_id, t.route_id, t.service_id, COALESCE(t.direction_id, 0) as direction_id,
                t.trip_headsign, t.shape_id, te.pattern_id, te.start_sec, te.end_sec,
                te.stop_count, te.is_valid_monotonic
         FROM trip_enrichment te
         JOIN trips t ON te.trip_id = t.trip_id
         WHERE te.pattern_id = ? AND te.is_valid_monotonic = 1
         ORDER BY te.start_sec ASC
         LIMIT ?`
      )
      .all(patternId, limit) as unknown as TripRow[];
  }

  getStopTimesForTrips(tripIds: string[]): Map<
    string,
    {
      sequence: number;
      stopId: string;
      stopName: string;
      arrivalSec: number;
      departureSec: number;
      arrivalTimeStr: string;
      departureTimeStr: string;
    }[]
  > {
    const map = new Map<
      string,
      {
        sequence: number;
        stopId: string;
        stopName: string;
        arrivalSec: number;
        departureSec: number;
        arrivalTimeStr: string;
        departureTimeStr: string;
      }[]
    >();
    if (tripIds.length === 0) return map;

    const placeholders = tripIds.map(() => '?').join(',');
    const rows = this.db
      .prepare(
        `SELECT st.trip_id, st.stop_sequence, COALESCE(st.stop_id, '') as stop_id,
                COALESCE(s.stop_name, st.stop_id, '') as stop_name,
                COALESCE(st.arrival_timestamp, 0) as arrival_sec,
                COALESCE(st.departure_timestamp, 0) as departure_sec,
                COALESCE(st.arrival_time, '') as arrival_time_str,
                COALESCE(st.departure_time, '') as departure_time_str
         FROM stop_times st
         JOIN stops s ON st.stop_id = s.stop_id
         WHERE st.trip_id IN (${placeholders})
         ORDER BY st.trip_id, st.stop_sequence`
      )
      .all(...tripIds) as {
      trip_id: string;
      stop_sequence: number;
      stop_id: string;
      stop_name: string;
      arrival_sec: number;
      departure_sec: number;
      arrival_time_str: string;
      departure_time_str: string;
    }[];

    for (const r of rows) {
      let arr = map.get(r.trip_id);
      if (!arr) {
        arr = [];
        map.set(r.trip_id, arr);
      }
      arr.push({
        sequence: r.stop_sequence,
        stopId: r.stop_id,
        stopName: r.stop_name,
        arrivalSec: r.arrival_sec,
        departureSec: r.departure_sec,
        arrivalTimeStr: r.arrival_time_str,
        departureTimeStr: r.departure_time_str,
      });
    }
    return map;
  }

  searchStops(query: string, limit = 80) {
    const like = `%${query.trim().toLowerCase()}%`;
    return this.db
      .prepare(
        `SELECT stop_id, stop_code, stop_name, stop_lat, stop_lon, zone_id
         FROM stops
         WHERE LOWER(stop_name) LIKE ? OR LOWER(COALESCE(stop_code, '')) LIKE ?
         ORDER BY stop_name
         LIMIT ?`
      )
      .all(like, like, limit);
  }
}
