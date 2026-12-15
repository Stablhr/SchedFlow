import type {TaskStatus, TaskSummary} from '@/lib/api/taskApi';
import {TaskCard} from './TaskCard';

const COLUMNS: {title: string; statuses: TaskStatus[]}[] = [
  {title: 'Not started', statuses: ['not_started']},
  {title: 'In progress', statuses: ['in_progress', 'submitted']},
  {title: 'Blocked', statuses: ['blocked']},
  {title: 'Done', statuses: ['verified']}
];

export function Kanban({tasks}: {tasks: TaskSummary[]}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map(col => {
        const items = tasks.filter(t => col.statuses.includes(t.status));
        return (
          <section
            key={col.title}
            className="surface-card space-y-3 p-4"
            aria-label={col.title}
          >
            <h3 className="flex items-center justify-between font-semibold">
              {col.title}
              <span className="text-sm font-normal text-muted-foreground">
                {items.length}
              </span>
            </h3>
            {items.length === 0 && (
              <p className="text-sm text-muted-foreground">No tasks</p>
            )}
            {items.map(t => (
              <TaskCard key={t.id} task={t} />
            ))}
          </section>
        );
      })}
    </div>
  );
}
