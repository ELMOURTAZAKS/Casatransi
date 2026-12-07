import { create } from 'zustand';
import { transitMockAdapter } from '../data/mockAdapter';
import { DEFAULT_SIM_CLOCK_SEC } from '../data/demoFixtures';
import type { MapStyleId } from '../design-system/tokens';
import { updateTripDepartureTime } from '../lib/scheduleValidation';
import type {
  AuditLogEntry,
  IncidentItem,
  OptimizationScenarioConfig,
  RouteCode,
  RoutePattern,
  ServicePlan,
  SimulationScenario,
  WorkspaceSection,
} from '../types/transit';

interface TransitStoreState {
  activeSection: WorkspaceSection;
  selectedLineCode: RouteCode | null;
  railCollapsed: boolean;

  // Simulation / Run context
  sessionActive: boolean;
  simClockSec: number;
  simPlaying: boolean;
  simSpeed: 1 | 2 | 5;

  // Control center selections & filters
  selectedLineFilter: 'ALL' | 'L033' | 'L082' | 'L139';
  selectedPatternId: string;
  selectedVehicleId: string | null;
  selectedStopId: string | null;
  controlDrawerTab: 'ladder' | 'stringline' | 'events';
  followSelectedBus: boolean;
  mapStyleId: MapStyleId;

  // Editable domain states (local prototype only)
  patterns: RoutePattern[];
  networkVersion: 'NET-2026.12' | 'NET-2026.13-DRAFT';
  servicePlans: ServicePlan[];
  activePlanId: string;
  incidents: IncidentItem[];
  simScenarios: SimulationScenario[];
  optimizationConfig: OptimizationScenarioConfig;
  auditLog: AuditLogEntry[];

  // Actions
  setActiveSection: (section: WorkspaceSection) => void;
  setSelectedLineCode: (lineCode: RouteCode | null) => void;
  toggleRailCollapsed: () => void;
  setSessionActive: (active: boolean) => void;
  setSimPlaying: (playing: boolean) => void;
  tickSimClock: (deltaSec: number) => void;
  setSimClockSec: (sec: number) => void;
  setSelectedLineFilter: (line: 'ALL' | 'L033' | 'L082' | 'L139') => void;
  setSelectedPatternId: (patternId: string) => void;
  setSelectedVehicleId: (vehicleId: string | null) => void;
  setSelectedStopId: (stopId: string | null) => void;
  setControlDrawerTab: (tab: 'ladder' | 'stringline' | 'events') => void;
  setFollowSelectedBus: (follow: boolean) => void;
  setMapStyleId: (style: MapStyleId) => void;

  // Network editor actions
  setNetworkVersion: (ver: 'NET-2026.12' | 'NET-2026.13-DRAFT') => void;
  movePatternStop: (patternId: string, stopIndex: number, direction: -1 | 1) => void;

  // Service plans actions
  setActivePlanId: (planId: string) => void;
  clonePlanToDraft: (sourcePlanId: string) => void;
  updatePlanTripTime: (planId: string, tripId: string, newStartSec: number) => void;
  assignVehicleToBlock: (planId: string, blockId: string, vehicleId: string | null) => void;
  assignTripToBlock: (planId: string, tripId: string, blockId: string) => void;
  updatePlanHeadwayTarget: (planId: string, lineCode: 'L033' | 'L082' | 'L139', min: number) => void;
  submitPlanApproval: (planId: string) => { ok: boolean; reason?: string };
  createCandidateDraftFromOpt: (config: OptimizationScenarioConfig) => string;

  // Incidents actions
  updateIncidentStatus: (incidentId: string, status: IncidentItem['status']) => void;
  addIncidentNote: (incidentId: string, text: string) => void;

  // SimLab actions
  setScenarioRunState: (scenarioId: string, runState: SimulationScenario['runState']) => void;
  stepSimScenarios: () => void;

  // Global reset
  resetAllDemoData: () => void;
}

