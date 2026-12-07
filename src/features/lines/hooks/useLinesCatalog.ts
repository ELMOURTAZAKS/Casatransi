import { useEffect, useState } from 'react';
import { GtfsInitializingError, transitApi } from '../../../lib/api/transitApi';
import type { LinesCatalogResponseDto, NetworkMetaDto } from '../../../types/api';

export interface UseLinesCatalogOptions {
  search: string;
  serviceId: string;
  date: string;
}

export function useLinesCatalog(options: UseLinesCatalogOptions) {
  const [meta, setMeta] = useState<NetworkMetaDto | null>(null);
  const [catalog, setCatalog] = useState<LinesCatalogResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let retryTimer: number | undefined;

    transitApi
      .getNetworkMeta(controller.signal)
      .then((res) => setMeta(res))
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        if (err instanceof GtfsInitializingError && err.gtfsPhase !== 'unavailable') {
          retryTimer = window.setTimeout(() => setRetryTick((t) => t + 1), 2200);
          return;
        }
        setError((err as Error).message);
      });

    return () => {
      if (retryTimer) window.clearTimeout(retryTimer);
      controller.abort();
    };
  }, [retryTick]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    let retryTimer: number | undefined;

    const timer = window.setTimeout(() => {
      transitApi
        .getLinesCatalog(
          {
            search: options.search.trim() || undefined,
            serviceId: options.serviceId !== 'ALL' ? options.serviceId : undefined,
            date: options.date || undefined,
          },
          controller.signal
        )
        .then((res) => {
          setCatalog(res);
          setLoading(false);
        })
        .catch((err) => {
          if ((err as Error).name === 'AbortError') return;
          if (err instanceof GtfsInitializingError && err.gtfsPhase !== 'unavailable') {
            retryTimer = window.setTimeout(() => setRetryTick((t) => t + 1), 2200);
            return;
          }
          setError((err as Error).message);
          setLoading(false);
        });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      if (retryTimer) window.clearTimeout(retryTimer);
      controller.abort();
    };
  }, [options.search, options.serviceId, options.date, retryTick]);

  return { meta, catalog, loading, error };
}
