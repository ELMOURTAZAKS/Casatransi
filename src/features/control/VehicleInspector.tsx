import React from 'react';
import {
  AlertTriangle,
  BusFront,
  CheckCircle2,
  Compass,
  Navigation,
} from 'lucide-react';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { getRouteColor } from '../../design-system/tokens';
import { classifyDeviationStatus } from '../../lib/headwayMetrics';
import { formatDeviationSec, formatFreshness, formatSecondsToHMS } from '../../lib/timeFormat';
import type {
  IncidentItem,
  RoutePattern,
  Stop,
  StopPassageEvent,
  VehicleObservation,
} from '../../types/transit';

interface VehicleInspectorProps {
  observation: VehicleObservation | null;
  pattern: RoutePattern | undefined;
  stops: Stop[];
  stopEvents?: StopPassageEvent[];
  incidents: IncidentItem[];
  simClockSec: number;
  selectedStopId?: string | null;
  onSelectStop?: (stopId: string) => void;
  onOpenIncident?: (incidentId: string) => void;
}

export const VehicleInspector: React.FC<VehicleInspectorProps> = ({
  observation,
  pattern,
  stops,
  stopEvents = [],
  incidents,
  simClockSec,
  selectedStopId,
  onSelectStop,
  onOpenIncident,
}) => {
  if (!observation) {
    return (
      <aside className="w-[316px] shrink-0 bg-white/92 border-l border-black/[0.06] p-6 flex flex-col justify-center items-center text-center">
        <div className="w-11 h-11 rounded-[14px] bg-[#EEF0ED] flex items-center justify-center mb-3">
          <BusFront className="w-5 h-5 text-[#626D71]" strokeWidth={1.7} />
        </div>
        <p className="text-[13px] font-semibold text-[#20252A]">Aucun véhicule sélectionné</p>
        <p className="text-[12px] text-[#626D71] mt-1">
          Cliquez un bus sur la carte ou dans la liste pour suivre ses passages.
        </p>
      </aside>
    );
  }

  const nextStop = stops.find((s) => s.id === observation.nextStopId);
  const devStatus = classifyDeviationStatus(observation.scheduleDeviationSec);
  const ageSec = Math.max(0, simClockSec - observation.timestampSec);
  const relatedIncidents = incidents.filter(
    (i) => i.vehicleId === observation.vehicleId || i.patternId === observation.patternId
  );

  const lineColor = getRouteColor(observation.lineCode);
  const progressPct = Math.round(observation.progressRatio * 100);
  const patternStops = pattern?.stops ?? [];
  const totalRouteMeters =
    patternStops.length > 0 ? patternStops[patternStops.length - 1].distanceMeters : 0;
  const currentMeters = observation.progressRatio * totalRouteMeters;

  const tripEvents = stopEvents.filter(
    (e) => e.tripId === observation.tripId && e.observedSec <= simClockSec
  );

  return (
    <aside
      aria-label="Inspecteur véhicule et passages aux arrêts"
      className="w-[316px] shrink-0 bg-white/92 backdrop-blur-md border-l border-black/[0.06] flex flex-col min-h-0 overflow-y-auto divide-y divide-black/[0.06]"
    >
      {/* Vehicle Header & Animated Live Corridor Bar */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RouteTag lineCode={observation.lineCode} />
            <span className="font-mono-tabular text-[15px] font-semibold text-[#20252A]">
              {observation.vehicleId}
            </span>
          </div>
          <StatusBadge
            compact
            status={devStatus}
            label={
              devStatus === 'critical'
                ? 'Retard critique'
                : devStatus === 'warning'
                  ? 'Dérive'
                  : 'Nominal'
            }
          />
        </div>

        <div className="text-[12px] text-[#626D71] flex items-center gap-1.5">
          <span className="font-mono-tabular">{observation.tripId}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{pattern?.directionLabelFr ?? observation.patternId}</span>
        </div>

        {/* Live Bus Marker Progress Track */}
        <div className="pt-1">
          <div className="flex items-center justify-between text-[11px] text-[#626D71] mb-2">
            <span className="inline-flex items-center gap-1">
              <Navigation className="w-3 h-3" />
              <span>Avancement corridor</span>
            </span>
            <span className="font-mono-tabular font-semibold text-[#20252A]">
              {progressPct} % · {(currentMeters / 1000).toFixed(1)} /{' '}
              {(totalRouteMeters / 1000).toFixed(1)} km
            </span>
          </div>
          <div className="relative h-2 rounded-full bg-[#EAECE8] flex items-center">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%`, backgroundColor: lineColor }}
            />
            <div
              className="absolute -translate-x-1/2 w-5 h-5 rounded-full border-2 border-white shadow-sm flex items-center justify-center transition-all duration-500"
              style={{ left: `${Math.min(96, Math.max(4, progressPct))}%`, backgroundColor: lineColor }}
              aria-hidden="true"
            >
              <BusFront className="w-3 h-3 text-white" strokeWidth={2.2} />
            </div>
          </div>
        </div>
      </div>

      {/* Unboxed Hairline Telemetry Grid */}
      <div className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#626D71]">Télémétrie AVL</span>
          <SourceTag source="observed_sim" />
        </div>

        <div className="grid grid-cols-2 gap-y-3 gap-x-4 pt-1">
          <div>
            <div className="text-[11px] text-[#626D71]">Écart horaire</div>
            <div
              className={`font-mono-tabular text-[15px] font-semibold ${
                devStatus === 'critical'
                  ? 'text-[#B52D3D]'
                  : devStatus === 'warning'
                    ? 'text-[#A85A16]'
                    : 'text-[#14765A]'
              }`}
            >
              {formatDeviationSec(observation.scheduleDeviationSec)}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#626D71]">Vitesse & Cap</div>
            <div className="font-mono-tabular text-[14px] font-semibold text-[#20252A] flex items-center gap-1.5">
              <span>{observation.speedKmh} km/h</span>
              <span className="text-[11px] font-normal text-[#626D71] inline-flex items-center gap-0.5">
                <Compass className="w-3 h-3" />
                {Math.round(observation.bearing)}°
              </span>
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#626D71]">Charge estimée</div>
            <div className="font-mono-tabular text-[14px] font-semibold text-[#20252A]">
              {observation.occupancyPct} %
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#626D71]">Dernier relevé</div>
            <div className="font-mono-tabular text-[13px] font-medium text-[#20252A]">
              {formatFreshness(ageSec)}
            </div>
          </div>
        </div>
      </div>

      {/* Stop-by-Stop Passage Route Line with Live Bus Position */}
      {patternStops.length > 0 && (
        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#626D71]">
              Passages aux arrêts
            </span>
            <span className="font-mono-tabular text-[11px] text-[#626D71]">
              {formatSecondsToHMS(observation.timestampSec)}
            </span>
          </div>

          <div className="relative pl-5 space-y-1">
            <div
              className="absolute left-[8.5px] top-2.5 bottom-2.5 w-[2px] rounded-full bg-[#E3E6E2]"
              aria-hidden="true"
            />
            {patternStops.map((ps) => {
              const st = stops.find((s) => s.id === ps.stopId);
              const ev = tripEvents.find((e) => e.stopId === ps.stopId);
              const isNext = ps.stopId === observation.nextStopId;
              const isPassed = ps.sequence <= observation.currentStopSeq && !isNext;
              const isSelectedStop = ps.stopId === selectedStopId;
              const distRemainingM = Math.max(0, Math.round(ps.distanceMeters - currentMeters));

              return (
                <React.Fragment key={ps.stopId}>
                  {isNext && (
                    <div className="relative flex items-center gap-2 py-1 text-[11px] font-semibold text-[#20252A]">
                      <span
                        className="absolute -left-[20px] w-5 h-5 rounded-full border-2 border-white shadow-xs flex items-center justify-center"
                        style={{ backgroundColor: lineColor }}
                        aria-hidden="true"
                      >
                        <BusFront className="w-3 h-3 text-white" strokeWidth={2.2} />
                      </span>
                      <span className="text-[#20252A]">
                        En approche · {distRemainingM} m
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectStop && onSelectStop(ps.stopId)}
                    className={`relative w-full text-left rounded-[10px] px-2.5 py-1.5 transition-colors ${
                      isNext
                        ? 'bg-[#FFF6CD]/80'
                        : isSelectedStop
                          ? 'bg-[#EEF0ED]'
                          : 'hover:bg-[#F4F5F2]'
                    }`}
                  >
                    <span
                      className={`absolute -left-[15px] top-2.5 w-2.5 h-2.5 rounded-full border-2 ${
                        isNext
                          ? 'bg-[#F5C400] border-[#20252A]'
                          : isPassed
                            ? 'border-white'
                            : 'bg-white border-[#9BA298]'
                      }`}
                      style={isPassed ? { backgroundColor: lineColor } : undefined}
                    />

                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span
                        className={`truncate ${
                          isNext || isPassed ? 'font-medium text-[#20252A]' : 'text-[#626D71]'
                        }`}
                      >
                        {ps.sequence}. {st?.nameFr ?? ps.stopId}
                      </span>

                      {isNext ? (
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#20252A] shrink-0">
                          {observation.eta.available && observation.eta.nextStopEtaSec
                            ? `~${Math.max(1, Math.round(observation.eta.nextStopEtaSec / 60))} min`
                            : '—'}
                        </span>
                      ) : ev ? (
                        <span className="font-mono-tabular text-[11px] text-[#14765A] shrink-0 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          {formatSecondsToHMS(ev.observedSec)}
                        </span>
                      ) : (
                        <span className="font-mono-tabular text-[11px] text-[#9BA298] shrink-0">
                          +{Math.round(ps.scheduledOffsetSec / 60)}m
                        </span>
                      )}
                    </div>

                    {ev && !isNext && (
                      <div className="mt-0.5 text-[10px] text-[#626D71] font-mono-tabular">
                        {formatDeviationSec(ev.deviationSec)} · {ev.boardings} montées
                      </div>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Clean Advisory ETA & Regulation Footer */}
      <div className="p-4 space-y-2.5 text-[12px]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#626D71]">Prévision ETA</span>
          <SourceTag source={observation.eta.available ? 'predicted_xgb' : 'unavailable'} />
        </div>

        {observation.eta.available ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[#626D71] truncate pr-2">
                {nextStop?.nameFr ?? 'Prochain arrêt'}
              </span>
              <span className="font-mono-tabular font-semibold text-[#20252A] shrink-0">
                {Math.round((observation.eta.nextStopEtaSec ?? 0) / 60)} min
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#626D71]">Terminus</span>
              <span className="font-mono-tabular font-semibold text-[#20252A]">
                {Math.round((observation.eta.terminalEtaSec ?? 0) / 60)} min
              </span>
            </div>
            <div className="text-[11px] text-[#626D71]">
              {observation.eta.modelVersion} · {observation.eta.confidenceLabel}
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-[#A85A16]">
            Prévision suspendue : {observation.eta.unavailableReason}
          </p>
        )}

        <div className="pt-2 border-t border-black/[0.05] flex items-center justify-between text-[11px] text-[#626D71]">
          <span>Régulation fixe (holding désactivé)</span>
        </div>
      </div>

      {/* Linked Alerts */}
      {relatedIncidents.length > 0 && (
        <div className="p-4 space-y-2">
          <div className="text-[11px] font-semibold text-[#626D71]">
            Alertes liées ({relatedIncidents.length})
          </div>
          <div className="space-y-2">
            {relatedIncidents.map((inc) => (
              <div key={inc.id} className="text-[11px] space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-[#20252A] flex items-center gap-1.5">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${
                        inc.severity === 'critical' ? 'text-[#B52D3D]' : 'text-[#A85A16]'
                      }`}
                    />
                    <span className="truncate">{inc.titleFr}</span>
                  </span>
                </div>
                <div className="text-[#626D71]">{inc.metricSummary}</div>
                {onOpenIncident && (
                  <button
                    type="button"
                    onClick={() => onOpenIncident(inc.id)}
                    className="text-[#286395] font-semibold hover:underline"
                  >
                    Ouvrir dans Incidents →
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
