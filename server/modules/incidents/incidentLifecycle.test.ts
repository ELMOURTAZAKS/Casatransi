import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransitionIncidentStatus,
  getAllowedNextStatuses,
  validateStatusTransition,
} from './incidentLifecycle.ts';

test('incident lifecycle permits valid operational transitions and blocks closed/same-state transitions', () => {
  assert.equal(canTransitionIncidentStatus('open', 'acknowledged'), true);
  assert.equal(canTransitionIncidentStatus('open', 'resolved'), true);
  assert.equal(canTransitionIncidentStatus('open', 'closed'), true);
  assert.equal(canTransitionIncidentStatus('acknowledged', 'resolved'), true);
  assert.equal(canTransitionIncidentStatus('acknowledged', 'open'), true);
  assert.equal(canTransitionIncidentStatus('resolved', 'closed'), true);
  assert.equal(canTransitionIncidentStatus('resolved', 'open'), true);

  assert.equal(canTransitionIncidentStatus('closed', 'open'), false);
  assert.equal(canTransitionIncidentStatus('closed', 'acknowledged'), false);
  assert.equal(canTransitionIncidentStatus('open', 'open'), false);

  assert.deepEqual(getAllowedNextStatuses('closed'), []);
  assert.equal(validateStatusTransition('closed', 'open').ok, false);
  assert.equal(validateStatusTransition('open', 'acknowledged').ok, true);
});
