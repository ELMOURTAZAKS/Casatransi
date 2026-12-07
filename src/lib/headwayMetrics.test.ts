import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCommonStopHeadway, classifyDeviationStatus } from './headwayMetrics';
import type { StopPassageEvent } from '../types/transit';

const sampleEvents: StopPassageEvent[] = [
  {
    id: 'e1',
    tripId: 'T1',
    vehicleId: 'BUS-101',
    lineCode: 'L139',
    patternId: 'L139_dir1_p7',
    stopId: 'STP-01',
    sequence: 3,
    scheduledSec: 28800,
    observedSec: 28860,
    deviationSec: 60,
    dwellSec: 24,
    boardings: 18,
  },
  {
    id: 'e2',
    tripId: 'T2',
    vehicleId: 'BUS-102',
    lineCode: 'L139',
    patternId: 'L139_dir1_p7',
    stopId: 'STP-01',
    sequence: 3,
    scheduledSec: 29400,
    observedSec: 29040, // 180s after BUS-101 against 600s target => bunching critical
    deviationSec: -360,
    dwellSec: 12,
    boardings: 4,
  },
  {
    id: 'e3',
    tripId: 'T3',
    vehicleId: 'BUS-103',
    lineCode: 'L139',
    patternId: 'L139_dir1_p7',
    stopId: 'STP-01',
    sequence: 3,
    scheduledSec: 30000,
    observedSec: 30200, // future relative to asOf=29500
    deviationSec: 200,
    dwellSec: 30,
    boardings: 25,
  },
];

test('computeCommonStopHeadway measures headway only up to asOfSec and detects critical bunching', () => {
  const res = computeCommonStopHeadway(sampleEvents, 'L139_dir1_p7', 'STP-01', 600, 29500);
  assert.equal(res.measuredHeadwaySec, 180);
  assert.equal(res.leadingVehicleId, 'BUS-101');
  assert.equal(res.trailingVehicleId, 'BUS-102');
  assert.equal(res.classification, 'bunching_critical');
});

test('computeCommonStopHeadway returns insufficient_data when fewer than two passages observed', () => {
  const res = computeCommonStopHeadway(sampleEvents, 'L139_dir1_p7', 'STP-01', 600, 28900);
  assert.equal(res.measuredHeadwaySec, null);
  assert.equal(res.classification, 'insufficient_data');
});

test('classifyDeviationStatus applies consistent thresholds', () => {
  assert.equal(classifyDeviationStatus(120), 'normal');
  assert.equal(classifyDeviationStatus(240), 'warning');
  assert.equal(classifyDeviationStatus(-480), 'critical');
});
