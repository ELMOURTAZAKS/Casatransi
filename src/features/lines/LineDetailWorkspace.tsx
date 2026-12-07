import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BusFront,
  Compass,
  RadioTower,
} from 'lucide-react';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag } from '../../design-system/components/StatusBadge';
import { getRouteColor } from '../../design-system/tokens';
import { formatDurationMinSec, formatSecondsToHM } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import { LineFrequencyEChart } from './components/LineFrequencyEChart';
import { LineMapPanel } from './components/LineMapPanel';
import { LinePredictionStatusPanel } from './components/LinePredictionStatusPanel';
import { LineStringlineEChart } from './components/LineStringlineEChart';
import { LineTravelProfileEChart } from './components/LineTravelProfileEChart';
import { useLineIntelligence } from './hooks/useLineIntelligence';
import { useScheduledAnimation } from './hooks/useScheduledAnimation';
import { LineStopsTravelTable } from './LineStopsTravelTable';

type WorkspaceTab = 'overview_map' | 'stops' | 'analytics' | 'eta';
type AnalyticsChartTab = 'stringline' | 'profile' | 'frequency';

interface LineDetailWorkspaceProps {
  lineId: string;
  onBackToExplorer: () => void;
}

export const LineDetailWorkspace: React.FC<LineDetailWorkspaceProps> = ({
  lineId,
  onBackToExplorer,
}) => {
  const {
    operatingDate,
    serviceCalendarFilter,
    setServiceCalendarFilter,
    selectedPatternId,
    setSelectedPatternId,
    selectedStopId,
    selectedStopSeq,
    setSelectedStopSelection,
    selectedTripId,
    setSelectedTripId,
    openTripDetail,
    setSelectedLineFilter,
    setActiveSection,
  } = useTransitStore();

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('overview_map');
  const [chartTab, setChartTab] = useState<AnalyticsChartTab>('stringline');
  const [selectedVehicleKey, setSelectedVehicleKey] = useState<string | null>(null);

  const {
    detail,
    effectivePatternId,
    stringline,
    travelProfile,
    predictionStatus,
    loading,
    bootingMessage,
    chartsLoading,
    error,
    refetch,
  } = useLineIntelligence(lineId, selectedPatternId, serviceCalendarFilter, operatingDate);

  const currentPattern = useMemo(() => {
    if (!detail || detail.patterns.length === 0) return null;
    return (
      detail.patterns.find((p) => p.patternId === effectivePatternId) ??
      detail.patterns[0]
    );
  }, [detail, effectivePatternId]);

  useEffect(() => {
    if (currentPattern && currentPattern.patternId !== selectedPatternId) {
      setSelectedPatternId(currentPattern.patternId);
      const firstStop = currentPattern.stops[0];
      setSelectedStopSelection(firstStop?.stopId ?? null, firstStop?.sequence ?? null);
    }
  }, [currentPattern, selectedPatternId, setSelectedPatternId, setSelectedStopSelection]);

  const animation = useScheduledAnimation({
    lineId: detail?.line.routeId ?? null,
    patternId: currentPattern?.patternId ?? null,
    serviceId: serviceCalendarFilter,
    date: operatingDate,
  });

  if (loading && !detail) {
    return (
      <div className="flex-1 flex flex-col p-6 space-y-5 max-w-[1440px] mx-auto w-full">
        {bootingMessage && (
          <div className="rounded-[12px] border border-[#BBD3E6] bg-[#EAF2F8] px-4 py-2.5 text-[12px] text-[#286395]">
            {bootingMessage}
          </div>
        )}
        <div className="h-20 rounded-[16px] bg-white/70 border border-black/[0.06] animate-pulse" />
        <div className="h-24 rounded-[16px] bg-white/70 border border-black/[0.06] animate-pulse" />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 h-[420px] rounded-[16px] bg-white/70 border border-black/[0.06] animate-pulse" />
          <div className="xl:col-span-5 h-[420px] rounded-[16px] bg-white/70 border border-black/[0.06] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !detail || !currentPattern) {
    return (
      <div className="flex-1 p-6 max-w-[900px] mx-auto">
        <div className="ct-glass rounded-[16px] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#B52D3D] font-semibold">
            <AlertTriangle className="w-4 h-4" />
            <span>Impossible de charger la ligne {lineId}</span>
          </div>
          <p className="text-[12px] text-[#626D71]">
            {error ?? 'Aucun parcours valide trouvé dans le jeu GTFS importé.'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onBackToExplorer}
              className="h-9 px-3.5 rounded-[10px] bg-[#1C2126] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour au catalogue</span>
            </button>
            <button
              type="button"
              onClick={refetch}
              className="h-9 px-3.5 rounded-[10px] border border-black/[0.1] bg-white text-[12px] font-medium"
            >
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { line, patterns, calendars } = detail;
  const lineColor = getRouteColor(line.routeId, line.colorHex);
  const firstStopName = currentPattern.stops[0]?.stopName ?? 'Origine';
  const lastStopName =
    currentPattern.stops[currentPattern.stops.length - 1]?.stopName ?? 'Terminus';
  const freq = travelProfile?.frequencyProfile ?? null;

  const directionCounts = new Map<number, number>();
  for (const p of patterns) {
    directionCounts.set(p.directionId, (directionCounts.get(p.directionId) ?? 0) + 1);
  }
  const directionSeen = new Map<number, number>();

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title={`${line.shortName} · ${line.longName}`}
        subtitle={`Réseau ${line.agencyName} (${line.modeLabel}) · Service du ${operatingDate}`}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <RouteTag lineCode={line.shortName} colorHex={line.colorHex} size="sm" />
            <SourceTag source="scheduled_gtfs" />
            <span className="font-mono-tabular">
              {patterns.length} variante(s) · {line.validTripCountOnDate} course(s) le {operatingDate}
            </span>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrer par calendrier GTFS"
              value={serviceCalendarFilter}
              onChange={(e) => setServiceCalendarFilter(e.target.value)}
              className="h-9 rounded-[10px] border border-black/[0.1] bg-white px-3 text-[12px] font-medium text-[#20252A]"
            >
              <option value="AUTO_DATE">Calendrier du {operatingDate}</option>
              {calendars
                .filter((c) => line.serviceIds.includes(c.serviceId))
                .map((c) => (
                  <option key={c.serviceId} value={c.serviceId}>
                    {c.labelFr}
                  </option>
                ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setSelectedLineFilter(line.routeId);
                setSelectedPatternId(currentPattern.patternId);
                setActiveSection('control');
              }}
              className="h-9 px-3 rounded-[10px] bg-[#1C2126] hover:bg-[#2B3238] text-white text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RadioTower className="w-3.5 h-3.5 text-[#F5C400]" />
              <span>Poste de contrôle</span>
            </button>

            <button
              type="button"
              onClick={onBackToExplorer}
              className="h-9 px-3.5 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[#20252A] text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Catalogue</span>
            </button>
          </div>
        }
        tabs={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Sens et variante de parcours"
            >
              {patterns.map((pat) => {
                const isSel = pat.patternId === currentPattern.patternId;
                const occ = (directionSeen.get(pat.directionId) ?? 0) + 1;
                directionSeen.set(pat.directionId, occ);
                const multiVariant = (directionCounts.get(pat.directionId) ?? 1) > 1;
                const dirWord = pat.directionId === 0 ? 'Aller' : 'Retour';
                return (
                  <button
                    key={pat.patternId}
                    type="button"
                    role="tab"
                    aria-selected={isSel}
                    onClick={() => setSelectedPatternId(pat.patternId)}
                    className={`px-3 py-1.5 rounded-[10px] text-[12px] font-medium border transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                      isSel
                        ? 'bg-[#1C2126] text-white border-[#1C2126] shadow-2xs'
                        : 'bg-white/90 text-[#20252A] border-black/[0.08] hover:bg-white'
                    }`}
                  >
                    <span>
                      {dirWord} · {pat.headsign}
                      {multiVariant ? ` (Var. ${occ})` : ''}
                    </span>
                    <span className="font-mono-tabular text-[10px] opacity-75">
                      ({pat.stopCount} arrêts · {pat.validTripCountOnDate} courses)
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-[10px] bg-black/[0.045] p-1"
              role="tablist"
              aria-label="Sections de la fiche ligne"
            >
              {(
                [
                  ['overview_map', 'Carte & exploitation'],
                  ['stops', 'Itinéraire & arrêts'],
                  ['analytics', 'Graphiques'],
                  ['eta', 'Prévisions ETA'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={workspaceTab === id}
                  onClick={() => setWorkspaceTab(id)}
                  className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                    workspaceTab === id
                      ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                      : 'text-[#626D71] hover:text-[#20252A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto p-5 space-y-5">
          {/* 4-Column Single-Elevation Summary Strip */}
          <div className="ct-glass rounded-[16px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.06]">
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Longueur tracé GTFS</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
                {(currentPattern.totalDistanceMeters / 1000).toFixed(2)} km
              </div>
              <div className="text-[11px] text-[#626D71] mt-0.5 font-mono-tabular">
                {currentPattern.scheduledCommercialSpeedKmh !== null
                  ? `Vitesse commerciale prévue : ${currentPattern.scheduledCommercialSpeedKmh} km/h`
                  : 'Tracé géométrique GTFS'}
              </div>
            </div>

            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Durée complète planifiée</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
                {formatDurationMinSec(currentPattern.medianDurationSec)}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Moy. historique observée : Indisponible
              </div>
            </div>

            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Amplitude & cadence GTFS</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
                {freq?.overallAvgHeadwayMin !== null && freq?.overallAvgHeadwayMin !== undefined
                  ? `~${freq.overallAvgHeadwayMin} min`
                  : `${currentPattern.validTripCountOnDate} courses`}
              </div>
              <div className="text-[11px] text-[#626D71] mt-0.5 font-mono-tabular">
                {currentPattern.firstDepartureSec !== null && currentPattern.lastDepartureSec !== null
                  ? `${formatSecondsToHM(currentPattern.firstDepartureSec)} → ${formatSecondsToHM(currentPattern.lastDepartureSec)}`
                  : `Aucun départ le ${operatingDate}`}
              </div>
            </div>

            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Arrêts ordonnés</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
                {currentPattern.stopCount} arrêts
              </div>
              <div
                className="text-[11px] text-[#626D71] mt-0.5 truncate"
                title={`${firstStopName} → ${lastStopName}`}
              >
                {firstStopName} → {lastStopName}
              </div>
            </div>
          </div>

          {workspaceTab === 'overview_map' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-7 space-y-5">
                <LineMapPanel
                  pattern={currentPattern}
                  lineColorHex={line.colorHex}
                  vehicles={animation.vehicles}
                  clockSec={animation.clockSec}
                  playing={animation.playing}
                  speedMultiplier={animation.speedMultiplier}
                  selectedStopId={selectedStopId}
                  selectedStopSeq={selectedStopSeq}
                  selectedVehicleKey={selectedVehicleKey}
                  onSelectStop={(sid, seq) => setSelectedStopSelection(sid, seq ?? null)}
                  onSelectVehicle={(vk) => {
                    setSelectedVehicleKey(vk);
                    const found = animation.vehicles.find((v) => v.vehicleKey === vk);
                    if (found) setSelectedTripId(found.tripId);
                  }}
                  onTogglePlay={() => animation.setPlaying(!animation.playing)}
                  onSetClockSec={animation.setClockSec}
                  onSetSpeedMultiplier={animation.setSpeedMultiplier}
                />

                {/* Active Theoretical Courses on Pattern */}
                <div className="ct-glass rounded-[16px] overflow-hidden">
                  <div className="px-4 py-3 border-b border-black/[0.06] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BusFront className="w-4 h-4 text-[#20252A]" />
                      <h3 className="text-[13px] font-semibold text-[#20252A]">
                        Courses en circulation théorique ({animation.vehicles.length})
                      </h3>
                    </div>
                    <span className="text-[11px] text-[#286395] font-medium">
                      {animation.serviceIdUsed} · {operatingDate}
                    </span>
                  </div>

                  {animation.vehicles.length === 0 ? (
                    <div className="p-4 text-[12px] text-[#626D71]">
                      Aucune course planifiée active à {formatSecondsToHM(animation.clockSec)} le {operatingDate}.
                    </div>
                  ) : (
                    <div className="divide-y divide-black/[0.05] max-h-[260px] overflow-y-auto">
                      {animation.vehicles.map((v) => {
                        const isSel = v.vehicleKey === selectedVehicleKey;
                        const pct = Math.round(v.progressRatio * 100);
                        return (
                          <div
                            key={v.vehicleKey}
                            onClick={() => {
                              setSelectedVehicleKey(v.vehicleKey);
                              setSelectedTripId(v.tripId);
                            }}
                            className={`px-4 py-2.5 space-y-1.5 cursor-pointer transition-colors ${
                              isSel ? 'bg-[#FFF6CD]/70' : 'hover:bg-black/[0.025]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[12px]">
                              <span className="font-mono-tabular font-semibold text-[#20252A] truncate">
                                {v.tripId}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono-tabular text-[11px] text-[#626D71] flex items-center gap-1">
                                  <Compass className="w-3 h-3" />
                                  {v.bearing}° · {pct}%
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openTripDetail(v.tripId);
                                  }}
                                  className="h-6 px-2 rounded-[6px] bg-[#1C2126] text-white text-[10px] font-medium inline-flex items-center gap-1"
                                >
                                  <span>Course</span>
                                  <ArrowRight className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-[#626D71]">
                              <span className="truncate pr-2">
                                Prochain arrêt : <strong className="text-[#20252A]">{v.nextStopName}</strong>
                              </span>
                              <span className="font-mono-tabular shrink-0">
                                Arrivée {formatSecondsToHM(v.nextStopArrivalSec)} · Terminus {formatSecondsToHM(v.terminalArrivalSec)}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#EAECE8] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{ width: `${pct}%`, backgroundColor: lineColor }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="xl:col-span-5">
                <LineStopsTravelTable
                  pattern={currentPattern}
                  lineColorHex={line.colorHex}
                  selectedStopId={selectedStopId}
                  selectedStopSeq={selectedStopSeq}
                  onSelectStop={(sid, seq) => setSelectedStopSelection(sid, seq)}
                />
              </div>
            </div>
          )}

          {workspaceTab === 'stops' && (
            <LineStopsTravelTable
              pattern={currentPattern}
              lineColorHex={line.colorHex}
              selectedStopId={selectedStopId}
              selectedStopSeq={selectedStopSeq}
              onSelectStop={(sid, seq) => setSelectedStopSelection(sid, seq)}
            />
          )}

          {workspaceTab === 'analytics' && (
            <div className="ct-glass rounded-[16px] overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-black/[0.06] bg-white/60 flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Graphiques analytiques Apache ECharts"
                  className="inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-black/[0.045] p-1"
                >
                  {(
                    [
                      ['stringline', 'Diagramme horaire (Stringline)'],
                      ['profile', 'Profil temps inter-arrêts'],
                      ['frequency', 'Fréquences & intervalles'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={chartTab === id}
                      onClick={() => setChartTab(id)}
                      className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                        chartTab === id
                          ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                          : 'text-[#626D71] hover:text-[#20252A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {selectedTripId && (
                  <button
                    type="button"
                    onClick={() => openTripDetail(selectedTripId)}
                    className="h-7 px-3 rounded-[8px] bg-[#F5C400] hover:bg-[#E2B500] text-[#1C2126] text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <span>Inspecter {selectedTripId}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="h-[380px] bg-white/80 overflow-hidden p-2">
                {chartTab === 'stringline' && (
                  <LineStringlineEChart
                    data={stringline}
                    lineColorHex={line.colorHex}
                    clockSec={animation.clockSec}
                    loading={chartsLoading}
                    selectedTripId={selectedTripId}
                    onSelectTrip={(tripId) => {
                      setSelectedTripId(tripId);
                      openTripDetail(tripId);
                    }}
                  />
                )}
                {chartTab === 'profile' && (
                  <LineTravelProfileEChart
                    data={travelProfile}
                    lineColorHex={line.colorHex}
                    loading={chartsLoading}
                  />
                )}
                {chartTab === 'frequency' && (
                  <LineFrequencyEChart
                    profile={travelProfile?.frequencyProfile ?? null}
                    loading={chartsLoading}
                  />
                )}
              </div>
            </div>
          )}

          {workspaceTab === 'eta' && (
            <LinePredictionStatusPanel
              status={predictionStatus}
              pattern={currentPattern}
              clockSec={animation.clockSec}
            />
          )}
        </div>
      </div>
    </div>
  );
};
