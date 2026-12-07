import React, { useMemo, useState } from 'react';
import { CheckCircle2, Cpu, Lock, Play, PlusCircle, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { getRouteColor } from '../../design-system/tokens';
import { evaluateLocalCpSatConfig } from '../../lib/cpSatHeuristic';
import { useTransitStore } from '../../store/useTransitStore';
import type { OptimizationScenarioConfig, SolverOutcome } from '../../types/transit';

type OptTab = 'problem' | 'constraints' | 'objectives' | 'execution' | 'candidate';

export const OptimizationView: React.FC = () => {
  const {
    optimizationConfig,
    servicePlans,
    createCandidateDraftFromOpt,
    setActiveSection,
  } = useTransitStore();

  const [tab, setTab] = useState<OptTab>('problem');
  const [config, setConfig] = useState<OptimizationScenarioConfig>(optimizationConfig);
  const [jobState, setJobState] = useState<'ready' | 'queued' | 'solving' | 'finished'>('ready');
  const [outcomeExample, setOutcomeExample] = useState<SolverOutcome | null>(null);
  const [createdDraftId, setCreatedDraftId] = useState<string | null>(null);

  const localEval = useMemo(() => evaluateLocalCpSatConfig(config), [config]);
  const displayedOutcome = outcomeExample ?? localEval.inferredOutcome;

  const runDemoSolve = () => {
    setOutcomeExample(null);
    setJobState('queued');
    setTimeout(() => setJobState('solving'), 250);
    setTimeout(() => setJobState('finished'), 750);
  };

  const handleCreateDraft = () => {
    const id = createCandidateDraftFromOpt(config);
    setCreatedDraftId(id);
  };

  const tabs: { id: OptTab; label: string }[] = [
    { id: 'problem', label: 'Problème & PVR' },
    { id: 'constraints', label: 'Contraintes' },
    { id: 'objectives', label: 'Objectifs' },
    { id: 'execution', label: 'Exécution CP-SAT' },
    { id: 'candidate', label: 'Candidat' },
  ];

  const outcomeBadgeStatus =
    displayedOutcome === 'OPTIMAL'
      ? 'normal'
      : displayedOutcome === 'FEASIBLE'
        ? 'warning'
        : displayedOutcome === 'INFEASIBLE' || displayedOutcome === 'MODEL_INVALID'
          ? 'critical'
          : 'unknown';

  const maxBarVehicles = Math.max(config.maxFleetVehicles, localEval.totalRequiredVehicles, 12);
  const pvrPct = Math.min(100, (localEval.totalRequiredVehicles / maxBarVehicles) * 100);
  const capPct = Math.min(100, (config.maxFleetVehicles / maxBarVehicles) * 100);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Atelier d’optimisation OR-Tools CP-SAT"
        subtitle="Calcul déterministe du parc véhicules requis (PVR) par cycle et faisabilité flotte."
        meta={
          <>
            <StatusBadge compact status={outcomeBadgeStatus} label={localEval.inferredOutcome} />
            <span className="font-mono-tabular font-semibold text-[#20252A]">
              {localEval.totalRequiredVehicles} / {config.maxFleetVehicles} véh.
            </span>
            <span aria-hidden="true">·</span>
            <span>Calcul PVR local · Aucun serveur OR-Tools externe</span>
          </>
        }
        actions={
          <button
            type="button"
            onClick={runDemoSolve}
            className="h-9 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Simuler cycle solveur</span>
          </button>
        }
        tabs={
          <div
            role="tablist"
            aria-label="Vues atelier d'optimisation"
            className="inline-flex flex-wrap items-center gap-1 rounded-[11px] bg-black/[0.045] p-1"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-all ${
                  tab === t.id
                    ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                    : 'text-[#626D71] hover:text-[#20252A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1360px] mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Left Configuration Column */}
          <div className="lg:col-span-8 space-y-5">
            {tab === 'problem' && (
              <div className="ct-glass rounded-[16px] p-5 space-y-4">
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  Périmètre du problème, révision & fréquences cibles
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[12px]">
                  <label className="space-y-1.5 md:col-span-2">
                    <span className="text-[#626D71] font-medium">Brouillon de base</span>
                    <select
                      value={config.planId}
                      onChange={(e) => setConfig((c) => ({ ...c, planId: e.target.value }))}
                      className="w-full h-9 rounded-[10px] border border-black/[0.1] bg-white px-3"
                    >
                      {servicePlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.version} · {p.revision} ({p.name})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-[#626D71] font-medium">
                      Plafond flotte disponible (véhicules)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={config.maxFleetVehicles}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, maxFleetVehicles: Number(e.target.value) }))
                      }
                      className="w-full h-9 rounded-[10px] border border-black/[0.1] bg-white px-3 font-mono-tabular"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-[#626D71] font-medium">
                      Battement minimum obligatoire (min)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={config.minTurnaroundMin}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, minTurnaroundMin: Number(e.target.value) }))
                      }
                      className="w-full h-9 rounded-[10px] border border-black/[0.1] bg-white px-3 font-mono-tabular"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-[#626D71] font-medium">Intervalle cible L033 (min)</span>
                    <input
                      type="number"
                      min={4}
                      max={25}
                      value={config.targetHeadwayL033}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, targetHeadwayL033: Number(e.target.value) }))
                      }
                      className="w-full h-9 rounded-[10px] border border-black/[0.1] bg-white px-3 font-mono-tabular"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-[#626D71] font-medium">Intervalle cible L082 (min)</span>
                    <input
                      type="number"
                      min={4}
                      max={25}
                      value={config.targetHeadwayL082}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, targetHeadwayL082: Number(e.target.value) }))
                      }
                      className="w-full h-9 rounded-[10px] border border-black/[0.1] bg-white px-3 font-mono-tabular"
                    />
                  </label>

                  <label className="space-y-1.5 md:col-span-2">
                    <span className="text-[#626D71] font-medium">
                      Intervalle cible L139 (min — corridor prioritaire)
                    </span>
                    <input
                      type="number"
                      min={4}
                      max={20}
                      value={config.targetHeadwayL139}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, targetHeadwayL139: Number(e.target.value) }))
                      }
                      className="w-full h-9 rounded-[10px] border border-black/[0.1] bg-white px-3 font-mono-tabular"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 'constraints' && (
              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[#20252A]">
                    Contraintes obligatoires (non relaxables silencieusement)
                  </h3>
                  <span className="text-[11px] text-[#626D71] inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Verrouillées
                  </span>
                </div>
                <div className="divide-y divide-black/[0.05] text-[12px]">
                  {[
                    [
                      'Continuité spatiale des blocs',
                      'Un véhicule termine au terminus où il reprend la course suivante (ou HLP explicite).',
                    ],
                    [
                      'Battement minimal de régénération',
                      `Au moins ${config.minTurnaroundMin} min entre arrivée et départ suivant (≥ 3 min).`,
                    ],
                    [
                      'Plafond flotte physique',
                      `Nombre simultané de blocs actifs (${localEval.totalRequiredVehicles} PVR) ≤ ${config.maxFleetVehicles} véhicules.`,
                    ],
                    [
                      'Non-chevauchement horaire véhicule',
                      'Un bus physique ne peut pas couvrir deux courses simultanées.',
                    ],
                  ].map(([title, desc]) => (
                    <div key={title} className="px-5 py-3.5 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#20252A]">{title}</div>
                        <div className="text-[#626D71] mt-0.5">{desc}</div>
                      </div>
                      <StatusBadge compact status="normal" label="Obligatoire" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'objectives' && (
              <div className="ct-glass rounded-[16px] p-5 space-y-4 text-[12px]">
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  Pondération des objectifs (illustration)
                </h3>
                <p className="text-[#626D71]">
                  Aucun coût monétaire réel n’est affiché en l’absence de barèmes horaires et
                  kilométriques saisis.
                </p>
                <div className="divide-y divide-black/[0.05]">
                  {[
                    ['Poids temps d’attente passagers', config.weightWaitingTime, 'weightWaitingTime'],
                    ['Poids parc véhicules engagé', config.weightFleetCount, 'weightFleetCount'],
                    ['Poids régularité des intervalles', config.weightRegularity, 'weightRegularity'],
                  ].map(([label, val, key]) => (
                    <div key={String(key)} className="py-3 flex items-center gap-4">
                      <span className="w-60 text-[#20252A] font-medium">{label}</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Number(val)}
                        onChange={(e) =>
                          setConfig((c) => ({ ...c, [key as string]: Number(e.target.value) }))
                        }
                        className="flex-1 accent-[#1C2126]"
                      />
                      <span className="w-12 text-right font-mono-tabular font-semibold">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'execution' && (
              <div className="ct-glass rounded-[16px] p-5 space-y-4 text-[12px]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[#20252A]">
                    Cycle de tâche & statuts CP-SAT
                  </h3>
                  <span className="font-mono-tabular text-[#626D71]">
                    État tâche démo : <strong className="text-[#20252A]">{jobState.toUpperCase()}</strong>
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="text-[#626D71]">
                    Prévisualiser un statut de sortie OR-Tools ou revenir au calcul local courant :
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOutcomeExample(null)}
                      className={`h-7 px-2.5 rounded-[8px] font-mono-tabular text-[11px] font-semibold ${
                        outcomeExample === null
                          ? 'bg-[#F5C400] text-[#20252A]'
                          : 'bg-black/[0.05] text-[#626D71] hover:text-[#20252A]'
                      }`}
                    >
                      Calcul local ({localEval.inferredOutcome})
                    </button>
                    {(['OPTIMAL', 'FEASIBLE', 'INFEASIBLE', 'UNKNOWN', 'MODEL_INVALID'] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOutcomeExample(st)}
                          className={`h-7 px-2.5 rounded-[8px] font-mono-tabular text-[11px] font-semibold ${
                            outcomeExample === st
                              ? 'bg-[#1C2126] text-white'
                              : 'bg-black/[0.05] text-[#626D71] hover:text-[#20252A]'
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-black/[0.06] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular font-semibold text-[#20252A]">
                      Statut affiché : {displayedOutcome}
                    </span>
                    {(displayedOutcome === 'OPTIMAL' || displayedOutcome === 'FEASIBLE') && (
                      <span className="font-mono-tabular text-[#14765A]">
                        Objectif : {localEval.objectiveScore.toLocaleString('fr-FR')} · Borne :{' '}
                        {localEval.lowerBound.toLocaleString('fr-FR')}
                      </span>
                    )}
                  </div>
                  <p className="text-[#626D71]">
                    {outcomeExample === null
                      ? localEval.feasibilityNoteFr
                      : outcomeExample === 'OPTIMAL'
                        ? 'Exemple OPTIMAL : solution prouvée optimale sous les contraintes dures configurées (illustration maquette).'
                        : outcomeExample === 'FEASIBLE'
                          ? 'Exemple FEASIBLE : solution réalisable trouvée dans la limite de temps, écart à la borne inférieure 2,6 %.'
                          : outcomeExample === 'INFEASIBLE'
                            ? 'Exemple INFEASIBLE : aucune affectation ne satisfait le plafond flotte avec cet intervalle cible et ce battement minimal.'
                            : outcomeExample === 'UNKNOWN'
                              ? 'Exemple UNKNOWN : limite de temps atteinte avant de trouver une première solution réalisable.'
                              : 'Exemple MODEL_INVALID : incohérence détectée dans les bornes de saisie du modèle.'}
                  </p>
                </div>
              </div>
            )}

            {tab === 'candidate' && (
              <div className="ct-glass rounded-[16px] overflow-hidden text-[12px]">
                <div className="px-5 py-4 border-b border-black/[0.06] flex items-center justify-between">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#20252A]">
                      Comparaison candidat démo vs référence
                    </h3>
                    <p className="text-[#626D71] mt-0.5">
                      Les gains potentiels doivent ensuite être évalués en simulation dynamique (SUMO).
                    </p>
                  </div>
                  <SourceTag source="candidate_plan" />
                </div>

                <table className="w-full text-left border-collapse">
                  <thead className="bg-black/[0.02] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                    <tr>
                      <th className="py-2.5 px-5 font-medium">Indicateur</th>
                      <th className="py-2.5 px-3 text-right font-medium">Référence (v2.4)</th>
                      <th className="py-2.5 px-3 text-right font-medium">Candidat (saisi)</th>
                      <th className="py-2.5 px-5 text-right font-medium">Écart</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    <tr className="h-10">
                      <td className="px-5 font-medium">Intervalle cible L139</td>
                      <td className="px-3 text-right font-mono-tabular">8 min</td>
                      <td className="px-3 text-right font-mono-tabular font-semibold">
                        {config.targetHeadwayL139} min
                      </td>
                      <td className="px-5 text-right font-mono-tabular text-[#286395]">
                        {config.targetHeadwayL139 - 8} min
                      </td>
                    </tr>
                    <tr className="h-10">
                      <td className="px-3 font-medium px-5">PVR requis estimé (L033+L082+L139)</td>
                      <td className="px-3 text-right font-mono-tabular">10 bus</td>
                      <td className="px-3 text-right font-mono-tabular font-semibold">
                        {localEval.totalRequiredVehicles} bus
                      </td>
                      <td className="px-5 text-right font-mono-tabular">
                        {localEval.totalRequiredVehicles - 10 >= 0 ? '+' : ''}
                        {localEval.totalRequiredVehicles - 10} bus
                      </td>
                    </tr>
                    <tr className="h-10">
                      <td className="px-5 font-medium">Plafond flotte démo</td>
                      <td className="px-3 text-right font-mono-tabular">10 bus</td>
                      <td className="px-3 text-right font-mono-tabular font-semibold">
                        {config.maxFleetVehicles} bus
                      </td>
                      <td className="px-5 text-right font-mono-tabular">
                        +{config.maxFleetVehicles - 10} bus
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="p-5 border-t border-black/[0.06] space-y-3 bg-black/[0.015]">
                  <div className="text-[11px] text-[#A85A16] flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Rappel méthodologique : un optimum hors ligne CP-SAT (ou criblage 72C) ne garantit
                      pas à lui seul la performance sous congestion dynamique SUMO (72D).
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleCreateDraft}
                      className="h-9 px-4 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Créer un brouillon dans Plans de service</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSection('simlab')}
                      className="h-9 px-4 rounded-[10px] border border-black/[0.08] bg-white hover:bg-[#EEF0ED] text-[#20252A] text-[12px] font-medium"
                    >
                      Évaluer dans Laboratoire sim.
                    </button>
                  </div>

                  {createdDraftId && (
                    <div className="pt-2 text-[#14765A] flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Brouillon créé ({createdDraftId}).</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveSection('plans')}
                        className="underline font-semibold"
                      >
                        Ouvrir dans Plans de service →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live CP-SAT Local PVR & Feasibility Diagnostic Card */}
          <aside className="lg:col-span-4 ct-glass rounded-[16px] overflow-hidden text-[12px]">
            <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-[#20252A]">
                <Cpu className="w-4 h-4 text-[#286395]" />
                <span>Diagnostic PVR local</span>
              </div>
              <StatusBadge compact status={outcomeBadgeStatus} label={localEval.inferredOutcome} />
            </div>

            {/* Visual PVR vs Fleet Ceiling Bar */}
            <div className="px-5 py-4 border-b border-black/[0.06] space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#626D71]">
                <span>Occupation PVR / Plafond flotte</span>
                <span className="font-mono-tabular font-semibold text-[#20252A]">
                  {localEval.totalRequiredVehicles} / {config.maxFleetVehicles} bus
                </span>
              </div>
              <div className="relative h-2.5 rounded-full bg-black/[0.07] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    localEval.fleetSlack < 0 ? 'bg-[#B52D3D]' : 'bg-[#14765A]'
                  }`}
                  style={{ width: `${pvrPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#20252A]"
                  style={{ left: `${capPct}%` }}
                  title={`Plafond flotte : ${config.maxFleetVehicles}`}
                />
              </div>
            </div>

            {/* Key PVR Metrics */}
            <div className="divide-y divide-black/[0.05]">
              <div className="px-5 py-2.5 flex items-center justify-between">
                <span className="text-[#626D71]">Parc requis (PVR)</span>
                <span className="font-mono-tabular font-semibold text-[#20252A]">
                  {localEval.totalRequiredVehicles} véhicules
                </span>
              </div>
              <div className="px-5 py-2.5 flex items-center justify-between">
                <span className="text-[#626D71]">Marge flotte</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    localEval.fleetSlack < 0
                      ? 'text-[#B52D3D]'
                      : localEval.fleetSlack === 0
                        ? 'text-[#A85A16]'
                        : 'text-[#14765A]'
                  }`}
                >
                  {localEval.fleetSlack >= 0 ? `+${localEval.fleetSlack}` : localEval.fleetSlack} véh.
                </span>
              </div>
              <div className="px-5 py-2.5 flex items-center justify-between">
                <span className="text-[#626D71]">Attente moyenne théorique</span>
                <span className="font-mono-tabular font-semibold text-[#20252A]">
                  {localEval.estimatedWaitProxyMin} min
                </span>
              </div>
            </div>

            {localEval.lineBreakdown.length > 0 && (
              <div className="px-5 py-3.5 border-t border-black/[0.06] space-y-2.5">
                <div className="text-[11px] font-semibold text-[#626D71] uppercase tracking-wider">
                  Répartition par ligne
                </div>
                <div className="divide-y divide-black/[0.04]">
                  {localEval.lineBreakdown.map((lb) => (
                    <div key={lb.lineCode} className="py-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <RouteTag lineCode={lb.lineCode} size="sm" />
                          <span className="text-[11px] text-[#626D71]">
                            Cycle {lb.cycleWithRecoveryMin}m / {lb.targetHeadwayMin}m
                          </span>
                        </div>
                        <span className="font-mono-tabular font-semibold text-[#20252A]">
                          {lb.requiredVehicles} bus
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-black/[0.05] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, (lb.requiredVehicles / Math.max(1, localEval.totalRequiredVehicles)) * 100)}%`,
                            backgroundColor: getRouteColor(lb.lineCode),
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="px-5 py-3.5 border-t border-black/[0.06] bg-black/[0.015] text-[11px] text-[#626D71] leading-relaxed">
              {localEval.feasibilityNoteFr}
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
};
