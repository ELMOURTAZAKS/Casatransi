export interface GtfsProvenanceDto {
  datasetId: string;
  title: string;
  sourceRepository: string;
  downloadUrl: string;
  mobilityDatabaseFeedId: string;
  mobilityDatabaseUrl: string;
  publisherName: string;
  agencyName: string;
  agencyTimezone: string;
  repositoryLicense: string;
  usageNotes: string;
  feedVersion: string;
  validFrom: string;
  validUntil: string;
  canonicalMobilityDataValidatorExecuted: boolean;
  canonicalValidatorNote: string;
}

export interface GtfsValidationReportDto {
  validatorName: string;
  canonicalMobilityDataValidatorExecuted: false;
  validatedAtIso: string;
  requiredFilesPresent: boolean;
  counts: {
    agencies: number;
    routes: number;
    stops: number;
    calendars: number;
    calendarDates: number;
    shapes: number;
    tripsTotal: number;
    tripsValidMonotonic: number;
    tripsNonMonotonic: number;
    tripsIncompleteStops: number;
    stopTimesTotal: number;
    overnightStopTimes: number;
    frequencies: number;
  };
  issues: {
    code: string;
    severity: 'error' | 'warning' | 'info';
    message: string;
    count: number;
    samples: string[];
  }[];
}

export interface CalendarInfoDto {
  serviceId: string;
  labelFr: string;
  daysMask: {
    monday: boolean;
    tuesday: boolean;
    wednesday: boolean;
    thursday: boolean;
    friday: boolean;
    saturday: boolean;
    sunday: boolean;
  };
  startDate: string;
  endDate: string;
}

export interface NetworkMetaDto {
  provenance: GtfsProvenanceDto | null;
  validation: GtfsValidationReportDto | null;
  calendars: CalendarInfoDto[];
}

export interface BusLineSummaryDto {
  routeId: string;
  shortName: string;
  longName: string;
  routeType: number;
  modeLabel: string;
  colorHex: string;
  textColorHex: string;
  agencyName: string;
  patternCount: number;
  directionCount: number;
  validTripCount: number;
  validTripCountOnDate: number;
  totalTripCount: number;
  flaggedTripCount: number;
  primaryDistanceMeters: number;
  primaryDurationSec: number;
  activeOnSelectedService: boolean;
  serviceIds: string[];
  directions: {
    directionId: number;
    headsign: string;
    patternId: string;
    stopCount: number;
    distanceMeters: number;
    medianDurationSec: number;
    validTripCount: number;
    validTripCountOnDate: number;
  }[];
}

export interface LinesCatalogResponseDto {
  totalCatalogCount: number;
  activeServiceIdsFilter: string[] | null;
  lines: BusLineSummaryDto[];
}

export interface PatternStopDetailDto {
  sequence: number;
  stopId: string;
  stopCode: string | null;
  stopName: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  segmentDistanceMeters: number;
  scheduledOffsetSec: number;
  scheduledSegmentSec: number;
  scheduledToTerminalSec: number;
  observedSegmentAvgSec: null;
  observedToTerminalAvgSec: null;
  observedAvailabilityNote: string;
}

export interface RoutePatternDetailDto {
  patternId: string;
  routeId: string;
  directionId: number;
  headsign: string;
  shapeId: string | null;
  stopCount: number;
  validTripCount: number;
  validTripCountOnDate: number;
  totalDistanceMeters: number;
  medianDurationSec: number;
  scheduledCommercialSpeedKmh: number | null;
  firstDepartureSec: number | null;
  lastDepartureSec: number | null;
  geometry: [number, number][];
  stops: PatternStopDetailDto[];
}

export interface BusLineDetailDto {
  line: BusLineSummaryDto;
  patterns: RoutePatternDetailDto[];
  calendars: CalendarInfoDto[];
  activeServiceIdsFilter: string[] | null;
  dataHonesty: {
    scheduleSource: 'GTFS_STATIC_CASABUS';
    observedHistoricalAvailable: false;
    observedHistoricalNote: string;
  };
}

export interface ScheduledTripDto {
  tripId: string;
  routeId: string;
  serviceId: string;
  directionId: number;
  patternId: string;
  headsign: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  runningDurationSec: number;
  dwellTotalSec: number;
  stopTimes: {
    sequence: number;
    stopId: string;
    stopName: string;
    arrivalSec: number;
    departureSec: number;
    dwellSec: number;
    arrivalTimeStr: string;
    departureTimeStr: string;
  }[];
}

export interface LineScheduleResponseDto {
  routeId: string;
  patternId: string | null;
  serviceIdsFilter: string[] | null;
  trips: ScheduledTripDto[];
}

