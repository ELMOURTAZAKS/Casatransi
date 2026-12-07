import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let dbInstance: DatabaseSync | null = null;
let dbPathInUse: string | null = null;

/**
 * Enrichment & materialized corridor tables layered cleanly alongside
 * the standard GTFS tables managed by BlinkTagInc/node-gtfs.
 */
export const CASATRANSIT_ENRICHMENT_SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS import_metadata (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS route_patterns (
  pattern_id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL,
  direction_id INTEGER NOT NULL,
  headsign TEXT NOT NULL,
  shape_id TEXT,
  stop_count INTEGER NOT NULL,
  valid_trip_count INTEGER NOT NULL,
  total_distance_meters REAL NOT NULL,
  median_duration_sec INTEGER NOT NULL,
  geometry_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pattern_stops (
  pattern_id TEXT NOT NULL,
  stop_sequence INTEGER NOT NULL,
  stop_id TEXT NOT NULL,
  distance_meters REAL NOT NULL,
  scheduled_offset_sec INTEGER NOT NULL,
  segment_sec INTEGER NOT NULL,
  PRIMARY KEY (pattern_id, stop_sequence)
);

CREATE TABLE IF NOT EXISTS trip_enrichment (
  trip_id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL,
  service_id TEXT NOT NULL,
  direction_id INTEGER NOT NULL,
  pattern_id TEXT,
  start_sec INTEGER,
  end_sec INTEGER,
  stop_count INTEGER NOT NULL,
  is_valid_monotonic INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_enrichment_route_dir ON trip_enrichment(route_id, direction_id, is_valid_monotonic);
CREATE INDEX IF NOT EXISTS idx_enrichment_pattern ON trip_enrichment(pattern_id, is_valid_monotonic, start_sec);
CREATE INDEX IF NOT EXISTS idx_patterns_route ON route_patterns(route_id, direction_id);
CREATE INDEX IF NOT EXISTS idx_stop_times_trip_seq ON stop_times(trip_id, stop_sequence);
CREATE INDEX IF NOT EXISTS idx_stop_times_stop ON stop_times(stop_id);
`;

export const CASATRANSIT_APP_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  evidence_kind TEXT NOT NULL,
  route_id TEXT,
  pattern_id TEXT,
  trip_id TEXT,
  stop_id TEXT,
  service_date TEXT NOT NULL,
  reported_at_sec INTEGER NOT NULL,
  created_at_iso TEXT NOT NULL,
  updated_at_iso TEXT NOT NULL,
  resolution_summary TEXT
);

CREATE TABLE IF NOT EXISTS incident_notes (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at_iso TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS incident_events (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  actor TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at_iso TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_incidents_status_severity ON incidents(status, severity, updated_at_iso DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_route ON incidents(route_id, updated_at_iso DESC);
CREATE INDEX IF NOT EXISTS idx_incident_notes_incident ON incident_notes(incident_id, created_at_iso ASC);
CREATE INDEX IF NOT EXISTS idx_incident_events_incident ON incident_events(incident_id, created_at_iso ASC);
`;

export function openSqliteDatabase(sqlitePath: string): DatabaseSync {
  if (dbInstance && dbPathInUse === sqlitePath) {
    return dbInstance;
  }
  fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
  const db = new DatabaseSync(sqlitePath);
  dbInstance = db;
  dbPathInUse = sqlitePath;
  return db;
}

export function ensureEnrichmentSchema(db: DatabaseSync): void {
  db.exec(CASATRANSIT_ENRICHMENT_SCHEMA_SQL);
  db.exec(CASATRANSIT_APP_SCHEMA_SQL);
}

export function ensureAppSchema(db: DatabaseSync): void {
  db.exec(CASATRANSIT_APP_SCHEMA_SQL);
}

export function resetEnrichmentSchema(db: DatabaseSync): void {
  db.exec(`
    DROP TABLE IF EXISTS trip_enrichment;
    DROP TABLE IF EXISTS pattern_stops;
    DROP TABLE IF EXISTS route_patterns;
    DROP TABLE IF EXISTS import_metadata;
  `);
  db.exec(CASATRANSIT_ENRICHMENT_SCHEMA_SQL);
  db.exec(CASATRANSIT_APP_SCHEMA_SQL);
}

export function closeSqliteDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    dbPathInUse = null;
  }
}
