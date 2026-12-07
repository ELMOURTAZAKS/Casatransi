export type IncidentStatus = 'open' | 'acknowledged' | 'resolved' | 'closed';

export type IncidentSeverity = 'critical' | 'warning' | 'info';

export type IncidentCategory =
  | 'service_disruption'
  | 'corridor_delay'
  | 'stop_accessibility'
  | 'vehicle_issue'
  | 'schedule_mismatch'
  | 'other';

export type IncidentEvidenceKind = 'manual_operator' | 'gtfs_schedule_check';

const ALLOWED_TRANSITIONS: Record<IncidentStatus, readonly IncidentStatus[]> = {
  open: ['acknowledged', 'resolved', 'closed'],
  acknowledged: ['resolved', 'closed', 'open'],
  resolved: ['closed', 'open'],
  closed: [],
};

export function getAllowedNextStatuses(current: IncidentStatus): IncidentStatus[] {
  return [...ALLOWED_TRANSITIONS[current]];
}

export function canTransitionIncidentStatus(
  fromStatus: IncidentStatus,
  toStatus: IncidentStatus
): boolean {
  if (fromStatus === toStatus) return false;
  return ALLOWED_TRANSITIONS[fromStatus].includes(toStatus);
}

export function validateStatusTransition(
  fromStatus: IncidentStatus,
  toStatus: IncidentStatus
): { ok: true } | { ok: false; reason: string } {
  if (fromStatus === toStatus) {
    return { ok: false, reason: `L’incident est déjà au statut « ${fromStatus} ».` };
  }
  if (!canTransitionIncidentStatus(fromStatus, toStatus)) {
    return {
      ok: false,
      reason: `Transition non autorisée de « ${fromStatus} » vers « ${toStatus} ».`,
    };
  }
  return { ok: true };
}
