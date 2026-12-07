import { create } from 'zustand';
import { transitMockAdapter } from '../data/mockAdapter';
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

export const DEFAULT_OPERATING_DATE = '2026-06-24'; // Representative valid weekday in Casablanca GTFS (2026-05-08..2026-06-29)
export const DEFAULT_OPERATING_CLOCK_SEC = 8 * 3600 + 30 * 60; // 08:30:00

export type DetailViewTarget =
  | { kind: 'trip'; id: string }
  | { kind: 'vehicle'; id: string }
  | null;

interface TransitStoreState {
  activeSection: WorkspaceSection;
  detailView: DetailViewTarget;
  selectedLineCode: RouteCode | null;
  railCollapsed: boolean;
  mobileNavOpen: boolean;

  // Synchronized operational context shared across Overview, Lines, Control, Incidents & Detail
  operatingDate: string;
  serviceCalendarFilter: string; // 'AUTO_DATE' or explicit GTFS service_id
  operatingClockSec: number;
  clockPlaying: boolean;
  clockSpeed: 1 | 5 | 15;
  dataSourceMode: 'scheduled_gtfs' | 'live_avl';

  // Legacy simulation context aliases kept for secondary demo views (SimLab, Replay, Fleet, Plans)
  sessionActive: boolean;
  simClockSec: number;
  simPlaying: boolean;
  simSpeed: 1 | 2 | 5;

  // Control center & detail selections (dynamic across all 62 routes)
  selectedLineFilter: 'ALL' | RouteCode;
  selectedPatternId: string | null;
  selectedTripId: string | null;
  selectedVehicleId: string | null;
  selectedStopId: string | null;
  selectedStopSeq: number | null;
  selectedIncidentId: string | null;
  controlDrawerTab: 'ladder' | 'stringline' | 'events';
  followSelectedBus: boolean;
  mapStyleId: MapStyleId;

  // Secondary/demo domain states (used strictly by NetworkEditor, Plans, SimLab, Replay)
  patterns: RoutePattern[];
  networkVersion: 'NET-2026.12' | 'NET-2026.13-DRAFT';
  servicePlans: ServicePlan[];
  activePlanId: string;
  incidents: IncidentItem[];
  simScenarios: SimulationScenario[];
  optimizationConfig: OptimizationScenarioConfig;
  auditLog: AuditLogEntry[];

  // Navigation & operational context actions
  setActiveSection: (section: WorkspaceSection) => void;
  openLineDetail: (lineCode: RouteCode, patternId?: string | null) => void;
  openTripDetail: (tripId: string) => void;
  openVehicleDetail: (vehicleId: string) => void;
  openIncidentDetail: (incidentId: string | null) => void;
  closeDetailView: () => void;
  setSelectedLineCode: (lineCode: RouteCode | null) => void;
  toggleRailCollapsed: () => void;
  setMobileNavOpen: (open: boolean) => void;

  setOperatingDate: (isoDate: string) => void;
  setServiceCalendarFilter: (serviceId: string) => void;
  setOperatingClockSec: (sec: number) => void;
  tickOperatingClock: (deltaSec: number) => void;
  setClockPlaying: (playing: boolean) => void;
  setClockSpeed: (speed: 1 | 5 | 15) => void;
  setDataSourceMode: (mode: 'scheduled_gtfs' | 'live_avl') => void;

  // Legacy clock aliases
  setSessionActive: (active: boolean) => void;
  setSimPlaying: (playing: boolean) => void;
  tickSimClock: (deltaSec: number) => void;
  setSimClockSec: (sec: number) => void;

  // Control center selections
  setSelectedLineFilter: (line: 'ALL' | RouteCode) => void;
  setSelectedPatternId: (patternId: string | null) => void;
  setSelectedTripId: (tripId: string | null) => void;
  setSelectedVehicleId: (vehicleId: string | null) => void;
  setSelectedStopSelection: (stopId: string | null, stopSeq?: number | null) => void;
  setSelectedStopId: (stopId: string | null) => void;
  setSelectedIncidentId: (incidentId: string | null) => void;
  setControlDrawerTab: (tab: 'ladder' | 'stringline' | 'events') => void;
  setFollowSelectedBus: (follow: boolean) => void;
  setMapStyleId: (style: MapStyleId) => void;

  // Network editor actions (secondary)
  setNetworkVersion: (ver: 'NET-2026.12' | 'NET-2026.13-DRAFT') => void;
  movePatternStop: (patternId: string, stopIndex: number, direction: -1 | 1) => void;

  // Service plans actions (secondary)
  setActivePlanId: (planId: string) => void;
  clonePlanToDraft: (sourcePlanId: string) => void;
  updatePlanTripTime: (planId: string, tripId: string, newStartSec: number) => void;
  assignVehicleToBlock: (planId: string, blockId: string, vehicleId: string | null) => void;
  assignTripToBlock: (planId: string, tripId: string, blockId: string) => void;
  updatePlanHeadwayTarget: (planId: string, lineCode: RouteCode, min: number) => void;
  submitPlanApproval: (planId: string) => { ok: boolean; reason?: string };
  createCandidateDraftFromOpt: (config: OptimizationScenarioConfig) => string;

  // Legacy incidents actions (secondary)
  updateIncidentStatus: (incidentId: string, status: IncidentItem['status']) => void;
  addIncidentNote: (incidentId: string, text: string) => void;

  // SimLab actions (secondary)
  setScenarioRunState: (scenarioId: string, runState: SimulationScenario['runState']) => void;
  stepSimScenarios: () => void;

  // Global reset
  resetAllDemoData: () => void;
}

