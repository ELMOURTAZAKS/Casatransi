export type StaffRole = 'admin' | 'planner' | 'dispatcher' | 'ops_manager';

export type WorkspaceSection =
  | 'overview'
  | 'control'
  | 'incidents'
  | 'network'
  | 'fleet'
  | 'plans'
  | 'optimization'
  | 'simlab'
  | 'replay'
  | 'performance'
  | 'admin'
  | 'public';

export type OperationalStatus = 'normal' | 'warning' | 'critical' | 'unknown';

export type DataSourceKind =
  | 'scheduled'
  | 'observed_sim'
  | 'predicted_xgb'
  | 'candidate_plan'
  | 'archive_72d'
  | 'unavailable';

export interface Stop {
  id: string;
  code: string;
  nameFr: string;
  nameAr: string;
  lat: number;
  lng: number;
  zone: string;
  demandScore: number; // relative boarding index for coverage chart
}

export interface PatternStop {
  stopId: string;
  sequence: number;
  distanceMeters: number;
  scheduledOffsetSec: number; // offset from trip start
}

export interface RoutePattern {
  id: string;
  lineCode: 'L033' | 'L082' | 'L139';
  direction: 0 | 1;
  directionLabelFr: string;
  directionLabelAr: string;
  nameFr: string;
  status: 'active' | 'archived_unserved';
  archivedReason?: string;
  targetHeadwaySec: number;
  stops: PatternStop[];
  geometry: [number, number][]; // [lng, lat]
}

export interface RouteLine {
  code: 'L033' | 'L082' | 'L139';
  nameFr: string;
  nameAr: string;
  corridorFr: string;
  color: string;
  plannedVehicles: number;
  targetHeadwayMin: number;
}

export interface EtaPrediction {
  available: boolean;
  source: 'XGBoost consultatif' | 'Indisponible';
  modelVersion?: string;
  nextStopEtaSec?: number;
  terminalEtaSec?: number;
  confidenceLabel?: string;
  unavailableReason?: string;
}

export interface VehicleObservation {
  id: string;
  vehicleId: string;
  tripId: string;
  lineCode: 'L033' | 'L082' | 'L139';
  patternId: string;
  timestampSec: number; // simulation seconds since 00:00:00
  lat: number;
  lng: number;
  speedKmh: number;
  bearing: number;
  occupancyPct: number;
  currentStopSeq: number;
  nextStopId: string;
  scheduleDeviationSec: number; // + late, - early
  progressRatio: number; // 0..1 along pattern
  eta: EtaPrediction;
}

export interface VehicleAsset {
  id: string;
  fleetNumber: string;
  plateNumber: string;
  model: string;
  capacity: number;
  depot: string;
  adminStatus: 'available' | 'maintenance' | 'reserve';
  assignedBlockId: string | null;
  lineAffinity: 'L033' | 'L082' | 'L139' | 'Polyvalent';
}

export interface ScheduledTrip {
  id: string;
  lineCode: 'L033' | 'L082' | 'L139';
  patternId: string;
  blockId: string | null;
  startSec: number;
  endSec: number;
  stopTimes: {
    stopId: string;
    sequence: number;
    scheduledArrivalSec: number;
    scheduledDepartureSec: number;
  }[];
}

export interface StopPassageEvent {
  id: string;
  tripId: string;
  vehicleId: string;
  lineCode: 'L033' | 'L082' | 'L139';
  patternId: string;
  stopId: string;
  sequence: number;
  scheduledSec: number;
  observedSec: number;
  deviationSec: number;
  dwellSec: number;
  boardings: number;
}

export interface IncidentItem {
  id: string;
  titleFr: string;
  titleAr: string;
  severity: 'critical' | 'warning' | 'info';
  type: 'headway_drift' | 'schedule_delay' | 'prediction_unavailable' | 'corridor_congestion';
  status: 'open' | 'acknowledged' | 'resolved' | 'closed';
  evidenceKind: 'observed' | 'forecast_risk';
  lineCode: 'L033' | 'L082' | 'L139';
  patternId: string;
  vehicleId?: string;
  tripId?: string;
  stopId?: string;
  detectedAtSec: number;
  metricSummary: string;
  thresholdRule: string;
  publicMessageFr: string;
  publicMessageAr: string;
  publicPublished: boolean;
  notes: { id: string; author: string; role: string; time: string; text: string }[];
}

