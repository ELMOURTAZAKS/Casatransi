import { INITIAL_PATTERNS } from './casablancaNetwork';
import { buildShapeMetrics, interpolateAlongShape } from '../lib/gtfsInterpolation';
import type {
  AuditLogEntry,
  IncidentItem,
  ModelRegistryItem,
  ReplayRunMeta,
  RoutePattern,
  ScheduledTrip,
  ServicePlan,
  SimulationScenario,
  StopPassageEvent,
  Sumo72DArchive,
  TeamMember,
  VehicleAsset,
  VehicleBlock,
  VehicleObservation,
} from '../types/transit';

export const DEMO_SERVICE_DAY = '2026-12-06';
export const DEMO_RUN_ID = 'RUN-DEMO-20261206-AM';
export const DEFAULT_SIM_CLOCK_SEC = 8 * 3600 + 18 * 60; // 08:18:00

export const FLEET_ASSETS: VehicleAsset[] = [
  { id: 'BUS-101', fleetNumber: '101', plateNumber: '14820-A-6', model: 'Scania Citywide K250', capacity: 95, depot: 'Dépôt Sidi Bernoussi', adminStatus: 'available', assignedBlockId: 'BLK-033-1', lineAffinity: 'L033' },
  { id: 'BUS-102', fleetNumber: '102', plateNumber: '14821-A-6', model: 'Scania Citywide K250', capacity: 95, depot: 'Dépôt Sidi Bernoussi', adminStatus: 'available', assignedBlockId: 'BLK-033-2', lineAffinity: 'L033' },
  { id: 'BUS-103', fleetNumber: '103', plateNumber: '14824-A-6', model: 'Scania Citywide K250', capacity: 95, depot: 'Dépôt Sidi Bernoussi', adminStatus: 'available', assignedBlockId: 'BLK-033-3', lineAffinity: 'L033' },
  { id: 'BUS-104', fleetNumber: '104', plateNumber: '15102-A-6', model: 'Irizar ie bus 12m', capacity: 88, depot: 'Dépôt Maârif', adminStatus: 'available', assignedBlockId: 'BLK-082-1', lineAffinity: 'L082' },
  { id: 'BUS-105', fleetNumber: '105', plateNumber: '15108-A-6', model: 'Irizar ie bus 12m', capacity: 88, depot: 'Dépôt Maârif', adminStatus: 'available', assignedBlockId: 'BLK-082-2', lineAffinity: 'L082' },
  { id: 'BUS-106', fleetNumber: '106', plateNumber: '15111-A-6', model: 'Irizar ie bus 12m', capacity: 88, depot: 'Dépôt Maârif', adminStatus: 'available', assignedBlockId: 'BLK-082-3', lineAffinity: 'L082' },
  { id: 'BUS-107', fleetNumber: '107', plateNumber: '16204-A-6', model: 'Mercedes-Benz Citaro G', capacity: 135, depot: 'Dépôt Hay Hassani', adminStatus: 'available', assignedBlockId: 'BLK-139-1', lineAffinity: 'L139' },
  { id: 'BUS-108', fleetNumber: '108', plateNumber: '16209-A-6', model: 'Mercedes-Benz Citaro G', capacity: 135, depot: 'Dépôt Hay Hassani', adminStatus: 'available', assignedBlockId: 'BLK-139-2', lineAffinity: 'L139' },
  { id: 'BUS-109', fleetNumber: '109', plateNumber: '16212-A-6', model: 'Mercedes-Benz Citaro G', capacity: 135, depot: 'Dépôt Hay Hassani', adminStatus: 'available', assignedBlockId: 'BLK-139-3', lineAffinity: 'L139' },
  { id: 'BUS-110', fleetNumber: '110', plateNumber: '16218-A-6', model: 'Mercedes-Benz Citaro G', capacity: 135, depot: 'Dépôt Hay Hassani', adminStatus: 'available', assignedBlockId: 'BLK-139-4', lineAffinity: 'L139' },
  { id: 'BUS-111', fleetNumber: '111', plateNumber: '16225-A-6', model: 'Scania Citywide K250', capacity: 95, depot: 'Dépôt Hay Hassani', adminStatus: 'reserve', assignedBlockId: null, lineAffinity: 'Polyvalent' },
  { id: 'BUS-112', fleetNumber: '112', plateNumber: '14830-A-6', model: 'Scania Citywide K250', capacity: 95, depot: 'Dépôt Sidi Bernoussi', adminStatus: 'maintenance', assignedBlockId: null, lineAffinity: 'L033' },
];

