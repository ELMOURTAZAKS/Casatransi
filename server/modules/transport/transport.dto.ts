import { z } from 'zod';

export const LinesQuerySchema = z.object({
  search: z.string().max(100).optional(),
  serviceId: z.string().max(40).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const LineIdParamSchema = z.object({
  lineId: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/),
});

export const LineScheduleQuerySchema = z.object({
  patternId: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/)
    .optional(),
  serviceId: z.string().max(40).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(300).optional(),
});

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
