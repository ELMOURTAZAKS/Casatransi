import { transitApi } from '../../../lib/api/transitApi';
import { useApiQuery } from '../../../lib/query/useApiQuery';

export function useLineIntelligence(
  lineId: string | null,
  selectedPatternId: string | null,
  serviceId: string,
  date: string
) {
  const serviceParam =
    serviceId && serviceId !== 'ALL' && serviceId !== 'AUTO_DATE' ? serviceId : undefined;
  const dateParam = date || undefined;

  const detailQuery = useApiQuery(
    lineId ? `line:detail:${lineId}:${serviceParam ?? 'auto'}:${dateParam ?? 'all'}` : null,
    (signal) =>
      transitApi.getLineDetail(
        lineId!,
        { serviceId: serviceParam, date: dateParam },
        signal
      ),
    { enabled: Boolean(lineId), staleTimeMs: 30_000 }
  );

  const detail = detailQuery.data;
  const effectivePatternId =
    detail && selectedPatternId && detail.patterns.some((p) => p.patternId === selectedPatternId)
      ? selectedPatternId
      : detail?.patterns[0]?.patternId ?? null;

  const stringlineQuery = useApiQuery(
    lineId && effectivePatternId
      ? `line:stringline:${lineId}:${effectivePatternId}:${serviceParam ?? 'auto'}:${dateParam ?? 'all'}`
      : null,
    (signal) =>
      transitApi.getLineStringline(
        lineId!,
        {
          patternId: effectivePatternId!,
          serviceId: serviceParam,
          date: dateParam,
          limit: 160,
        },
        signal
      ),
    { enabled: Boolean(lineId && effectivePatternId), staleTimeMs: 30_000 }
  );

  const travelProfileQuery = useApiQuery(
    lineId && effectivePatternId
      ? `line:travel:${lineId}:${effectivePatternId}:${serviceParam ?? 'auto'}:${dateParam ?? 'all'}`
      : null,
    (signal) =>
      transitApi.getLineTravelProfile(
        lineId!,
        {
          patternId: effectivePatternId!,
          serviceId: serviceParam,
          date: dateParam,
        },
        signal
      ),
    { enabled: Boolean(lineId && effectivePatternId), staleTimeMs: 30_000 }
  );

  // Isolated from line detail so optional XGBoost adapter errors never block line intelligence
  const predictionStatusQuery = useApiQuery(
    'prediction:status',
    (signal) => transitApi.getPredictionStatus(signal),
    { staleTimeMs: 60_000, retryOnBoot: false }
  );

  return {
    detail,
    effectivePatternId,
    stringline: stringlineQuery.data,
    travelProfile: travelProfileQuery.data,
    predictionStatus: predictionStatusQuery.data,
    predictionError: predictionStatusQuery.error,
    loading: detailQuery.loading,
    bootingMessage: detailQuery.bootingMessage,
    chartsLoading: stringlineQuery.loading || travelProfileQuery.loading,
    chartsError: stringlineQuery.error ?? travelProfileQuery.error,
    error: detailQuery.error,
    refetch: detailQuery.refetch,
  };
}