export interface LineStringlineAnalyticsDto {
  routeId: string;
  patternId: string;
  headsign: string;
  serviceIdsFilter: string[] | null;
  emptyReason: string | null;
  stops: { sequence: number; stopId: string; stopName: string; distanceMeters: number }[];
  trips: {
    tripId: string;
    serviceId: string;
    startSec: number;
    endSec: number;
    durationSec: number;
    points: {
      sequence: number;
      stopId: string;
      stopName: string;
      arrivalSec: number;
      departureSec: number;
    }[];
  }[];
  sourceKind: 'scheduled_gtfs_only';
  note: string;
}

export interface LineFrequencyProfileDto {
  routeId: string;
  patternId: string;
  serviceIdsFilter: string[];
  calendarScopeLabel: string;
  totalDepartures: number;
  firstDepartureSec: number | null;
  lastDepartureSec: number | null;
  peakHeadwayMin: number | null;
  overallAvgHeadwayMin: number | null;
  emptyReason: string | null;
  hourlyBuckets: {
    hour: number;
    hourLabel: string;
    departureCount: number;
    consecutiveHeadwayMin: number | null;
    hourlyRateHeadwayMin: number | null;
    avgHeadwayMin: number | null;
  }[];
}

export interface LineTravelProfileAnalyticsDto {
  routeId: string;
  patternId: string;
  totalDistanceMeters: number;
  medianDurationSec: number;
  scheduledCommercialSpeedKmh: number | null;
  scheduledSampleCount: number;
  observedSampleCount: 0;
  stops: {
    sequence: number;
    stopId: string;
    stopName: string;
    distanceKm: number;
    cumulativeScheduledMin: number;
    segmentScheduledMin: number;
    segmentSpeedKmh: number | null;
    toTerminalScheduledMin: number;
  }[];
  frequencyProfile: LineFrequencyProfileDto | null;
  observedHistoricalAvailable: false;
}

export interface ScheduledAnimatedVehicleDto {
  vehicleKey: string;
  tripId: string;
  routeId: string;
  shortName: string;
  colorHex: string;
  patternId: string;
  directionId: number;
  headsign: string;
  serviceId: string;
  clockSec: number;
  tripStartSec: number;
  tripEndSec: number;
  progressRatio: number;
  lat: number;
  lng: number;
  bearing: number;
  currentStopSeq: number;
  currentStopName: string;
  nextStopSeq: number;
  nextStopName: string;
  nextStopArrivalSec: number;
  terminalArrivalSec: number;
  etaToNextStopSec: number;
  etaToTerminalSec: number;
  sourceKind: 'scheduled_gtfs_animation';
  isLiveGps: false;
  isSimulatedSumo: false;
}

export interface ScheduledAnimationResponseDto {
  clockSec: number;
  serviceIdUsed: string;
  serviceIdsUsed: string[];
  sourceKind: 'scheduled_gtfs_animation';
  note: string;
  vehicles: ScheduledAnimatedVehicleDto[];
}

export type IncidentStatusDto = 'open' | 'acknowledged' | 'resolved' | 'closed';
export type IncidentSeverityDto = 'critical' | 'warning' | 'info';
export type IncidentCategoryDto =
  | 'service_disruption'
  | 'corridor_delay'
  | 'stop_accessibility'
  | 'vehicle_issue'
  | 'schedule_mismatch'
  | 'other';

export interface IncidentNoteDto {
  id: string;
  incidentId: string;
  author: string;
  body: string;
  createdAtIso: string;
}

export interface IncidentEventDto {
  id: string;
  incidentId: string;
  eventType: 'created' | 'status_changed' | 'note_added';
  fromStatus: IncidentStatusDto | null;
  toStatus: IncidentStatusDto | null;
  actor: string;
  summary: string;
  createdAtIso: string;
}

export interface IncidentDto {
  id: string;
  title: string;
  description: string;
  severity: IncidentSeverityDto;
  category: IncidentCategoryDto;
  status: IncidentStatusDto;
  evidenceKind: 'manual_operator' | 'gtfs_schedule_check';
  routeId: string | null;
  routeShortName: string | null;
  routeColorHex: string | null;
  patternId: string | null;
  patternHeadsign: string | null;
  tripId: string | null;
  stopId: string | null;
  stopName: string | null;
  serviceDate: string;
  reportedAtSec: number;
  createdAtIso: string;
  updatedAtIso: string;
  resolutionSummary: string | null;
  allowedNextStatuses: IncidentStatusDto[];
  notes: IncidentNoteDto[];
  events: IncidentEventDto[];
}

export interface IncidentsSummaryDto {
  total: number;
  open: number;
  acknowledged: number;
  resolved: number;
  closed: number;
  activeTotal: number;
  criticalActive: number;
  warningActive: number;
}

export interface IncidentsListResponseDto {
  summary: IncidentsSummaryDto;
  incidents: IncidentDto[];
}

export interface NetworkOverviewHourlyPointDto {
  hour: number;
  hourLabel: string;
  departuresCount: number;
  activeTripsCount: number;
}