interface VehicleSeedSpec {
  vehicleId: string;
  tripId: string;
  patternId: string;
  tripStartSec: number;
  baseDeviationSec: number;
  speedBaseKmh: number;
  occupancyPct: number;
  etaAvailable: boolean;
  etaUnavailableReason?: string;
}

const VEHICLE_SPECS: VehicleSeedSpec[] = [
  { vehicleId: 'BUS-101', tripId: 'TRP-033-0800', patternId: 'L033_dir0_p1', tripStartSec: 8 * 3600, baseDeviationSec: 75, speedBaseKmh: 24, occupancyPct: 68, etaAvailable: true },
  { vehicleId: 'BUS-102', tripId: 'TRP-033-0810', patternId: 'L033_dir0_p1', tripStartSec: 8 * 3600 + 600, baseDeviationSec: 210, speedBaseKmh: 19, occupancyPct: 79, etaAvailable: true },
  { vehicleId: 'BUS-103', tripId: 'TRP-033-0755', patternId: 'L033_dir1_p2', tripStartSec: 7 * 3600 + 55 * 60, baseDeviationSec: -35, speedBaseKmh: 27, occupancyPct: 54, etaAvailable: true },
  { vehicleId: 'BUS-104', tripId: 'TRP-082-0802', patternId: 'L082_dir0_p1', tripStartSec: 8 * 3600 + 120, baseDeviationSec: 40, speedBaseKmh: 23, occupancyPct: 62, etaAvailable: true },
  { vehicleId: 'BUS-105', tripId: 'TRP-082-0814', patternId: 'L082_dir0_p1', tripStartSec: 8 * 3600 + 840, baseDeviationSec: 195, speedBaseKmh: 21, occupancyPct: 58, etaAvailable: false, etaUnavailableReason: 'Dépassement fraîcheur capteur (>90s) sur Bd d’Anfa — suivi maintenu' },
  { vehicleId: 'BUS-106', tripId: 'TRP-082-0758', patternId: 'L082_dir1_p2', tripStartSec: 7 * 3600 + 58 * 60, baseDeviationSec: 15, speedBaseKmh: 26, occupancyPct: 49, etaAvailable: true },
  { vehicleId: 'BUS-107', tripId: 'TRP-139-0756', patternId: 'L139_dir1_p7', tripStartSec: 7 * 3600 + 51 * 60, baseDeviationSec: 465, speedBaseKmh: 14, occupancyPct: 94, etaAvailable: true },
  { vehicleId: 'BUS-108', tripId: 'TRP-139-0804', patternId: 'L139_dir1_p7', tripStartSec: 7 * 3600 + 59 * 60, baseDeviationSec: 95, speedBaseKmh: 22, occupancyPct: 86, etaAvailable: true },
  { vehicleId: 'BUS-109', tripId: 'TRP-139-0812', patternId: 'L139_dir1_p7', tripStartSec: 8 * 3600 + 720, baseDeviationSec: -55, speedBaseKmh: 25, occupancyPct: 64, etaAvailable: true },
  { vehicleId: 'BUS-110', tripId: 'TRP-139-0754', patternId: 'L139_dir0_p8', tripStartSec: 7 * 3600 + 54 * 60, baseDeviationSec: 140, speedBaseKmh: 20, occupancyPct: 71, etaAvailable: true },
];

/**
 * Computes deterministic vehicle observations at any simulation clock second using
 * geodesic arc-length interpolation along Casablanca GTFS road shapes.
 */
