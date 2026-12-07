import { transitApi } from '../../../lib/api/transitApi';
import { useApiQuery } from '../../../lib/query/useApiQuery';
import { useTransitStore } from '../../../store/useTransitStore';

export function useScheduledAnimation(options: {
  lineId: string | null;
  patternId: string | null;
  serviceId: string;
  date: string;
}) {
  const {
    operatingClockSec,
    setOperatingClockSec,
    clockPlaying,
    setClockPlaying,
    clockSpeed,
    setClockSpeed,
  } = useTransitStore();

  const serviceParam =
    options.serviceId && options.serviceId !== 'ALL' && options.serviceId !== 'AUTO_DATE'
      ? options.serviceId
      : undefined;
  const dateParam = options.date || undefined;
  const clockBucket = Math.floor(operatingClockSec / 2) * 2;

  const animQuery = useApiQuery(
    options.lineId
      ? `anim:line:${options.lineId}:${options.patternId ?? 'all'}:${serviceParam ?? 'auto'}:${dateParam ?? 'all'}:${clockBucket}`
      : null,
    (signal) =>
      transitApi.getScheduledAnimationVehicles(
        {
          lineId: options.lineId!,
          patternId: options.patternId ?? undefined,
          serviceId: serviceParam,
          date: dateParam,
          clockSec: operatingClockSec,
          limit: 40,
        },
        signal
      ),
    { enabled: Boolean(options.lineId), staleTimeMs: 1500, keepPreviousData: true }
  );

  return {
    clockSec: operatingClockSec,
    setClockSec: setOperatingClockSec,
    playing: clockPlaying,
    setPlaying: setClockPlaying,
    speedMultiplier: clockSpeed,
    setSpeedMultiplier: setClockSpeed,
    vehicles: animQuery.data?.vehicles ?? [],
    serviceIdUsed: animQuery.data?.serviceIdUsed ?? 'Aucun service',
    serviceIdsUsed: animQuery.data?.serviceIdsUsed ?? [],
    note: animQuery.data?.note ?? '',
    loading: animQuery.loading,
  };
}
