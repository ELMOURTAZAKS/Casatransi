import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLocalCpSatConfig } from './cpSatHeuristic';
import type { OptimizationScenarioConfig } from '../types/transit';

const baseConfig: OptimizationScenarioConfig = {
  planId: 'PLAN-2026-DRAFT',
  revision: 'rev-148',
  maxFleetVehicles: 26,
  minTurnaroundMin: 8,
  targetHeadwayL033: 10,
  targetHeadwayL082: 12,
  targetHeadwayL139: 7,
  weightWaitingTime: 60,
  weightFleetCount: 25,
  weightRegularity: 15,
};

test('evaluateLocalCpSatConfig detects INFEASIBLE when maxFleetVehicles is below PVR sum', () => {
  const res = evaluateLocalCpSatConfig({ ...baseConfig, maxFleetVehicles: 11 });
  assert.equal(res.inferredOutcome, 'INFEASIBLE');
  assert.ok(res.totalRequiredVehicles > 11);
  assert.ok(res.fleetSlack < 0);
});

test('evaluateLocalCpSatConfig returns OPTIMAL when fleet covers PVR with slack', () => {
  const res = evaluateLocalCpSatConfig(baseConfig);
  assert.equal(res.inferredOutcome, 'OPTIMAL');
  assert.equal(res.objectiveScore, res.lowerBound);
  assert.equal(res.lineBreakdown.length, 3);
});