export function generateObservationAtClock(clockSec: number, patterns: RoutePattern[] = INITIAL_PATTERNS): VehicleObservation[] {
  return VEHICLE_SPECS.map((spec, idx) => {
    const pattern = patterns.find((p) => p.id === spec.patternId) ?? patterns[0];
    const totalDuration = pattern.stops[pattern.stops.length - 1].scheduledOffsetSec;
    const elapsed = clockSec - spec.tripStartSec - spec.baseDeviationSec * 0.4;
    const progressRatio = Math.max(0.03, Math.min(0.97, elapsed / totalDuration));
    const shapeMetrics = buildShapeMetrics(pattern.geometry);
    const { lat, lng, bearing } = interpolateAlongShape(shapeMetrics, progressRatio);

    const nextStopEntry =
      pattern.stops.find((s) => s.scheduledOffsetSec / totalDuration > progressRatio) ??
      pattern.stops[pattern.stops.length - 1];

    const remainingToNext = Math.max(
      25,
      Math.round((nextStopEntry.scheduledOffsetSec / totalDuration - progressRatio) * totalDuration + spec.baseDeviationSec * 0.15)
    );
    const remainingToTerminal = Math.max(
      remainingToNext,
      Math.round((1 - progressRatio) * totalDuration + spec.baseDeviationSec * 0.25)
    );

    // Deterministic freshness lag per bus (between 2s and 14s, except BUS-105 at 22s)
    const obsLag = spec.vehicleId === 'BUS-105' ? 22 : ((idx * 3 + Math.floor(clockSec)) % 12) + 2;

    return {
      id: `OBS-${spec.vehicleId}-${Math.floor(clockSec)}`,
      vehicleId: spec.vehicleId,
      tripId: spec.tripId,
      lineCode: pattern.lineCode,
      patternId: pattern.id,
      timestampSec: clockSec - obsLag,
      lat,
      lng,
      speedKmh: spec.speedBaseKmh + ((Math.floor(clockSec / 15) + idx) % 5) - 2,
      bearing,
      occupancyPct: spec.occupancyPct,
      currentStopSeq: Math.max(1, nextStopEntry.sequence - 1),
      nextStopId: nextStopEntry.stopId,
      scheduleDeviationSec: spec.baseDeviationSec,
      progressRatio,
      eta: spec.etaAvailable
        ? {
            available: true,
            source: 'XGBoost consultatif',
            modelVersion: 'xgb-casa-v1.4',
            nextStopEtaSec: remainingToNext,
            terminalEtaSec: remainingToTerminal,
            confidenceLabel: 'Estimation consultative (±45 s)',
          }
        : {
            available: false,
            source: 'Indisponible',
            unavailableReason: spec.etaUnavailableReason,
          },
    };
  });
}

export function buildDemoStopPassageEvents(): StopPassageEvent[] {
  const events: StopPassageEvent[] = [];
  for (const spec of VEHICLE_SPECS) {
    const pattern = INITIAL_PATTERNS.find((p) => p.id === spec.patternId);
    if (!pattern) continue;
    for (const st of pattern.stops) {
      const scheduledSec = spec.tripStartSec + st.scheduledOffsetSec;
      // Progressive drift along route
      const dev = Math.round(spec.baseDeviationSec * (0.4 + 0.6 * (st.sequence / pattern.stops.length)));
      const observedSec = scheduledSec + dev;
      if (observedSec <= DEFAULT_SIM_CLOCK_SEC + 180) {
        events.push({
          id: `EVT-${spec.tripId}-${st.stopId}`,
          tripId: spec.tripId,
          vehicleId: spec.vehicleId,
          lineCode: pattern.lineCode,
          patternId: pattern.id,
          stopId: st.stopId,
          sequence: st.sequence,
          scheduledSec,
          observedSec,
          deviationSec: dev,
          dwellSec: pattern.lineCode === 'L139' ? 28 : 18,
          boardings: pattern.lineCode === 'L139' ? 24 : 13,
        });
      }
    }
  }
  return events.sort((a, b) => a.observedSec - b.observedSec);
}

