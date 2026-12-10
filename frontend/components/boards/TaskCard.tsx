import Link from 'next/link';
import type {TaskPriority, TaskSummary} from '@/lib/api/taskApi';

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  high: 'bg-destructive/10 text-destructive',
  medium: 'bg-primary/10 text-primary',
  low: 'bg-muted text-muted-foreground'
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

// Parse the parts ourselves: new Date('YYYY-MM-DD') is UTC and can shift a day.
export function formatDue(s: string | null) {
  if (!s) return null;
  const [, m, d] = s.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

export function TaskCard({task}: {task: TaskSummary}) {
  const due = formatDue(task.dueDate);
  return (
    <Link
      href={`/tasks/${task.id}`}
      className="block space-y-2 rounded-2xl border border-border bg-background p-3 text-sm transition-colors hover:border-primary"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_STYLE[task.priority]}`}
        >
          {task.priority}
        </span>
        {task.status === 'submitted' && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
            Awaiting review
          </span>
        )}
        {task.selfAdded && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
            Self-added
          </span>
        )}
      </div>
      <p className="font-medium">{task.title}</p>
      {task.progress.total > 0 && (
        <p className="text-xs text-muted-foreground">
          {task.progress.done}/{task.progress.total}
        </p>
      )}
      <div className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{task.assignee.name}</span>
        {due && <span>{due}</span>}
      </div>
    </Link>
  );
}