export const useTransitStore = create<TransitStoreState>((set) => ({
  activeSection: 'lines',
  selectedLineCode: null,
  railCollapsed: false,

  sessionActive: true,
  simClockSec: DEFAULT_SIM_CLOCK_SEC,
  simPlaying: true,
  simSpeed: 1,

  selectedLineFilter: 'ALL',
  selectedPatternId: 'L139_dir1_p7',
  selectedVehicleId: 'BUS-107',
  selectedStopId: 'STP-MR03',
  controlDrawerTab: 'ladder',
  followSelectedBus: false,
  mapStyleId: 'urban',

  patterns: transitMockAdapter.getInitialPatterns(),
  networkVersion: 'NET-2026.12',
  servicePlans: transitMockAdapter.getInitialServicePlans(),
  activePlanId: 'PLAN-2026-DRAFT',
  incidents: transitMockAdapter.getInitialIncidents(),
  simScenarios: transitMockAdapter.getInitialSimScenarios(),
  optimizationConfig: {
    planId: 'PLAN-2026-DRAFT',
    revision: 'rev-148',
    maxFleetVehicles: 11,
    minTurnaroundMin: 8,
    targetHeadwayL033: 10,
    targetHeadwayL082: 12,
    targetHeadwayL139: 7,
    weightWaitingTime: 60,
    weightFleetCount: 25,
    weightRegularity: 15,
  },
  auditLog: transitMockAdapter.getInitialAuditLog(),

  setActiveSection: (section) => set({ activeSection: section }),
  setSelectedLineCode: (lineCode) => set({ selectedLineCode: lineCode }),
  toggleRailCollapsed: () => set((s) => ({ railCollapsed: !s.railCollapsed })),
  setSessionActive: (active) => set({ sessionActive: active }),
  setSimPlaying: (playing) => set({ simPlaying: playing }),
  tickSimClock: (deltaSec) =>
    set((s) => {
      const next = s.simClockSec + deltaSec;
      return { simClockSec: next > 8 * 3600 + 35 * 60 ? 8 * 3600 + 5 * 60 : next };
    }),
  setSimClockSec: (sec) => set({ simClockSec: sec }),
  setSelectedLineFilter: (line) => set({ selectedLineFilter: line }),
  setSelectedPatternId: (patternId) => set({ selectedPatternId: patternId }),
  setSelectedVehicleId: (vehicleId) => set({ selectedVehicleId: vehicleId }),
  setSelectedStopId: (stopId) => set({ selectedStopId: stopId }),
  setControlDrawerTab: (tab) => set({ controlDrawerTab: tab }),
  setFollowSelectedBus: (follow) => set({ followSelectedBus: follow }),
  setMapStyleId: (mapStyleId) => set({ mapStyleId }),

  setNetworkVersion: (ver) => set({ networkVersion: ver }),
  movePatternStop: (patternId, stopIndex, direction) =>
    set((s) => {
      if (s.networkVersion !== 'NET-2026.13-DRAFT') return s;
      const targetIdx = stopIndex + direction;
      const updated = s.patterns.map((p) => {
        if (p.id !== patternId) return p;
        if (targetIdx < 0 || targetIdx >= p.stops.length) return p;
        const copy = [...p.stops];
        const tmp = copy[stopIndex];
        copy[stopIndex] = copy[targetIdx];
        copy[targetIdx] = tmp;
        const resequenced = copy.map((st, idx) => ({ ...st, sequence: idx + 1 }));
        return { ...p, stops: resequenced };
      });
      return { patterns: updated };
    }),

  setActivePlanId: (planId) => set({ activePlanId: planId }),

  clonePlanToDraft: (sourcePlanId) =>
    set((s) => {
      const src = s.servicePlans.find((p) => p.id === sourcePlanId);
      if (!src) return s;
      const newId = `PLAN-DRAFT-${Date.now().toString().slice(-4)}`;
      const cloned: ServicePlan = {
        ...src,
        id: newId,
        name: `${src.name} (Copie brouillon)`,
        version: `v2.6-BROUILLON`,
        revision: `rev-${149 + s.servicePlans.length}`,
        status: 'draft',
        approvalState: 'not_submitted',
        updatedAt: '2026-12-06 08:18',
        author: 'Bureau horaires (local)',
      };
      return {
        servicePlans: [cloned, ...s.servicePlans],
        activePlanId: newId,
      };
    }),

  updatePlanTripTime: (planId, tripId, newStartSec) =>
    set((s) => ({
      servicePlans: s.servicePlans.map((plan) => {
        if (plan.id !== planId || plan.status !== 'draft') return plan;
        const updatedTrips = plan.trips.map((t) =>
          t.id === tripId ? updateTripDepartureTime(t, newStartSec) : t
        );
        const updatedBlocks = plan.blocks.map((blk) => ({
          ...blk,
          segments: blk.segments.map((seg) => {
            if (seg.tripId !== tripId) return seg;
            const dur = seg.endSec - seg.startSec;
            return { ...seg, startSec: newStartSec, endSec: newStartSec + dur };
          }),
        }));
        return {
          ...plan,
          trips: updatedTrips,
          blocks: updatedBlocks,
          updatedAt: '2026-12-06 08:18',
        };
      }),
    })),

  assignVehicleToBlock: (planId, blockId, vehicleId) =>
    set((s) => ({
      servicePlans: s.servicePlans.map((plan) => {
        if (plan.id !== planId || plan.status !== 'draft') return plan;
        return {
          ...plan,
          blocks: plan.blocks.map((b) =>
            b.id === blockId ? { ...b, assignedVehicleId: vehicleId } : b
          ),
        };
      }),
    })),

  assignTripToBlock: (planId, tripId, blockId) =>
    set((s) => ({
      servicePlans: s.servicePlans.map((plan) => {
        if (plan.id !== planId || plan.status !== 'draft') return plan;
        const trip = plan.trips.find((t) => t.id === tripId);
        if (!trip) return plan;
        return {
          ...plan,
          trips: plan.trips.map((t) => (t.id === tripId ? { ...t, blockId } : t)),
          unassignedTripIds: plan.unassignedTripIds.filter((id) => id !== tripId),
          blocks: plan.blocks.map((blk) =>
            blk.id === blockId
              ? {
                  ...blk,
                  segments: [
                    ...blk.segments,
                    {
                      id: `seg-${tripId}`,
                      kind: 'trip',
                      tripId: trip.id,
                      patternId: trip.patternId,
                      label: `${trip.lineCode} (${trip.id})`,
                      startSec: trip.startSec,
                      endSec: trip.endSec,
                    },
                  ],
                }
              : blk
          ),
        };
      }),
    })),

  updatePlanHeadwayTarget: (planId, lineCode, min) =>
    set((s) => ({
      servicePlans: s.servicePlans.map((plan) =>
        plan.id === planId && plan.status === 'draft'
          ? {
              ...plan,
              headwayTargetsMin: { ...plan.headwayTargetsMin, [lineCode]: min },
            }
          : plan
      ),
    })),

  submitPlanApproval: (planId) => {
    set((s) => ({
      servicePlans: s.servicePlans.map((p) =>
        p.id === planId ? { ...p, approvalState: 'approved' } : p
      ),
      auditLog: [
        {
          id: `AUD-${Date.now()}`,
          timestamp: '08:18:12',
          actor: 'Session locale',
          action: 'Approbation brouillon (aperçu local, run actif inchangé)',
          target: planId,
          outcome: 'local_only',
        },
        ...s.auditLog,
      ],
    }));
    return { ok: true };
  },

  createCandidateDraftFromOpt: (config) => {
    let newId = `PLAN-OPT-${Date.now().toString().slice(-4)}`;
    set((state) => {
      const base = state.servicePlans.find((p) => p.id === config.planId) ?? state.servicePlans[0];
      newId = `PLAN-OPT-${Date.now().toString().slice(-4)}`;
      const candidate: ServicePlan = {
        ...base,
        id: newId,
        name: `Candidat CP-SAT démo (${config.maxFleetVehicles} bus · L139 ${config.targetHeadwayL139}m)`,
        version: 'v2.6-CANDIDAT',
        revision: `rev-${150 + state.servicePlans.length}`,
        status: 'draft',
        approvalState: 'not_submitted',
        updatedAt: '2026-12-06 08:18',
        author: 'Optimisation (Démo CP-SAT)',
        headwayTargetsMin: {
          L033: config.targetHeadwayL033,
          L082: config.targetHeadwayL082,
          L139: config.targetHeadwayL139,
        },
      };
      return {
        servicePlans: [candidate, ...state.servicePlans],
        activePlanId: newId,
      };
    });
    return newId;
  },

  updateIncidentStatus: (incidentId, status) =>
    set((s) => ({
      incidents: s.incidents.map((inc) =>
        inc.id === incidentId ? { ...inc, status } : inc
      ),
    })),

  addIncidentNote: (incidentId, text) =>
    set((s) => ({
      incidents: s.incidents.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              notes: [
                ...inc.notes,
                {
                  id: `note-${Date.now()}`,
                  author: 'Poste local',
                  time: '08:18',
                  text,
                },
              ],
            }
          : inc
      ),
    })),

  setScenarioRunState: (scenarioId, runState) =>
    set((s) => ({
      simScenarios: s.simScenarios.map((sc) => {
        if (sc.id !== scenarioId || sc.kind === 'archive_72d') return sc;
        const progressPct =
          runState === 'idle'
            ? 0
            : runState === 'completed'
              ? 100
              : sc.progressPct === 0
                ? 15
                : sc.progressPct;
        return { ...sc, runState, progressPct };
      }),
    })),

  stepSimScenarios: () =>
    set((s) => ({
      simScenarios: s.simScenarios.map((sc) => {
        if (sc.kind === 'demo_local' && sc.runState === 'running') {
          const next = Math.min(100, sc.progressPct + 10);
          return {
            ...sc,
            progressPct: next,
            runState: next >= 100 ? 'completed' : 'running',
          };
        }
        return sc;
      }),
    })),

  resetAllDemoData: () => {
    set({
      sessionActive: true,
      simClockSec: DEFAULT_SIM_CLOCK_SEC,
      simPlaying: true,
      patterns: transitMockAdapter.getInitialPatterns(),
      networkVersion: 'NET-2026.12',
      servicePlans: transitMockAdapter.getInitialServicePlans(),
      activePlanId: 'PLAN-2026-DRAFT',
      incidents: transitMockAdapter.getInitialIncidents(),
      simScenarios: transitMockAdapter.getInitialSimScenarios(),
      auditLog: transitMockAdapter.getInitialAuditLog(),
    });
  },
}));