export interface VehicleBlock {
  id: string;
  lineCode: 'L033' | 'L082' | 'L139';
  assignedVehicleId: string | null;
  segments: {
    id: string;
    kind: 'trip' | 'recovery' | 'deadhead';
    tripId?: string;
    patternId?: string;
    label: string;
    startSec: number;
    endSec: number;
  }[];
}

export interface ServicePlan {
  id: string;
  name: string;
  version: string;
  revision: string;
  networkVersion: string;
  calendarLabel: string;
  status: 'published' | 'draft' | 'archived';
  approvalState: 'approved' | 'pending_review' | 'not_submitted';
  updatedAt: string;
  author: string;
  headwayTargetsMin: Record<'L033' | 'L082' | 'L139', number>;
  trips: ScheduledTrip[];
  blocks: VehicleBlock[];
  unassignedTripIds: string[];
}

export type SolverOutcome =
  | 'OPTIMAL'
  | 'FEASIBLE'
  | 'INFEASIBLE'
  | 'UNKNOWN'
  | 'MODEL_INVALID';

export interface OptimizationScenarioConfig {
  planId: string;
  revision: string;
  maxFleetVehicles: number;
  minTurnaroundMin: number;
  targetHeadwayL033: number;
  targetHeadwayL082: number;
  targetHeadwayL139: number;
  weightWaitingTime: number;
  weightFleetCount: number;
  weightRegularity: number;
}

export interface SimulationScenario {
  id: string;
  name: string;
  kind: 'archive_72d' | 'demo_local';
  policyArm: 'fixed' | 'no_eta' | 'predictive';
  networkVersion: string;
  fleetCount: number;
  demandMultiplier: number;
  seed: number;
  horizonSec: number;
  disruptionLabel: string;
  runState: 'idle' | 'running' | 'paused' | 'cancelled' | 'completed';
  progressPct: number;
  notes: string;
}

export interface Sumo72DArchive {
  studyId: string;
  seeds: number[];
  horizonSec: number;
  totalGeneratedPassengers: number;
  baselineFleetVehicles: number;
  baselineTripsPerRun: number;
  expandedFleetVehicles: number;
  expandedTripsPerRun: number;
  completedBaseline: number;
  completedExpanded: number;
  completedDelta: number;
  unfinishedBaseline: number;
  unfinishedExpanded: number;
  completionRateBaselinePct: number;
  completionRateExpandedPct: number;
  meanAccruedWaitReductionSec: number;
  meanAccruedWaitReductionMin: number;
  meanTotalTimeReductionSec: number;
  meanTotalTimeReductionMin: number;
  targetPatternId: string;
  targetPatternPassengers: number;
  targetPatternUnfinishedBaseline: number;
  targetPatternUnfinishedExpanded: number;
  perSeedBreakdown: {
    seed: number;
    completedBase: number;
    completedExp: number;
    waitReductionSec: number;
    totalTimeReductionSec: number;
  }[];
}

export interface ReplayRunMeta {
  id: string;
  label: string;
  serviceDate: string;
  sourceLabel: string;
  startSec: number;
  endSec: number;
  eventMarkers: {
    timestampSec: number;
    label: string;
    severity: 'critical' | 'warning' | 'info';
    vehicleId?: string;
  }[];
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  department: string;
  status: 'active' | 'invited';
  lastActive: string;
}

export interface ModelRegistryItem {
  id: string;
  name: string;
  version: string;
  scope: string;
  status: 'advisory_active' | 'degraded' | 'offline';
  maeSec: number;
  coveragePct: number;
  maxStalenessSec: number;
  notes: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: StaffRole;
  action: string;
  target: string;
  outcome: 'allowed' | 'denied_demo' | 'local_only';
}
