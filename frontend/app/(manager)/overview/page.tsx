'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {Button, buttonVariants} from '@/components/ui/button';
import {formatDue} from '@/components/boards/TaskCard';
import {TaskFlags} from '@/components/tasks/TaskFlags';
import {overviewApi} from '@/lib/api/overviewApi';
import {reviewApi} from '@/lib/api/reviewApi';
import {boardApi} from '@/lib/api/boardApi';
import {memberApi} from '@/lib/api/memberApi';
import {getSetupSteps} from '@/lib/onboarding/setup';
import GetStarted from '@/components/overview/GetStarted';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {attentionRank, isOverdue} from '@/lib/tasks/flags';
import {lastWeekRange, relativeTime} from '@/lib/tasks/time';
import {excerpt} from '@/lib/tasks/text';
import {formatAt} from '@/components/tasks/TaskHistory';
import PageHeader from '@/components/app/PageHeader';
import AssignTaskButton from '@/components/tasks/AssignTaskButton';
import {SkeletonCounters, SkeletonRows} from '@/components/app/Skeletons';

const MAX_ATTENTION = 8;
// Card actions: real buttons, 44px tall on phones.
const LINK = buttonVariants({variant: 'ghost', size: 'sm', className: 'text-primary max-md:min-h-11'});

function Counter({label, value, sub}: {label: string; value: number; sub?: string}) {
  return (
    <div className="surface-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{value}</p>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default function OverviewPage() {
  const [range] = useState(() => lastWeekRange(new Date()));
  const overview = useQuery({
    queryKey: ['overview', range.from.toISOString()],
    queryFn: () => overviewApi.get(range.from, range.to)
  });
  const reviews = useQuery({queryKey: ['reviews'], queryFn: reviewApi.list});
  const boards = useQuery({queryKey: ['boards'], queryFn: boardApi.list});
  const members = useQuery({queryKey: ['members'], queryFn: memberApi.list});
  const steps = getSetupSteps({boards: boards.data, members: members.data});

  if (overview.isError) {
    return (
      <div className="space-y-4">
        <PageHeader title="Overview" subtitle="Your team, in the flow." action={<AssignTaskButton />} />
        <div role="alert" className="surface-card space-y-3 p-4 sm:p-6 text-sm">
          <p className="text-destructive">
            {getFriendlyErrorMessage(overview.error, 'Unable to load the overview.')}
          </p>
          <Button size="sm" onClick={() => overview.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const data = overview.data;
  const open = data?.openTasks ?? [];
  const active = data?.members.filter(m => m.activeTaskCount > 0).length ?? 0;
  const attention = open
    .map(t => ({t, rank: attentionRank(t)}))
    .filter((x): x is {t: typeof x.t; rank: number} => x.rank !== null)
    .sort(
      (a, b) =>
        a.rank - b.rank || a.t.lastActivityAt.localeCompare(b.t.lastActivityAt)
    );
  const overdueCount = open.filter(t => isOverdue(t)).length;
  const awaiting = open.filter(t => t.status === 'submitted').length;

  const pending = [...(reviews.data ?? [])].sort((a, b) =>
    b.submittedAt.localeCompare(a.submittedAt)
  );
  const latest = pending[0];
  const others = pending.length - 1;

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" subtitle="Your team, in the flow." action={<AssignTaskButton />} />

      {steps && !steps.complete && <GetStarted steps={steps} />}

      {overview.isLoading && (
        <SkeletonCounters />
      )}

      {data && (
        <>
          <section
            aria-label="Counters"
            className="grid grid-cols-2 gap-4 lg:grid-cols-4"
          >
            <Counter
              label="Active tasks"
              value={open.length}
              sub={`${active} ${active === 1 ? 'member' : 'members'}`}
            />
            <Counter label="Verified last week" value={data.verifiedCount} />
            <Counter label="Overdue tasks" value={overdueCount} />
            <Counter label="Awaiting review" value={awaiting} />
          </section>

          <section
            className="surface-card space-y-4 p-4 sm:p-6"
            aria-labelledby="attention-h"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="attention-h" className="text-xl font-semibold">
                Needs your attention
              </h2>
              <Link href="/boards" className={LINK}>
                View all on Boards
              </Link>
            </div>
            {attention.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing needs your attention.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {attention.slice(0, MAX_ATTENTION).map(({t}) => {
                  const due = formatDue(t.dueDate);
                  return (
                    <li key={t.id} className="space-y-1 py-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/tasks/${t.id}`}
                          className="font-semibold hover:underline"
                        >
                          {t.title}
                        </Link>
                        <TaskFlags task={t} />
                      </div>
                      <p className="text-muted-foreground">
                        {t.assignee.name}
                        {due && ` · Due ${due}`} · Updated{' '}
                        {relativeTime(t.lastActivityAt)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <section
        className="surface-card space-y-4 p-4 sm:p-6"
        aria-labelledby="ready-h"
      >
        <h2 id="ready-h" className="text-xl font-semibold">
          Ready to review
        </h2>
        {reviews.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {getFriendlyErrorMessage(reviews.error, 'Unable to load reviews.')}
          </p>
        ) : reviews.isLoading ? (
          <SkeletonRows count={1} />
        ) : !latest ? (
          <p className="text-sm text-muted-foreground">
            Nothing to review right now.
          </p>
        ) : (
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{latest.title}</h3>
                <p className="text-muted-foreground">
                  {latest.assigneeName} · Submitted {formatAt(latest.submittedAt)}
                </p>
              </div>
              <Link
                href={`/reviews/${latest.taskId}`}
                aria-label={`Review submission: ${latest.title}`}
                className={buttonVariants({size: 'sm'})}
              >
                Review submission
              </Link>
            </div>
            <p className="whitespace-pre-wrap">{excerpt(latest.summary)}</p>
            {latest.attachmentCount > 0 && (
              <p className="text-muted-foreground">
                {latest.attachmentNames[0]}
                {latest.attachmentCount > 1 &&
                  ` and ${latest.attachmentCount - 1} more`}
              </p>
            )}
            {others > 0 && (
              <Link href="/reviews" className={LINK}>
                {others} {others === 1 ? 'other' : 'others'} waiting
              </Link>
            )}
          </div>
        )}
      </section>

      {data && (
        <section
          className="surface-card space-y-4 p-4 sm:p-6"
          aria-labelledby="pulse-h"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="pulse-h" className="text-xl font-semibold">
              Team pulse
            </h2>
            <Link href="/team" className={LINK}>
              View team
            </Link>
          </div>
          {data.members.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No team members yet.{' '}
              <Link href="/team" className={LINK}>
                Invite someone
              </Link>
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.members.map(m => (
                <li
                  key={m.userId}
                  className="rounded-2xl border border-border bg-card p-4 text-sm"
                >
                  <p className="font-semibold">{m.name}</p>
                  <p>
                    {m.activeTaskCount}{' '}
                    {m.activeTaskCount === 1 ? 'active task' : 'active tasks'}
                  </p>
                  <p className="text-muted-foreground">
                    {m.lastActivityAt
                      ? `Last update ${relativeTime(m.lastActivityAt)}`
                      : 'No task activity yet'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
