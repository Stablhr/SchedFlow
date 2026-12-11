// No imports on purpose: time.check.ts runs this file directly with plain Node.

// Monday 00:00 to next Monday 00:00 of the date's week, in local time.
export function weekRange(date: Date): {from: Date; to: Date} {
  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  const to = new Date(from);
  to.setDate(to.getDate() + 7);
  return {from, to};
}

// Previous Monday 00:00 to this Monday 00:00, in the given date's local time.
export function lastWeekRange(now: Date): {from: Date; to: Date} {
  const d = new Date(now);
  d.setDate(d.getDate() - 7);
  return weekRange(d);
}

export function relativeTime(iso: string, now = Date.now()): string {
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (Number.isNaN(min)) return '';
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  return `${Math.floor(min / 1440)} d ago`;
}
