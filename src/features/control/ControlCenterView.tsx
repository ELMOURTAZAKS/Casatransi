import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RadioTower } from 'lucide-react';
import { SourceTag } from '../../design-system/components/StatusBadge';
import { transitApi } from '../../lib/api/transitApi';
import { useApiQuery } from '../../lib/query/useApiQuery';
import { useTransitStore } from '../../store/useTransitStore';
import type { IncidentItem, RoutePattern, Stop, VehicleObservation } from '../../types/transit';
import { CasablancaMap } from './CasablancaMap';
import { RouteExplorer } from './RouteExplorer';
import { RouteLadder } from './RouteLadder';
import { StopEventsTable } from './StopEventsTable';
import { StringlineChart } from './StringlineChart';
import { VehicleInspector } from './VehicleInspector';

export const ControlCenterView: React.FC = () => {
  const {
    operatingDate,
    operatingClockSec,
    serviceCalendarFilter,
    clockPlaying,
    setClockPlaying,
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

  const [drawerHeight, setDrawerHeight] = useState(240);
  const [drawerCollapsed, setDrawerCollapsed] = useState(false);

  const clockBucket = Math.floor(operatingClockSec / 2) * 2;
  const serviceParam =
    serviceCalendarFilter && serviceCalendarFilter !== 'ALL' && serviceCalendarFilter !== 'AUTO_DATE'
      ? serviceCalendarFilter
      : undefined;

  const linesQuery = useApiQuery('control:lines', (signal) =>
    transitApi.getLinesCatalog({}, signal)
  );

  const lineDetailQuery = useApiQuery(
    selectedLineFilter !== 'ALL' ? `control:linedetail:${selectedLineFilter}` : null,
    (signal) => transitApi.getLineDetail(selectedLineFilter, {}, signal),
    { enabled: selectedLineFilter !== 'ALL', staleTimeMs: 60_000 }
  );

  const animationQuery = useApiQuery(
    selectedLineFilter !== 'ALL'
      ? `control:anim:${selectedLineFilter}:${selectedPatternId ?? 'all'}:${clockBucket}`
      : null,
    (signal) =>
      transitApi.getScheduledAnimationVehicles(
        {
          lineId: selectedLineFilter !== 'ALL' ? selectedLineFilter : undefined,
          patternId: selectedPatternId ?? undefined,
          serviceId: serviceParam,
          date: operatingDate,
          clockSec: operatingClockSec,
          limit: 50,
        },
        signal
      ),
    { enabled: selectedLineFilter !== 'ALL', staleTimeMs: 1500, keepPreviousData: true }
  );

  const incidentsQuery = useApiQuery('control:incidents', (signal) =>
    transitApi.getIncidents({ status: 'open' }, signal)
  );

  const catalogLines = linesQuery.data?.lines ?? [];
  const lineDetail = lineDetailQuery.data;
  const rawPatterns = lineDetail?.patterns ?? [];

  const patterns: RoutePattern[] = useMemo(
    () =>
      rawPatterns.map((p) => ({
        id: p.patternId,
        lineCode: selectedLineFilter,
        direction: (p.directionId === 1 ? 1 : 0) as 0 | 1,
        directionLabelFr: p.headsign,
        directionLabelAr: p.headsign,
        nameFr: `${selectedLineFilter} · ${p.headsign}`,
        status: 'active' as const,
        targetHeadwaySec: 600,
        geometry: p.geometry,
        stops: p.stops.map((s) => ({
          stopId: s.stopId,
          sequence: s.sequence,
          distanceMeters: s.distanceMeters,
          scheduledOffsetSec: s.scheduledOffsetSec,
        })),
      })),
    [rawPatterns, selectedLineFilter]
  );

  const selectedPattern = patterns.find((p) => p.id === selectedPatternId) ?? patterns[0];
  const rawVehicles = animationQuery.data?.vehicles ?? [];

  const observations: VehicleObservation[] = useMemo(
    () =>
      rawVehicles.map((v) => ({
        id: v.vehicleKey,
        vehicleId: v.vehicleKey,
        tripId: v.tripId,
        lineCode: v.shortName,
        patternId: v.patternId,
        timestampSec: operatingClockSec,
        lat: v.lat,
        lng: v.lng,
        speedKmh: 24,
        bearing: v.bearing,
        occupancyPct: 45,
        currentStopSeq: v.currentStopSeq,
        nextStopId: v.nextStopName,
        scheduleDeviationSec: 0,
        progressRatio: v.progressRatio,
        eta: {
          available: true,
          source: 'XGBoost consultatif' as const,
          modelVersion: 'GTFS Timetable Model',
          nextStopEtaSec: v.etaToNextStopSec,
          terminalEtaSec: v.etaToTerminalSec,
          confidenceLabel: 'Planifié',
        },
      })),
    [rawVehicles, operatingClockSec]
  );

  const selectedObservation =
    observations.find((o) => o.vehicleId === selectedVehicleId) ?? observations[0] ?? null;

  const stops: Stop[] = useMemo(() => {
    const list: Stop[] = [];
    const seen = new Set<string>();
    for (const p of rawPatterns) {
      for (const s of p.stops) {
        if (!seen.has(s.stopId)) {
          seen.add(s.stopId);
          list.push({
            id: s.stopId,
            code: s.stopCode ?? s.stopId,
            nameFr: s.stopName,
            nameAr: s.stopName,
            lat: s.lat,
            lng: s.lng,
            zone: 'Casablanca',
            demandScore: 50,
          });
        }
      }
    }
    return list;
  }, [rawPatterns]);

  const incidents: IncidentItem[] = useMemo(
    () =>
      (incidentsQuery.data?.incidents ?? []).map((i) => ({
        id: i.id,
        titleFr: i.title,
        titleAr: i.title,
        severity: i.severity,
        type: 'schedule_delay' as const,
        status: i.status,
        evidenceKind: 'observed' as const,
        lineCode: i.routeShortName ?? 'L001',
        patternId: i.patternId ?? 'pat-1',
        vehicleId: undefined,
        tripId: i.tripId ?? undefined,
        stopId: i.stopId ?? undefined,
        detectedAtSec: i.reportedAtSec,
        metricSummary: i.description,
        thresholdRule: i.category,
        notes: i.notes.map((n) => ({
          id: n.id,
          author: n.author,
          time: n.createdAtIso.slice(11, 16),
          text: n.body,
        })),
      })),
    [incidentsQuery.data]
  );

  const handleSelectVehicle = (vehicleId: string, patternId?: string) => {
    setSelectedVehicleId(vehicleId);
    const obs = observations.find((o) => o.vehicleId === vehicleId);
    if (patternId) {
      setSelectedPatternId(patternId);
    } else if (obs) {
      setSelectedPatternId(obs.patternId);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {selectedLineFilter === 'ALL' && (
        <div className="px-5 py-2.5 bg-[#FFF6CD]/90 border-b border-[#E8D782] text-[12px] text-[#20252A] flex items-center justify-between">
          <span className="flex items-center gap-2">
            <RadioTower className="w-4 h-4 text-[#A85A16]" />
            <span>
              Sélectionnez une ligne dans l’explorateur à gauche pour charger ses tracés géométriques GTFS et sa circulation théorique.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedLineFilter(catalogLines[0]?.shortName ?? 'L001')}
            className="h-7 px-3 rounded-[8px] bg-[#1C2126] text-white text-[11px] font-semibold"
          >
            Sélectionner la première ligne ({catalogLines[0]?.shortName ?? 'L001'})
          </button>
        </div>
      )}

      {/* Upper Split: Left Explorer | Center Map | Right Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <RouteExplorer
          lines={catalogLines}
          observations={observations}
          patterns={rawPatterns.map((p) => ({
            patternId: p.patternId,
            directionId: p.directionId,
            headsign: p.headsign,
            stopCount: p.stopCount,
          }))}
          selectedLineFilter={selectedLineFilter}
          selectedPatternId={selectedPatternId ?? ''}
          selectedVehicleId={selectedVehicleId}
          onSelectLineFilter={(lineCode) => {
            setSelectedLineFilter(lineCode);
            setSelectedPatternId(null);
            setSelectedVehicleId(null);
          }}
          onSelectPattern={setSelectedPatternId}
          onSelectVehicle={handleSelectVehicle}
        />

        <div className="flex-1 flex flex-col min-h-0 relative">
          <div className="absolute top-3 left-3 z-20 flex items-center gap-2 pointer-events-none">
            <div className="ct-glass rounded-[10px] px-3 py-1 text-[11px] font-medium text-[#20252A] flex items-center gap-2 pointer-events-auto">
              <span className="font-semibold">Poste de contrôle</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Ligne {selectedLineFilter}</span>
              <span aria-hidden="true">·</span>
              <SourceTag source="scheduled_gtfs" />
            </div>
          </div>

          <CasablancaMap
            patterns={patterns}
            stops={stops}
            observations={observations}
            incidents={incidents}
            selectedLineFilter={selectedLineFilter}
            selectedPatternId={selectedPatternId ?? ''}
            selectedVehicleId={selectedVehicleId}
            followSelectedBus={followSelectedBus}
            simPlaying={clockPlaying}
            simClockSec={operatingClockSec}
            onSelectVehicle={handleSelectVehicle}
            onSelectStop={setSelectedStopId}
            onToggleFollow={() => setFollowSelectedBus(!followSelectedBus)}
            onTogglePlay={() => setClockPlaying(!clockPlaying)}
          />
        </div>

        <VehicleInspector
          observation={selectedObservation}
          pattern={selectedPattern}
          stops={stops}
          stopEvents={[]}
          incidents={incidents}
          simClockSec={operatingClockSec}
          selectedStopId={selectedStopId}
          onSelectStop={setSelectedStopId}
          onOpenIncident={() => setActiveSection('incidents')}
        />
      </div>

      {/* Resizable Lower Analytical Drawer */}
      <section
        aria-label="Analyse ligne et graphiques"
        style={{ height: drawerCollapsed ? 42 : drawerHeight }}
        className="shrink-0 ct-glass-subtle border-t border-[#DDE1DE] flex flex-col transition-[height] duration-200"
      >
        <div className="h-[42px] shrink-0 px-3.5 border-b border-[#DDE1DE]/70 bg-white/55 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1" role="tablist" aria-label="Vues analytiques">
            {(
              [
                ['ladder', 'Échelle de ligne'],
                ['stringline', 'Graphique horaire (Stringline)'],
                ['events', 'Événements arrêts'],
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
            <button
              type="button"
              onClick={() => setDrawerCollapsed((v) => !v)}
              aria-label={drawerCollapsed ? 'Ouvrir le tiroir' : 'Réduire le tiroir'}
              className="p-1.5 rounded-[8px] hover:bg-white/80 text-[#626D71]"
            >
              {drawerCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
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
                stopEvents={[]}
                selectedVehicleId={selectedVehicleId}
                selectedStopId={selectedStopId}
                simClockSec={operatingClockSec}
                onSelectVehicle={handleSelectVehicle}
                onSelectStop={setSelectedStopId}
              />
            )}
            {controlDrawerTab === 'stringline' && (
              <div className="p-4 text-center text-[12px] text-[#626D71]">
                Diagramme espace-temps disponible dans la fiche ligne ({selectedLineFilter}).
              </div>
            )}
            {controlDrawerTab === 'events' && (
              <StopEventsTable
                patternId={selectedPattern?.id ?? ''}
                events={[]}
                stops={stops}
                simClockSec={operatingClockSec}
                selectedVehicleId={selectedVehicleId}
                onSelectVehicle={handleSelectVehicle}
              />
            )}
          </div>
        )}
      </section>
    </div>
  );
};
