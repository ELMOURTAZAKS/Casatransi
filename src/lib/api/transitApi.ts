import type {
  BusLineDetailDto,
  IncidentCategoryDto,
  IncidentDto,
  IncidentSeverityDto,
  IncidentsListResponseDto,
  IncidentStatusDto,
  IncidentsSummaryDto,
  LineFrequencyProfileDto,
  LineScheduleResponseDto,
  LinesCatalogResponseDto,
  LineStringlineAnalyticsDto,
  LineTravelProfileAnalyticsDto,
  NetworkMetaDto,
  NetworkOverviewDto,
  PredictionEtaResponseDto,
  PredictionStatusDto,
  ScheduledAnimationResponseDto,
  TelemetryVehicleDetailDto,
  TripDetailDto,
} from '../../types/api';

export class GtfsInitializingError extends Error {
  readonly gtfsPhase: string;
  readonly retryable: boolean;

  constructor(message: string, gtfsPhase: string, retryable: boolean) {
    super(message);
    this.name = 'GtfsInitializingError';
    this.gtfsPhase = gtfsPhase;
    this.retryable = retryable;
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    if (res.status === 503) {
      const payload = (await res.json().catch(() => null)) as
        | { error?: string; gtfsPhase?: string; retryable?: boolean }
        | null;
      if (payload?.gtfsPhase) {
        throw new GtfsInitializingError(
          payload.error || 'Initialisation GTFS en cours…',
          payload.gtfsPhase,
          Boolean(payload.retryable)
        );
      }
    }
    const bodyText = await res.text().catch(() => '');
    try {
      const parsed = JSON.parse(bodyText) as { error?: string };
      if (parsed?.error) {
        throw new Error(parsed.error);
      }
    } catch (e) {
      if (e instanceof Error && !(e instanceof SyntaxError)) throw e;
    }
    throw new Error(`API ${res.status}: ${bodyText || res.statusText}`);
  }
  return (await res.json()) as T;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const transitApi = {
  getNetworkMeta: (signal?: AbortSignal) =>
    fetchJson<NetworkMetaDto>('/api/v1/transport/meta', { signal }),

  getNetworkOverview: (
    filters: { date?: string; clockSec?: number; serviceId?: string },
    signal?: AbortSignal
  ) =>
    fetchJson<NetworkOverviewDto>(
      `/api/v1/analytics/overview${buildQuery(filters)}`,
      { signal }
    ),

  reloadGtfsFeed: () =>
    fetchJson<{
      phase: string;
      ready: boolean;
      message: string;
      error: string | null;
      routesCount: number;
    }>('/api/v1/transport/reload', { method: 'POST' }),

  getLinesCatalog: (
    filters: { search?: string; serviceId?: string; date?: string },
    signal?: AbortSignal
  ) =>
    fetchJson<LinesCatalogResponseDto>(
      `/api/v1/transport/lines${buildQuery(filters)}`,
      { signal }
    ),

  getLineDetail: (
    lineId: string,
    filters: { serviceId?: string; date?: string } = {},
    signal?: AbortSignal
  ) =>
    fetchJson<BusLineDetailDto>(
      `/api/v1/transport/lines/${encodeURIComponent(lineId)}${buildQuery(filters)}`,
      { signal }
    ),

  getLineSchedule: (
    lineId: string,
    filters: { patternId?: string; serviceId?: string; date?: string; limit?: number },
    signal?: AbortSignal
  ) =>
    fetchJson<LineScheduleResponseDto>(
      `/api/v1/transport/lines/${encodeURIComponent(lineId)}/schedule${buildQuery(filters)}`,
      { signal }
    ),

  getLineStringline: (
    lineId: string,
    filters: { patternId?: string; serviceId?: string; date?: string; limit?: number },
    signal?: AbortSignal
  ) =>
    fetchJson<LineStringlineAnalyticsDto>(
      `/api/v1/analytics/lines/${encodeURIComponent(lineId)}/stringline${buildQuery(filters)}`,
      { signal }
    ),

  getLineTravelProfile: (
    lineId: string,
    filters: { patternId?: string; serviceId?: string; date?: string },
    signal?: AbortSignal
  ) =>
    fetchJson<LineTravelProfileAnalyticsDto>(
      `/api/v1/analytics/lines/${encodeURIComponent(lineId)}/travel-profile${buildQuery(filters)}`,
      { signal }
    ),

  getLineFrequencies: (
    lineId: string,
    filters: { patternId?: string; serviceId?: string; date?: string },
    signal?: AbortSignal
  ) =>
    fetchJson<LineFrequencyProfileDto>(
      `/api/v1/scheduling/lines/${encodeURIComponent(lineId)}/frequencies${buildQuery(filters)}`,
      { signal }
    ),

  getScheduledAnimationVehicles: (
    filters: {
      lineId?: string;
      patternId?: string;
      serviceId?: string;
      date?: string;
      clockSec: number;
      limit?: number;
    },
    signal?: AbortSignal
  ) =>
    fetchJson<ScheduledAnimationResponseDto>(
      `/api/v1/scheduling/animation/vehicles${buildQuery(filters)}`,
      { signal }
    ),

  getTripDetail: (tripId: string, clockSec: number, signal?: AbortSignal) =>
    fetchJson<TripDetailDto>(
      `/api/v1/scheduling/trips/${encodeURIComponent(tripId)}${buildQuery({ clockSec })}`,
      { signal }
    ),

  getTelemetryVehicleDetail: (vehicleId: string, signal?: AbortSignal) =>
    fetchJson<TelemetryVehicleDetailDto>(
      `/api/v1/telemetry/vehicles/${encodeURIComponent(vehicleId)}`,
      { signal }
    ),

  getIncidentsSummary: (signal?: AbortSignal) =>
    fetchJson<IncidentsSummaryDto>('/api/v1/incidents/summary', { signal }),

  getIncidents: (
    filters: {
      status?: string;
      severity?: string;
      category?: string;
      lineId?: string;
      search?: string;
      limit?: number;
    } = {},
    signal?: AbortSignal
  ) =>
    fetchJson<IncidentsListResponseDto>(
      `/api/v1/incidents${buildQuery(filters)}`,
      { signal }
    ),

  getIncidentDetail: (id: string, signal?: AbortSignal) =>
    fetchJson<IncidentDto>(`/api/v1/incidents/${encodeURIComponent(id)}`, { signal }),

  createIncident: (payload: {
    title: string;
    description: string;
    severity: IncidentSeverityDto;
    category: IncidentCategoryDto;
    routeId?: string | null;
    patternId?: string | null;
    tripId?: string | null;
    stopId?: string | null;
    serviceDate?: string;
    reportedAtSec?: number;
    actor?: string;
  }) =>
    fetchJson<IncidentDto>('/api/v1/incidents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateIncidentStatus: (
    id: string,
    payload: { status: IncidentStatusDto; actor?: string; summary?: string }
  ) =>
    fetchJson<IncidentDto>(`/api/v1/incidents/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  addIncidentNote: (id: string, payload: { author?: string; body: string }) =>
    fetchJson<IncidentDto>(`/api/v1/incidents/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getPredictionStatus: (signal?: AbortSignal) =>
    fetchJson<PredictionStatusDto>('/api/v1/prediction/status', { signal }),

  requestPredictionEta: (
    payload: {
      routeId: string;
      patternId: string;
      tripId?: string;
      currentStopId: string;
      nextStopId?: string;
      terminalStopId?: string;
      asOfSec: number;
      progressRatio?: number;
      modelScope?: 'next_stop' | 'terminal' | 'both';
    },
    signal?: AbortSignal
  ) =>
    fetchJson<PredictionEtaResponseDto>('/api/v1/prediction/eta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    }),
};
