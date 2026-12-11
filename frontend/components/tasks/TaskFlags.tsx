import {isOverdue, stalledDays} from '@/lib/tasks/flags';

type FlagTask = {
  dueDate: string | null;
  status: string;
  lastActivityAt?: string;
  selfAdded?: boolean;
  archivedAt?: string | null;
  assignee?: {needsReassigning: boolean};
};

const PILL = 'rounded-full px-2 py-0.5 text-xs';

export function TaskFlags({task}: {task: FlagTask}) {
  const stalled = task.lastActivityAt && !task.archivedAt
    ? stalledDays({status: task.status, lastActivityAt: task.lastActivityAt})
    : null;
  return (
    <>
      {!task.archivedAt && isOverdue(task) && (
        <span className={`${PILL} bg-destructive/10 font-medium text-destructive dark:bg-destructive/20`}>
          Overdue
        </span>
      )}
      {task.assignee?.needsReassigning && (
        <span className={`${PILL} bg-destructive/10 font-medium text-destructive dark:bg-destructive/20`}>
          Needs reassigning
        </span>
      )}
      {stalled !== null && (
        <span className={`${PILL} bg-muted font-medium`}>
          Stalled · {stalled} days
        </span>
      )}
      {task.status === 'submitted' && (
        <span className={`${PILL} bg-muted`}>Awaiting review</span>
      )}
      {task.status === 'verified' && (
        <span className={`${PILL} bg-primary/10 font-medium text-primary dark:bg-primary/25 dark:text-blue-300`}>
          Verified
        </span>
      )}
      {task.selfAdded && <span className={`${PILL} bg-muted`}>Self-added</span>}
    </>
  );
}
