// No imports on purpose: time.check.ts runs this file directly with plain Node.

// Previous Monday 00:00 to this Monday 00:00, in the given date's local time.
export function lastWeekRange(now: Date): {from: Date; to: Date} {
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  to.setDate(to.getDate() - ((to.getDay() + 6) % 7));
  const from = new Date(to);
  from.setDate(from.getDate() - 7);
  return {from, to};
}

export function relativeTime(iso: string, now = Date.now()): string {
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (Number.isNaN(min)) return '';
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  return `${Math.floor(min / 1440)} d ago`;
}
