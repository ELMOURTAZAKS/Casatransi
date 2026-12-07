import { useEffect, useState } from 'react';
import { GtfsInitializingError, transitApi } from '../../../lib/api/transitApi';
import type {
  BusLineDetailDto,
  LineStringlineAnalyticsDto,
  LineTravelProfileAnalyticsDto,
  PredictionStatusDto,
} from '../../../types/api';

export function useLineIntelligence(
  lineId: string | null,
  selectedPatternId: string | null,
  serviceId: string
) {
  const [detail, setDetail] = useState<BusLineDetailDto | null>(null);
  const [stringline, setStringline] = useState<LineStringlineAnalyticsDto | null>(null);
  const [travelProfile, setTravelProfile] = useState<LineTravelProfileAnalyticsDto | null>(null);
  const [predictionStatus, setPredictionStatus] = useState<PredictionStatusDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [chartsLoading, setChartsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!lineId) {
      setDetail(null);
      return;
    }
    const controller = new AbortController();
    let retryTimer: number | undefined;
    setLoading(true);
    setError(null);

    Promise.all([
      transitApi.getLineDetail(
        lineId,
        { serviceId: serviceId !== 'ALL' ? serviceId : undefined },
        controller.signal
      ),
      transitApi.getPredictionStatus(controller.signal),
    ])
      .then(([lineDetail, predStatus]) => {
        setDetail(lineDetail);
        setPredictionStatus(predStatus);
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

    return () => {
      if (retryTimer) window.clearTimeout(retryTimer);
      controller.abort();
    };
  }, [lineId, serviceId, retryTick]);

  useEffect(() => {
    if (!lineId || !detail) return;
    const effectivePatternId =
      selectedPatternId && detail.patterns.some((p) => p.patternId === selectedPatternId)
        ? selectedPatternId
        : detail.patterns[0]?.patternId;
    if (!effectivePatternId) return;

    const controller = new AbortController();
    setChartsLoading(true);

    Promise.all([
      transitApi.getLineStringline(
        lineId,
        {
          patternId: effectivePatternId,
          serviceId: serviceId !== 'ALL' ? serviceId : undefined,
          limit: 160,
        },
        controller.signal
      ),
      transitApi.getLineTravelProfile(
        lineId,
        {
          patternId: effectivePatternId,
          serviceId: serviceId !== 'ALL' ? serviceId : undefined,
        },
        controller.signal
      ),
    ])
      .then(([strData, profData]) => {
        setStringline(strData);
        setTravelProfile(profData);
        setChartsLoading(false);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setChartsLoading(false);
        }
      });

    return () => controller.abort();
  }, [lineId, detail, selectedPatternId, serviceId]);

  return {
    detail,
    stringline,
    travelProfile,
    predictionStatus,
    loading,
    chartsLoading,
    error,
  };
}
