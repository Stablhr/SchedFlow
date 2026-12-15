// Run with: node lib/onboarding/setup.check.ts
import assert from 'node:assert/strict';
import {getSetupSteps} from './setup.ts';

assert.equal(getSetupSteps({}), null);
assert.equal(getSetupSteps({boards: []}), null);
assert.deepEqual(getSetupSteps({boards: [], members: []}), {
  board: false,
  people: false,
  task: false,
  canAssign: false,
  complete: false
});
const oneBoard = getSetupSteps({boards: [{taskCount: 0}], members: []});
assert.equal(oneBoard?.board, true);
assert.equal(oneBoard?.canAssign, false);
const ready = getSetupSteps({boards: [{taskCount: 0}], members: [{}]});
assert.equal(ready?.canAssign, true);
assert.equal(ready?.complete, false);
const done = getSetupSteps({boards: [{taskCount: 0}, {taskCount: 2}], members: [{}]});
assert.equal(done?.task, true);
assert.equal(done?.complete, true);
