'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {TaskForm} from '@/components/tasks/TaskForm';
import {myTaskApi} from '@/lib/api/myTaskApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

export default function NewMyTaskPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const boards = useQuery({
    queryKey: ['my-boards'],
    queryFn: myTaskApi.boards,
    refetchOnWindowFocus: false
  });

  const create = useMutation({
    mutationFn: myTaskApi.create,
    onSuccess: async () => {
      await queryClient.invalidateQueries({queryKey: ['my-tasks']});
      router.push('/my-tasks');
    },
    onError: e => setError(getFriendlyErrorMessage(e, 'Unable to add task.'))
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        Add task for myself
      </h1>
      {boards.error && (
        <p role="alert" className="text-sm text-destructive">
          {getFriendlyErrorMessage(boards.error, 'Unable to load the form.')}
        </p>
      )}
      {boards.data?.length === 0 && (
        <p className="text-sm">
          There are no boards yet. Ask your manager to create one first.
        </p>
      )}
      {boards.data && boards.data.length > 0 && (
        <TaskForm
          mode="create"
          selfAssign
          boards={boards.data}
          members={[]}
          submitting={create.isPending}
          error={error}
          onSubmit={v => {
            setError(null);
            create.mutate({
              title: v.title,
              description: v.description,
              boardId: v.boardId,
              dueDate: v.dueDate,
              priority: v.priority,
              attachmentRequired: v.attachmentRequired,
              checklist: v.checklist.map(c => ({text: c.text}))
            });
          }}
        />
      )}
      <Link href="/my-tasks" className="inline-block text-sm text-primary underline">
        Back to My tasks
      </Link>
    </div>
  );
}
