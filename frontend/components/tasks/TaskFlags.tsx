import {isOverdue, stalledDays} from '@/lib/tasks/flags';

type FlagTask = {
  dueDate: string | null;
  status: string;
  lastActivityAt?: string;
  selfAdded?: boolean;
};

const PILL = 'rounded-full px-2 py-0.5 text-xs';

export function TaskFlags({task}: {task: FlagTask}) {
  const stalled = task.lastActivityAt
    ? stalledDays({status: task.status, lastActivityAt: task.lastActivityAt})
    : null;
  return (
    <>
      {isOverdue(task) && (
        <span className={`${PILL} bg-destructive/10 font-medium text-destructive`}>
          Overdue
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
        <span className={`${PILL} bg-primary/10 font-medium text-primary`}>
          Verified
        </span>
      )}
      {task.selfAdded && <span className={`${PILL} bg-muted`}>Self-added</span>}
    </>
  );
}
