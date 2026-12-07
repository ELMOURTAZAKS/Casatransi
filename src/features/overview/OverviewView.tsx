import React, { useMemo } from 'react';
import { ArrowRight, Play, PowerOff, RadioTower } from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { DEMO_RUN_ID, DEMO_SERVICE_DAY } from '../../data/demoFixtures';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { classifyDeviationStatus } from '../../lib/headwayMetrics';
import { formatDeviationSec, formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';

export const OverviewView: React.FC = () => {
  const {
    sessionActive,
    setSessionActive,
    simClockSec,
    patterns,
    incidents,
    auditLog,
    setActiveSection,
    setSelectedLineFilter,
    setSelectedPatternId,
    setSelectedVehicleId,
  } = useTransitStore();

  const lines = useMemo(() => transitMockAdapter.getLines(), []);
  const observations = useMemo(
    () => (sessionActive ? transitMockAdapter.getObservationsAtClock(simClockSec, patterns) : []),
    [sessionActive, simClockSec, patterns]
  );

  const openObservedIncidents = incidents.filter(
    (i) => i.evidenceKind === 'observed' && (i.status === 'open' || i.status === 'acknowledged')
  );
  const openForecastRisks = incidents.filter(
    (i) => i.evidenceKind === 'forecast_risk' && (i.status === 'open' || i.status === 'acknowledged')
  );

  const openControlForLine = (lineCode: 'L033' | 'L082' | 'L139') => {
    setSelectedLineFilter(lineCode);
    const pat = patterns.find((p) => p.lineCode === lineCode && p.status === 'active');
    if (pat) setSelectedPatternId(pat.id);
    const firstBus = observations.find((o) => o.lineCode === lineCode);
    if (firstBus) setSelectedVehicleId(firstBus.vehicleId);
    setActiveSection('control');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
      <PageHeader
        title="Briefing d’exploitation · Matinée"
        meta={
          <>
            <SourceTag source={sessionActive ? 'observed_sim' : 'archive_72d'} />
            <span aria-hidden="true">·</span>
            <span>Service {DEMO_SERVICE_DAY}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {sessionActive
                ? `${DEMO_RUN_ID} · ${formatSecondsToHMS(simClockSec)} · 10 véhicules démo`
                : 'Hors session en direct · Archives uniquement'}
            </span>
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setSessionActive(!sessionActive)}
              className={`h-9 px-3.5 rounded-[10px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                sessionActive
                  ? 'border-black/[0.08] bg-white/85 hover:bg-white text-[#626D71]'
                  : 'border-[#20252A] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] font-semibold'
              }`}
            >
              {sessionActive ? (
                <>
                  <PowerOff className="w-3.5 h-3.5" />
                  <span>Simuler arrêt session</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Démarrer session démo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('control')}
              className="h-9 px-4 rounded-[10px] bg-[#1C2126] hover:bg-[#2B3238] text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <RadioTower className="w-3.5 h-3.5 text-[#F5C400]" />
              <span>Ouvrir Poste de contrôle</span>
            </button>
          </>
        }
      />

      <div className="w-full max-w-[1360px] mx-auto p-6 space-y-6">
        {!sessionActive ? (
          <div className="ct-glass rounded-[16px] p-6 space-y-3">
            <h3 className="text-[15px] font-semibold text-[#20252A]">
              État hors session — Données archivées uniquement
            </h3>
            <p className="text-[13px] text-[#626D71] max-w-2xl">
              Aucune session temps réel simulée n’est en cours. Le tableau de bord n’affiche pas de
              métriques en direct fictives. Vous pouvez reprendre la session démo ou consulter les
              archives validées (Historique & replay, Performances, Laboratoire 72D).
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setActiveSection('replay')}
                className="h-8 px-3.5 rounded-[10px] border border-black/[0.08] bg-white hover:bg-[#EEF0ED] text-[12px] font-medium"
              >
                Ouvrir Historique et replay
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('simlab')}
                className="h-8 px-3.5 rounded-[10px] border border-black/[0.08] bg-white hover:bg-[#EEF0ED] text-[12px] font-medium"
              >
                Consulter Archive SUMO 72D
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Unified Single-Elevation Telemetry Strip */}
            <div className="ct-glass rounded-[16px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.06]">
              <div className="px-5 py-4">
                <div className="text-[11px] font-medium text-[#626D71]">Véhicules en ligne (démo)</div>
                <div className="mt-1 font-mono-tabular text-[22px] font-semibold text-[#20252A]">
                  {observations.length} / 10
                </div>
                <div className="text-[11px] text-[#626D71] mt-0.5">3 corridors · L033, L082, L139</div>
              </div>
              <div className="px-5 py-4">
                <div className="text-[11px] font-medium text-[#626D71]">Écart horaire médian observé</div>
                <div className="mt-1 font-mono-tabular text-[22px] font-semibold text-[#20252A]">
                  +1m 25s
                </div>
                <div className="text-[11px] text-[#626D71] mt-0.5">Seuils : ≥ +3m dérive · ≥ +7m critique</div>
              </div>
              <div className="px-5 py-4">
                <div className="text-[11px] font-medium text-[#626D71]">Incidents observés ouverts</div>
                <div className="mt-1 font-mono-tabular text-[22px] font-semibold text-[#B52D3D]">
                  {openObservedIncidents.length}
                </div>
                <div className="text-[11px] text-[#626D71] mt-0.5">Constatés par télémétrie AVL</div>
              </div>
              <div className="px-5 py-4">
                <div className="text-[11px] font-medium text-[#626D71]">Risques prévus (consultatif)</div>
                <div className="mt-1 font-mono-tabular text-[22px] font-semibold text-[#A85A16]">
                  {openForecastRisks.length}
                </div>
                <div className="text-[11px] text-[#626D71] mt-0.5">À confirmer au prochain passage</div>
              </div>
            </div>

            {/* Two-Column Workbench */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left: Route Health + Regularity Trend */}
              <div className="xl:col-span-7 ct-glass rounded-[16px] overflow-hidden flex flex-col">
                <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#20252A]">
                    Santé des lignes (session démo)
                  </h3>
                  <span className="text-[11px] text-[#626D71]">
                    Cliquez une ligne pour basculer au Poste de contrôle
                  </span>
                </div>

                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="bg-black/[0.02] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                    <tr>
                      <th className="py-2.5 px-5 font-medium">Ligne</th>
                      <th className="py-2.5 px-3 text-right font-medium">Flotte active</th>
                      <th className="py-2.5 px-3 text-right font-medium">Intervalle cible</th>
                      <th className="py-2.5 px-3 text-right font-medium">Écart max</th>
                      <th className="py-2.5 px-3 font-medium">État</th>
                      <th className="py-2.5 px-5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    {lines.map((line) => {
                      const lineObs = observations.filter((o) => o.lineCode === line.code);
                      const worstDev = lineObs.reduce(
                        (acc, o) =>
                          Math.abs(o.scheduleDeviationSec) > Math.abs(acc)
                            ? o.scheduleDeviationSec
                            : acc,
                        0
                      );
                      const st = classifyDeviationStatus(worstDev);
                      return (
                        <tr
                          key={line.code}
                          onClick={() => openControlForLine(line.code)}
                          className="h-12 hover:bg-[#FFF6CD]/45 cursor-pointer transition-colors"
                        >
                          <td className="px-5">
                            <div className="flex items-center gap-2.5">
                              <RouteTag lineCode={line.code} size="sm" />
                              <span className="font-medium text-[#20252A] truncate max-w-[200px]">
                                {line.corridorFr}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 text-right font-mono-tabular">
                            {lineObs.length} / {line.plannedVehicles}
                          </td>
                          <td className="px-3 text-right font-mono-tabular text-[#626D71]">
                            {line.targetHeadwayMin} min
                          </td>
                          <td className="px-3 text-right font-mono-tabular font-semibold whitespace-nowrap">
                            {formatDeviationSec(worstDev)}
                          </td>
                          <td className="px-3">
                            <StatusBadge
                              compact
                              status={st}
                              label={
                                st === 'critical'
                                  ? 'Critique'
                                  : st === 'warning'
                                    ? 'Dérive'
                                    : 'Nominal'
                              }
                            />
                          </td>
                          <td className="px-5 text-right text-[#286395]">
                            <ArrowRight className="w-4 h-4 inline" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Smooth Regularity Trend */}
                <div className="px-5 py-4 border-t border-black/[0.06] bg-black/[0.015]">
                  <div className="flex items-center justify-between text-[12px] mb-2">
                    <span className="font-semibold text-[#20252A]">
                      Tendance régularité horaire (07:30 → {formatSecondsToHMS(simClockSec)})
                    </span>
                    <span className="text-[11px] text-[#626D71]">
                      % courses dans ±3 min · démo
                    </span>
                  </div>
                  <svg viewBox="0 0 540 86" className="w-full h-22">
                    <defs>
                      <linearGradient id="ct-overview-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2872AB" stopOpacity="0.20" />
                        <stop offset="100%" stopColor="#2872AB" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    <line x1="20" y1="68" x2="520" y2="68" stroke="rgba(0,0,0,0.08)" />
                    <path
                      d="M 20,25 C 70,22 90,22 120,22 C 165,22 180,27 220,28 C 265,29 285,36 320,38 C 365,41 385,44 420,44 C 460,44 490,42 520,41 L 520,68 L 20,68 Z"
                      fill="url(#ct-overview-area)"
                    />
                    <path
                      d="M 20,25 C 70,22 90,22 120,22 C 165,22 180,27 220,28 C 265,29 285,36 320,38 C 365,41 385,44 420,44 C 460,44 490,42 520,41"
                      fill="none"
                      stroke="#2872AB"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    {[
                      { x: 20, y: 25, l: '07:30' },
                      { x: 120, y: 22, l: '07:45' },
                      { x: 220, y: 28, l: '08:00' },
                      { x: 320, y: 38, l: '08:10' },
                      { x: 420, y: 44, l: '08:15' },
                      { x: 520, y: 41, l: '08:18' },
                    ].map((pt) => (
                      <g key={pt.l}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="3.2"
                          fill="#FFFFFF"
                          stroke="#2872AB"
                          strokeWidth="2"
                        />
                        <text
                          x={pt.x}
                          y="80"
                          textAnchor="middle"
                          fontSize="9"
                          fill="#626D71"
                          fontFamily="IBM Plex Mono"
                        >
                          {pt.l}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              </div>

              {/* Right: Prioritized Incidents & Recent Activity */}
              <div className="xl:col-span-5 space-y-6">
                <div className="ct-glass rounded-[16px] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
                    <h3 className="text-[14px] font-semibold text-[#20252A]">Incidents priorisés</h3>
                    <button
                      type="button"
                      onClick={() => setActiveSection('incidents')}
                      className="text-[12px] font-medium text-[#286395] hover:underline"
                    >
                      Tout voir →
                    </button>
                  </div>
                  <div className="divide-y divide-black/[0.05]">
                    {incidents.map((inc) => (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => setActiveSection('incidents')}
                        className="w-full text-left px-5 py-3 hover:bg-black/[0.02] space-y-1 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <RouteTag lineCode={inc.lineCode} size="sm" />
                            <StatusBadge
                              compact
                              status={inc.severity === 'critical' ? 'critical' : 'warning'}
                              label={inc.evidenceKind === 'observed' ? 'Observé' : 'Risque prévu'}
                            />
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[#626D71]">
                            {formatSecondsToHMS(inc.detectedAtSec)}
                          </span>
                        </div>
                        <div className="text-[12px] font-semibold text-[#20252A]">{inc.titleFr}</div>
                        <div className="text-[11px] text-[#626D71]">{inc.metricSummary}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ct-glass rounded-[16px] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-black/[0.06]">
                    <h3 className="text-[14px] font-semibold text-[#20252A]">Activité récente</h3>
                  </div>
                  <div className="divide-y divide-black/[0.05]">
                    {auditLog.slice(0, 4).map((entry) => (
                      <div
                        key={entry.id}
                        className="px-5 py-2.5 text-[12px] flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-medium text-[#20252A]">{entry.action}</div>
                          <div className="text-[11px] text-[#626D71]">
                            {entry.actor} · {entry.target}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-[#626D71] shrink-0">
                          {entry.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