export const INITIAL_INCIDENTS: IncidentItem[] = [
  {
    id: 'INC-2026-041',
    titleFr: 'Regroupement critique & surcharge L139_dir1_p7 (Maârif)',
    titleAr: 'تكدس حرج واكتظاظ في الخط 139 (المعاريف)',
    severity: 'critical',
    type: 'headway_drift',
    status: 'open',
    evidenceKind: 'observed',
    lineCode: 'L139',
    patternId: 'L139_dir1_p7',
    vehicleId: 'BUS-107',
    tripId: 'TRP-139-0756',
    stopId: 'STP-MR03',
    detectedAtSec: 8 * 3600 + 14 * 60,
    metricSummary: 'Retard +7m45s · Occupation 94 % · Intervalle mesuré 3m20s avec BUS-108 (cible 8m00s)',
    thresholdRule: 'Seuil observé : retard > 7 min et intervalle commun < 45 % de la cible',
    publicMessageFr: 'Ligne L139 vers Casa-Voyageurs : temps d’attente perturbés suite à une forte affluence secteur Maârif.',
    publicMessageAr: 'الخط 139 نحو محطة المسافرين: اضطراب في أوقات الانتظار بسبب الاكتظاظ في حي المعاريف.',
    publicPublished: true,
    notes: [
      { id: 'n1', author: 'K. Benali', role: 'Régulateur', time: '08:15', text: 'Congestion observée sur Bd Zerktouni / Twin Center. Retenue non activée (mode fixe).' },
    ],
  },
  {
    id: 'INC-2026-042',
    titleFr: 'Prévision ETA indisponible sur BUS-105 (L082)',
    titleAr: 'توقعات الوصول غير متوفرة للحافلة 105 (الخط 082)',
    severity: 'warning',
    type: 'prediction_unavailable',
    status: 'acknowledged',
    evidenceKind: 'observed',
    lineCode: 'L082',
    patternId: 'L082_dir0_p1',
    vehicleId: 'BUS-105',
    tripId: 'TRP-082-0814',
    stopId: 'STP-BA03',
    detectedAtSec: 8 * 3600 + 16 * 60,
    metricSummary: 'Modèle XGBoost consultatif suspendu (âge dernière obs. 22 s / seuil fraîcheur dégradé)',
    thresholdRule: 'Le suivi AVL de la position reste actif ; les ETA sont affichés comme Indisponibles',
    publicMessageFr: 'Ligne L082 : horaires estimés momentanément indisponibles pour une course vers Place Mohammed V.',
    publicMessageAr: 'الخط 082: التوقيت التقديري غير متوفر مؤقتاً لإحدى الرحلات نحو ساحة محمد الخامس.',
    publicPublished: false,
    notes: [],
  },
  {
    id: 'INC-2026-043',
    titleFr: 'Risque de trou de desserte prévu à Casa-Port (L033)',
    titleAr: 'خطر فجوة زمنية متوقعة في محطة الميناء (الخط 033)',
    severity: 'warning',
    type: 'corridor_congestion',
    status: 'open',
    evidenceKind: 'forecast_risk',
    lineCode: 'L033',
    patternId: 'L033_dir0_p1',
    vehicleId: 'BUS-102',
    tripId: 'TRP-033-0810',
    stopId: 'STP-CV04',
    detectedAtSec: 8 * 3600 + 17 * 60,
    metricSummary: 'Risque estimé : écart +3m30s susceptible d’élargir l’intervalle à 13m30s (cible 10m)',
    thresholdRule: 'Indicateur prédictif consultatif — à confirmer par passage effectif à Gare Casa-Voyageurs',
    publicMessageFr: 'Ligne L033 : ralentissements possibles secteur Roches Noires.',
    publicMessageAr: 'الخط 033: تباطؤ محتمل في حركة السير بقطاع الصخور السوداء.',
    publicPublished: false,
    notes: [],
  },
];

function buildTripsForPlan(): ScheduledTrip[] {
  const trips: ScheduledTrip[] = [];
  const specs: Array<{ id: string; patternId: string; blockId: string | null; startSec: number }> = [
    { id: 'TRP-033-0740', patternId: 'L033_dir0_p1', blockId: 'BLK-033-1', startSec: 7 * 3600 + 40 * 60 },
    { id: 'TRP-033-0800', patternId: 'L033_dir0_p1', blockId: 'BLK-033-2', startSec: 8 * 3600 },
    { id: 'TRP-033-0810', patternId: 'L033_dir0_p1', blockId: 'BLK-033-3', startSec: 8 * 3600 + 600 },
    { id: 'TRP-033-0820', patternId: 'L033_dir1_p2', blockId: 'BLK-033-1', startSec: 8 * 3600 + 1200 },
    { id: 'TRP-033-0840', patternId: 'L033_dir1_p2', blockId: 'BLK-033-2', startSec: 8 * 3600 + 2400 },
    { id: 'TRP-082-0750', patternId: 'L082_dir0_p1', blockId: 'BLK-082-1', startSec: 7 * 3600 + 50 * 60 },
    { id: 'TRP-082-0802', patternId: 'L082_dir0_p1', blockId: 'BLK-082-2', startSec: 8 * 3600 + 120 },
    { id: 'TRP-082-0814', patternId: 'L082_dir0_p1', blockId: 'BLK-082-3', startSec: 8 * 3600 + 840 },
    { id: 'TRP-082-0820', patternId: 'L082_dir1_p2', blockId: 'BLK-082-1', startSec: 8 * 3600 + 1200 },
    { id: 'TRP-139-0748', patternId: 'L139_dir1_p7', blockId: 'BLK-139-1', startSec: 7 * 3600 + 48 * 60 },
    { id: 'TRP-139-0756', patternId: 'L139_dir1_p7', blockId: 'BLK-139-2', startSec: 7 * 3600 + 56 * 60 },
    { id: 'TRP-139-0804', patternId: 'L139_dir1_p7', blockId: 'BLK-139-3', startSec: 8 * 3600 + 240 },
    { id: 'TRP-139-0812', patternId: 'L139_dir1_p7', blockId: 'BLK-139-4', startSec: 8 * 3600 + 720 },
    { id: 'TRP-139-0828', patternId: 'L139_dir0_p8', blockId: 'BLK-139-1', startSec: 8 * 3600 + 1680 },
    { id: 'TRP-139-0836', patternId: 'L139_dir0_p8', blockId: 'BLK-139-2', startSec: 8 * 3600 + 2160 },
    { id: 'TRP-139-0844', patternId: 'L139_dir1_p7', blockId: null, startSec: 8 * 3600 + 2640 },
    { id: 'TRP-033-0852', patternId: 'L033_dir0_p1', blockId: null, startSec: 8 * 3600 + 3120 },
  ];

  for (const s of specs) {
    const pattern = INITIAL_PATTERNS.find((p) => p.id === s.patternId);
    if (!pattern) continue;
    const totalDur = pattern.stops[pattern.stops.length - 1].scheduledOffsetSec;
    trips.push({
      id: s.id,
      lineCode: pattern.lineCode,
      patternId: pattern.id,
      blockId: s.blockId,
      startSec: s.startSec,
      endSec: s.startSec + totalDur,
      stopTimes: pattern.stops.map((st) => ({
        stopId: st.stopId,
        sequence: st.sequence,
        scheduledArrivalSec: s.startSec + st.scheduledOffsetSec,
        scheduledDepartureSec: s.startSec + st.scheduledOffsetSec + 20,
      })),
    });
  }
  return trips;
}

