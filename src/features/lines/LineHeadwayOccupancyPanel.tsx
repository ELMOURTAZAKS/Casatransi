import React from 'react';
import { Gauge, Users } from 'lucide-react';
import { StatusBadge } from '../../design-system/components/StatusBadge';
import { classifyDeviationStatus } from '../../lib/headwayMetrics';
import type { PatternOperationalSummary } from '../../lib/lineTravelMetrics';
import { formatDeviationSec, formatDurationMinSec } from '../../lib/timeFormat';
import type { RoutePattern, Stop, VehicleObservation } from '../../types/transit';

interface LineHeadwayOccupancyPanelProps {
  pattern: RoutePattern;
  stops: Stop[];
  observations: VehicleObservation[];
  summary: PatternOperationalSummary;
  selectedStopId: string | null;
  selectedVehicleId: string | null;
  onSelectStop: (stopId: string) => void;
  onSelectVehicle: (vehicleId: string) => void;
}

export const LineHeadwayOccupancyPanel: React.FC<LineHeadwayOccupancyPanelProps> = ({
  pattern,
  stops,
  observations,
  summary,
  selectedStopId,
  selectedVehicleId,
  onSelectStop,
  onSelectVehicle,
}) => {
  const patternObs = observations.filter((o) => o.patternId === pattern.id);
  const activeStopId = summary.measuredStopId ?? pattern.stops[0]?.stopId ?? '';
  const activeStopName = stops.find((s) => s.id === activeStopId)?.nameFr ?? activeStopId;

  const headway = summary.headway;
  const headwayStatus = !headway
    ? 'unknown'
    : headway.classification.includes('critical')
      ? 'critical'
      : headway.classification.includes('warning')
        ? 'warning'
        : headway.classification === 'nominal'
          ? 'normal'
          : 'unknown';

  return (
    <div className="h-full overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Headway Analysis Card */}
      <div className="rounded-[14px] border border-black/[0.06] bg-white/85 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-[#20252A]" />
            <h4 className="text-[13px] font-semibold text-[#20252A]">
              Régularité d’intervalle (Headway)
            </h4>
          </div>
          <select
            aria-label="Arrêt d'analyse d'intervalle"
            value={selectedStopId && pattern.stops.some((s) => s.stopId === selectedStopId) ? selectedStopId : activeStopId}
            onChange={(e) => onSelectStop(e.target.value)}
            className="h-7 rounded-[8px] border border-black/[0.1] bg-white px-2 text-[11px] font-medium text-[#20252A]"
          >
            {pattern.stops.map((ps) => {
              const st = stops.find((s) => s.id === ps.stopId);
              return (
                <option key={ps.stopId} value={ps.stopId}>
                  {ps.sequence}. {st?.nameFr ?? ps.stopId}
                </option>
              );
            })}
          </select>
        </div>

        <div className="flex items-center justify-between text-[12px] pt-1">
          <span className="text-[#626D71]">Arrêt mesuré : <strong className="text-[#20252A]">{activeStopName}</strong></span>
          <StatusBadge
            compact
            status={headwayStatus}
            label={
              headway?.measuredHeadwaySec !== null && headway
                ? headway.classification === 'bunching_critical'
                  ? 'Regroupement critique'
                  : headway.classification === 'gap_critical'
                    ? 'Trou critique'
                    : headway.classification === 'nominal'
                      ? 'Régulier'
                      : 'Dérive modérée'
                : 'Données insuffisantes'
            }
          />
        </div>

        {headway && headway.measuredHeadwaySec !== null ? (
          <div className="grid grid-cols-3 gap-3 pt-1 text-[12px]">
            <div>
              <div className="text-[11px] text-[#626D71]">Mesuré</div>
              <div className="font-mono-tabular text-[15px] font-semibold text-[#20252A]">
                {formatDurationMinSec(headway.measuredHeadwaySec)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#626D71]">Cible</div>
              <div className="font-mono-tabular text-[15px] font-semibold text-[#626D71]">
                {formatDurationMinSec(headway.targetHeadwaySec)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#626D71]">Paire observée</div>
              <div className="font-mono-tabular text-[12px] font-semibold text-[#20252A] truncate">
                {headway.leadingVehicleId} → {headway.trailingVehicleId}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[12px] text-[#626D71] pt-1">
            Moins de 2 passages effectifs observés à cet arrêt pour ce parcours avant l’horloge as-of.
          </p>
        )}
      </div>

      {/* Occupancy Analysis Card */}
      <div className="rounded-[14px] border border-black/[0.06] bg-white/85 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#20252A]" />
            <h4 className="text-[13px] font-semibold text-[#20252A]">
              Charge & occupation flotte ({patternObs.length} bus)
            </h4>
          </div>
          {summary.meanOccupancyPct !== null && (
            <span className="font-mono-tabular text-[12px] text-[#626D71]">
              Moy. <strong className="text-[#20252A]">{summary.meanOccupancyPct} %</strong> · Max{' '}
              <strong className={summary.maxOccupancyPct && summary.maxOccupancyPct >= 85 ? 'text-[#B52D3D]' : 'text-[#20252A]'}>
                {summary.maxOccupancyPct} %
              </strong>
            </span>
          )}
        </div>

        {patternObs.length === 0 ? (
          <p className="text-[12px] text-[#626D71]">
            Aucun véhicule actif sur ce parcours (hors session ou variante archivée non exploitée).
          </p>
        ) : (
          <div className="space-y-2">
            {patternObs.map((obs) => {
              const isSel = obs.vehicleId === selectedVehicleId;
              const devStatus = classifyDeviationStatus(obs.scheduleDeviationSec);
              const barColor =
                obs.occupancyPct >= 85 ? '#B52D3D' : obs.occupancyPct >= 70 ? '#E8A857' : '#14765A';

              return (
                <button
                  key={obs.vehicleId}
                  type="button"
                  onClick={() => onSelectVehicle(obs.vehicleId)}
                  className={`w-full text-left rounded-[10px] px-3 py-2 border transition-colors ${
                    isSel
                      ? 'bg-[#FFF6CD]/75 border-[#E5D388]'
                      : 'bg-[#F8F9F8] border-black/[0.05] hover:bg-[#F2F4F1]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="font-mono-tabular font-semibold text-[#20252A]">
                      {obs.vehicleId} · {obs.tripId}
                    </span>
                    <span className="font-mono-tabular text-[11px] flex items-center gap-2">
                      <span
                        className={
                          devStatus === 'critical'
                            ? 'text-[#B52D3D] font-semibold'
                            : devStatus === 'warning'
                              ? 'text-[#A85A16] font-semibold'
                              : 'text-[#14765A]'
                        }
                      >
                        {formatDeviationSec(obs.scheduleDeviationSec)}
                      </span>
                      <span className="font-semibold text-[#20252A]">{obs.occupancyPct} %</span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E5E8E5] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${obs.occupancyPct}%`, backgroundColor: barColor }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
