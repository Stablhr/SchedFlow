'use client';

import {Suspense, useRef, useState} from 'react';
import Link from 'next/link';
import {useParams, useRouter, useSearchParams} from 'next/navigation';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {fieldClass} from '@/components/tasks/TaskForm';
import {formatDue} from '@/components/boards/TaskCard';
import {
  ReviewLine,
  STATUS_LABEL,
  TaskHistory,
  formatAt
} from '@/components/tasks/TaskHistory';
import {SubmitWorkSheet} from '@/components/tasks/SubmitWorkSheet';
import {myTaskApi, type MyTaskStatus} from '@/lib/api/myTaskApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {TaskFlags} from '@/components/tasks/TaskFlags';
import {SkeletonDetail} from '@/components/app/Skeletons';

const POPUP_ERROR =
  "Couldn't open the file. Allow pop-ups for this site and try again.";

function MyTaskDetail() {
  const id = useParams<{id: string}>().id;
  const router = useRouter();
  const wantsSubmit = useSearchParams().get('submit') === '1';
  const queryClient = useQueryClient();
  const submitBtn = useRef<HTMLButtonElement>(null);
  const [blocking, setBlocking] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: ['my-task', id],
    queryFn: () => myTaskApi.get(id),
    refetchOnWindowFocus: false,
    retry: false
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({queryKey: ['my-tasks']}),
      queryClient.invalidateQueries({queryKey: ['my-task', id]})
    ]);
  const status = useMutation({
    mutationFn: (v: {to: MyTaskStatus; reason?: string}) =>
      myTaskApi.setStatus(id, v.to, v.reason),
    onSuccess: async () => {
      await refresh();
      setBlocking(false);
      setReason('');
    },
    onError: e =>
      setError(getFriendlyErrorMessage(e, 'Unable to update status.'))
  });
  const tick = useMutation({
    mutationFn: (v: {index: number; done: boolean}) =>
      myTaskApi.tick(id, v.index, v.done),
    onSuccess: refresh,
    onError: e =>
      setError(getFriendlyErrorMessage(e, 'Unable to update checklist.'))
  });
  const openFile = useMutation({
    mutationFn: async (v: {
      submissionId: string;
      index: number;
      win: Window;
    }) => {
      try {
        const url = await myTaskApi.attachmentUrl(v.submissionId, v.index);
        v.win.location.href = url;
      } catch (e) {
        v.win.close();
        throw e;
      }
    },
    onError: e =>
      setError(getFriendlyErrorMessage(e, 'Unable to open this file.'))
  });

  if (detail.isLoading) {
    return <SkeletonDetail />;
  }
  if (!detail.data) {
    const notFound = (detail.error as {status?: number} | null)?.status === 404;
    return (
      <div className="space-y-2 text-sm">
        <p role="alert">
          {notFound
            ? "This task doesn't exist or was removed."
            : getFriendlyErrorMessage(detail.error, 'Unable to load task.')}
        </p>
        <Link href="/my-tasks" className="text-primary underline">
          Back to My tasks
        </Link>
      </div>
    );
  }

  const {task, history, submissions} = detail.data;
  const locked = task.status === 'submitted' || task.status === 'verified';
  const busy = status.isPending || tick.isPending;
  const due = formatDue(task.dueDate);
  const latest = submissions[0];
  const sheetOpen = task.status === 'in_progress' && wantsSubmit;
  const go = (to: MyTaskStatus) => {
    setError(null);
    status.mutate({to});
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="break-words text-3xl font-bold tracking-tight">{task.title}</h1>
        <div className="flex flex-wrap gap-2">
          <TaskFlags task={task} />
        </div>
      </div>

      <dl className="grid max-w-xl grid-cols-[100px_minmax(0,1fr)] break-words sm:grid-cols-[120px_minmax(0,1fr)] gap-2 text-sm">
        <dt className="text-muted-foreground">Board</dt>
        <dd>{task.board.name}</dd>
        <dt className="text-muted-foreground">Due date</dt>
        <dd className="flex items-center gap-2">
          {due ?? 'None'}
        </dd>
        <dt className="text-muted-foreground">Priority</dt>
        <dd className="capitalize">{task.priority}</dd>
        <dt className="text-muted-foreground">Status</dt>
        <dd>{STATUS_LABEL[task.status] ?? task.status}</dd>
      </dl>

      {task.description && (
        <p className="max-w-xl whitespace-pre-wrap text-sm">
          {task.description}
        </p>
      )}

      {task.status === 'blocked' && task.blockedReason && (
        <p className="text-sm">
          <span className="text-muted-foreground">Blocked: </span>
          {task.blockedReason}
        </p>
      )}

      {task.status === 'in_progress' && latest?.review?.decision === 'sent_back' && (
        <p role="status" className="max-w-xl rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
          <span className="font-medium">Sent back: </span>
          {latest.review.note}
        </p>
      )}

      {task.checklist.length > 0 && (
        <ul className="space-y-1 text-sm">
          {task.checklist.map((c, i) => (
            <li key={i}>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={c.done}
                  disabled={locked || busy}
                  onChange={e => {
                    setError(null);
                    tick.mutate({index: i, done: e.target.checked});
                  }}
                />
                {c.text}
              </label>
            </li>
          ))}
        </ul>
      )}

      {task.attachmentRequired && (
        <p className="text-sm text-muted-foreground">
          An attachment is required when submitting.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {!locked && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {task.status === 'not_started' && (
              <Button disabled={busy} onClick={() => go('in_progress')}>
                Start
              </Button>
            )}
            {task.status === 'in_progress' && (
              <>
                <Button
                  variant="outline"
                  disabled={busy || blocking}
                  onClick={() => setBlocking(true)}
                >
                  Mark blocked
                </Button>
                <Button
                  ref={submitBtn}
                  disabled={busy}
                  onClick={() => {
                    setError(null);
                    router.replace(`/my-tasks/${id}?submit=1`);
                  }}
                >
                  Submit work
                </Button>
              </>
            )}
            {task.status === 'blocked' && (
              <Button disabled={busy} onClick={() => go('in_progress')}>
                Resume
              </Button>
            )}
          </div>
          {blocking && task.status === 'in_progress' && (
            <div className="flex max-w-xl flex-wrap items-center gap-2">
              <input
                aria-label="Why is this blocked?"
                placeholder="Why is this blocked?"
                maxLength={300}
                autoFocus
                className={`${fieldClass} flex-1`}
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
              <Button
                disabled={!reason.trim() || busy}
                onClick={() => {
                  setError(null);
                  status.mutate({to: 'blocked', reason: reason.trim()});
                }}
              >
                Confirm blocked
              </Button>
              <Button variant="ghost" onClick={() => setBlocking(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      )}

      {submissions.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Submissions</h2>
          <ul className="space-y-2 text-sm">
            {submissions.map(s => (
              <li
                key={s.id}
                className="rounded-2xl border border-border bg-card p-3"
              >
                <p className="whitespace-pre-wrap">{s.summary}</p>
                <p className="text-muted-foreground">{formatAt(s.createdAt)}</p>
                <ReviewLine review={s.review} />
                {s.attachments.length > 0 && (
                  <ul className="mt-1 space-y-1">
                    {s.attachments.map((a, i) => (
                      <li key={i}>
                        <button
                          type="button"
                          className="text-primary underline disabled:opacity-50"
                          disabled={openFile.isPending}
                          onClick={() => {
                            setError(null);
                            // Open a blank window synchronously so popup blockers allow it; the 5-minute signed URL is filled in after the fetch.
                            const win = window.open('', '_blank');
                            if (!win) return setError(POPUP_ERROR);
                            win.opener = null;
                            openFile.mutate({
                              submissionId: s.id,
                              index: i,
                              win
                            });
                          }}
                        >
                          {a.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <TaskHistory history={history} />

      {sheetOpen && (
        <SubmitWorkSheet
          task={task}
          returnFocusRef={submitBtn}
          onClose={() => router.replace(`/my-tasks/${id}`)}
        />
      )}
    </div>
  );
}

export default function MyTaskPage() {
  return (
    <Suspense>
      <MyTaskDetail />
    </Suspense>
  );
}
