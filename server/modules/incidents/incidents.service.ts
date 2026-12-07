import { validateStatusTransition, type IncidentStatus } from './incidentLifecycle.ts';
import type { IncidentDto, IncidentsSummaryDto } from './incidents.dto.ts';
import type { IncidentsRepository } from './incidents.repository.ts';

export class IncidentsService {
  private readonly repo: IncidentsRepository;

  constructor(repo: IncidentsRepository) {
    this.repo = repo;
  }

  getSummary(): IncidentsSummaryDto {
    return this.repo.getSummary();
  }

  listIncidents(filters: {
    status?: string;
    severity?: string;
    category?: string;
    lineId?: string;
    search?: string;
    limit?: number;
  }): {
    summary: IncidentsSummaryDto;
    incidents: IncidentDto[];
  } {
    return {
      summary: this.repo.getSummary(),
      incidents: this.repo.listIncidents(filters),
    };
  }

  getIncidentById(id: string): IncidentDto | null {
    return this.repo.getById(id);
  }

  createIncident(input: {
    title: string;
    description: string;
    severity: 'critical' | 'warning' | 'info';
    category:
      | 'service_disruption'
      | 'corridor_delay'
      | 'stop_accessibility'
      | 'vehicle_issue'
      | 'schedule_mismatch'
      | 'other';
    routeId?: string | null;
    patternId?: string | null;
    tripId?: string | null;
    stopId?: string | null;
    serviceDate?: string;
    reportedAtSec?: number;
    actor?: string;
  }): { ok: true; incident: IncidentDto } | { ok: false; statusCode: number; error: string } {
    const check = this.repo.verifyGtfsReferences({
      routeId: input.routeId ?? null,
      patternId: input.patternId ?? null,
      tripId: input.tripId ?? null,
      stopId: input.stopId ?? null,
    });
    if (!check.ok) {
      return { ok: false, statusCode: 400, error: check.error };
    }

    const incident = this.repo.createIncident({
      title: input.title,
      description: input.description,
      severity: input.severity,
      category: input.category,
      evidenceKind: 'manual_operator',
      routeId: check.canonicalRouteId,
      patternId: input.patternId ?? null,
      tripId: input.tripId ?? null,
      stopId: input.stopId ?? null,
      serviceDate: input.serviceDate ?? new Date().toISOString().slice(0, 10),
      reportedAtSec: input.reportedAtSec ?? 8 * 3600 + 30 * 60,
      actor: input.actor ?? 'Poste de régulation',
    });

    return { ok: true, incident };
  }

  transitionStatus(
    id: string,
    input: { status: IncidentStatus; actor?: string; summary?: string }
  ): { ok: true; incident: IncidentDto } | { ok: false; statusCode: number; error: string } {
    const existing = this.repo.getById(id);
    if (!existing) {
      return { ok: false, statusCode: 404, error: `Incident « ${id} » introuvable.` };
    }

    const valid = validateStatusTransition(existing.status, input.status);
    if (!valid.ok) {
      return { ok: false, statusCode: 409, error: valid.reason };
    }

    const updated = this.repo.updateStatus({
      id,
      fromStatus: existing.status,
      toStatus: input.status,
      actor: input.actor ?? 'Poste de régulation',
      summary: input.summary,
    });

    return { ok: true, incident: updated };
  }

  addNote(
    id: string,
    input: { author?: string; body: string }
  ): { ok: true; incident: IncidentDto } | { ok: false; statusCode: number; error: string } {
    const existing = this.repo.getById(id);
    if (!existing) {
      return { ok: false, statusCode: 404, error: `Incident « ${id} » introuvable.` };
    }

    const updated = this.repo.addNote({
      incidentId: id,
      author: input.author ?? 'Poste de régulation',
      body: input.body,
    });

    return { ok: true, incident: updated };
  }
}
