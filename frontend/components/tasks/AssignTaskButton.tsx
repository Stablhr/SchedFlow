'use client';

import {Suspense} from 'react';
import Link from 'next/link';
import {usePathname, useSearchParams} from 'next/navigation';
import {useQuery} from '@tanstack/react-query';
import {Plus} from 'lucide-react';
import {buttonVariants} from '@/components/ui/button';
import {boardApi} from '@/lib/api/boardApi';
import {memberApi} from '@/lib/api/memberApi';
import {getSetupSteps} from '@/lib/onboarding/setup';

function Inner() {
  const board = useSearchParams().get('board');
  const onBoards = usePathname() === '/boards';
  // Same keys and fetchers as /tasks/new, so the cache is shared.
  const boards = useQuery({queryKey: ['boards'], queryFn: boardApi.list});
  const members = useQuery({queryKey: ['members'], queryFn: memberApi.list});
  const steps = getSetupSteps({boards: boards.data, members: members.data});

  if (!steps?.canAssign) {
    return (
      <div className="flex flex-col items-end gap-1">
        <span
          role="link"
          tabIndex={0}
          aria-disabled="true"
          aria-describedby={steps ? 'assign-hint' : undefined}
          className={buttonVariants({className: 'cursor-not-allowed opacity-50'})}
        >
          <Plus aria-hidden="true" /> Assign task
        </span>
        {steps && (
          <p id="assign-hint" className="text-xs text-muted-foreground">
            Create a board and add someone first.
          </p>
        )}
      </div>
    );
  }

  const href = onBoards && board ? `/tasks/new?board=${encodeURIComponent(board)}` : '/tasks/new';
  return (
    <Link href={href} className={buttonVariants()}>
      <Plus aria-hidden="true" /> Assign task
    </Link>
  );
}

export default function AssignTaskButton() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
