import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Play, RadioTower } from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { useTransitStore } from '../../store/useTransitStore';
import { CasablancaMap } from './CasablancaMap';
import { RouteExplorer } from './RouteExplorer';
import { RouteLadder } from './RouteLadder';
import { StopEventsTable } from './StopEventsTable';
import { StringlineChart } from './StringlineChart';
import { VehicleInspector } from './VehicleInspector';

export const ControlCenterView: React.FC = () => {
  const {
    sessionActive,
    setSessionActive,
    simClockSec,
    simPlaying,
    setSimPlaying,
    patterns,
    incidents,
    servicePlans,
    selectedLineFilter,
    setSelectedLineFilter,
    selectedPatternId,
    setSelectedPatternId,
    selectedVehicleId,
    setSelectedVehicleId,
    selectedStopId,
    setSelectedStopId,
    controlDrawerTab,
    setControlDrawerTab,
    followSelectedBus,
    setFollowSelectedBus,
    setActiveSection,
  } = useTransitStore();

  const [drawerHeight, setDrawerHeight] = useState(210);
  const [drawerCollapsed, setDrawerCollapsed] = useState(false);

  const stops = useMemo(() => transitMockAdapter.getStops(), []);
  const stopEvents = useMemo(() => transitMockAdapter.getInitialStopPassages(), []);
  const observations = useMemo(
    () => (sessionActive ? transitMockAdapter.getObservationsAtClock(simClockSec, patterns) : []),
    [sessionActive, simClockSec, patterns]
  );

  const prodPlan = servicePlans.find((p) => p.status === 'published') ?? servicePlans[0];
  const selectedPattern = patterns.find((p) => p.id === selectedPatternId);
  const selectedObservation =
    observations.find((o) => o.vehicleId === selectedVehicleId) ?? null;

  const handleSelectVehicle = (vehicleId: string, patternId?: string) => {
    setSelectedVehicleId(vehicleId);
    const obs = observations.find((o) => o.vehicleId === vehicleId);
    if (patternId) {
      setSelectedPatternId(patternId);
    } else if (obs) {
      setSelectedPatternId(obs.patternId);
    }
  };

  if (!sessionActive) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md ct-glass rounded-[20px] p-7 space-y-3">
          <div className="w-12 h-12 rounded-[14px] bg-[#EEF0ED] flex items-center justify-center mx-auto">
            <RadioTower className="w-6 h-6 text-[#626D71]" strokeWidth={1.6} />
          </div>
          <h2 className="text-[16px] font-semibold text-[#20252A]">
            Aucune session d’exploitation active
          </h2>
          <p className="text-[13px] text-[#626D71]">
            La télémétrie simulée en direct est arrêtée. Aucune fausse position véhicule n’est
            affichée. Vous pouvez démarrer la session de démonstration ou consulter les archives
            dans Historique et replay.
          </p>
          <div className="pt-2 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setSessionActive(true)}
              className="h-9 px-4 rounded-[11px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[13px] font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-4 h-4" />
              <span>Reprendre session démo</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('replay')}
              className="h-9 px-4 rounded-[11px] border border-[#DDE1DE] bg-white hover:bg-[#EEF0ED] text-[#20252A] text-[13px] font-medium"
            >
              Ouvrir Historique & replay
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Upper Split: Left Explorer | Center Map | Right Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <RouteExplorer
          observations={observations}
          patterns={patterns}
          stops={stops}
          selectedLineFilter={selectedLineFilter}
          selectedPatternId={selectedPatternId}
          selectedVehicleId={selectedVehicleId}
          onSelectLineFilter={(line) => {
            setSelectedLineFilter(line);
            if (line !== 'ALL') {
              const firstPat = patterns.find((p) => p.lineCode === line && p.status === 'active');
              if (firstPat) setSelectedPatternId(firstPat.id);
            }
          }}
          onSelectPattern={setSelectedPatternId}
          onSelectVehicle={handleSelectVehicle}
        />

        <CasablancaMap
          patterns={patterns}
          stops={stops}
          observations={observations}
          incidents={incidents}
          selectedLineFilter={selectedLineFilter}
          selectedPatternId={selectedPatternId}
          selectedVehicleId={selectedVehicleId}
          followSelectedBus={followSelectedBus}
          simPlaying={simPlaying}
          simClockSec={simClockSec}
          onSelectVehicle={(vid) => handleSelectVehicle(vid)}
          onSelectStop={setSelectedStopId}
          onToggleFollow={() => setFollowSelectedBus(!followSelectedBus)}
          onTogglePlay={() => setSimPlaying(!simPlaying)}
        />

        <VehicleInspector
          observation={selectedObservation}
          pattern={patterns.find((p) => p.id === selectedObservation?.patternId)}
          stops={stops}
          stopEvents={stopEvents}
          incidents={incidents}
          simClockSec={simClockSec}
          selectedStopId={selectedStopId}
          onSelectStop={setSelectedStopId}
          onOpenIncident={() => setActiveSection('incidents')}
        />
      </div>

      {/* Resizable Lower Analytical Drawer */}
      <section
        aria-label="Analyse temps réel ligne et graphiques"
        style={{ height: drawerCollapsed ? 42 : drawerHeight }}
        className="shrink-0 ct-glass-subtle border-t border-[#DDE1DE] flex flex-col transition-[height] duration-200"
      >
        <div className="h-[42px] shrink-0 px-3.5 border-b border-[#DDE1DE]/70 bg-white/55 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1" role="tablist" aria-label="Vues analytiques">
            {(
              [
                ['ladder', 'Échelle de ligne'],
                ['stringline', 'Graphique horaire (Stringline)'],
                ['events', 'Événements aux arrêts'],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={controlDrawerTab === tabId}
                onClick={() => {
                  setControlDrawerTab(tabId);
                  if (drawerCollapsed) setDrawerCollapsed(false);
                }}
                className={`h-7 px-3 rounded-[9px] text-[12px] font-medium transition-all ${
                  controlDrawerTab === tabId
                    ? 'bg-[#1C2126] text-white shadow-2xs'
                    : 'text-[#626D71] hover:text-[#20252A] hover:bg-white/70'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!drawerCollapsed && (
              <div className="hidden sm:flex items-center gap-1 text-[11px] text-[#626D71]">
                <span>Hauteur :</span>
                <button
                  type="button"
                  onClick={() => setDrawerHeight((h) => (h === 210 ? 320 : 210))}
                  className="px-2 py-0.5 rounded-[8px] border border-black/[0.08] bg-white/85 hover:bg-white text-[#20252A]"
                >
                  {drawerHeight === 210 ? 'Agrandir' : 'Standard'}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setDrawerCollapsed((v) => !v)}
              aria-label={drawerCollapsed ? 'Ouvrir le tiroir analytique' : 'Réduire le tiroir analytique'}
              className="p-1.5 rounded-[8px] hover:bg-white/80 text-[#626D71]"
            >
              {drawerCollapsed ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {!drawerCollapsed && (
          <div className="flex-1 min-h-0 overflow-hidden bg-white/65">
            {controlDrawerTab === 'ladder' && (
              <RouteLadder
                pattern={selectedPattern}
                stops={stops}
                observations={observations}
                stopEvents={stopEvents}
                selectedVehicleId={selectedVehicleId}
                selectedStopId={selectedStopId}
                simClockSec={simClockSec}
                onSelectVehicle={(vid) => handleSelectVehicle(vid)}
                onSelectStop={setSelectedStopId}
              />
            )}
            {controlDrawerTab === 'stringline' && (
              <StringlineChart
                pattern={selectedPattern}
                stops={stops}
                trips={prodPlan.trips}
                stopEvents={stopEvents}
                observations={observations}
                simClockSec={simClockSec}
                selectedVehicleId={selectedVehicleId}
                onSelectVehicle={(vid) => handleSelectVehicle(vid)}
              />
            )}
            {controlDrawerTab === 'events' && (
              <StopEventsTable
                patternId={selectedPatternId}
                events={stopEvents}
                stops={stops}
                simClockSec={simClockSec}
                selectedVehicleId={selectedVehicleId}
                onSelectVehicle={(vid) => handleSelectVehicle(vid)}
              />
            )}
          </div>
        )}
      </section>
    </div>
  );
};