function buildBlocksForPlan(): VehicleBlock[] {
  return [
    {
      id: 'BLK-033-1',
      lineCode: 'L033',
      assignedVehicleId: 'BUS-101',
      segments: [
        { id: 'seg-1', kind: 'deadhead', label: 'HLP Dépôt', startSec: 7 * 3600 + 28 * 60, endSec: 7 * 3600 + 40 * 60 },
        { id: 'seg-2', kind: 'trip', tripId: 'TRP-033-0740', patternId: 'L033_dir0_p1', label: 'L033 Aller 07:40', startSec: 7 * 3600 + 40 * 60, endSec: 8 * 3600 + 12 * 60 },
        { id: 'seg-3', kind: 'recovery', label: 'Battement', startSec: 8 * 3600 + 12 * 60, endSec: 8 * 3600 + 20 * 60 },
        { id: 'seg-4', kind: 'trip', tripId: 'TRP-033-0820', patternId: 'L033_dir1_p2', label: 'L033 Retour 08:20', startSec: 8 * 3600 + 20 * 60, endSec: 8 * 3600 + 52 * 60 },
      ],
    },
    {
      id: 'BLK-033-2',
      lineCode: 'L033',
      assignedVehicleId: 'BUS-102',
      segments: [
        { id: 'seg-5', kind: 'trip', tripId: 'TRP-033-0800', patternId: 'L033_dir0_p1', label: 'L033 Aller 08:00', startSec: 8 * 3600, endSec: 8 * 3600 + 32 * 60 },
        { id: 'seg-6', kind: 'recovery', label: 'Battement', startSec: 8 * 3600 + 32 * 60, endSec: 8 * 3600 + 40 * 60 },
        { id: 'seg-7', kind: 'trip', tripId: 'TRP-033-0840', patternId: 'L033_dir1_p2', label: 'L033 Retour 08:40', startSec: 8 * 3600 + 40 * 60, endSec: 9 * 3600 + 12 * 60 },
      ],
    },
    {
      id: 'BLK-082-1',
      lineCode: 'L082',
      assignedVehicleId: 'BUS-104',
      segments: [
        { id: 'seg-8', kind: 'trip', tripId: 'TRP-082-0750', patternId: 'L082_dir0_p1', label: 'L082 Aller 07:50', startSec: 7 * 3600 + 50 * 60, endSec: 8 * 3600 + 11 * 60 },
        { id: 'seg-9', kind: 'recovery', label: 'Battement', startSec: 8 * 3600 + 11 * 60, endSec: 8 * 3600 + 20 * 60 },
        { id: 'seg-10', kind: 'trip', tripId: 'TRP-082-0820', patternId: 'L082_dir1_p2', label: 'L082 Retour 08:20', startSec: 8 * 3600 + 20 * 60, endSec: 8 * 3600 + 41 * 60 },
      ],
    },
    {
      id: 'BLK-139-1',
      lineCode: 'L139',
      assignedVehicleId: 'BUS-107',
      segments: [
        { id: 'seg-11', kind: 'deadhead', label: 'HLP Hay Hassani', startSec: 7 * 3600 + 38 * 60, endSec: 7 * 3600 + 48 * 60 },
        { id: 'seg-12', kind: 'trip', tripId: 'TRP-139-0748', patternId: 'L139_dir1_p7', label: 'L139 p7 07:48', startSec: 7 * 3600 + 48 * 60, endSec: 8 * 3600 + 20 * 60 },
        { id: 'seg-13', kind: 'recovery', label: 'Battement', startSec: 8 * 3600 + 20 * 60, endSec: 8 * 3600 + 28 * 60 },
        { id: 'seg-14', kind: 'trip', tripId: 'TRP-139-0828', patternId: 'L139_dir0_p8', label: 'L139 p8 08:28', startSec: 8 * 3600 + 28 * 60, endSec: 9 * 3600 },
      ],
    },
    {
      id: 'BLK-139-2',
      lineCode: 'L139',
      assignedVehicleId: 'BUS-108',
      segments: [
        { id: 'seg-15', kind: 'trip', tripId: 'TRP-139-0756', patternId: 'L139_dir1_p7', label: 'L139 p7 07:56', startSec: 7 * 3600 + 56 * 60, endSec: 8 * 3600 + 28 * 60 },
        { id: 'seg-16', kind: 'recovery', label: 'Battement', startSec: 8 * 3600 + 28 * 60, endSec: 8 * 3600 + 36 * 60 },
        { id: 'seg-17', kind: 'trip', tripId: 'TRP-139-0836', patternId: 'L139_dir0_p8', label: 'L139 p8 08:36', startSec: 8 * 3600 + 36 * 60, endSec: 9 * 3600 + 8 * 60 },
      ],
    },
  ];
}

