import type {
  BusLineDetailDto,
  LineFrequencyProfileDto,
  LinesCatalogResponseDto,
  LineStringlineAnalyticsDto,
  LineTravelProfileAnalyticsDto,
  NetworkMetaDto,
  PredictionEtaResponseDto,
  PredictionStatusDto,
  ScheduledAnimationResponseDto,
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
    const body = await res.text().catch(() => '');
    throw new Error(`API ${res.status}: ${body || res.statusText}`);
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
