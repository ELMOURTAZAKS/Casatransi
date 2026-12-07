import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { reconstructReplayFleetState } from '../../lib/replayEngine';
import { formatDeviationSec, formatFreshness, formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import { CasablancaMap } from '../control/CasablancaMap';
import { VehicleInspector } from '../control/VehicleInspector';

export const ReplayView: React.FC = () => {
  const { patterns, incidents } = useTransitStore();
  const runs = useMemo(() => transitMockAdapter.getReplayRuns(), []);
  const stops = useMemo(() => transitMockAdapter.getStops(), []);
  const stopEvents = useMemo(() => transitMockAdapter.getInitialStopPassages(), []);
  const fleet = useMemo(() => transitMockAdapter.getFleetAssets().slice(0, 10), []);
  const allReplayObs = useMemo(() => transitMockAdapter.getReplayObservations(), []);

  const [selectedRunId, setSelectedRunId] = useState(runs[0].id);
  const currentRun = runs.find((r) => r.id === selectedRunId) ?? runs[0];

  const [replayClock, setReplayClock] = useState(currentRun.startSec + 14 * 60);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 5 | 10>(2);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>('BUS-107');

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setReplayClock((prev) => {
        const next = prev + speed * 5;
        if (next >= currentRun.endSec) {
          setPlaying(false);
          return currentRun.endSec;
        }
        return next;
      });
    }, 500);
    return () => window.clearInterval(timer);
  }, [playing, speed, currentRun.endSec]);

  const reconstructed = useMemo(
    () =>
      reconstructReplayFleetState(
        fleet.map((f) => f.id),
        allReplayObs,
        replayClock,
        180
      ),
    [fleet, allReplayObs, replayClock]
  );

  // Strictly only observed observations <= replayClock (never fabricated positions)
  const visibleMapObservations = useMemo(
    () =>
      reconstructed
        .filter((r) => r.observation !== null && r.state === 'observed')
        .map((r) => r.observation!),
    [reconstructed]
  );

  const selectedState = reconstructed.find((r) => r.vehicleId === selectedVehicleId) ?? null;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Historique & Replay d’exploitation"
        subtitle="Reconstruction temporelle stricte limitée aux observations AVL reçues avant l’instant lu (sans extrapolation)."
        meta={
          <>
            <SourceTag source="archive_72d" customLabel="Archive lecture seule" />
            <span aria-hidden="true">·</span>
            <span>{currentRun.sourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular font-semibold text-[#20252A]">
              {formatSecondsToHMS(replayClock)}
            </span>
          </>
        }
        actions={
          <select
            aria-label="Choisir une session archivée pour le replay"
            value={currentRun.id}
            onChange={(e) => {
              const nextRun = runs.find((r) => r.id === e.target.value) ?? runs[0];
              setSelectedRunId(nextRun.id);
              setReplayClock(nextRun.startSec + 10 * 60);
              setPlaying(false);
            }}
            className="h-9 rounded-[10px] border border-black/[0.1] bg-white px-2.5 text-[12px] font-semibold text-[#20252A]"
          >
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        }
      />

      {/* Main Split: Fleet Replay State List | Map | Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Reconstructed Fleet State */}
        <aside className="w-[268px] shrink-0 border-r border-black/[0.06] bg-white/75 backdrop-blur-md flex flex-col min-h-0">
          <div className="px-4 py-2.5 border-b border-black/[0.06] text-[12px] font-semibold text-[#20252A]">
            État reconstruit à {formatSecondsToHMS(replayClock)}
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
            {reconstructed.map((item) => {
              const isSel = item.vehicleId === selectedVehicleId;
              return (
                <button
                  key={item.vehicleId}
                  type="button"
                  onClick={() => setSelectedVehicleId(item.vehicleId)}
                  className={`w-full text-left px-4 py-2.5 text-[12px] transition-colors ${
                    isSel ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.025]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {item.observation && (
                        <RouteTag lineCode={item.observation.lineCode} size="sm" />
                      )}
                      <span className="font-mono-tabular font-semibold text-[#20252A]">
                        {item.vehicleId}
                      </span>
                    </div>
                    {item.state === 'observed' && item.observation ? (
                      <span className="font-mono-tabular text-[11px] text-[#14765A]">
                        {formatDeviationSec(item.observation.scheduleDeviationSec)}
                      </span>
                    ) : item.state === 'stale' ? (
                      <StatusBadge compact status="warning" label="Obs. périmée" />
                    ) : (
                      <StatusBadge compact status="unknown" label="Non observé" />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-[#626D71]">
                    {item.state === 'not_observed_yet'
                      ? 'Aucune télémétrie reçue avant cet instant'
                      : item.state === 'stale'
                        ? `Dernière obs. ${formatFreshness(item.ageSec ?? 0)} — position non extrapolée`
                        : `Obs. ${formatFreshness(item.ageSec ?? 0)} · ${item.observation?.speedKmh} km/h`}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <CasablancaMap
          patterns={patterns}
          stops={stops}
          observations={visibleMapObservations}
          incidents={[]}
          selectedLineFilter="ALL"
          selectedPatternId={selectedState?.observation?.patternId ?? 'L139_dir1_p7'}
          selectedVehicleId={selectedVehicleId}
          followSelectedBus={false}
          simPlaying={false}
          simClockSec={replayClock}
          readOnly
          onSelectVehicle={setSelectedVehicleId}
        />

        <VehicleInspector
          observation={selectedState?.state === 'observed' ? selectedState.observation : null}
          pattern={patterns.find((p) => p.id === selectedState?.observation?.patternId)}
          stops={stops}
          stopEvents={stopEvents}
          incidents={incidents}
          simClockSec={replayClock}
        />
      </div>

      {/* Bottom Read-Only Scrubber & Event Markers */}
      <div className="ct-glass-subtle border-t border-black/[0.06] px-5 py-3 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="h-8 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Lire replay'}</span>
          </button>

          <div
            className="inline-flex items-center gap-1 rounded-[10px] bg-black/[0.05] p-0.5"
            role="group"
            aria-label="Vitesse de lecture"
          >
            {([1, 2, 5, 10] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`h-7 px-2.5 rounded-[8px] font-mono-tabular text-[11px] font-medium transition-all ${
                  speed === sp
                    ? 'bg-[#1C2126] text-white'
                    : 'text-[#626D71] hover:text-[#20252A]'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>

          <input
            type="range"
            aria-label="Position temporelle du replay"
            min={currentRun.startSec}
            max={currentRun.endSec}
            step={30}
            value={replayClock}
            onChange={(e) => {
              setPlaying(false);
              setReplayClock(Number(e.target.value));
            }}
            className="flex-1 min-w-[200px] accent-[#1C2126]"
          />

          <span className="font-mono-tabular text-[13px] font-semibold text-[#20252A]">
            {formatSecondsToHMS(replayClock)}
          </span>
        </div>

        {/* Event Markers */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-[#626D71] font-medium">Marqueurs :</span>
          {currentRun.eventMarkers.map((ev, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setPlaying(false);
                setReplayClock(ev.timestampSec);
                if (ev.vehicleId) setSelectedVehicleId(ev.vehicleId);
              }}
              className="px-2.5 py-1 rounded-[8px] border border-black/[0.08] bg-white hover:bg-[#FFF6CD] text-[#20252A] flex items-center gap-1.5 transition-colors"
            >
              <span className="font-mono-tabular font-semibold">
                {formatSecondsToHMS(ev.timestampSec)}
              </span>
              <span>{ev.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
