'use client';

import {Suspense, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {useQuery} from '@tanstack/react-query';
import {BoardPicker} from '@/components/boards/BoardPicker';
import {Kanban} from '@/components/boards/Kanban';
import {boardApi} from '@/lib/api/boardApi';
import {memberApi} from '@/lib/api/memberApi';
import {taskApi} from '@/lib/api/taskApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import PageHeader from '@/components/app/PageHeader';
import AssignTaskButton from '@/components/tasks/AssignTaskButton';

const selectClass =
  'h-10 max-md:h-11 rounded-md border border-border bg-background px-3 text-sm';

function BoardsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [owner, setOwner] = useState('');
  const [priority, setPriority] = useState('');

  const boards = useQuery({
    queryKey: ['boards'],
    queryFn: boardApi.list,
    refetchOnWindowFocus: false
  });
  const members = useQuery({
    queryKey: ['members'],
    queryFn: memberApi.list,
    refetchOnWindowFocus: false
  });

  const list = boards.data ?? [];
  const wanted = params.get('board');
  // Fall back to the first board when the URL id is missing or no longer exists.
  const boardId = list.find(b => b.id === wanted)?.id ?? list[0]?.id ?? null;

  const tasks = useQuery({
    queryKey: ['tasks', boardId],
    queryFn: () => taskApi.listByBoard(boardId as string),
    enabled: !!boardId,
    refetchOnWindowFocus: false
  });

  const visible = (tasks.data ?? []).filter(
    t =>
      (!owner || t.assignee.id === owner) &&
      (!priority || t.priority === priority)
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Boards" subtitle="Make progress visible." action={<AssignTaskButton />} />

      {boards.isLoading && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}
      {boards.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getFriendlyErrorMessage(boards.error, 'Unable to load boards.')}
        </p>
      )}

      {boards.data && (
        <BoardPicker
          boards={list}
          selectedId={boardId}
          onSelect={id => router.replace(`/boards?board=${id}`)}
        />
      )}

      {boardId && (
        <>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              Owner
              <select
                className={selectClass}
                value={owner}
                onChange={e => setOwner(e.target.value)}
              >
                <option value="">All</option>
                {members.data?.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              Priority
              <select
                className={selectClass}
                value={priority}
                onChange={e => setPriority(e.target.value)}
              >
                <option value="">All</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
          </div>
          {tasks.isLoading && (
            <p className="text-sm text-muted-foreground">Loading...</p>
          )}
          {tasks.isError && (
            <p role="alert" className="text-sm text-destructive">
              {getFriendlyErrorMessage(tasks.error, 'Unable to load tasks.')}
            </p>
          )}
          {tasks.data && <Kanban tasks={visible} />}
        </>
      )}
    </div>
  );
}

export default function BoardsPage() {
  return (
    <Suspense>
      <BoardsContent />
    </Suspense>
  );
}
