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
