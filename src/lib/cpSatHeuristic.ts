import type { OptimizationScenarioConfig, SolverOutcome } from '../types/transit';

export interface CpSatLineEvaluation {
  lineCode: 'L033' | 'L082' | 'L139';
  cycleWithRecoveryMin: number;
  targetHeadwayMin: number;
  requiredVehicles: number;
  departuresPerHour: number;
}

export interface CpSatLocalEvaluation {
  inferredOutcome: SolverOutcome;
  totalRequiredVehicles: number;
  fleetSlack: number;
  estimatedWaitProxyMin: number;
  objectiveScore: number;
  lowerBound: number;
  lineBreakdown: CpSatLineEvaluation[];
  feasibilityNoteFr: string;
}

const BASE_RUNNING_CYCLE_MIN: Record<'L033' | 'L082' | 'L139', number> = {
  L033: 64,
  L082: 42,
  L139: 64,
};

/**
 * Deterministic PVR & hard-constraint feasibility preview for the CP-SAT optimization workbench.
 * Explicitly models local prototype constraints (not an external OR-Tools C++ binary execution).
 */
export function evaluateLocalCpSatConfig(
  config: OptimizationScenarioConfig
): CpSatLocalEvaluation {
  const targets: Record<'L033' | 'L082' | 'L139', number> = {
    L033: config.targetHeadwayL033,
    L082: config.targetHeadwayL082,
    L139: config.targetHeadwayL139,
  };

  if (
    config.minTurnaroundMin < 3 ||
    config.maxFleetVehicles < 3 ||
    targets.L033 <= 0 ||
    targets.L082 <= 0 ||
    targets.L139 <= 0
  ) {
    return {
      inferredOutcome: 'MODEL_INVALID',
      totalRequiredVehicles: 0,
      fleetSlack: 0,
      estimatedWaitProxyMin: 0,
      objectiveScore: 0,
      lowerBound: 0,
      lineBreakdown: [],
      feasibilityNoteFr: 'Bornes de paramètres invalides (battement < 3 min ou intervalle ≤ 0).',
    };
  }

  const lineBreakdown: CpSatLineEvaluation[] = (['L033', 'L082', 'L139'] as const).map(
    (lineCode) => {
      const cycleWithRecoveryMin = BASE_RUNNING_CYCLE_MIN[lineCode] + 2 * config.minTurnaroundMin;
      const targetHeadwayMin = targets[lineCode];
      const requiredVehicles = Math.ceil(cycleWithRecoveryMin / targetHeadwayMin);
      return {
        lineCode,
        cycleWithRecoveryMin,
        targetHeadwayMin,
        requiredVehicles,
        departuresPerHour: Number((60 / targetHeadwayMin).toFixed(1)),
      };
    }
  );

  const totalRequiredVehicles = lineBreakdown.reduce((acc, l) => acc + l.requiredVehicles, 0);
  const fleetSlack = config.maxFleetVehicles - totalRequiredVehicles;

  const avgHeadway = (targets.L033 + targets.L082 + targets.L139) / 3;
  const estimatedWaitProxyMin = Number((avgHeadway * 0.5).toFixed(2));

  const objectiveScore = Math.round(
    config.weightWaitingTime * avgHeadway * 14 +
      config.weightFleetCount * totalRequiredVehicles * 35 +
      config.weightRegularity * config.minTurnaroundMin * 18
  );

  if (fleetSlack < 0) {
    return {
      inferredOutcome: 'INFEASIBLE',
      totalRequiredVehicles,
      fleetSlack,
      estimatedWaitProxyMin,
      objectiveScore,
      lowerBound: Math.round(objectiveScore * 0.96),
      lineBreakdown,
      feasibilityNoteFr: `Déficit de ${Math.abs(fleetSlack)} véhicule(s) : ${totalRequiredVehicles} requis (cycles + battement ${config.minTurnaroundMin} min) contre plafond ${config.maxFleetVehicles}.`,
    };
  }

  const inferredOutcome: SolverOutcome = fleetSlack >= 1 ? 'OPTIMAL' : 'FEASIBLE';
  return {
    inferredOutcome,
    totalRequiredVehicles,
    fleetSlack,
    estimatedWaitProxyMin,
    objectiveScore,
    lowerBound: inferredOutcome === 'OPTIMAL' ? objectiveScore : Math.round(objectiveScore * 0.974),
    lineBreakdown,
    feasibilityNoteFr:
      inferredOutcome === 'OPTIMAL'
        ? `Couverture faisable avec ${fleetSlack} véhicule(s) de réserve sur ce périmètre démo.`
        : 'Couverture réalisable à flux tendu (0 réserve) ; risque d’instabilité sous congestion.',
  };
}