export const INITIAL_SERVICE_PLANS: ServicePlan[] = [
  {
    id: 'PLAN-2026-PROD',
    name: 'Plan Semaine Hiver · Pointe Matinale',
    version: 'v2.4-PROD',
    revision: 'rev-142',
    networkVersion: 'NET-2026.12',
    calendarLabel: 'Lundi–Vendredi (Scolaire)',
    status: 'published',
    approvalState: 'approved',
    updatedAt: '2026-12-01 16:40',
    author: 'N. El Idrissi',
    headwayTargetsMin: { L033: 10, L082: 12, L139: 8 },
    trips: buildTripsForPlan(),
    blocks: buildBlocksForPlan(),
    unassignedTripIds: [],
  },
  {
    id: 'PLAN-2026-DRAFT',
    name: 'Renfort corridor L139 · Brouillon',
    version: 'v2.5-BROUILLON',
    revision: 'rev-148',
    networkVersion: 'NET-2026.12',
    calendarLabel: 'Lundi–Vendredi (Scolaire)',
    status: 'draft',
    approvalState: 'pending_review',
    updatedAt: '2026-12-06 07:50',
    author: 'S. Chane',
    headwayTargetsMin: { L033: 10, L082: 12, L139: 7 },
    trips: buildTripsForPlan(),
    blocks: buildBlocksForPlan(),
    unassignedTripIds: ['TRP-139-0844', 'TRP-033-0852'],
  },
  {
    id: 'PLAN-2026-ARCH',
    name: 'Plan Automne · Référence historique',
    version: 'v2.3-ARCH',
    revision: 'rev-119',
    networkVersion: 'NET-2026.10',
    calendarLabel: 'Lundi–Vendredi',
    status: 'archived',
    approvalState: 'approved',
    updatedAt: '2026-10-18 11:15',
    author: 'N. El Idrissi',
    headwayTargetsMin: { L033: 12, L082: 12, L139: 9 },
    trips: buildTripsForPlan().slice(0, 8),
    blocks: buildBlocksForPlan().slice(0, 3),
    unassignedTripIds: [],
  },
];

