import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, FlaskConical, Info, Pause, Play, Square } from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { PageHeader } from '../../design-system/components/PageHeader';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { useTransitStore } from '../../store/useTransitStore';

export const SimLabView: React.FC = () => {
  const { simScenarios, setScenarioRunState, stepSimScenarios } = useTransitStore();
  const [selectedId, setSelectedId] = useState<string>('SIM-72D-ARCHIVE');
  const [showLimits, setShowLimits] = useState(true);
  const archive72d = useMemo(() => transitMockAdapter.getArchived72D(), []);

  useEffect(() => {
    const hasRunning = simScenarios.some(
      (s) => s.kind === 'demo_local' && s.runState === 'running'
    );
    if (!hasRunning) return;
    const timer = window.setInterval(() => stepSimScenarios(), 800);
    return () => window.clearInterval(timer);
  }, [simScenarios, stepSimScenarios]);

  const selected = simScenarios.find((s) => s.id === selectedId) ?? simScenarios[0];

  const policyLabel = (arm: string) =>
    arm === 'fixed'
      ? 'fixed (référence)'
      : arm === 'no_eta'
        ? 'no_eta (bras expérimental)'
        : 'predictive (bras expérimental)';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Laboratoire de simulation SUMO"
        subtitle="Validation dynamique hors ligne et archive scientifique 72D sur 3 graines appariées."
        meta={
          <>
            <SourceTag source={selected.kind === 'archive_72d' ? 'archive_72d' : 'candidate_plan'} />
            <span aria-hidden="true">·</span>
            <span>Aucun moteur SUMO exécuté en direct · Commandes locales uniquement</span>
          </>
        }
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Scenario List */}
        <aside className="w-[310px] shrink-0 border-r border-black/[0.06] bg-white/75 backdrop-blur-md flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-black/[0.06] text-[12px] font-semibold text-[#20252A]">
            Scénarios & Archives ({simScenarios.length})
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
            {simScenarios.map((sc) => {
              const isSel = sc.id === selected.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setSelectedId(sc.id)}
                  className={`w-full text-left px-4 py-3 space-y-1 transition-colors ${
                    isSel ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.025]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SourceTag
                      source={sc.kind === 'archive_72d' ? 'archive_72d' : 'candidate_plan'}
                      customLabel={sc.kind === 'archive_72d' ? 'Archive réelle 72D' : 'Démo locale'}
                    />
                    <span className="font-mono-tabular text-[11px] text-[#626D71]">
                      {sc.fleetCount} bus · {sc.horizonSec} s
                    </span>
                  </div>
                  <div className="text-[12.5px] font-semibold text-[#20252A] leading-snug">
                    {sc.name}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#626D71]">
                    <span>Bras : {policyLabel(sc.policyArm)}</span>
                    <span className="font-mono-tabular font-medium text-[#20252A]">
                      {sc.runState === 'completed'
                        ? 'Terminé (100%)'
                        : sc.runState === 'running'
                          ? `En cours (${sc.progressPct}%)`
                          : sc.runState === 'paused'
                            ? `En pause (${sc.progressPct}%)`
                            : sc.runState === 'cancelled'
                              ? 'Annulé'
                              : 'Prêt'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Detail & Comparison Workspace */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-[1060px] mx-auto p-6 space-y-6">
            {/* Selected Scenario Header */}
            <div className="ct-glass rounded-[16px] overflow-hidden">
              <div className="p-5 flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.06]">
                <div>
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-[#20252A]" />
                    <h3 className="text-[16px] font-semibold text-[#20252A]">{selected.name}</h3>
                  </div>
                  <p className="text-[12px] text-[#626D71] mt-1">{selected.notes}</p>
                </div>

                {selected.kind === 'demo_local' ? (
                  <div className="flex items-center gap-2">
                    {(selected.runState === 'idle' ||
                      selected.runState === 'paused' ||
                      selected.runState === 'cancelled' ||
                      selected.runState === 'completed') && (
                      <button
                        type="button"
                        onClick={() => setScenarioRunState(selected.id, 'running')}
                        className="h-9 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>
                          {selected.runState === 'paused' ? 'Reprendre' : 'Lancer prévisualisation'}
                        </span>
                      </button>
                    )}
                    {selected.runState === 'running' && (
                      <button
                        type="button"
                        onClick={() => setScenarioRunState(selected.id, 'paused')}
                        className="h-9 px-3.5 rounded-[10px] border border-black/[0.08] bg-white hover:bg-[#EEF0ED] text-[#20252A] text-[12px] font-medium inline-flex items-center gap-1.5"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Mettre en pause</span>
                      </button>
                    )}
                    {(selected.runState === 'running' || selected.runState === 'paused') && (
                      <button
                        type="button"
                        onClick={() => setScenarioRunState(selected.id, 'cancelled')}
                        className="h-9 px-3.5 rounded-[10px] border border-[#ECC1C6] bg-[#FCECEF] text-[#B52D3D] text-[12px] font-medium inline-flex items-center gap-1.5"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>Annuler</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <StatusBadge status="info" label="Archive 72D figée (lecture seule)" />
                )}
              </div>

              {/* Single-elevation Metadata Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-black/[0.06] text-[12px]">
                <div className="px-5 py-3">
                  <div className="text-[11px] text-[#626D71]">Politique (bras)</div>
                  <div className="font-medium text-[#20252A] mt-0.5">{policyLabel(selected.policyArm)}</div>
                </div>
                <div className="px-5 py-3">
                  <div className="text-[11px] text-[#626D71]">Flotte & Réseau</div>
                  <div className="font-mono-tabular font-semibold text-[#20252A] mt-0.5">
                    {selected.fleetCount} véh. · {selected.networkVersion}
                  </div>
                </div>
                <div className="px-5 py-3">
                  <div className="text-[11px] text-[#626D71]">Graine & Horizon</div>
                  <div className="font-mono-tabular font-semibold text-[#20252A] mt-0.5">
                    {selected.seed} · {selected.horizonSec} s
                  </div>
                </div>
                <div className="px-5 py-3">
                  <div className="text-[11px] text-[#626D71]">Progression locale</div>
                  <div className="font-mono-tabular font-semibold text-[#20252A] mt-0.5">
                    {selected.progressPct} % ({selected.runState})
                  </div>
                </div>
              </div>

              {selected.kind === 'demo_local' && (
                <div className="px-5 py-3 border-t border-black/[0.06] bg-black/[0.015]">
                  <div className="h-2 rounded-full bg-black/[0.08] overflow-hidden">
                    <div
                      style={{ width: `${selected.progressPct}%` }}
                      className={`h-full rounded-full transition-all ${
                        selected.runState === 'cancelled' ? 'bg-[#B52D3D]' : 'bg-[#14765A]'
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Archived 72D SUMO Results */}
            <div className="ct-glass rounded-[16px] overflow-hidden">
              <div className="px-5 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#20252A]">
                    Résultats archivés · Validation dynamique SUMO 72D (Extension flotte)
                  </h3>
                  <p className="text-[12px] text-[#626D71] mt-0.5">
                    3 graines appariées ({archive72d.seeds.join(' / ')}) · Horizon{' '}
                    {archive72d.horizonSec.toLocaleString('fr-FR')} s/graine ·{' '}
                    {archive72d.totalGeneratedPassengers.toLocaleString('fr-FR')} passagers générés au total.
                  </p>
                </div>
                <SourceTag source="archive_72d" />
              </div>

              {/* Clean Segmented 72D Highlights Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-black/[0.06]">
                <div className="p-5 space-y-2">
                  <div className="text-[11px] text-[#626D71]">Achèvement réseau (29 334 passagers)</div>
                  <div className="flex items-baseline justify-between font-mono-tabular">
                    <span className="text-[13px] text-[#626D71]">94,08 % →</span>
                    <span className="text-[19px] font-semibold text-[#14765A]">96,96 %</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.07] overflow-hidden flex">
                    <div className="bg-[#9BA298]" style={{ width: '94.08%' }} />
                    <div className="bg-[#14765A]" style={{ width: '2.88%' }} />
                  </div>
                </div>

                <div className="p-5 space-y-2">
                  <div className="text-[11px] text-[#626D71]">L139_dir1_p7 (5 648 passagers) non terminés</div>
                  <div className="flex items-baseline justify-between font-mono-tabular">
                    <span className="text-[13px] text-[#B52D3D]">972 →</span>
                    <span className="text-[19px] font-semibold text-[#14765A]">129 (−86,7 %)</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.07] overflow-hidden">
                    <div className="h-full bg-[#14765A] rounded-full" style={{ width: '13.3%' }} />
                  </div>
                </div>

                <div className="p-5 space-y-1">
                  <div className="text-[11px] text-[#626D71]">Macro-moyenne temps (graines 42/101/202)</div>
                  <div className="font-mono-tabular text-[15px] font-semibold text-[#14765A]">
                    −250,19 s attente (~4,17 min)
                  </div>
                  <div className="font-mono-tabular text-[12px] text-[#20252A]">
                    −225,63 s temps total (~3,76 min)
                  </div>
                </div>
              </div>

              {/* Comparison Table */}
              <table className="w-full text-left border-collapse text-[12px] border-t border-black/[0.06]">
                <thead className="bg-black/[0.02] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                  <tr>
                    <th className="py-2.5 px-5 font-medium">Indicateur (3 graines cumulées ou macro-moyenne)</th>
                    <th className="py-2.5 px-3 text-right font-medium">Flotte initiale (52 véh. · 55 courses)</th>
                    <th className="py-2.5 px-3 text-right font-medium">Flotte étendue (54 véh. · 57 courses)</th>
                    <th className="py-2.5 px-5 text-right font-medium">Delta mesuré (72D)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  <tr className="h-10">
                    <td className="px-5 font-medium">Trajets passagers terminés (sur 29 334)</td>
                    <td className="px-3 text-right font-mono-tabular">27 599</td>
                    <td className="px-3 text-right font-mono-tabular font-semibold">28 442</td>
                    <td className="px-5 text-right font-mono-tabular font-semibold text-[#14765A]">
                      +843 trajets
                    </td>
                  </tr>
                  <tr className="h-10">
                    <td className="px-5 font-medium">Trajets non terminés</td>
                    <td className="px-3 text-right font-mono-tabular">1 735</td>
                    <td className="px-3 text-right font-mono-tabular font-semibold">892</td>
                    <td className="px-5 text-right font-mono-tabular font-semibold text-[#14765A]">
                      −843
                    </td>
                  </tr>
                  <tr className="h-10">
                    <td className="px-5 font-medium">Taux d’achèvement global</td>
                    <td className="px-3 text-right font-mono-tabular">94,08 %</td>
                    <td className="px-3 text-right font-mono-tabular font-semibold">96,96 %</td>
                    <td className="px-5 text-right font-mono-tabular font-semibold text-[#14765A]">
                      +2,88 pts
                    </td>
                  </tr>
                  <tr className="h-10">
                    <td className="px-5 font-medium">Réduction moyenne attente cumulée (macro-moy. graines)</td>
                    <td className="px-3 text-right font-mono-tabular text-[#626D71]">Référence</td>
                    <td className="px-3 text-right font-mono-tabular font-semibold">—</td>
                    <td className="px-5 text-right font-mono-tabular font-semibold text-[#14765A]">
                      −250,19 s (~4,17 min)
                    </td>
                  </tr>
                  <tr className="h-10">
                    <td className="px-5 font-medium">Réduction moyenne temps total cumulé (macro-moy. graines)</td>
                    <td className="px-3 text-right font-mono-tabular text-[#626D71]">Référence</td>
                    <td className="px-3 text-right font-mono-tabular font-semibold">—</td>
                    <td className="px-5 text-right font-mono-tabular font-semibold text-[#14765A]">
                      −225,63 s (~3,76 min)
                    </td>
                  </tr>
                  <tr className="h-10 bg-[#FFFDF5]">
                    <td className="px-5 font-semibold text-[#20252A]">
                      Parcours cible L139_dir1_p7 (5 648 passagers) · Non terminés
                    </td>
                    <td className="px-3 text-right font-mono-tabular">972</td>
                    <td className="px-3 text-right font-mono-tabular font-semibold">129</td>
                    <td className="px-5 text-right font-mono-tabular font-semibold text-[#14765A]">
                      −843 (−86,7 %)
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Collapsible Scientific Guardrails */}
              <div className="border-t border-black/[0.06] bg-[#EAF2F8]/55 text-[#286395]">
                <button
                  type="button"
                  onClick={() => setShowLimits((v) => !v)}
                  className="w-full px-5 py-3 flex items-center justify-between text-[12px] font-semibold text-left"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>Limites scientifiques explicites</span>
                  </span>
                  {showLimits ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showLimits && (
                  <ul className="px-10 pb-4 text-[11.5px] list-disc space-y-1">
                    <li>
                      Comparaison à <strong>ressources inégales</strong> (+2 bus : 52 → 54 véhicules, 55 → 57 courses/run), et non un optimum CP-SAT général.
                    </li>
                    <li>
                      Le criblage hors ligne (72C) n’est pas équivalent à la validation dynamique SUMO (72D). Ces résultats modélisés ne constituent pas des mesures terrain CasaBus.
                    </li>
                    <li>
                      La régulation expérimentale n’a pas prouvé d’amélioration constante ; retenue intermédiaire (holding) désactivée ; XGBoost reste consultatif (prochain arrêt / terminus).
                    </li>
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
