import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { RouteTag } from '../../design-system/components/RouteTag';
import { classifyDeviationStatus } from '../../lib/headwayMetrics';
import { formatDeviationSec } from '../../lib/timeFormat';
import type { RoutePattern, Stop, VehicleObservation } from '../../types/transit';

interface RouteExplorerProps {
  observations: VehicleObservation[];
  patterns: RoutePattern[];
  stops: Stop[];
  selectedLineFilter: 'ALL' | 'L033' | 'L082' | 'L139';
  selectedPatternId: string;
  selectedVehicleId: string | null;
  onSelectLineFilter: (line: 'ALL' | 'L033' | 'L082' | 'L139') => void;
  onSelectPattern: (patternId: string) => void;
  onSelectVehicle: (vehicleId: string, patternId: string) => void;
}

export const RouteExplorer: React.FC<RouteExplorerProps> = ({
  observations,
  patterns,
  stops,
  selectedLineFilter,
  selectedPatternId,
  selectedVehicleId,
  onSelectLineFilter,
  onSelectPattern,
  onSelectVehicle,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [alertsOnly, setAlertsOnly] = useState(false);

  const activePatterns = useMemo(
    () =>
      patterns.filter(
        (p) =>
          p.status === 'active' &&
          (selectedLineFilter === 'ALL' || p.lineCode === selectedLineFilter)
      ),
    [patterns, selectedLineFilter]
  );

  const filteredObservations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return observations.filter((obs) => {
      if (selectedLineFilter !== 'ALL' && obs.lineCode !== selectedLineFilter) return false;
      if (alertsOnly) {
        const st = classifyDeviationStatus(obs.scheduleDeviationSec);
        if (st === 'normal' && obs.eta.available) return false;
      }
      if (!q) return true;
      const stopName = stops.find((s) => s.id === obs.nextStopId)?.nameFr.toLowerCase() ?? '';
      return (
        obs.vehicleId.toLowerCase().includes(q) ||
        obs.tripId.toLowerCase().includes(q) ||
        obs.lineCode.toLowerCase().includes(q) ||
        stopName.includes(q)
      );
    });
  }, [observations, selectedLineFilter, alertsOnly, query, stops]);

  if (collapsed) {
    return (
      <div className="w-11 shrink-0 ct-glass-subtle border-r border-[#DDE1DE] flex flex-col items-center py-3">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Ouvrir l'explorateur de lignes"
          title="Ouvrir l'explorateur"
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
      className="w-[252px] shrink-0 ct-glass-subtle border-r border-[#DDE1DE] flex flex-col min-h-0"
    >
      <div className="px-3.5 py-2.5 border-b border-[#DDE1DE]/80 flex items-center justify-between">
        <span className="text-[12px] font-semibold text-[#20252A]">Lignes & Véhicules</span>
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
            placeholder="Bus, course, arrêt..."
            aria-label="Rechercher un véhicule, une course ou un arrêt"
            className="w-full h-8 pl-8 pr-2.5 rounded-[10px] border border-[#DDE1DE] bg-white/80 text-[12px] text-[#20252A] placeholder:text-[#626D71] focus:outline-none focus:border-[#20252A]"
          />
        </div>

        <div className="grid grid-cols-4 gap-1" role="group" aria-label="Filtrer par ligne">
          {(['ALL', 'L033', 'L082', 'L139'] as const).map((line) => (
            <button
              key={line}
              type="button"
              onClick={() => onSelectLineFilter(line)}
              className={`h-7 rounded-[9px] text-[11px] font-semibold transition-colors ${
                selectedLineFilter === line
                  ? 'bg-[#1C2126] text-white shadow-xs'
                  : 'bg-[#EEF0ED]/80 text-[#626D71] hover:text-[#20252A]'
              }`}
            >
              {line === 'ALL' ? 'Toutes' : line}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <label className="flex items-center gap-1.5 cursor-pointer text-[#626D71]">
            <input
              type="checkbox"
              checked={alertsOnly}
              onChange={(e) => setAlertsOnly(e.target.checked)}
              className="rounded border-[#DDE1DE]"
            />
            <span>Écarts / alertes uniquement</span>
          </label>
          <span className="font-mono-tabular text-[#626D71]">{filteredObservations.length}</span>
        </div>

        <div>
          <label className="block text-[11px] text-[#626D71] mb-1">
            Parcours (échelle & graphique) :
          </label>
          <select
            aria-label="Sélectionner le parcours analysé"
            value={selectedPatternId}
            onChange={(e) => onSelectPattern(e.target.value)}
            className="w-full h-8 rounded-[10px] border border-[#DDE1DE] bg-white/85 px-2.5 text-[11px] font-medium text-[#20252A]"
          >
            {activePatterns.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} · {p.directionLabelFr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Vehicle List */}
      <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
        {filteredObservations.length === 0 ? (
          <div className="p-4 text-center text-[12px] text-[#626D71]">
            Aucun véhicule ne correspond aux filtres actifs.
          </div>
        ) : (
          filteredObservations.map((obs) => {
            const isSel = obs.vehicleId === selectedVehicleId;
            const status = classifyDeviationStatus(obs.scheduleDeviationSec);
            const nextStop = stops.find((s) => s.id === obs.nextStopId);
            const pat = patterns.find((p) => p.id === obs.patternId);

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
                      {obs.vehicleId}
                    </span>
                  </div>
                  <span
                    className={`font-mono-tabular text-[11px] font-semibold ${
                      status === 'critical'
                        ? 'text-[#B52D3D]'
                        : status === 'warning'
                          ? 'text-[#A85A16]'
                          : 'text-[#14765A]'
                    }`}
                  >
                    {formatDeviationSec(obs.scheduleDeviationSec)}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-[#626D71] truncate">
                  {pat?.directionLabelFr ?? obs.patternId}
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#626D71]">
                  <span className="truncate">→ {nextStop?.nameFr ?? obs.nextStopId}</span>
                  <span className="font-mono-tabular shrink-0 ml-1">{obs.occupancyPct}%</span>
                </div>
                {!obs.eta.available && (
                  <div className="mt-1 text-[10px] font-medium text-[#A85A16]">
                    ETA indisponible · suivi AVL actif
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};
