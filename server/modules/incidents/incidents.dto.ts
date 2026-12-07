import { z } from 'zod';
import type {
  IncidentCategory,
  IncidentEvidenceKind,
  IncidentSeverity,
  IncidentStatus,
} from './incidentLifecycle.ts';

export const IncidentIdParamSchema = z.object({
  id: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/),
});

export const IncidentsQuerySchema = z.object({
  status: z.enum(['all', 'open', 'acknowledged', 'resolved', 'closed']).optional(),
  severity: z.enum(['all', 'critical', 'warning', 'info']).optional(),
  category: z
    .enum([
      'all',
      'service_disruption',
      'corridor_delay',
      'stop_accessibility',
      'vehicle_issue',
      'schedule_mismatch',
      'other',
    ])
    .optional(),
  lineId: z.string().max(32).regex(/^[A-Za-z0-9_-]+$/).optional(),
  search: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const CreateIncidentSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(3).max(2000),
  severity: z.enum(['critical', 'warning', 'info']),
  category: z.enum([
    'service_disruption',
    'corridor_delay',
    'stop_accessibility',
    'vehicle_issue',
    'schedule_mismatch',
    'other',
  ]),
  routeId: z.string().trim().max(32).regex(/^[A-Za-z0-9_-]+$/).nullable().optional(),
  patternId: z.string().trim().max(64).regex(/^[A-Za-z0-9_-]+$/).nullable().optional(),
  tripId: z.string().trim().max(96).regex(/^[A-Za-z0-9_.:-]+$/).nullable().optional(),
  stopId: z.string().trim().max(64).regex(/^[A-Za-z0-9_.:-]+$/).nullable().optional(),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reportedAtSec: z.coerce.number().int().min(0).max(48 * 3600).optional(),
  actor: z.string().trim().min(1).max(80).optional(),
});

export const UpdateIncidentStatusSchema = z.object({
  status: z.enum(['open', 'acknowledged', 'resolved', 'closed']),
  actor: z.string().trim().min(1).max(80).optional(),
  summary: z.string().trim().max(500).optional(),
});

export const AddIncidentNoteSchema = z.object({
  author: z.string().trim().min(1).max(80).optional(),
  body: z.string().trim().min(1).max(1500),
});

export interface IncidentNoteDto {
  id: string;
  incidentId: string;
  author: string;
  body: string;
  createdAtIso: string;
}

export interface IncidentEventDto {
  id: string;
  incidentId: string;
  eventType: 'created' | 'status_changed' | 'note_added';
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  actor: string;
  summary: string;
  createdAtIso: string;
}

export interface IncidentDto {
  id: string;
  title: string;
  description: string;
  severity: IncidentSeverity;
  category: IncidentCategory;
  status: IncidentStatus;
  evidenceKind: IncidentEvidenceKind;
  routeId: string | null;
  routeShortName: string | null;
  routeColorHex: string | null;
  patternId: string | null;
  patternHeadsign: string | null;
  tripId: string | null;
  stopId: string | null;
  stopName: string | null;
  serviceDate: string;
  reportedAtSec: number;
  createdAtIso: string;
  updatedAtIso: string;
  resolutionSummary: string | null;
  allowedNextStatuses: IncidentStatus[];
  notes: IncidentNoteDto[];
  events: IncidentEventDto[];
}

export interface IncidentsSummaryDto {
  total: number;
  open: number;
  acknowledged: number;
  resolved: number;
  closed: number;
  activeTotal: number;
  criticalActive: number;
  warningActive: number;
}
