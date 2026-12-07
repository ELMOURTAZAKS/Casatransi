import React from 'react';
import { getRouteColor } from '../../design-system/tokens';
import { formatSecondsToHM, formatSecondsToHMS } from '../../lib/timeFormat';
import type {
  RoutePattern,
  ScheduledTrip,
  Stop,
  StopPassageEvent,
  VehicleObservation,
} from '../../types/transit';

interface StringlineChartProps {
  pattern: RoutePattern | undefined;
  stops: Stop[];
  trips: ScheduledTrip[];
  stopEvents: StopPassageEvent[];
  observations: VehicleObservation[];
  simClockSec: number;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string) => void;
}

export const StringlineChart: React.FC<StringlineChartProps> = ({
  pattern,
  stops,
  trips,
  stopEvents,
  observations,
  simClockSec,
  selectedVehicleId,
  onSelectVehicle,
}) => {
  if (!pattern) {
    return (
      <div className="p-4 text-[12px] text-[#626D71]">
        Sélectionnez un parcours pour afficher le graphique horaire (stringline).
      </div>
    );
  }

  const minTimeSec = 7 * 3600 + 45 * 60; // 07:45
  const maxTimeSec = 8 * 3600 + 50 * 60; // 08:50
  const width = 900;
  const height = 220;
  const padLeft = 175;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 26;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const toX = (t: number) =>
    padLeft + ((Math.max(minTimeSec, Math.min(maxTimeSec, t)) - minTimeSec) / (maxTimeSec - minTimeSec)) * plotW;

  const maxSeq = Math.max(2, pattern.stops.length);
  const toY = (seq: number) =>
    padTop + ((seq - 1) / (maxSeq - 1)) * plotH;

  const patternTrips = trips.filter((t) => t.patternId === pattern.id);
  const patternObs = observations.filter((o) => o.patternId === pattern.id);
  const lineColor = getRouteColor(pattern.lineCode);

  const timeTicks = [
    7 * 3600 + 50 * 60,
    8 * 3600,
    8 * 3600 + 10 * 60,
    8 * 3600 + 20 * 60,
    8 * 3600 + 30 * 60,
    8 * 3600 + 40 * 60,
  ];

  const asOfX = toX(simClockSec);

  return (
    <div className="h-full flex flex-col px-4 py-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-1">
        <div className="flex items-center gap-4 text-[#626D71]">
          <span className="inline-flex items-center gap-1.5">
            <svg width="20" height="6" aria-hidden="true">
              <line x1="0" y1="3" x2="20" y2="3" stroke="#9BA298" strokeWidth="1.5" strokeDasharray="4 3" />
            </svg>
            Planifié
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="20" height="6" aria-hidden="true">
              <line x1="0" y1="3" x2="20" y2="3" stroke={lineColor} strokeWidth="2.5" />
            </svg>
            Observé (≤ {formatSecondsToHMS(simClockSec)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="20" height="6" aria-hidden="true">
              <line x1="0" y1="3" x2="20" y2="3" stroke="#286395" strokeWidth="2" strokeDasharray="2 3" />
            </svg>
            Prédit qualifié (prochain arrêt + terminus)
          </span>
        </div>
        <span className="text-[#626D71] font-mono-tabular">
          Frontière as-of : {formatSecondsToHMS(simClockSec)}
        </span>
      </div>

      <div className="flex-1 min-h-0">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" preserveAspectRatio="none">
          {/* Horizontal stop lines */}
          {pattern.stops.map((ps) => {
            const y = toY(ps.sequence);
            const stop = stops.find((s) => s.id === ps.stopId);
            return (
              <g key={ps.stopId}>
                <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#EEF0ED" strokeWidth="1" />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#626D71"
                >
                  {ps.sequence}. {stop?.nameFr ?? ps.stopId}
                </text>
              </g>
            );
          })}

          {/* Vertical time grid */}
          {timeTicks.map((t) => {
            const x = toX(t);
            return (
              <g key={t}>
                <line x1={x} y1={padTop} x2={x} y2={height - padBottom} stroke="#EEF0ED" strokeWidth="1" />
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="IBM Plex Mono"
                  fill="#626D71"
                >
                  {formatSecondsToHM(t)}
                </text>
              </g>
            );
          })}

          {/* Scheduled dashed lines */}
          {patternTrips.map((trip) => {
            const pts = trip.stopTimes
              .map((st) => `${toX(st.scheduledArrivalSec)},${toY(st.sequence)}`)
              .join(' ');
            return (
              <polyline
                key={`sched-${trip.id}`}
                points={pts}
                fill="none"
                stroke="#B2B9B4"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
            );
          })}

          {/* Observed solid lines (strictly <= simClockSec) */}
          {patternObs.map((obs) => {
            const events = stopEvents
              .filter((e) => e.tripId === obs.tripId && e.observedSec <= simClockSec)
              .sort((a, b) => a.sequence - b.sequence);

            const currentSeqExact = 1 + obs.progressRatio * (maxSeq - 1);
            const obsPoints = [
              ...events.map((e) => `${toX(e.observedSec)},${toY(e.sequence)}`),
              `${asOfX},${toY(currentSeqExact)}`,
            ];

            const isSel = obs.vehicleId === selectedVehicleId;

            // Dotted qualified predicted segments (only next stop + terminal when available)
            const nextStopSeq = Math.min(maxSeq, obs.currentStopSeq + 1);
            const predPoints: string[] = [];
            if (obs.eta.available && obs.eta.nextStopEtaSec && obs.eta.terminalEtaSec) {
              predPoints.push(`${asOfX},${toY(currentSeqExact)}`);
              predPoints.push(`${toX(simClockSec + obs.eta.nextStopEtaSec)},${toY(nextStopSeq)}`);
              predPoints.push(`${toX(simClockSec + obs.eta.terminalEtaSec)},${toY(maxSeq)}`);
            }

            return (
              <g
                key={`obs-${obs.vehicleId}`}
                onClick={() => onSelectVehicle(obs.vehicleId)}
                className="cursor-pointer"
              >
                {obsPoints.length >= 2 && (
                  <polyline
                    points={obsPoints.join(' ')}
                    fill="none"
                    stroke={isSel ? '#20252A' : lineColor}
                    strokeWidth={isSel ? 3 : 2}
                  />
                )}
                {predPoints.length >= 2 && (
                  <polyline
                    points={predPoints.join(' ')}
                    fill="none"
                    stroke="#286395"
                    strokeWidth={isSel ? 2.2 : 1.5}
                    strokeDasharray="2 3"
                  />
                )}
                <circle
                  cx={asOfX}
                  cy={toY(currentSeqExact)}
                  r={isSel ? 5 : 3.5}
                  fill={isSel ? '#F5C400' : lineColor}
                  stroke="#20252A"
                  strokeWidth="1.5"
                />
                <text
                  x={asOfX + 6}
                  y={toY(currentSeqExact) - 4}
                  fontSize="10"
                  fontFamily="IBM Plex Mono"
                  fontWeight="600"
                  fill="#20252A"
                >
                  {obs.vehicleId.replace('BUS-', '')}
                </text>
              </g>
            );
          })}

          {/* Vertical As-Of Boundary */}
          <line
            x1={asOfX}
            y1={padTop - 4}
            x2={asOfX}
            y2={height - padBottom}
            stroke="#B52D3D"
            strokeWidth="1.5"
          />
        </svg>
      </div>
    </div>
  );
};
