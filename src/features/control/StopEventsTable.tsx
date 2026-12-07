import React from 'react';
import { formatDeviationSec, formatSecondsToHMS } from '../../lib/timeFormat';
import { classifyDeviationStatus } from '../../lib/headwayMetrics';
import type { Stop, StopPassageEvent } from '../../types/transit';

interface StopEventsTableProps {
  patternId: string;
  events: StopPassageEvent[];
  stops: Stop[];
  simClockSec: number;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string) => void;
}

export const StopEventsTable: React.FC<StopEventsTableProps> = ({
  patternId,
  events,
  stops,
  simClockSec,
  selectedVehicleId,
  onSelectVehicle,
}) => {
  const rows = events
    .filter((e) => e.patternId === patternId && e.observedSec <= simClockSec)
    .sort((a, b) => b.observedSec - a.observedSec);

  if (rows.length === 0) {
    return (
      <div className="p-4 text-[12px] text-[#626D71]">
        Aucun passage d’arrêt observé avant {formatSecondsToHMS(simClockSec)} sur ce parcours.
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <table className="w-full text-left border-collapse text-[12px]">
        <thead className="sticky top-0 bg-[#F6F7F5] border-b border-[#DDE1DE] text-[#626D71] font-medium">
          <tr>
            <th className="py-2 px-3">Arrêt</th>
            <th className="py-2 px-3">Véhicule</th>
            <th className="py-2 px-3">Course</th>
            <th className="py-2 px-3 text-right">Planifié</th>
            <th className="py-2 px-3 text-right">Observé</th>
            <th className="py-2 px-3 text-right">Écart</th>
            <th className="py-2 px-3 text-right">Arrêt (dwell)</th>
            <th className="py-2 px-3 text-right">Montées (sim.)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF0ED]">
          {rows.map((ev) => {
            const stop = stops.find((s) => s.id === ev.stopId);
            const st = classifyDeviationStatus(ev.deviationSec);
            const isSel = ev.vehicleId === selectedVehicleId;
            return (
              <tr
                key={ev.id}
                onClick={() => onSelectVehicle(ev.vehicleId)}
                className={`h-9 cursor-pointer transition-colors ${
                  isSel ? 'bg-[#FFF6CD]' : 'hover:bg-[#F6F7F5]'
                }`}
              >
                <td className="px-3 font-medium text-[#20252A]">
                  {ev.sequence}. {stop?.nameFr ?? ev.stopId}
                </td>
                <td className="px-3 font-mono-tabular font-semibold text-[#20252A]">
                  {ev.vehicleId}
                </td>
                <td className="px-3 font-mono-tabular text-[#626D71]">{ev.tripId}</td>
                <td className="px-3 text-right font-mono-tabular text-[#626D71]">
                  {formatSecondsToHMS(ev.scheduledSec)}
                </td>
                <td className="px-3 text-right font-mono-tabular text-[#20252A]">
                  {formatSecondsToHMS(ev.observedSec)}
                </td>
                <td
                  className={`px-3 text-right font-mono-tabular font-semibold ${
                    st === 'critical'
                      ? 'text-[#B52D3D]'
                      : st === 'warning'
                        ? 'text-[#A85A16]'
                        : 'text-[#14765A]'
                  }`}
                >
                  {formatDeviationSec(ev.deviationSec)}
                </td>
                <td className="px-3 text-right font-mono-tabular text-[#626D71]">
                  {ev.dwellSec} s
                </td>
                <td className="px-3 text-right font-mono-tabular text-[#626D71]">
                  {ev.boardings}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
