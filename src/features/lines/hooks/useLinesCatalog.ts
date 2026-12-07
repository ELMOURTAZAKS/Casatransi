import { useEffect, useState } from 'react';
import { transitApi } from '../../../lib/api/transitApi';
import { useApiQuery } from '../../../lib/query/useApiQuery';

export interface UseLinesCatalogOptions {
  search: string;
  serviceId: string;
  date: string;
}

export function useLinesCatalog(options: UseLinesCatalogOptions) {
  const [debouncedSearch, setDebouncedSearch] = useState(options.search);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(options.search.trim());
    }, 150);
    return () => window.clearTimeout(timer);
  }, [options.search]);

  const serviceParam =
    options.serviceId && options.serviceId !== 'ALL' && options.serviceId !== 'AUTO_DATE'
      ? options.serviceId
      : undefined;
  const dateParam = options.date || undefined;

  const metaQuery = useApiQuery(
    'network:meta',
    (signal) => transitApi.getNetworkMeta(signal),
    { staleTimeMs: 120_000 }
  );

  const catalogKey = `lines:catalog:${debouncedSearch}:${serviceParam ?? 'auto'}:${dateParam ?? 'all'}`;
  const catalogQuery = useApiQuery(
    catalogKey,
    (signal) =>
      transitApi.getLinesCatalog(
        {
          search: debouncedSearch || undefined,
          serviceId: serviceParam,
          date: dateParam,
        },
        signal
      ),
    { staleTimeMs: 30_000, keepPreviousData: true }
  );

  return {
    meta: metaQuery.data,
    catalog: catalogQuery.data,
    loading: catalogQuery.loading || metaQuery.loading,
    bootingMessage: catalogQuery.bootingMessage ?? metaQuery.bootingMessage,
    error: catalogQuery.error ?? metaQuery.error,
    refetch: catalogQuery.refetch,
  };
}
