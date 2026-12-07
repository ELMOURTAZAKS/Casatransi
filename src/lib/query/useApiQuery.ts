import { useCallback, useEffect, useRef, useState } from 'react';
import { GtfsInitializingError } from '../api/transitApi';
import { queryCache } from './queryCache';

export interface UseApiQueryOptions {
  enabled?: boolean;
  staleTimeMs?: number;
  retryOnBoot?: boolean;
  keepPreviousData?: boolean;
}

export interface UseApiQueryResult<T> {
  data: T | null;
  loading: boolean;
  isStale: boolean;
  bootingMessage: string | null;
  error: string | null;
  refetch: () => void;
}

export function useApiQuery<T>(
  queryKey: string | null,
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: UseApiQueryOptions = {}
): UseApiQueryResult<T> {
  const {
    enabled = true,
    staleTimeMs = 30_000,
    retryOnBoot = true,
    keepPreviousData = false,
  } = options;

  const cached = queryKey ? queryCache.getEntry<T>(queryKey) : null;
  const [data, setData] = useState<T | null>(cached?.data ?? null);
  const [loading, setLoading] = useState<boolean>(enabled && !cached);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [bootingMessage, setBootingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const refetch = useCallback(() => {
    if (queryKey) {
      queryCache.invalidatePrefix(queryKey);
    }
    setNonce((n) => n + 1);
  }, [queryKey]);

  useEffect(() => {
    if (!queryKey) return;
    return queryCache.subscribe(queryKey, () => {
      const entry = queryCache.getEntry<T>(queryKey);
      if (entry) {
        setData(entry.data);
        setIsStale(false);
      } else {
        setNonce((n) => n + 1);
      }
    });
  }, [queryKey]);

  useEffect(() => {
    if (!enabled || !queryKey) {
      setLoading(false);
      return;
    }

    const existing = queryCache.getEntry<T>(queryKey);
    const age = existing ? Date.now() - existing.fetchedAtMs : Infinity;
    if (existing && age < staleTimeMs && nonce === 0) {
      setData(existing.data);
      setLoading(false);
      setIsStale(false);
      setBootingMessage(null);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let retryTimer: number | null = null;
    let active = true;

    if (existing) {
      setData(existing.data);
      setIsStale(true);
    } else if (!keepPreviousData) {
      setData(null);
      setIsStale(false);
    }
    setLoading(true);
    setError(null);

    const runFetch = async (attempt: number) => {
      try {
        let promise = queryCache.getInFlight<T>(queryKey);
        if (!promise) {
          promise = fetcherRef.current(controller.signal).finally(() => {
            queryCache.clearInFlight(queryKey);
          });
          queryCache.setInFlight(queryKey, promise);
        }
        const result = await promise;
        if (!active || controller.signal.aborted) return;
        queryCache.setEntry(queryKey, result);
        setData(result);
        setLoading(false);
        setIsStale(false);
        setBootingMessage(null);
        setError(null);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        if (err instanceof GtfsInitializingError && err.retryable && retryOnBoot && attempt < 15) {
          setBootingMessage(err.message);
          setLoading(true);
          retryTimer = window.setTimeout(() => {
            if (active) void runFetch(attempt + 1);
          }, Math.min(3500, 1200 + attempt * 350));
          return;
        }
        const msg = err instanceof Error ? err.message : 'Erreur de chargement réseau';
        setError(msg);
        setBootingMessage(null);
        setLoading(false);
      }
    };

    void runFetch(0);

    return () => {
      active = false;
      controller.abort();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [queryKey, enabled, staleTimeMs, retryOnBoot, keepPreviousData, nonce]);

  return {
    data,
    loading,
    isStale,
    bootingMessage,
    error,
    refetch,
  };
}
