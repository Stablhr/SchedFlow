import assert from 'node:assert/strict';
import {lastWeekRange, relativeTime, weekRange} from './time.ts';

const d = (y: number, m: number, day: number, h = 0, min = 0) =>
  new Date(y, m - 1, day, h, min).getTime();
for (const now of [
  new Date(2026, 11, 9, 12), // Wed
  new Date(2026, 11, 7, 0, 5), // Mon
  new Date(2026, 11, 13, 23, 59) // Sun
]) {
  const {from, to} = lastWeekRange(now);
  assert.equal(from.getTime(), d(2026, 11, 30));
  assert.equal(to.getTime(), d(2026, 12, 7));
}

for (const [date, from, to] of [
  [new Date(2026, 11, 9, 12), d(2026, 12, 7), d(2026, 12, 14)], // Wed
  [new Date(2026, 11, 13, 23, 59), d(2026, 12, 7), d(2026, 12, 14)], // Sun 23:59
  [new Date(2026, 11, 14, 0, 0), d(2026, 12, 14), d(2026, 12, 21)] // Mon 00:00
] as const) {
  const r = weekRange(date);
  assert.equal(r.from.getTime(), from);
  assert.equal(r.to.getTime(), to);
}

const now = Date.parse('2026-12-10T12:00:00Z');
const ago = (ms: number) => new Date(now - ms).toISOString();
assert.equal(relativeTime(ago(30_000), now), 'just now');
assert.equal(relativeTime(ago(5 * 60_000), now), '5 min ago');
assert.equal(relativeTime(ago(3 * 3_600_000), now), '3 h ago');
assert.equal(relativeTime('not-a-date', now), '');
assert.equal(relativeTime(ago(2 * 86_400_000), now), '2 d ago');
console.log('time.check ok');
