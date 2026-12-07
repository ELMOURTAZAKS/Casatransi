import React from 'react';
import { getRouteColor } from '../../design-system/tokens';
import { computeCommonStopHeadway } from '../../lib/headwayMetrics';
import { formatDeviationSec } from '../../lib/timeFormat';
import type { RoutePattern, Stop, StopPassageEvent, VehicleObservation } from '../../types/transit';

interface RouteLadderProps {
  pattern: RoutePattern | undefined;
  stops: Stop[];
  observations: VehicleObservation[];
  stopEvents: StopPassageEvent[];
  selectedVehicleId: string | null;
  selectedStopId: string | null;
  simClockSec: number;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectStop: (stopId: string) => void;
}

export const RouteLadder: React.FC<RouteLadderProps> = ({
  pattern,
  stops,
  observations,
  stopEvents,
  selectedVehicleId,
  selectedStopId,
  simClockSec,
  onSelectVehicle,
  onSelectStop,
}) => {
  if (!pattern) {
    return (
      <div className="p-4 text-[12px] text-[#626D71]">
        Sélectionnez un parcours actif pour afficher l’échelle de ligne.
      </div>
    );
  }

  const patternObs = observations.filter((o) => o.patternId === pattern.id);
  const lineColor = getRouteColor(pattern.lineCode);
  const measuredStopId =
    selectedStopId && pattern.stops.some((s) => s.stopId === selectedStopId)
      ? selectedStopId
      : pattern.stops[Math.min(2, pattern.stops.length - 1)].stopId;

  const headway = computeCommonStopHeadway(
    stopEvents,
    pattern.id,
    measuredStopId,
    pattern.targetHeadwaySec,
    simClockSec
  );

  const measuredStopName = stops.find((s) => s.id === measuredStopId)?.nameFr ?? measuredStopId;

  return (
    <div className="h-full flex flex-col justify-between px-4 py-3 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#20252A]">{pattern.nameFr}</span>
          <span className="text-[#9BA298]" aria-hidden="true">·</span>
          <span className="text-[#626D71]">
            {patternObs.length} véhicule(s) en ligne sur ce sens
          </span>
        </div>

        {/* Measured headway at common stop (strictly from stop passages, never inferred from marker distance) */}
        <div className="rounded-[10px] border border-[#DDE1DE] bg-white/85 px-3 py-1.5 text-[11px] flex items-center gap-2 shadow-2xs">
          <span className="text-[#626D71]">
            Intervalle mesuré à <strong className="text-[#20252A]">{measuredStopName}</strong> :
          </span>
          {headway.measuredHeadwaySec !== null ? (
            <span
              className={`font-mono-tabular font-semibold ${
                headway.classification.includes('critical')
                  ? 'text-[#B52D3D]'
                  : headway.classification.includes('warning')
                    ? 'text-[#A85A16]'
                    : 'text-[#14765A]'
              }`}
            >
              {Math.floor(headway.measuredHeadwaySec / 60)}m{' '}
              {String(headway.measuredHeadwaySec % 60).padStart(2, '0')}s (cible{' '}
              {Math.round(headway.targetHeadwaySec / 60)}m) · {headway.leadingVehicleId} →{' '}
              {headway.trailingVehicleId}
            </span>
          ) : (
            <span className="text-[#64748B] font-medium">
              Données insuffisantes (&lt; 2 passages observés à cet arrêt)
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Ladder Track */}
      <div className="my-5 min-w-[760px] px-16">
        <div className="relative h-2.5 bg-[#EEF0ED] rounded-full">
          <div
            className="absolute inset-y-0 left-0 right-0 rounded-full opacity-40"
            style={{ backgroundColor: lineColor }}
          />

          {/* Stop Ticks */}
          {pattern.stops.map((ps, idx) => {
            const leftPct =
              pattern.stops.length > 1 ? (idx / (pattern.stops.length - 1)) * 100 : 0;
            const stop = stops.find((s) => s.id === ps.stopId);
            const isMeasured = ps.stopId === measuredStopId;
            return (
              <button
                key={ps.stopId}
                type="button"
                onClick={() => onSelectStop(ps.stopId)}
                style={{ left: `${leftPct}%` }}
                className="absolute -top-1 -translate-x-1/2 flex flex-col items-center group focus:outline-none"
              >
                <span
                  className={`w-4 h-4 rounded-full border-2 transition-transform group-hover:scale-110 ${
                    isMeasured
                      ? 'bg-[#F5C400] border-[#20252A] shadow-xs'
                      : 'bg-white border-[#20252A]'
                  }`}
                />
                <span
                  className={`mt-2 text-[11px] whitespace-nowrap max-w-[125px] truncate ${
                    isMeasured ? 'font-semibold text-[#20252A]' : 'text-[#626D71]'
                  }`}
                >
                  {stop?.nameFr ?? ps.stopId}
                </span>
                <span className="font-mono-tabular text-[10px] text-[#9BA298]">
                  +{Math.round(ps.scheduledOffsetSec / 60)}m
                </span>
              </button>
            );
          })}

          {/* Vehicle Markers along progressRatio */}
          {patternObs.map((obs) => {
            const isSel = obs.vehicleId === selectedVehicleId;
            return (
              <button
                key={obs.vehicleId}
                type="button"
                onClick={() => onSelectVehicle(obs.vehicleId)}
                style={{ left: `${obs.progressRatio * 100}%` }}
                className={`absolute -top-9 -translate-x-1/2 px-2.5 py-0.5 rounded-[9px] border text-[11px] font-mono-tabular font-semibold whitespace-nowrap transition-all duration-300 ${
                  isSel
                    ? 'bg-[#F5C400] text-[#20252A] border-[#20252A] z-20 scale-105 shadow-sm'
                    : 'bg-[#1C2126] text-white border-[#1C2126] z-10 hover:scale-105'
                }`}
              >
                {obs.vehicleId.replace('BUS-', '')} ({formatDeviationSec(obs.scheduleDeviationSec)})
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-[11px] text-[#626D71] flex items-center justify-between pt-2">
        <span>
          L’échelle affiche la progression AVL ; les intervalles sont calculés uniquement sur les
          passages observés à l’arrêt sélectionné (cliquez un arrêt pour inspecter son intervalle).
        </span>
      </div>
    </div>
  );
};
