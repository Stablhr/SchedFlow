'use client';

import {Suspense, useState} from 'react';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {TaskForm} from '@/components/tasks/TaskForm';
import {boardApi} from '@/lib/api/boardApi';
import {memberApi} from '@/lib/api/memberApi';
import {taskApi} from '@/lib/api/taskApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import PageHeader from '@/components/app/PageHeader';

function NewTaskContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const board = useSearchParams().get('board');
  const [error, setError] = useState<string | null>(null);

  const boards = useQuery({queryKey: ['boards'], queryFn: boardApi.list});
  const members = useQuery({queryKey: ['members'], queryFn: memberApi.list});

  const create = useMutation({
    mutationFn: taskApi.create,
    onSuccess: async task => {
      await Promise.all([
        queryClient.invalidateQueries({queryKey: ['tasks', task.boardId]}),
        queryClient.invalidateQueries({queryKey: ['boards']})
      ]);
      router.push(`/boards?board=${task.boardId}`);
    },
    onError: e => setError(getFriendlyErrorMessage(e, 'Unable to assign task.'))
  });

  const loadError = boards.error ?? members.error;
  const noMembers = members.data?.length === 0;
  const noBoards = boards.data?.length === 0;
  return (
    <div className="space-y-6">
      <PageHeader title="Assign task" subtitle="Give good work a clear start." />
      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {getFriendlyErrorMessage(loadError, 'Unable to load the form.')}
        </p>
      )}
      {noMembers && (
        <p className="text-sm">
          Invite someone from{' '}
          <Link href="/team" className="text-primary underline">
            Team
          </Link>{' '}
          first.
        </p>
      )}
      {noBoards && (
        <p className="text-sm">
          Create a board on{' '}
          <Link href="/boards" className="text-primary underline">
            Boards
          </Link>{' '}
          first.
        </p>
      )}
      {boards.data && members.data && !noBoards && !noMembers && (
        <TaskForm
          mode="create"
          boards={boards.data}
          members={members.data}
          initial={
            board && boards.data.some(b => b.id === board)
              ? {boardId: board}
              : undefined
          }
          submitting={create.isPending}
          error={error}
          onSubmit={v => {
            setError(null);
            create.mutate({
              title: v.title,
              description: v.description,
              boardId: v.boardId,
              assigneeId: v.assigneeId,
              dueDate: v.dueDate,
              priority: v.priority,
              attachmentRequired: v.attachmentRequired,
              checklist: v.checklist.map(c => ({text: c.text}))
            });
          }}
        />
      )}
    </div>
  );
}

export default function NewTaskPage() {
  return (
    <Suspense>
      <NewTaskContent />
    </Suspense>
  );
}
