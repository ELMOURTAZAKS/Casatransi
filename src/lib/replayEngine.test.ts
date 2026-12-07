import test from 'node:test';
import assert from 'node:assert/strict';
import { reconstructReplayFleetState } from './replayEngine';
import type { VehicleObservation } from '../types/transit';

const obs: VehicleObservation[] = [
  {
    id: 'o1',
    vehicleId: 'BUS-101',
    tripId: 'T1',
    lineCode: 'L033',
    patternId: 'L033_dir0_p1',
    timestampSec: 28800,
    lat: 33.58,
    lng: -7.58,
    speedKmh: 24,
    bearing: 90,
    occupancyPct: 55,
    currentStopSeq: 2,
    nextStopId: 'S3',
    scheduleDeviationSec: 45,
    progressRatio: 0.3,
    eta: { available: true, source: 'XGBoost consultatif', nextStopEtaSec: 90, terminalEtaSec: 900 },
  },
  {
    id: 'o2',
    vehicleId: 'BUS-102',
    tripId: 'T2',
    lineCode: 'L082',
    patternId: 'L082_dir0_p1',
    timestampSec: 29400, // strictly in future when replayClockSec=29100
    lat: 33.57,
    lng: -7.62,
    speedKmh: 28,
    bearing: 45,
    occupancyPct: 40,
    currentStopSeq: 1,
    nextStopId: 'S2',
    scheduleDeviationSec: 0,
    progressRatio: 0.1,
    eta: { available: false, source: 'Indisponible', unavailableReason: 'Capteur délai' },
  },
];

test('reconstructReplayFleetState never leaks future observations or fabricates unobserved vehicles', () => {
  const res = reconstructReplayFleetState(['BUS-101', 'BUS-102'], obs, 29100, 180);
  assert.equal(res[0].state, 'stale'); // 29100 - 28800 = 300 > 180
  assert.equal(res[0].ageSec, 300);
  assert.equal(res[1].state, 'not_observed_yet');
  assert.equal(res[1].observation, null);
});
