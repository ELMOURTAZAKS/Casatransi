import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateNetworkGtfsReport, validateServicePlan } from './scheduleValidation';
import type { RoutePattern, ServicePlan } from '../types/transit';

test('validateServicePlan detects vehicle double-assignment overlap and unassigned trips', () => {
  const plan: ServicePlan = {
    id: 'P1',
    name: 'Test',
    version: 'v2.5',
    revision: 'rev-1',
    networkVersion: 'NET-1',
    calendarLabel: 'Semaine',
    status: 'draft',
    approvalState: 'not_submitted',
    updatedAt: '2026-12-06',
    author: 'Test',
    headwayTargetsMin: { L033: 10, L082: 12, L139: 8 },
    trips: [],
    unassignedTripIds: ['TRIP-UNASSIGNED-1'],
    blocks: [
      {
        id: 'BLK-1',
        lineCode: 'L033',
        assignedVehicleId: 'BUS-101',
        segments: [{ id: 's1', kind: 'trip', label: 'T1', startSec: 25200, endSec: 28800 }],
      },
      {
        id: 'BLK-2',
        lineCode: 'L082',
        assignedVehicleId: 'BUS-101',
        segments: [{ id: 's2', kind: 'trip', label: 'T2', startSec: 27000, endSec: 30000 }],
      },
    ],
  };

  const issues = validateServicePlan(plan);
  assert.ok(issues.some((i) => i.category === 'vehicle_assignment' && i.severity === 'error'));
  assert.ok(issues.some((i) => i.id.startsWith('unassigned-')));
});

test('evaluateNetworkGtfsReport keeps archived unserved patterns valid in GTFS standard report', () => {
  const patterns: RoutePattern[] = [
    {
      id: 'L139_dir0_p5',
      lineCode: 'L139',
      direction: 0,
      directionLabelFr: 'Aller',
      directionLabelAr: 'ذهاب',
      nameFr: 'Ancien tracé p5',
      status: 'archived_unserved',
      archivedReason: 'Remplacé par p7',
      targetHeadwaySec: 600,
      stops: [
        { stopId: 'S1', sequence: 1, distanceMeters: 0, scheduledOffsetSec: 0 },
        { stopId: 'S2', sequence: 2, distanceMeters: 500, scheduledOffsetSec: 180 },
      ],
      geometry: [
        [-7.6, 33.57],
        [-7.59, 33.58],
      ],
    },
  ];

  const report = evaluateNetworkGtfsReport(patterns);
  assert.equal(report.gtfsStandard[0].severity, 'info');
  assert.equal(report.simulationFeasibility[0].severity, 'warning');
});