export interface NetworkOverviewLineRowDto {
  routeId: string;
  shortName: string;
  longName: string;
  colorHex: string;
  textColorHex: string;
  directionsCount: number;
  stopsCount: number;
  primaryDistanceKm: number;
  primaryDurationMin: number;
  scheduledTripsOnDate: number;
  activeTripsAtClock: number;
  avgConsecutiveHeadwayMin: number | null;
  firstDepartureSec: number | null;
  lastDepartureSec: number | null;
  serviceStatus: 'active_now' | 'scheduled_today' | 'no_service_on_date';
}

export interface NetworkOverviewDto {
  operatingDate: string;
  clockSec: number;
  serviceIdFilter: string | null;
  activeServiceIds: string[];
  feedValidity: {
    validFrom: string;
    validUntil: string;
    validFromDisplay: string;
    validUntilDisplay: string;
    isWithinFeedValidity: boolean;
    isHistoricalExpiredVsToday: boolean;
    validityNote: string;
  };
  kpis: {
    totalRoutesCount: number;
    totalStopsCount: number;
    scheduledTripsCount: number;
    activeTripsAtClockCount: number;
    activeLinesCount: number;
    linesWithServiceOnDateCount: number;
    openIncidentsCount: number;
    criticalIncidentsCount: number;
  };
  telemetryStatus: {
    available: false;
    label: string;
    note: string;
  };
  punctualityStatus: {
    available: false;
    label: string;
    note: string;
  };
  incidentsSummary: IncidentsSummaryDto;
  recentIncidents: IncidentDto[];
  hourlyProfile: NetworkOverviewHourlyPointDto[];
  lines: NetworkOverviewLineRowDto[];
}

export interface TripDetailStopRowDto {
  sequence: number;
  stopId: string;
  stopCode: string | null;
  stopName: string;
  lat: number;
  lng: number;
  arrivalSec: number;
  departureSec: number;
  dwellSec: number;
  runningFromPrevSec: number;
  distanceMeters: number | null;
  isPassed: boolean;
  isNext: boolean;
}

export interface TripDetailDto {
  tripId: string;
  routeId: string;
  shortName: string;
  longName: string;
  colorHex: string;
  serviceId: string;
  directionId: number;
  headsign: string;
  patternId: string | null;
  isValidMonotonic: boolean;
  startSec: number;
  endSec: number;
  durationSec: number;
  runningDurationSec: number;
  dwellTotalSec: number;
  totalDistanceMeters: number;
  clockSec: number;
  statusAtClock: 'scheduled_not_started' | 'in_service_theoretical' | 'completed_theoretical';
  progressRatio: number;
  position: {
    lat: number;
    lng: number;
    bearing: number;
  } | null;
  previousStop: TripDetailStopRowDto | null;
  nextStop: TripDetailStopRowDto | null;
  terminalStop: TripDetailStopRowDto | null;
  etaToNextStopSec: number | null;
  etaToTerminalSec: number | null;
  geometry: [number, number][];
  stopTimes: TripDetailStopRowDto[];
  linkedIncidents: IncidentDto[];
  telemetryHonesty: {
    telemetryAvailable: false;
    sourceLabel: string;
    physicalVehicleId: null;
    plateNumber: null;
    realSpeedKmh: null;
    occupancyPct: null;
    note: string;
  };
}

export interface TelemetryVehicleDetailDto {
  vehicleId: string;
  available: false;
  sourceStatus: 'unavailable';
  plateNumber: null;
  realSpeedKmh: null;
  occupancyPct: null;
  lastGpsTimestampIso: null;
  message: string;
}

export interface PublicModelEvaluationEntryDto {
  source: string;
  url: string;
  modelFamily: string;
  pretrainedWeightsFound: boolean;
  compatibleWithCasablancaCFull: false;
  finding: string;
}

export interface PredictionStatusDto {
  adapterMode: 'external_python_fastapi';
  endpointConfigured: boolean;
  serviceRequired: false;
  serviceReachable: boolean;
  available: boolean;
  message: string;
  models: {
    id: 'next_synthetic_only_C_full' | 'next_real_only_C_full' | 'terminal_C_full';
    target: 'next_stop' | 'terminal';
    trainingDomain: 'synthetic_sumo' | 'real_avl';
    status: 'online' | 'unavailable';
    description: string;
    unavailableReason: string | null;
  }[];
  publicModelInvestigation?: PublicModelEvaluationEntryDto[];
}

export interface PredictionEtaResponseDto {
  available: boolean;
  source: 'XGBoost FastAPI' | 'Indisponible';
  routeId: string;
  patternId: string;
  asOfSec: number;
  nextStopEtaSec: number | null;
  terminalEtaSec: number | null;
  modelIdsUsed: string[];
  unavailableReason: string | null;
}
