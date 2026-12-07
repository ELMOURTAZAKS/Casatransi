import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PATTERNS, STOPS } from '../data/casablancaNetwork';
import { validateGtfsFeed } from './gtfsValidation';

test('validateGtfsFeed validates Casablanca GTFS shapes, stops, and archived patterns', () => {
  const summary = validateGtfsFeed(INITIAL_PATTERNS, STOPS);

  assert.equal(summary.totalPatterns, INITIAL_PATTERNS.length);
  assert.equal(summary.activePatterns, 6);
  assert.equal(summary.archivedPatterns, 2);
  assert.equal(summary.warningCount, 0);
  assert.ok(summary.totalShapeVertices > 100);
  assert.ok(summary.totalCorridorKm > 40);

  const l139 = summary.patternReports.find((r) => r.patternId === 'L139_dir1_p7');
  assert.ok(l139);
  assert.equal(l139.monotonicDistances, true);
  assert.equal(l139.hasShapeGeometry, true);
  assert.ok(l139.routeLengthKm > 5);
});