export const useTransitStore = create<TransitStoreState>((set) => ({
  activeSection: 'overview',
  detailView: null,
  selectedLineCode: null,
  railCollapsed: false,
  mobileNavOpen: false,

  operatingDate: DEFAULT_OPERATING_DATE,
  serviceCalendarFilter: 'AUTO_DATE',
  operatingClockSec: DEFAULT_OPERATING_CLOCK_SEC,
  clockPlaying: false,
  clockSpeed: 5,
  dataSourceMode: 'scheduled_gtfs',

  sessionActive: true,
  simClockSec: DEFAULT_OPERATING_CLOCK_SEC,
  simPlaying: false,
  simSpeed: 1,

  selectedLineFilter: 'ALL',
  selectedPatternId: null,
  selectedTripId: null,
  selectedVehicleId: null,
  selectedStopId: null,
  selectedStopSeq: null,
  selectedIncidentId: null,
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

  setActiveSection: (section) =>
    set({
      activeSection: section,
      detailView: null,
      mobileNavOpen: false,
    }),

  openLineDetail: (lineCode, patternId = null) =>
    set({
      activeSection: 'lines',
      detailView: null,
      selectedLineCode: lineCode,
      selectedPatternId: patternId,
      selectedTripId: null,
      selectedStopId: null,
      selectedStopSeq: null,
      mobileNavOpen: false,
    }),

  openTripDetail: (tripId) =>
    set({
      detailView: { kind: 'trip', id: tripId },
      selectedTripId: tripId,
      mobileNavOpen: false,
    }),

  openVehicleDetail: (vehicleId) =>
    set({
      detailView: { kind: 'vehicle', id: vehicleId },
      selectedVehicleId: vehicleId,
      mobileNavOpen: false,
    }),

  openIncidentDetail: (incidentId) =>
    set({
      activeSection: 'incidents',
      detailView: null,
      selectedIncidentId: incidentId,
      mobileNavOpen: false,
    }),

  closeDetailView: () => set({ detailView: null }),

  setSelectedLineCode: (lineCode) =>
    set({
      selectedLineCode: lineCode,
      selectedPatternId: null,
      selectedTripId: null,
      selectedStopId: null,
      selectedStopSeq: null,
    }),

  toggleRailCollapsed: () => set((s) => ({ railCollapsed: !s.railCollapsed })),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),

  setOperatingDate: (isoDate) =>
    set({
      operatingDate: isoDate,
      selectedTripId: null,
      selectedVehicleId: null,
    }),

  setServiceCalendarFilter: (serviceId) =>
    set({
      serviceCalendarFilter: serviceId,
      selectedTripId: null,
      selectedVehicleId: null,
    }),

  setOperatingClockSec: (sec) => {
    const clamped = Math.max(0, Math.min(27 * 3600, Math.round(sec)));
    set({
      operatingClockSec: clamped,
      simClockSec: clamped,
    });
  },

  tickOperatingClock: (deltaSec) =>
    set((s) => {
      const next = s.operatingClockSec + deltaSec;
      const wrapped = next > 25 * 3600 ? 5 * 3600 : next;
      return {
        operatingClockSec: wrapped,
        simClockSec: wrapped,
      };
    }),

  setClockPlaying: (playing) => set({ clockPlaying: playing, simPlaying: playing }),
  setClockSpeed: (speed) => set({ clockSpeed: speed }),
  setDataSourceMode: (mode) => set({ dataSourceMode: mode }),

  setSessionActive: (active) => set({ sessionActive: active }),
  setSimPlaying: (playing) => set({ simPlaying: playing, clockPlaying: playing }),
  tickSimClock: (deltaSec) =>
    set((s) => {
      const next = s.simClockSec + deltaSec;
      const wrapped = next > 25 * 3600 ? 5 * 3600 : next;
      return { simClockSec: wrapped, operatingClockSec: wrapped };
    }),
  setSimClockSec: (sec) => set({ simClockSec: sec, operatingClockSec: sec }),

  setSelectedLineFilter: (line) =>
    set({
      selectedLineFilter: line,
      selectedPatternId: null,
      selectedTripId: null,
      selectedVehicleId: null,
      selectedStopId: null,
      selectedStopSeq: null,
    }),
  setSelectedPatternId: (patternId) =>
    set({
      selectedPatternId: patternId,
      selectedTripId: null,
      selectedStopId: null,
      selectedStopSeq: null,
    }),
  setSelectedTripId: (tripId) => set({ selectedTripId: tripId }),
  setSelectedVehicleId: (vehicleId) => set({ selectedVehicleId: vehicleId }),
  setSelectedStopSelection: (stopId, stopSeq = null) =>
    set({ selectedStopId: stopId, selectedStopSeq: stopSeq }),
  setSelectedStopId: (stopId) => set({ selectedStopId: stopId, selectedStopSeq: null }),
  setSelectedIncidentId: (incidentId) => set({ selectedIncidentId: incidentId }),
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
        version: 'v2.6-BROUILLON',
        revision: `rev-${149 + s.servicePlans.length}`,
        status: 'draft',
        approvalState: 'not_submitted',
        updatedAt: '2026-06-24 08:30',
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
          updatedAt: '2026-06-24 08:30',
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
          timestamp: '08:30:00',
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
        updatedAt: '2026-06-24 08:30',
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
                  time: '08:30',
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
      operatingDate: DEFAULT_OPERATING_DATE,
      serviceCalendarFilter: 'AUTO_DATE',
      operatingClockSec: DEFAULT_OPERATING_CLOCK_SEC,
      clockPlaying: false,
      dataSourceMode: 'scheduled_gtfs',
      sessionActive: true,
      simClockSec: DEFAULT_OPERATING_CLOCK_SEC,
      simPlaying: false,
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
