import { INITIAL_PATTERNS, ROUTE_LINES, STOPS } from './casablancaNetwork';
import {
  ARCHIVED_SUMO_72D,
  buildDemoStopPassageEvents,
  buildReplayObservations,
  FLEET_ASSETS,
  generateObservationAtClock,
  INITIAL_AUDIT_LOG,
  INITIAL_INCIDENTS,
  INITIAL_SERVICE_PLANS,
  INITIAL_SIM_SCENARIOS,
  MODEL_REGISTRY,
  REPLAY_RUNS,
  TEAM_MEMBERS,
} from './demoFixtures';
import type { RoutePattern } from '../types/transit';

/**
 * Clean mock adapter boundary designed to be replaced by Angular HTTP / Spring Boot services later.
 */
export const transitMockAdapter = {
  getStops: () => STOPS,
  getLines: () => ROUTE_LINES,
  getInitialPatterns: () => INITIAL_PATTERNS,
  getFleetAssets: () => FLEET_ASSETS,
  getObservationsAtClock: (clockSec: number, patterns?: RoutePattern[]) =>
    generateObservationAtClock(clockSec, patterns),
  getInitialStopPassages: () => buildDemoStopPassageEvents(),
  getInitialIncidents: () => INITIAL_INCIDENTS,
  getInitialServicePlans: () => INITIAL_SERVICE_PLANS,
  getArchived72D: () => ARCHIVED_SUMO_72D,
  getInitialSimScenarios: () => INITIAL_SIM_SCENARIOS,
  getReplayRuns: () => REPLAY_RUNS,
  getReplayObservations: () => buildReplayObservations(),
  getTeamMembers: () => TEAM_MEMBERS,
  getModelRegistry: () => MODEL_REGISTRY,
  getInitialAuditLog: () => INITIAL_AUDIT_LOG,
};
