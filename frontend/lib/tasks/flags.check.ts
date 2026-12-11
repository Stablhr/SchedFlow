import assert from 'node:assert/strict';
import {attentionRank, isOverdue, sortNextSteps, stalledDays} from './flags.ts';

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
const now = Date.parse('2026-12-20T00:00:00Z');
const ago = (h: number, status = 'in_progress') => ({
  status,
  lastActivityAt: new Date(now - h * 3_600_000).toISOString()
});
assert.equal(stalledDays(ago(71), now), null);
assert.equal(stalledDays(ago(72), now), null);
assert.equal(stalledDays(ago(73), now), 3);
assert.equal(stalledDays(ago(9.5 * 24, 'not_started'), now), 9);
for (const s of ['submitted', 'blocked', 'verified'])
  assert.equal(stalledDays(ago(200, s), now), null);
assert.equal(
  stalledDays({status: 'in_progress', lastActivityAt: 'not-a-date'}, now),
  null
);
const a = (n: boolean, due: string | null, st = 'in_progress', last = '2026-12-19T00:00:00Z') => ({
  dueDate: due, status: st, assignee: {needsReassigning: n}, lastActivityAt: last
});
assert.equal(attentionRank(a(true, '2026-12-01'), now, today), 0);
assert.equal(attentionRank(a(true, null), now, today), 1);
assert.equal(attentionRank(a(false, null, 'in_progress', '2026-12-10T00:00:00Z'), now, today), 2);
assert.equal(attentionRank(a(false, null), now, today), null);
console.log('flags check passed');