export const ARCHIVED_SUMO_72D: Sumo72DArchive = {
  studyId: 'ARCHIVE-SUMO-72D',
  seeds: [52011, 52012, 52013],
  horizonSec: 10800,
  totalGeneratedPassengers: 29334,
  baselineFleetVehicles: 52,
  baselineTripsPerRun: 55,
  expandedFleetVehicles: 54,
  expandedTripsPerRun: 57,
  completedBaseline: 27599,
  completedExpanded: 28442,
  completedDelta: 843,
  unfinishedBaseline: 1735,
  unfinishedExpanded: 892,
  completionRateBaselinePct: 94.08,
  completionRateExpandedPct: 96.96,
  meanAccruedWaitReductionSec: 250.19,
  meanAccruedWaitReductionMin: 4.17,
  meanTotalTimeReductionSec: 225.63,
  meanTotalTimeReductionMin: 3.76,
  targetPatternId: 'L139_dir1_p7',
  targetPatternPassengers: 5648,
  targetPatternUnfinishedBaseline: 972,
  targetPatternUnfinishedExpanded: 129,
  perSeedBreakdown: [
    { seed: 52011, completedBase: 9188, completedExp: 9474, waitReductionSec: 254.8, totalTimeReductionSec: 229.4 },
    { seed: 52012, completedBase: 9204, completedExp: 9486, waitReductionSec: 247.1, totalTimeReductionSec: 223.9 },
    { seed: 52013, completedBase: 9207, completedExp: 9482, waitReductionSec: 248.67, totalTimeReductionSec: 223.59 },
  ],
};

export const INITIAL_SIM_SCENARIOS: SimulationScenario[] = [
  {
    id: 'SIM-72D-ARCHIVE',
    name: 'Archive 72D · Extension flotte L139_dir1_p7 (52→54 bus)',
    kind: 'archive_72d',
    policyArm: 'fixed',
    networkVersion: 'NET-72D-REF',
    fleetCount: 54,
    demandMultiplier: 1.0,
    seed: 52011,
    horizonSec: 10800,
    disruptionLabel: 'Demande pointe réelle modélisée (3 graines : 52011/52012/52013)',
    runState: 'completed',
    progressPct: 100,
    notes: 'Résultats archivés issus de la validation SUMO/TraCI 72D. Comparaison à ressources inégales (+2 véhicules).',
  },
  {
    id: 'SIM-DEMO-FIXED',
    name: 'Démo locale · Politique fixe (baseline)',
    kind: 'demo_local',
    policyArm: 'fixed',
    networkVersion: 'NET-2026.12',
    fleetCount: 10,
    demandMultiplier: 1.0,
    seed: 52011,
    horizonSec: 3600,
    disruptionLabel: 'Congestion Maârif +15 %',
    runState: 'idle',
    progressPct: 0,
    notes: 'Prévisualisation locale sans moteur SUMO connecté.',
  },
  {
    id: 'SIM-DEMO-NO-ETA',
    name: 'Démo locale · Bras expérimental no_eta',
    kind: 'demo_local',
    policyArm: 'no_eta',
    networkVersion: 'NET-2026.12',
    fleetCount: 10,
    demandMultiplier: 1.0,
    seed: 52012,
    horizonSec: 3600,
    disruptionLabel: 'Sans régulation prédictive (holding désactivé)',
    runState: 'paused',
    progressPct: 45,
    notes: 'Bras expérimental de comparaison ; aucune amélioration constante prouvée.',
  },
  {
    id: 'SIM-DEMO-PRED',
    name: 'Démo locale · Bras expérimental predictive',
    kind: 'demo_local',
    policyArm: 'predictive',
    networkVersion: 'NET-2026.12',
    fleetCount: 10,
    demandMultiplier: 1.1,
    seed: 52013,
    horizonSec: 3600,
    disruptionLabel: 'Charge pointe +10 % (XGBoost consultatif)',
    runState: 'idle',
    progressPct: 0,
    notes: 'Les modèles XGBoost restent consultatifs ; retenue intermédiaire désactivée.',
  },
];

export const REPLAY_RUNS: ReplayRunMeta[] = [
  {
    id: 'RUN-20261205-PM',
    label: 'Archive exploitation 2026-12-05 (Pointe soir)',
    serviceDate: '2026-12-05',
    sourceLabel: 'Archive télémétrie simulée (MongoDB)',
    startSec: 8 * 3600,
    endSec: 8 * 3600 + 30 * 60,
    eventMarkers: [
      { timestampSec: 8 * 3600 + 6 * 60, label: 'Dérive L139 Maârif (+5m)', severity: 'warning', vehicleId: 'BUS-107' },
      { timestampSec: 8 * 3600 + 14 * 60, label: 'Regroupement critique L139_dir1_p7', severity: 'critical', vehicleId: 'BUS-107' },
      { timestampSec: 8 * 3600 + 16 * 60, label: 'Perte fraîcheur ETA BUS-105', severity: 'warning', vehicleId: 'BUS-105' },
      { timestampSec: 8 * 3600 + 22 * 60, label: 'Reprise capteur BUS-105', severity: 'info', vehicleId: 'BUS-105' },
    ],
  },
  {
    id: 'ARCHIVE-SUMO-72D-52011',
    label: 'Archive SUMO 72D · Graine 52011 (extrait 30 min)',
    serviceDate: 'Archive 72D',
    sourceLabel: 'Trace SUMO/TraCI archivée',
    startSec: 8 * 3600,
    endSec: 8 * 3600 + 30 * 60,
    eventMarkers: [
      { timestampSec: 8 * 3600 + 9 * 60, label: 'Pic montée Hay Hassani (L139_dir1_p7)', severity: 'warning', vehicleId: 'BUS-108' },
      { timestampSec: 8 * 3600 + 19 * 60, label: 'Saturation partielle Twin Center', severity: 'critical', vehicleId: 'BUS-107' },
    ],
  },
];

