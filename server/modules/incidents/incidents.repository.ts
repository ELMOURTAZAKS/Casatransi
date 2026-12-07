import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { ensureAppSchema } from '../../db/sqliteClient.ts';
import {
  getAllowedNextStatuses,
  type IncidentCategory,
  type IncidentEvidenceKind,
  type IncidentSeverity,
  type IncidentStatus,
} from './incidentLifecycle.ts';
import type {
  IncidentDto,
  IncidentEventDto,
  IncidentNoteDto,
  IncidentsSummaryDto,
} from './incidents.dto.ts';

interface IncidentJoinedRow {
  id: string;
  title: string;
  description: string;
  severity: IncidentSeverity;
  category: IncidentCategory;
  status: IncidentStatus;
  evidence_kind: IncidentEvidenceKind;
  route_id: string | null;
  route_short_name: string | null;
  route_color: string | null;
  pattern_id: string | null;
  pattern_headsign: string | null;
  trip_id: string | null;
  stop_id: string | null;
  stop_name: string | null;
  service_date: string;
  reported_at_sec: number;
  created_at_iso: string;
  updated_at_iso: string;
  resolution_summary: string | null;
}

export class IncidentsRepository {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
    ensureAppSchema(this.db);
  }

  getSummary(): IncidentsSummaryDto {
    const row = this.db
      .prepare(
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_cnt,
           SUM(CASE WHEN status = 'acknowledged' THEN 1 ELSE 0 END) as ack_cnt,
           SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as res_cnt,
           SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed_cnt,
           SUM(CASE WHEN status IN ('open', 'acknowledged') AND severity = 'critical' THEN 1 ELSE 0 END) as crit_active,
           SUM(CASE WHEN status IN ('open', 'acknowledged') AND severity = 'warning' THEN 1 ELSE 0 END) as warn_active
         FROM incidents`
      )
      .get() as {
      total: number;
      open_cnt: number | null;
      ack_cnt: number | null;
      res_cnt: number | null;
      closed_cnt: number | null;
      crit_active: number | null;
      warn_active: number | null;
    };

    const open = row.open_cnt ?? 0;
    const acknowledged = row.ack_cnt ?? 0;
    return {
      total: row.total ?? 0,
      open,
      acknowledged,
      resolved: row.res_cnt ?? 0,
      closed: row.closed_cnt ?? 0,
      activeTotal: open + acknowledged,
      criticalActive: row.crit_active ?? 0,
      warningActive: row.warn_active ?? 0,
    };
  }

  listIncidents(filters: {
    status?: string;
    severity?: string;
    category?: string;
    lineId?: string;
    search?: string;
    limit?: number;
  }): IncidentDto[] {
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (filters.status && filters.status !== 'all') {
      clauses.push('i.status = ?');
      params.push(filters.status);
    }
    if (filters.severity && filters.severity !== 'all') {
      clauses.push('i.severity = ?');
      params.push(filters.severity);
    }
    if (filters.category && filters.category !== 'all') {
      clauses.push('i.category = ?');
      params.push(filters.category);
    }
    if (filters.lineId && filters.lineId !== 'ALL') {
      clauses.push('UPPER(i.route_id) = UPPER(?)');
      params.push(filters.lineId);
    }
    if (filters.search && filters.search.trim().length > 0) {
      const like = `%${filters.search.trim().toLowerCase()}%`;
      clauses.push(
        `(LOWER(i.title) LIKE ? OR LOWER(i.description) LIKE ? OR LOWER(COALESCE(i.route_id, '')) LIKE ? OR LOWER(COALESCE(s.stop_name, '')) LIKE ? OR LOWER(COALESCE(i.trip_id, '')) LIKE ?)`
      );
      params.push(like, like, like, like, like);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = Math.min(200, Math.max(1, filters.limit ?? 100));

    const rows = this.db
      .prepare(
        `SELECT i.*,
                COALESCE(r.route_short_name, i.route_id) as route_short_name,
                r.route_color as route_color,
                rp.headsign as pattern_headsign,
                s.stop_name as stop_name
         FROM incidents i
         LEFT JOIN routes r ON UPPER(i.route_id) = UPPER(r.route_id)
         LEFT JOIN route_patterns rp ON i.pattern_id = rp.pattern_id
         LEFT JOIN stops s ON i.stop_id = s.stop_id
         ${whereSql}
         ORDER BY CASE i.status WHEN 'open' THEN 0 WHEN 'acknowledged' THEN 1 WHEN 'resolved' THEN 2 ELSE 3 END,
                  CASE i.severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
                  i.updated_at_iso DESC
         LIMIT ?`
      )
      .all(...params, limit) as unknown as IncidentJoinedRow[];

    return this.hydrateIncidents(rows);
  }

  listActiveForContext(options: { routeId?: string; tripId?: string; limit?: number }): IncidentDto[] {
    const clauses: string[] = ["i.status IN ('open', 'acknowledged')"];
    const params: (string | number)[] = [];
    if (options.tripId) {
      clauses.push('(i.trip_id = ? OR (i.trip_id IS NULL AND UPPER(i.route_id) = UPPER(?)))');
      params.push(options.tripId, options.routeId ?? '');
    } else if (options.routeId) {
      clauses.push('UPPER(i.route_id) = UPPER(?)');
      params.push(options.routeId);
    }

    const rows = this.db
      .prepare(
        `SELECT i.*,
                COALESCE(r.route_short_name, i.route_id) as route_short_name,
                r.route_color as route_color,
                rp.headsign as pattern_headsign,
                s.stop_name as stop_name
         FROM incidents i
         LEFT JOIN routes r ON UPPER(i.route_id) = UPPER(r.route_id)
         LEFT JOIN route_patterns rp ON i.pattern_id = rp.pattern_id
         LEFT JOIN stops s ON i.stop_id = s.stop_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY i.updated_at_iso DESC
         LIMIT ?`
      )
      .all(...params, options.limit ?? 20) as unknown as IncidentJoinedRow[];

    return this.hydrateIncidents(rows);
  }

  getById(id: string): IncidentDto | null {
    const row = this.db
      .prepare(
        `SELECT i.*,
                COALESCE(r.route_short_name, i.route_id) as route_short_name,
                r.route_color as route_color,
                rp.headsign as pattern_headsign,
                s.stop_name as stop_name
         FROM incidents i
         LEFT JOIN routes r ON UPPER(i.route_id) = UPPER(r.route_id)
         LEFT JOIN route_patterns rp ON i.pattern_id = rp.pattern_id
         LEFT JOIN stops s ON i.stop_id = s.stop_id
         WHERE i.id = ?`
      )
      .get(id) as IncidentJoinedRow | undefined;

    if (!row) return null;
    return this.hydrateIncidents([row])[0] ?? null;
  }

  verifyGtfsReferences(input: {
    routeId?: string | null;
    patternId?: string | null;
    tripId?: string | null;
    stopId?: string | null;
  }): { ok: true; canonicalRouteId: string | null } | { ok: false; error: string } {
    let canonicalRouteId: string | null = input.routeId ?? null;

    if (input.routeId) {
      const routeRow = this.db
        .prepare('SELECT route_id FROM routes WHERE UPPER(route_id) = UPPER(?)')
        .get(input.routeId) as { route_id: string } | undefined;
      if (!routeRow) {
        return { ok: false, error: `Ligne « ${input.routeId} » introuvable dans le catalogue GTFS.` };
      }
      canonicalRouteId = routeRow.route_id;
    }

    if (input.patternId) {
      const patRow = this.db
        .prepare('SELECT pattern_id, route_id FROM route_patterns WHERE pattern_id = ?')
        .get(input.patternId) as { pattern_id: string; route_id: string } | undefined;
      if (!patRow) {
        return { ok: false, error: `Variante « ${input.patternId} » introuvable dans le catalogue GTFS.` };
      }
      if (!canonicalRouteId) canonicalRouteId = patRow.route_id;
    }

    if (input.tripId) {
      const tripRow = this.db
        .prepare('SELECT trip_id, route_id FROM trips WHERE trip_id = ?')
        .get(input.tripId) as { trip_id: string; route_id: string } | undefined;
      if (!tripRow) {
        return { ok: false, error: `Course « ${input.tripId} » introuvable dans le catalogue GTFS.` };
      }
      if (!canonicalRouteId) canonicalRouteId = tripRow.route_id;
    }

    if (input.stopId) {
      const stopRow = this.db
        .prepare('SELECT stop_id FROM stops WHERE stop_id = ?')
        .get(input.stopId) as { stop_id: string } | undefined;
      if (!stopRow) {
        return { ok: false, error: `Arrêt « ${input.stopId} » introuvable dans le catalogue GTFS.` };
      }
    }

    return { ok: true, canonicalRouteId };
  }

  createIncident(input: {
    title: string;
    description: string;
    severity: IncidentSeverity;
    category: IncidentCategory;
    evidenceKind: IncidentEvidenceKind;
    routeId: string | null;
    patternId: string | null;
    tripId: string | null;
    stopId: string | null;
    serviceDate: string;
    reportedAtSec: number;
    actor: string;
  }): IncidentDto {
    const id = `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const eventId = `EVT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const nowIso = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO incidents (
             id, title, description, severity, category, status, evidence_kind,
             route_id, pattern_id, trip_id, stop_id, service_date, reported_at_sec,
             created_at_iso, updated_at_iso, resolution_summary
           ) VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
        )
        .run(
          id,
          input.title,
          input.description,
          input.severity,
          input.category,
          input.evidenceKind,
          input.routeId,
          input.patternId,
          input.tripId,
          input.stopId,
          input.serviceDate,
          input.reportedAtSec,
          nowIso,
          nowIso
        );

      this.db
        .prepare(
          `INSERT INTO incident_events (
             id, incident_id, event_type, from_status, to_status, actor, summary, created_at_iso
           ) VALUES (?, ?, 'created', NULL, 'open', ?, ?, ?)`
        )
        .run(eventId, id, input.actor, `Incident signalé : ${input.title}`, nowIso);

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.getById(id)!;
  }

  updateStatus(input: {
    id: string;
    fromStatus: IncidentStatus;
    toStatus: IncidentStatus;
    actor: string;
    summary?: string;
  }): IncidentDto {
    const nowIso = new Date().toISOString();
    const eventId = `EVT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const eventSummary =
      input.summary && input.summary.length > 0
        ? input.summary
        : `Statut mis à jour : ${input.fromStatus} → ${input.toStatus}`;

    const resolutionSummary =
      input.toStatus === 'resolved' || input.toStatus === 'closed'
        ? input.summary && input.summary.length > 0
          ? input.summary
          : null
        : null;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `UPDATE incidents
           SET status = ?,
               updated_at_iso = ?,
               resolution_summary = COALESCE(?, resolution_summary)
           WHERE id = ?`
        )
        .run(input.toStatus, nowIso, resolutionSummary, input.id);

      this.db
        .prepare(
          `INSERT INTO incident_events (
             id, incident_id, event_type, from_status, to_status, actor, summary, created_at_iso
           ) VALUES (?, ?, 'status_changed', ?, ?, ?, ?, ?)`
        )
        .run(eventId, input.id, input.fromStatus, input.toStatus, input.actor, eventSummary, nowIso);

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.getById(input.id)!;
  }

  addNote(input: { incidentId: string; author: string; body: string }): IncidentDto {
    const nowIso = new Date().toISOString();
    const noteId = `NOTE-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const eventId = `EVT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO incident_notes (id, incident_id, author, body, created_at_iso)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(noteId, input.incidentId, input.author, input.body, nowIso);

      this.db
        .prepare(`UPDATE incidents SET updated_at_iso = ? WHERE id = ?`)
        .run(nowIso, input.incidentId);

      this.db
        .prepare(
          `INSERT INTO incident_events (
             id, incident_id, event_type, from_status, to_status, actor, summary, created_at_iso
           ) VALUES (?, ?, 'note_added', NULL, NULL, ?, ?, ?)`
        )
        .run(eventId, input.incidentId, input.author, 'Note opérationnelle ajoutée', nowIso);

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.getById(input.incidentId)!;
  }

  private hydrateIncidents(rows: IncidentJoinedRow[]): IncidentDto[] {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const placeholders = ids.map(() => '?').join(',');

    const noteRows = this.db
      .prepare(
        `SELECT id, incident_id, author, body, created_at_iso
         FROM incident_notes
         WHERE incident_id IN (${placeholders})
         ORDER BY created_at_iso ASC`
      )
      .all(...ids) as {
      id: string;
      incident_id: string;
      author: string;
      body: string;
      created_at_iso: string;
    }[];

    const eventRows = this.db
      .prepare(
        `SELECT id, incident_id, event_type, from_status, to_status, actor, summary, created_at_iso
         FROM incident_events
         WHERE incident_id IN (${placeholders})
         ORDER BY created_at_iso ASC`
      )
      .all(...ids) as {
      id: string;
      incident_id: string;
      event_type: 'created' | 'status_changed' | 'note_added';
      from_status: IncidentStatus | null;
      to_status: IncidentStatus | null;
      actor: string;
      summary: string;
      created_at_iso: string;
    }[];

    const notesByIncident = new Map<string, IncidentNoteDto[]>();
    for (const n of noteRows) {
      let arr = notesByIncident.get(n.incident_id);
      if (!arr) {
        arr = [];
        notesByIncident.set(n.incident_id, arr);
      }
      arr.push({
        id: n.id,
        incidentId: n.incident_id,
        author: n.author,
        body: n.body,
        createdAtIso: n.created_at_iso,
      });
    }

    const eventsByIncident = new Map<string, IncidentEventDto[]>();
    for (const ev of eventRows) {
      let arr = eventsByIncident.get(ev.incident_id);
      if (!arr) {
        arr = [];
        eventsByIncident.set(ev.incident_id, arr);
      }
      arr.push({
        id: ev.id,
        incidentId: ev.incident_id,
        eventType: ev.event_type,
        fromStatus: ev.from_status,
        toStatus: ev.to_status,
        actor: ev.actor,
        summary: ev.summary,
        createdAtIso: ev.created_at_iso,
      });
    }

    return rows.map((r) => {
      const colorHex =
        r.route_color && /^[0-9A-Fa-f]{6}$/.test(r.route_color)
          ? `#${r.route_color.toUpperCase()}`
          : r.route_id
            ? '#2872AB'
            : null;
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        severity: r.severity,
        category: r.category,
        status: r.status,
        evidenceKind: r.evidence_kind,
        routeId: r.route_id,
        routeShortName: r.route_short_name,
        routeColorHex: colorHex,
        patternId: r.pattern_id,
        patternHeadsign: r.pattern_headsign,
        tripId: r.trip_id,
        stopId: r.stop_id,
        stopName: r.stop_name,
        serviceDate: r.service_date,
        reportedAtSec: r.reported_at_sec,
        createdAtIso: r.created_at_iso,
        updatedAtIso: r.updated_at_iso,
        resolutionSummary: r.resolution_summary,
        allowedNextStatuses: getAllowedNextStatuses(r.status),
        notes: notesByIncident.get(r.id) ?? [],
        events: eventsByIncident.get(r.id) ?? [],
      };
    });
  }
}
