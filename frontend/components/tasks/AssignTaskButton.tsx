'use client';

import {Suspense} from 'react';
import Link from 'next/link';
import {usePathname, useSearchParams} from 'next/navigation';
import {Plus} from 'lucide-react';
import {buttonVariants} from '@/components/ui/button';

function Inner() {
  const board = useSearchParams().get('board');
  const onBoards = usePathname() === '/boards';
  const href = onBoards && board ? `/tasks/new?board=${encodeURIComponent(board)}` : '/tasks/new';
  return (
    <Link href={href} className={buttonVariants()}>
      <Plus /> Assign task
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
