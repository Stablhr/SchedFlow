'use client';

import {useRef, useState} from 'react';
import Link from 'next/link';
import {useParams, useRouter} from 'next/navigation';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {fieldClass} from '@/components/tasks/TaskForm';
import {TaskFlags} from '@/components/tasks/TaskFlags';
import {formatDue} from '@/components/boards/TaskCard';
import {
  STATUS_LABEL,
  TaskHistory,
  formatAt
} from '@/components/tasks/TaskHistory';
import {taskApi} from '@/lib/api/taskApi';
import {reviewApi} from '@/lib/api/reviewApi';
import {myTaskApi} from '@/lib/api/myTaskApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {SkeletonDetail} from '@/components/app/Skeletons';

const POPUP_ERROR =
  "Couldn't open the file. Allow pop-ups for this site and try again.";

export default function ReviewSubmissionPage() {
  const id = useParams<{taskId: string}>().taskId;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState('');
  const sendBackRef = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: ['task', id],
    queryFn: () => taskApi.get(id),
    refetchOnWindowFocus: false,
    retry: false
  });

  const decide = useMutation({
    mutationFn: (v: {decision: 'verified' | 'sent_back'; note?: string}) =>
      reviewApi.decide(id, v.decision, v.note),
    onSuccess: async task => {
      await Promise.all([
        queryClient.invalidateQueries({queryKey: ['reviews']}),
        queryClient.invalidateQueries({queryKey: ['task', id]}),
        queryClient.invalidateQueries({queryKey: ['tasks', task.boardId]}),
        queryClient.invalidateQueries({queryKey: ['boards']})
      ]);
      router.push('/reviews');
    },
    onError: e => {
      if ((e as {status?: number} | null)?.status === 409) {
        setError('Someone already reviewed this.');
        setSendingBack(false);
        queryClient.invalidateQueries({queryKey: ['task', id]});
        queryClient.invalidateQueries({queryKey: ['reviews']});
      } else {
        setError(getFriendlyErrorMessage(e, 'Unable to save your review.'));
      }
    }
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
    const notFound =
      (detail.error as {status?: number} | null)?.status === 404;
    return (
      <div className="space-y-2 text-sm">
        <p role="alert">
          {notFound
            ? "This task doesn't exist or was removed."
            : getFriendlyErrorMessage(detail.error, 'Unable to load task.')}
        </p>
        <Link href="/reviews" className="text-primary underline">
          Back to Ready to review
        </Link>
      </div>
    );
  }

  const {task, history, submissions} = detail.data;
  const latest = submissions[0];
  const due = formatDue(task.dueDate);
  const reviewable = task.status === 'submitted' && !task.archivedAt && !!latest;
  const busy = decide.isPending;

  return (
    <div className="space-y-6">
      <Link href="/reviews" className="text-sm text-primary underline">
        Back to Ready to review
      </Link>
      <div className="space-y-1">
        <h1 className="break-words text-3xl font-bold tracking-tight">{task.title}</h1>
        <div className="flex flex-wrap gap-2">
          <TaskFlags task={task} />
        </div>
      </div>

      <dl className="grid max-w-xl grid-cols-[100px_minmax(0,1fr)] break-words sm:grid-cols-[120px_minmax(0,1fr)] gap-2 text-sm">
        <dt className="text-muted-foreground">Employee</dt>
        <dd>{task.assignee.name}</dd>
        <dt className="text-muted-foreground">Board</dt>
        <dd>{task.board.name}</dd>
        <dt className="text-muted-foreground">Due date</dt>
        <dd>{due ?? 'None'}</dd>
        <dt className="text-muted-foreground">Status</dt>
        <dd>
          {task.archivedAt
            ? 'This task was archived.'
            : (STATUS_LABEL[task.status] ?? task.status)}
        </dd>
      </dl>

      {latest && (
        <section className="space-y-2">
          <h2 className="font-semibold">Latest submission</h2>
          <div className="space-y-2 rounded-2xl border border-border bg-card p-3 text-sm">
            <p className="whitespace-pre-wrap">{latest.summary}</p>
            <p className="text-muted-foreground">{formatAt(latest.createdAt)}</p>
            {latest.attachments.length > 0 && (
              <ul className="space-y-1">
                {latest.attachments.map((a, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      className="text-primary underline disabled:opacity-50"
                      disabled={openFile.isPending}
                      onClick={() => {
                        setError(null);
                        // Open a blank window synchronously so popup blockers allow it; the signed URL is filled in after the fetch.
                        const win = window.open('', '_blank');
                        if (!win) return setError(POPUP_ERROR);
                        win.opener = null;
                        openFile.mutate({submissionId: latest.id, index: i, win});
                      }}
                    >
                      {a.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {task.checklist.length > 0 && (
        <ul className="space-y-1 text-sm">
          {task.checklist.map((c, i) => (
            <li key={i}>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={c.done} readOnly disabled />
                {c.text}
              </label>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {reviewable && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              disabled={busy}
              onClick={() => {
                setError(null);
                decide.mutate({decision: 'verified'});
              }}
            >
              Verify
            </Button>
            {!sendingBack && (
              <Button
                ref={sendBackRef}
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setSendingBack(true);
                }}
              >
                Send back
              </Button>
            )}
          </div>
          {sendingBack && (
            <div className="max-w-xl space-y-2">
              <label className="block space-y-1 text-sm font-medium">
                What needs to change?
                <textarea
                  className={`${fieldClass} min-h-24 font-normal`}
                  maxLength={1000}
                  required
                  autoFocus
                  value={note}
                  disabled={busy}
                  onChange={e => setNote(e.target.value)}
                />
              </label>
              <div className="flex gap-2">
                <Button
                  disabled={!note.trim() || busy}
                  onClick={() => {
                    setError(null);
                    decide.mutate({decision: 'sent_back', note: note.trim()});
                  }}
                >
                  Send back
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setSendingBack(false);
                    setTimeout(() => sendBackRef.current?.focus());
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <TaskHistory history={history} />
    </div>
  );
}
