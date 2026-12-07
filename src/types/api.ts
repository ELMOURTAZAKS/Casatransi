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
  dataHonesty: {
    scheduleSource: 'GTFS_STATIC_CASABUS';
    observedHistoricalAvailable: false;
    observedHistoricalNote: string;
  };
}

export interface LineStringlineAnalyticsDto {
  routeId: string;
  patternId: string;
  headsign: string;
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
  serviceIdsFilter: string[] | null;
  totalDepartures: number;
  firstDepartureSec: number | null;
  lastDepartureSec: number | null;
  peakHeadwayMin: number | null;
  overallAvgHeadwayMin: number | null;
  hourlyBuckets: {
    hour: number;
    hourLabel: string;
    departureCount: number;
    avgHeadwayMin: number | null;
  }[];
}

export interface LineTravelProfileAnalyticsDto {
  routeId: string;
  patternId: string;
  totalDistanceMeters: number;
  medianDurationSec: number;
  scheduledCommercialSpeedKmh: number | null;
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
  sourceKind: 'scheduled_gtfs_animation';
  note: string;
  vehicles: ScheduledAnimatedVehicleDto[];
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
