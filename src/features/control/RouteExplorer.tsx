import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { RouteTag } from '../../design-system/components/RouteTag';
import type { BusLineSummaryDto } from '../../types/api';
import type { RoutePattern, VehicleObservation } from '../../types/transit';

interface RouteExplorerProps {
  lines: BusLineSummaryDto[];
  observations: VehicleObservation[];
  patterns: { patternId: string; directionId: number; headsign: string; stopCount: number }[];
  selectedLineFilter: string;
  selectedPatternId: string;
  selectedVehicleId: string | null;
  onSelectLineFilter: (lineCode: string) => void;
  onSelectPattern: (patternId: string) => void;
  onSelectVehicle: (vehicleId: string, patternId: string) => void;
}

export const RouteExplorer: React.FC<RouteExplorerProps> = ({
  lines,
  observations,
  patterns,
  selectedLineFilter,
  selectedPatternId,
  selectedVehicleId,
  onSelectLineFilter,
  onSelectPattern,
  onSelectVehicle,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');

  const filteredObservations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return observations.filter((obs) => {
      if (selectedLineFilter !== 'ALL' && obs.lineCode !== selectedLineFilter) return false;
      if (!q) return true;
      return (
        obs.vehicleId.toLowerCase().includes(q) ||
        obs.tripId.toLowerCase().includes(q) ||
        obs.lineCode.toLowerCase().includes(q) ||
        obs.nextStopId.toLowerCase().includes(q)
      );
    });
  }, [observations, selectedLineFilter, query]);

  const matchingLineSummary = lines.find((l) => l.shortName === selectedLineFilter);

  if (collapsed) {
    return (
      <div className="w-11 shrink-0 ct-glass-subtle border-r border-[#DDE1DE] flex flex-col items-center py-3">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Ouvrir l'explorateur"
          title="Ouvrir l'explorateur de lignes"
          className="p-2 rounded-[10px] hover:bg-[#EEF0ED] text-[#20252A] transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Explorateur de lignes et véhicules"
      className="w-[270px] shrink-0 ct-glass-subtle border-r border-[#DDE1DE] flex flex-col min-h-0"
    >
      <div className="px-3.5 py-2.5 border-b border-[#DDE1DE]/80 flex items-center justify-between">
        <span className="text-[12px] font-semibold text-[#20252A]">
          Contrôle Réseau ({lines.length} lignes)
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Replier l'explorateur"
          className="p-1.5 rounded-[8px] hover:bg-[#EEF0ED] text-[#626D71] transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filters */}
      <div className="p-3 border-b border-[#EEF0ED] space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#626D71] absolute left-2.5 top-2.5" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer bus ou course..."
            aria-label="Rechercher un véhicule ou une course"
            className="w-full h-8 pl-8 pr-2.5 rounded-[10px] border border-[#DDE1DE] bg-white/80 text-[12px] text-[#20252A] placeholder:text-[#626D71] focus:outline-none focus:border-[#20252A]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#626D71] mb-1">
            Ligne active (62 lignes) :
          </label>
          <select
            aria-label="Sélectionner la ligne active"
            value={selectedLineFilter}
            onChange={(e) => onSelectLineFilter(e.target.value)}
            className="w-full h-8 rounded-[10px] border border-[#DDE1DE] bg-white px-2.5 text-[12px] font-medium text-[#20252A]"
          >
            <option value="ALL">— Toutes les lignes —</option>
            {lines.map((l) => (
              <option key={l.routeId} value={l.shortName}>
                {l.shortName} · {l.longName}
              </option>
            ))}
          </select>
        </div>

        {patterns.length > 0 && (
          <div>
            <label className="block text-[11px] font-semibold text-[#626D71] mb-1">
              Variante / Sens :
            </label>
            <select
              aria-label="Sélectionner le sens de parcours"
              value={selectedPatternId}
              onChange={(e) => onSelectPattern(e.target.value)}
              className="w-full h-8 rounded-[10px] border border-[#DDE1DE] bg-white px-2.5 text-[11px] font-medium text-[#20252A]"
            >
              {patterns.map((p) => (
                <option key={p.patternId} value={p.patternId}>
                  Sens {p.directionId} → {p.headsign}
                </option>
              ))}
            </select>
          </div>
        )}

        {matchingLineSummary && (
          <div className="text-[11px] text-[#626D71] pt-1 border-t border-[#EEF0ED]">
            <div>Corridor : <strong className="text-[#20252A]">{matchingLineSummary.longName}</strong></div>
            <div className="font-mono-tabular mt-0.5">
              {(matchingLineSummary.primaryDistanceMeters / 1000).toFixed(1)} km · {matchingLineSummary.validTripCountOnDate} courses
            </div>
          </div>
        )}
      </div>

      {/* Vehicle / Course List */}
      <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
        {filteredObservations.length === 0 ? (
          <div className="p-5 text-center text-[12px] text-[#626D71]">
            Aucune course active en circulation à cette heure pour la ligne {selectedLineFilter}.
          </div>
        ) : (
          filteredObservations.map((obs) => {
            const isSel = obs.vehicleId === selectedVehicleId;
            const shortBus = obs.vehicleId.split('-').pop() ?? obs.vehicleId;

            return (
              <button
                key={obs.vehicleId}
                type="button"
                onClick={() => onSelectVehicle(obs.vehicleId, obs.patternId)}
                className={`w-full text-left px-3.5 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#20252A] ${
                  isSel ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <RouteTag lineCode={obs.lineCode} size="sm" />
                    <span className="font-mono-tabular text-[12px] font-semibold text-[#20252A]">
                      #{shortBus}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#14765A] font-semibold">
                    {Math.round(obs.progressRatio * 100)}%
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-[#626D71] truncate font-mono-tabular">
                  {obs.tripId}
                </div>
                <div className="mt-0.5 text-[11px] text-[#626D71] truncate">
                  Prochain arrêt : <strong className="text-[#20252A]">{obs.nextStopId}</strong>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};