/**
 * Generates sparse timestamped observations for Replay so we can demonstrate true gaps
 * and never fabricate missing positions.
 */
export function buildReplayObservations(): VehicleObservation[] {
  const obs: VehicleObservation[] = [];
  const start = 8 * 3600;
  const end = 8 * 3600 + 30 * 60;
  for (let t = start; t <= end; t += 60) {
    const snap = generateObservationAtClock(t);
    for (const item of snap) {
      // Simulate realistic observation gap for BUS-105 between 08:12 and 08:19
      if (item.vehicleId === 'BUS-105' && t >= 8 * 3600 + 12 * 60 && t <= 8 * 3600 + 19 * 60) {
        continue;
      }
      // BUS-109 starts service only at 08:08
      if (item.vehicleId === 'BUS-109' && t < 8 * 3600 + 8 * 60) {
        continue;
      }
      obs.push(item);
    }
  }
  return obs;
}

export const TEAM_MEMBERS: TeamMember[] = [
  { id: 'USR-01', name: 'Sami Chane', email: 's.chane@casatransit.acad', role: 'admin', department: 'Direction systèmes & recherche', status: 'active', lastActive: 'Aujourd’hui 08:15' },
  { id: 'USR-02', name: 'Nadia El Idrissi', email: 'n.elidrissi@casatransit.acad', role: 'planner', department: 'Bureau des horaires & graphicage', status: 'active', lastActive: 'Aujourd’hui 07:50' },
  { id: 'USR-03', name: 'Karim Benali', email: 'k.benali@casatransit.acad', role: 'dispatcher', department: 'Poste de régulation centrale', status: 'active', lastActive: 'Aujourd’hui 08:17' },
  { id: 'USR-04', name: 'Yasmine Tazi', email: 'y.tazi@casatransit.acad', role: 'ops_manager', department: 'Exploitation réseau', status: 'active', lastActive: 'Hier 18:20' },
  { id: 'USR-05', name: 'Omar Berrada', email: 'o.berrada@casatransit.acad', role: 'planner', department: 'Études offre & GTFS', status: 'invited', lastActive: 'Invitation envoyée' },
];

export const MODEL_REGISTRY: ModelRegistryItem[] = [
  {
    id: 'MDL-XGB-NEXT',
    name: 'XGBoost Prochain Arrêt',
    version: 'xgb-casa-v1.4',
    scope: 'Prévision temps de parcours inter-arrêts (consultatif)',
    status: 'advisory_active',
    maeSec: 38.4,
    coveragePct: 91.2,
    maxStalenessSec: 90,
    notes: 'Retourne Indisponible au-delà du seuil de fraîcheur sans interrompre le suivi AVL.',
  },
  {
    id: 'MDL-XGB-TERM',
    name: 'XGBoost Terminus',
    version: 'xgb-term-v1.2',
    scope: 'Prévision d’arrivée au terminus de course (consultatif)',
    status: 'advisory_active',
    maeSec: 74.0,
    coveragePct: 88.5,
    maxStalenessSec: 90,
    notes: 'Ne génère pas de prédictions multi-arrêts intermédiaires complètes.',
  },
];

export const INITIAL_AUDIT_LOG: AuditLogEntry[] = [
  { id: 'AUD-1', timestamp: '08:16:12', actor: 'K. Benali', role: 'dispatcher', action: 'Acquittement alerte INC-2026-042', target: 'BUS-105', outcome: 'local_only' },
  { id: 'AUD-2', timestamp: '07:50:04', actor: 'N. El Idrissi', role: 'planner', action: 'Sauvegarde brouillon v2.5-BROUILLON rev-148', target: 'PLAN-2026-DRAFT', outcome: 'local_only' },
  { id: 'AUD-3', timestamp: '07:32:19', actor: 'K. Benali', role: 'dispatcher', action: 'Tentative publication plan v2.4-PROD', target: 'PLAN-2026-PROD', outcome: 'denied_demo' },
];
