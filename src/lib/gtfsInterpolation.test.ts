import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShapeMetrics,
  interpolateAlongShape,
  sliceShapeTrail,
} from './gtfsInterpolation';

test('interpolateAlongShape computes exact endpoints and midpoint along geodesic road shape', () => {
  const coords: [number, number][] = [
    [-7.674, 33.551],
    [-7.632, 33.586],
    [-7.589, 33.590],
  ];
  const metrics = buildShapeMetrics(coords);
  assert.ok(metrics.totalMeters > 7000 && metrics.totalMeters < 12000);

  const start = interpolateAlongShape(metrics, 0);
  assert.equal(start.lng, coords[0][0]);
  assert.equal(start.lat, coords[0][1]);

  const end = interpolateAlongShape(metrics, 1);
  assert.equal(end.lng, coords[2][0]);
  assert.equal(end.lat, coords[2][1]);

  const mid = interpolateAlongShape(metrics, 0.5);
  assert.ok(mid.lng > coords[0][0] && mid.lng < coords[2][0]);
  assert.ok(mid.bearing >= 0 && mid.bearing < 360);
});

test('sliceShapeTrail returns contiguous road coordinates between ratios', () => {
  const coords: [number, number][] = [
    [-7.67, 33.55],
    [-7.65, 33.57],
    [-7.61, 33.58],
    [-7.59, 33.59],
  ];
  const metrics = buildShapeMetrics(coords);
  const trail = sliceShapeTrail(metrics, 0.25, 0.75);
  assert.ok(trail.length >= 2);
  assert.ok(trail[0][0] < trail[trail.length - 1][0]);
});
