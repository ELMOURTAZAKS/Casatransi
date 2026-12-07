import { useEffect, useState } from 'react';
import { transitApi } from '../../../lib/api/transitApi';
import type { ScheduledAnimationResponseDto } from '../../../types/api';

export function useScheduledAnimation(options: {
  lineId: string | null;
  patternId: string | null;
  serviceId: string;
  initialClockSec?: number;
}) {
  const [clockSec, setClockSec] = useState(options.initialClockSec ?? 8 * 3600 + 30 * 60);
  const [playing, setPlaying] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 5 | 15>(5);
  const [data, setData] = useState<ScheduledAnimationResponseDto | null>(null);
  const [loading, setLoading] = useState(false);

  // Advance clock smoothly when playing (respecting prefers-reduced-motion)
  useEffect(() => {
    if (!playing || !options.lineId) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      setClockSec((prev) => {
        const next = prev + speedMultiplier;
        return next > 23 * 3600 ? 6 * 3600 : next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing, speedMultiplier, options.lineId]);

  useEffect(() => {
    if (!options.lineId) return;
    const controller = new AbortController();
    setLoading(true);
    transitApi
      .getScheduledAnimationVehicles(
        {
          lineId: options.lineId,
          patternId: options.patternId ?? undefined,
          serviceId: options.serviceId !== 'ALL' ? options.serviceId : undefined,
          clockSec,
          limit: 30,
        },
        controller.signal
      )
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [options.lineId, options.patternId, options.serviceId, clockSec]);

  return {
    clockSec,
    setClockSec,
    playing,
    setPlaying,
    speedMultiplier,
    setSpeedMultiplier,
    vehicles: data?.vehicles ?? [],
    serviceIdUsed: data?.serviceIdUsed ?? 'SVC_WEEKDAY',
    note: data?.note ?? '',
    loading,
  };
}
