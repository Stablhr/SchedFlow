'use client';

import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {buttonVariants} from '@/components/ui/button';
import {formatDue} from '@/components/boards/TaskCard';
import {myTaskApi} from '@/lib/api/myTaskApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {isOverdue, sortNextSteps} from '@/lib/tasks/flags';

export default function MyTasksPage() {
  const tasks = useQuery({
    queryKey: ['my-tasks'],
    queryFn: myTaskApi.list,
    refetchOnWindowFocus: false
  });

  const all = tasks.data ?? [];
  const steps = sortNextSteps(all);
  const chips = [
    {
      label: 'Active',
      count: all.filter(t => t.status !== 'submitted' && t.status !== 'verified')
        .length
    },
    {
      label: 'Awaiting review',
      count: all.filter(t => t.status === 'submitted').length
    },
    {label: 'Overdue', count: all.filter(t => isOverdue(t)).length}
  ];

  return (
    <div className="space-y-6">
      <div className="surface-card flex flex-wrap items-start justify-between gap-4 p-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            A little focus goes a long way.
          </h1>
          <p className="mt-2 text-muted-foreground">
            Your work. Shared visibility.
          </p>
        </div>
        <Link href="/my-tasks/new" className={buttonVariants()}>
          Add task for myself
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {chips.map(c => (
          <span
            key={c.label}
            className="rounded-full bg-muted px-3 py-1 text-sm"
          >
            {c.label} <span className="font-semibold">{c.count}</span>
          </span>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Your next steps</h2>
        {tasks.isLoading && (
          <p className="text-sm text-muted-foreground">Loading...</p>
        )}
        {tasks.error && (
          <p role="alert" className="text-sm text-destructive">
            {getFriendlyErrorMessage(tasks.error, 'Unable to load your tasks.')}
          </p>
        )}
        {tasks.data && steps.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nothing on your plate yet. Add a task for yourself to get started.
          </p>
        )}
        <ul className="space-y-2">
          {steps.map(t => {
            const due = formatDue(t.dueDate);
            const label =
              t.status === 'in_progress'
                ? 'Submit work'
                : t.status === 'submitted'
                  ? 'View submission'
                  : 'View task';
            return (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 text-sm"
              >
                <div className="space-y-1">
                  <p className="font-medium">{t.title}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {due && <span>{due}</span>}
                    {isOverdue(t) && (
                      <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-medium text-destructive">
                        Overdue
                      </span>
                    )}
                    {t.selfAdded && (
                      <span className="rounded-full bg-muted px-2 py-0.5">
                        Self-added
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={
                    t.status === 'in_progress'
                      ? `/my-tasks/${t.id}?submit=1`
                      : `/my-tasks/${t.id}`
                  }
                  className={buttonVariants({variant: 'outline', size: 'sm'})}
                  aria-label={`${label}: ${t.title}`}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
