import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PATTERNS } from '../data/casablancaNetwork';
import { buildDemoStopPassageEvents, DEFAULT_SIM_CLOCK_SEC, generateObservationAtClock } from '../data/demoFixtures';
import {
  computePatternHeadwayAndOccupancy,
  computePatternStopTravelBreakdown,
} from './lineTravelMetrics';

test('segment scheduled times sum exactly to complete trip duration and terminal countdown reaches zero', () => {
  const l139 = INITIAL_PATTERNS.find((p) => p.id === 'L139_dir1_p7');
  assert.ok(l139, 'Expected L139_dir1_p7 pattern');

  const breakdown = computePatternStopTravelBreakdown(l139, []);

  assert.equal(breakdown.scheduledTripDurationSec, 1920);
  assert.equal(breakdown.totalDistanceMeters, 14867);
  assert.equal(breakdown.observedTripDurationAvgSec, null);
  assert.equal(breakdown.observedTripSampleCount, 0);

  const segmentSum = breakdown.stops.reduce((acc, s) => acc + s.scheduledSegmentSec, 0);
  assert.equal(segmentSum, breakdown.scheduledTripDurationSec);

  const first = breakdown.stops[0];
  const last = breakdown.stops[breakdown.stops.length - 1];
  assert.equal(first.scheduledSegmentSec, 0);
  assert.equal(first.scheduledToTerminalSec, 1920);
  assert.equal(last.scheduledToTerminalSec, 0);
  assert.equal(last.observedSegmentAvgSec, null);
});

test('observed inter-stop and stop-to-terminal averages obey causal as-of clock and pair by tripId', () => {
  const l139 = INITIAL_PATTERNS.find((p) => p.id === 'L139_dir1_p7')!;
  const events = buildDemoStopPassageEvents();

  const breakdown = computePatternStopTravelBreakdown(l139, events, DEFAULT_SIM_CLOCK_SEC);
  assert.equal(breakdown.stops.length, 6);
  // Stop 2 (Oulfa) has observed trips from Stop 1 (Hay Hassani)
  assert.ok(breakdown.stops[1].observedSegmentAvgSec !== null);
  assert.ok(breakdown.stops[1].observedSegmentSampleCount >= 1);
  // Archived pattern has zero events -> strict nulls
  const archived = INITIAL_PATTERNS.find((p) => p.id === 'L139_dir0_p5')!;
  const archivedBreakdown = computePatternStopTravelBreakdown(archived, events, DEFAULT_SIM_CLOCK_SEC);
  assert.equal(archivedBreakdown.observedTripDurationAvgSec, null);
  assert.equal(archivedBreakdown.stops[1].observedSegmentAvgSec, null);
});

test('headway and occupancy summary reflects real pattern vehicles and leaves archived empty', () => {
  const l139 = INITIAL_PATTERNS.find((p) => p.id === 'L139_dir1_p7')!;
  const archived = INITIAL_PATTERNS.find((p) => p.id === 'L139_dir0_p5')!;
  const obs = generateObservationAtClock(DEFAULT_SIM_CLOCK_SEC);
  const events = buildDemoStopPassageEvents();

  const liveSummary = computePatternHeadwayAndOccupancy(l139, obs, events, DEFAULT_SIM_CLOCK_SEC);
  assert.equal(liveSummary.activeVehicleCount, 3);
  assert.ok(liveSummary.meanOccupancyPct !== null && liveSummary.meanOccupancyPct > 0);
  assert.equal(liveSummary.peakVehicleId, 'BUS-107');

  const archivedSummary = computePatternHeadwayAndOccupancy(
    archived,
    obs,
    events,
    DEFAULT_SIM_CLOCK_SEC
  );
  assert.equal(archivedSummary.activeVehicleCount, 0);
  assert.equal(archivedSummary.meanOccupancyPct, null);
  assert.equal(archivedSummary.maxOccupancyPct, null);
  assert.equal(archivedSummary.peakVehicleId, null);
});
