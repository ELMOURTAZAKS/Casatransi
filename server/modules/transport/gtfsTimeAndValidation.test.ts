import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatCompactDateFr,
  formatSecToGtfsTime,
  isIsoDateWithinGtfsRange,
  parseGtfsTimeSec,
} from './gtfsTime.ts';
import { validateGtfsDataset, type RawGtfsTables } from './gtfsValidator.ts';
import { validateOutboundServiceUrl } from '../../config/env.ts';

test('parseGtfsTimeSec supports standard and overnight >=24:00:00 GTFS times', () => {
  assert.equal(parseGtfsTimeSec('07:15:00'), 7 * 3600 + 15 * 60);
  assert.equal(parseGtfsTimeSec('24:30:00'), 24 * 3600 + 30 * 60);
  assert.equal(parseGtfsTimeSec('25:05:10'), 25 * 3600 + 5 * 60 + 10);
  assert.equal(formatSecToGtfsTime(25 * 3600 + 5 * 60 + 10), '25:05:10');
  assert.equal(parseGtfsTimeSec('99:00:00'), null);
  assert.equal(parseGtfsTimeSec('bad'), null);
});

test('isIsoDateWithinGtfsRange accurately evaluates active vs expired dates', () => {
  assert.equal(isIsoDateWithinGtfsRange('2026-06-24', '20260508', '20260629'), true);
  assert.equal(isIsoDateWithinGtfsRange('2026-12-07', '20260508', '20260629'), false);
  assert.equal(formatCompactDateFr('20260629'), '29/06/2026');
});

test('validateGtfsDataset flags non-monotonic & incomplete trips while keeping valid overnight trips', () => {
  const raw: RawGtfsTables = {
    presentFiles: ['agency.txt', 'routes.txt', 'stops.txt', 'trips.txt', 'stop_times.txt', 'calendar.txt'],
    agencies: [{ agency_id: '1', agency_name: 'Alsa', agency_timezone: 'Africa/Casablanca' }],
    calendars: [
      {
        service_id: 'SVC_WEEKDAY',
        monday: '1',
        tuesday: '1',
        wednesday: '1',
        thursday: '1',
        friday: '1',
        saturday: '0',
        sunday: '0',
        start_date: '20260508',
        end_date: '20260629',
      },
    ],
    calendarDates: [],
    feedInfo: [],
    routes: [{ route_id: 'L999', route_short_name: 'L999', route_long_name: 'Test', route_type: '3' }],
    stops: [
      { stop_id: 'S1', stop_name: 'Origine', stop_lat: '33.59', stop_lon: '-7.61' },
      { stop_id: 'S2', stop_name: 'Terminus', stop_lat: '33.58', stop_lon: '-7.59' },
    ],
    shapes: [],
    trips: [
      { trip_id: 'T_VALID_OVERNIGHT', route_id: 'L999', service_id: 'SVC_WEEKDAY', direction_id: '0' },
      { trip_id: 'T_NON_MONO', route_id: 'L999', service_id: 'SVC_WEEKDAY', direction_id: '0' },
      { trip_id: 'T_SINGLE', route_id: 'L999', service_id: 'SVC_WEEKDAY', direction_id: '0' },
    ],
    stopTimes: [
      { trip_id: 'T_VALID_OVERNIGHT', stop_sequence: '1', stop_id: 'S1', arrival_time: '23:55:00', departure_time: '23:55:00' },
      { trip_id: 'T_VALID_OVERNIGHT', stop_sequence: '2', stop_id: 'S2', arrival_time: '24:20:00', departure_time: '24:20:00' },
      { trip_id: 'T_NON_MONO', stop_sequence: '1', stop_id: 'S1', arrival_time: '14:45:00', departure_time: '14:45:00' },
      { trip_id: 'T_NON_MONO', stop_sequence: '2', stop_id: 'S2', arrival_time: '13:55:00', departure_time: '13:55:00' },
      { trip_id: 'T_SINGLE', stop_sequence: '1', stop_id: 'S1', arrival_time: '10:00:00', departure_time: '10:00:00' },
    ],
    frequencies: [],
  };

  const { report, tripEvaluations } = validateGtfsDataset(raw);
  assert.equal(report.canonicalMobilityDataValidatorExecuted, false);
  assert.equal(report.counts.tripsValidMonotonic, 1);
  assert.equal(report.counts.tripsNonMonotonic, 1);
  assert.equal(report.counts.tripsIncompleteStops, 1);
  assert.equal(report.counts.overnightStopTimes, 1);
  assert.equal(tripEvaluations.get('T_VALID_OVERNIGHT')?.isValidMonotonic, true);
  assert.equal(tripEvaluations.get('T_NON_MONO')?.isValidMonotonic, false);
  assert.equal(tripEvaluations.get('T_SINGLE')?.isValidMonotonic, false);
});

test('validateOutboundServiceUrl rejects SSRF metadata hosts and non-HTTP schemes', () => {
  assert.equal(validateOutboundServiceUrl('http://127.0.0.1:8001'), 'http://127.0.0.1:8001');
  assert.equal(validateOutboundServiceUrl('https://ml.internal.local/api/'), 'https://ml.internal.local/api');
  assert.equal(validateOutboundServiceUrl('http://169.254.169.254/latest/meta-data'), null);
  assert.equal(validateOutboundServiceUrl('file:///etc/passwd'), null);
  assert.equal(validateOutboundServiceUrl('http://user:pass@localhost:8000'), null);
});
