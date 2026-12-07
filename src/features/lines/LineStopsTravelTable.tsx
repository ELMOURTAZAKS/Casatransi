import React from 'react';
import { Clock, Flag, MapPin } from 'lucide-react';
import { getContrastTextColor, getRouteColor } from '../../design-system/tokens';
import { formatDurationMinSec } from '../../lib/timeFormat';
import type { RoutePatternDetailDto } from '../../types/api';

interface LineStopsTravelTableProps {
  pattern: RoutePatternDetailDto;
  lineColorHex: string;
  selectedStopId: string | null;
  selectedStopSeq: number | null;
  onSelectStop: (stopId: string, stopSeq: number) => void;
}

export const LineStopsTravelTable: React.FC<LineStopsTravelTableProps> = ({
  pattern,
  lineColorHex,
  selectedStopId,
  selectedStopSeq,
  onSelectStop,
}) => {
  const lineColor = getRouteColor(pattern.routeId, lineColorHex);
  const lineFg = getContrastTextColor(lineColor);

  return (
    <div className="ct-glass rounded-[16px] overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[14px] font-semibold text-[#20252A]">
            Arrêts ordonnés & temps de parcours GTFS
          </h3>
          <p className="text-[11px] text-[#626D71] mt-0.5">
            Temps inter-arrêts et restant vers terminus issus du GTFS statique. Moyennes historiques observées indisponibles.
          </p>
        </div>
        <span className="font-mono-tabular text-[11px] font-medium text-[#626D71]">
          {pattern.stops.length} arrêts · {(pattern.totalDistanceMeters / 1000).toFixed(2)} km
        </span>
      </div>

      <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
        <table className="w-full text-left border-collapse text-[12px]">
          <thead className="sticky top-0 z-10 bg-[#F7F8F6] border-b border-black/[0.06] text-[#626D71] text-[11px]">
            <tr>
              <th className="py-2.5 pl-5 pr-2 font-medium w-10">#</th>
              <th className="py-2.5 px-3 font-medium">Arrêt</th>
              <th className="py-2.5 px-3 text-right font-medium">Distance</th>
              <th className="py-2.5 px-3 text-right font-medium">Inter-arrêts</th>
              <th className="py-2.5 px-3 text-right font-medium">Vers terminus</th>
              <th className="py-2.5 px-3 text-right font-medium">Cumul</th>
              <th className="py-2.5 pl-3 pr-5 text-right font-medium">Hist. réel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.05]">
            {pattern.stops.map((row, idx) => {
              const isOrigin = idx === 0;
              const isTerminal = idx === pattern.stops.length - 1;
              const isSelected =
                selectedStopSeq !== null
                  ? row.sequence === selectedStopSeq && row.stopId === selectedStopId
                  : row.stopId === selectedStopId;

              return (
                <tr
                  key={`${row.sequence}-${row.stopId}`}
                  onClick={() => onSelectStop(row.stopId, row.sequence)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.025]'
                  }`}
                >
                  <td className="py-2 pl-5 pr-2">
                    <span
                      className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-mono-tabular font-semibold border"
                      style={{
                        backgroundColor: isOrigin || isTerminal ? lineColor : '#FFFFFF',
                        color: isOrigin || isTerminal ? lineFg : '#20252A',
                        borderColor: isOrigin || isTerminal ? lineColor : '#CBD2CE',
                      }}
                    >
                      {row.sequence}
                    </span>
                  </td>

                  <td className="py-2 px-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-[#20252A]">{row.stopName}</span>
                      {isOrigin && (
                        <span className="text-[10px] font-semibold text-[#14765A]">Départ</span>
                      )}
                      {isTerminal && (
                        <span className="text-[10px] font-semibold text-[#286395] inline-flex items-center gap-0.5">
                          <Flag className="w-2.5 h-2.5" />
                          Terminus
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#626D71] font-mono-tabular mt-0.5">
                      {row.stopCode ?? row.stopId}
                    </div>
                  </td>

                  <td className="py-2 px-3 text-right font-mono-tabular whitespace-nowrap">
                    {isOrigin ? (
                      <span className="text-[#9BA298]">0.00 km</span>
                    ) : (
                      <div>
                        <div className="text-[#20252A]">
                          +{(row.segmentDistanceMeters / 1000).toFixed(2)} km
                        </div>
                        <div className="text-[10px] text-[#626D71]">
                          {(row.distanceMeters / 1000).toFixed(2)} km
                        </div>
                      </div>
                    )}
                  </td>

                  <td className="py-2 px-3 text-right font-mono-tabular whitespace-nowrap">
                    {isOrigin ? (
                      <span className="text-[#9BA298]">Origine</span>
                    ) : (
                      <span className="font-semibold text-[#20252A]">
                        {formatDurationMinSec(row.scheduledSegmentSec)}
                      </span>
                    )}
                  </td>

                  <td className="py-2 px-3 text-right font-mono-tabular whitespace-nowrap">
                    {isTerminal ? (
                      <span className="text-[#286395] font-semibold">0m 00s</span>
                    ) : (
                      <span className="font-semibold text-[#20252A]">
                        {formatDurationMinSec(row.scheduledToTerminalSec)}
                      </span>
                    )}
                  </td>

                  <td className="py-2 px-3 text-right font-mono-tabular whitespace-nowrap text-[#626D71]">
                    +{Math.round(row.scheduledOffsetSec / 60)} min
                  </td>

                  <td className="py-2 pl-3 pr-5 text-right font-mono-tabular whitespace-nowrap text-[11px] text-[#64748B]">
                    Indisp.
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-3 border-t border-black/[0.06] bg-black/[0.015] flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="flex items-center gap-2 text-[#626D71]">
          <MapPin className="w-3.5 h-3.5 text-[#20252A]" />
          <span>Cliquez un arrêt pour le localiser sur la carte.</span>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular">
          <span className="inline-flex items-center gap-1.5 text-[#20252A]">
            <Clock className="w-3.5 h-3.5 text-[#626D71]" />
            <span>
              Durée complète planifiée :{' '}
              <strong>{formatDurationMinSec(pattern.medianDurationSec)}</strong>
            </span>
          </span>
          <span className="text-[#9BA298]" aria-hidden="true">|</span>
          <span className="text-[#64748B]">Historique réel : Indisponible</span>
        </div>
      </div>
    </div>
  );
};
