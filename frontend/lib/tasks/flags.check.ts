import assert from 'node:assert/strict';
import {isOverdue, sortNextSteps} from './flags.ts';

const today = '2026-12-10';
const t = (dueDate: string | null, status: string, id = 'x') => ({
  id,
  dueDate,
  status
});

assert.equal(isOverdue(t('2026-12-09', 'in_progress'), today), true);
assert.equal(isOverdue(t('2026-12-10', 'in_progress'), today), false);
assert.equal(isOverdue(t('2026-12-09', 'submitted'), today), false);
assert.equal(isOverdue(t(null, 'in_progress'), today), false);

const sorted = sortNextSteps([
  t(null, 'not_started', 'nodue'),
  t('2026-12-20', 'in_progress', 'later'),
  t('2026-12-01', 'blocked', 'overdue'),
  t('2026-12-05', 'verified', 'done'),
  t('2026-12-12', 'not_started', 'soon')
], today);
assert.deepEqual(
  sorted.map(x => x.id),
  ['overdue', 'soon', 'later', 'nodue']
);
console.log('flags check passed');
