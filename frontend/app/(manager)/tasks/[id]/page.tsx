'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {TaskForm, fieldClass} from '@/components/tasks/TaskForm';
import {formatDue} from '@/components/boards/TaskCard';
import {memberApi} from '@/lib/api/memberApi';
import {taskApi, type HistoryItem} from '@/lib/api/taskApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

const STATUS: Record<string, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  blocked: 'Blocked',
  submitted: 'Awaiting review',
  verified: 'Done'
};

const FIELD_WORDS: Record<string, string> = {
  title: 'title',
  description: 'description',
  dueDate: 'due date',
  priority: 'priority',
  checklist: 'checklist',
  attachmentRequired: 'attachment requirement'
};

function describe(h: HistoryItem) {
  const who = h.actor.name;
  const meta = h.meta ?? {};
  switch (h.type) {
    case 'created':
      return `${who} created this task`;
    case 'reassigned':
      return `${who} reassigned this from ${meta.fromName} to ${meta.toName}`;
    case 'edited': {
      const words = ((meta.fields as string[] | undefined) ?? []).map(
        f => `the ${FIELD_WORDS[f] ?? f}`
      );
      const list =
        words.length > 1
          ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
          : words[0];
      return list ? `${who} edited ${list}` : `${who} updated this task`;
    }
    case 'archived':
      return `${who} archived this task`;
    default:
      return `${who} updated this task`;
  }
}

const formatAt = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });

export default function TaskDetailPage() {
  const id = useParams<{id: string}>().id;
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: ['task', id],
    queryFn: () => taskApi.get(id),
    refetchOnWindowFocus: false,
    retry: false
  });
  const members = useQuery({
    queryKey: ['members'],
    queryFn: memberApi.list,
    refetchOnWindowFocus: false
  });

  const task = detail.data?.task;
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({queryKey: ['task', id]}),
      queryClient.invalidateQueries({queryKey: ['tasks', task?.boardId]}),
      queryClient.invalidateQueries({queryKey: ['boards']})
    ]);
  const onError = (fallback: string) => (e: unknown) =>
    setError(getFriendlyErrorMessage(e, fallback));

  const update = useMutation({
    mutationFn: (data: Parameters<typeof taskApi.update>[1]) =>
      taskApi.update(id, data),
    onSuccess: async () => {
      await refresh();
      setEditing(false);
    },
    onError: onError('Unable to save changes.')
  });
  const reassign = useMutation({
    mutationFn: (to: string) => taskApi.reassign(id, to),
    onSuccess: async () => {
      await refresh();
      setAssigneeId(null);
    },
    onError: onError('Unable to reassign task.')
  });
  const archive = useMutation({
    mutationFn: () => taskApi.archive(id),
    onSuccess: async () => {
      await refresh();
      setConfirming(false);
    },
    onError: onError('Unable to archive task.')
  });

  if (detail.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }
  if (!task || !detail.data) {
    const notFound =
      (detail.error as {status?: number} | null)?.status === 404;
    return (
      <div className="space-y-2 text-sm">
        <p role="alert">
          {notFound
            ? "This task doesn't exist or was removed."
            : getFriendlyErrorMessage(detail.error, 'Unable to load task.')}
        </p>
        <Link href="/boards" className="text-primary underline">
          Back to Boards
        </Link>
      </div>
    );
  }

  const archived = !!task.archivedAt;
  const due = formatDue(task.dueDate);
  const history = detail.data.history; // API returns newest first
  // The current assignee may be missing from the active list (deactivated): fall back to the placeholder.
  const listed = members.data?.some(m => m.id === task.assignee.id);
  const selected = assigneeId ?? (listed ? task.assignee.id : '');

  if (editing) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Edit task</h1>
        <TaskForm
          mode="edit"
          boards={[]}
          members={[]}
          initial={{
            title: task.title,
            description: task.description,
            dueDate: task.dueDate ?? '',
            priority: task.priority,
            checklist: task.checklist,
            attachmentRequired: task.attachmentRequired
          }}
          submitting={update.isPending}
          error={error}
          onSubmit={v => {
            setError(null);
            // Send only what changed so stale checklist ticks never overwrite employees' progress.
            const old = {
              title: task.title,
              description: task.description,
              dueDate: task.dueDate ?? '',
              priority: task.priority,
              checklist: task.checklist,
              attachmentRequired: task.attachmentRequired
            };
            const changed = Object.fromEntries(
              Object.entries(v).filter(
                ([k, val]) =>
                  k in old &&
                  JSON.stringify(val) !==
                    JSON.stringify(old[k as keyof typeof old])
              )
            );
            if (Object.keys(changed).length === 0) return setEditing(false);
            update.mutate(changed);
          }}
        />
        <Button
          variant="ghost"
          onClick={() => {
            setError(null);
            setEditing(false);
          }}
        >
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">{task.title}</h1>
        {archived && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
            Archived
          </span>
        )}
      </div>

      <dl className="grid max-w-xl grid-cols-[120px_1fr] gap-2 text-sm">
        <dt className="text-muted-foreground">Board</dt>
        <dd>{task.board.name}</dd>
        <dt className="text-muted-foreground">Assignee</dt>
        <dd>{task.assignee.name}</dd>
        <dt className="text-muted-foreground">Due date</dt>
        <dd>{due ?? 'None'}</dd>
        <dt className="text-muted-foreground">Priority</dt>
        <dd className="capitalize">{task.priority}</dd>
        <dt className="text-muted-foreground">Status</dt>
        <dd>{STATUS[task.status] ?? task.status}</dd>
      </dl>

      {task.description && (
        <p className="max-w-xl whitespace-pre-wrap text-sm">
          {task.description}
        </p>
      )}

      {task.checklist.length > 0 && (
        <ul className="space-y-1 text-sm">
          {task.checklist.map((c, i) => (
            <li key={i} className="flex items-center gap-2">
              <input type="checkbox" checked={c.done} readOnly disabled />
              {c.text}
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

      {!archived && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => {
              setError(null);
              setEditing(true);
            }}
          >
            Edit
          </Button>
          <select
            aria-label="Reassign to"
            className={`${fieldClass} w-auto`}
            value={selected}
            onChange={e => setAssigneeId(e.target.value)}
          >
            <option value="" disabled>
              Choose a team member
            </option>
            {members.data?.map(m => (
              <option key={m.id} value={m.id}>
                {m.firstName} {m.lastName}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            disabled={!selected || selected === task.assignee.id || reassign.isPending}
            onClick={() => {
              setError(null);
              reassign.mutate(selected);
            }}
          >
            Reassign
          </Button>
          {confirming ? (
            <span className="flex items-center gap-2 text-sm">
              Archive this task?
              <Button
                variant="destructive"
                disabled={archive.isPending}
                onClick={() => {
                  setError(null);
                  archive.mutate();
                }}
              >
                Confirm
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </span>
          ) : (
            <Button variant="destructive" onClick={() => setConfirming(true)}>
              Archive
            </Button>
          )}
        </div>
      )}

      <section className="space-y-2">
        <h2 className="font-semibold">History</h2>
        <ul className="space-y-1 text-sm">
          {history.map(h => (
            <li key={h.id}>
              {describe(h)}{' '}
              <span className="text-muted-foreground">
                · {formatAt(h.at)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
