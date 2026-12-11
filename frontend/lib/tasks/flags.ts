// No imports on purpose: flags.check.ts runs this file directly with plain Node.
type Flaggable = {dueDate: string | null; status: string};

// Local YYYY-MM-DD from date parts; toISOString() is UTC and can be off by a day.
export function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function isOverdue(task: Flaggable, today = localToday()) {
  return (
    !!task.dueDate &&
    task.dueDate < today &&
    task.status !== 'submitted' &&
    task.status !== 'verified'
  );
}

// Open work only: overdue first, then due date ascending, no date last.
export function sortNextSteps<T extends Flaggable>(
  tasks: T[],
  today = localToday()
): T[] {
  return tasks
    .filter(t => t.status !== 'verified')
    .sort(
      (a, b) =>
        Number(isOverdue(b, today)) - Number(isOverdue(a, today)) ||
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
    );
}

const DAY = 86_400_000;

// Whole days idle when open work has had no activity for more than 72 h.
export function stalledDays(
  task: {status: string; lastActivityAt: string},
  now = Date.now()
): number | null {
  if (task.status !== 'in_progress' && task.status !== 'not_started') return null;
  const ms = now - new Date(task.lastActivityAt).getTime();
  return ms > 3 * DAY ? Math.floor(ms / DAY) : null;
}

// Needs your attention: overdue, then needs reassigning, then stalled (oldest activity first).
export function attentionRank(
  t: {dueDate: string | null; status: string; assignee: {needsReassigning: boolean}; lastActivityAt: string},
  now = Date.now(),
  today = localToday()
): number | null {
  if (isOverdue(t, today)) return 0;
  if (t.assignee.needsReassigning) return 1;
  return stalledDays(t, now) !== null ? 2 : null;
}
