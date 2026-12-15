import Link from 'next/link';
import {CheckCircle2, Circle} from 'lucide-react';
import type {SetupSteps} from '@/lib/onboarding/setup';

export default function GetStarted({steps}: {steps: SetupSteps}) {
  const items = [
    {done: steps.board, label: 'Create a board', href: '/boards'},
    {done: steps.people, label: 'Add people', hint: 'Invite by email or share your join code', href: '/team'},
    {done: steps.task, label: 'Assign the first task', href: '/tasks/new'}
  ];
  const doneCount = items.filter(i => i.done).length;

  return (
    <section aria-labelledby="get-started-heading" className="surface-card space-y-4 p-4 sm:p-6">
      <div>
        <h2 id="get-started-heading" className="text-lg font-semibold">Get started</h2>
        <p className="text-sm text-muted-foreground">{doneCount} of 3 done</p>
      </div>
      <ol className="space-y-1">
        {items.map(item => {
          const body = (
            <>
              {item.done ? (
                <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <span>
                <span className={item.done ? 'text-muted-foreground line-through' : 'font-medium'}>
                  {item.label}
                </span>
                <span className="sr-only">{item.done ? ', done' : ', to do'}</span>
                {item.hint && !item.done && (
                  <span className="block text-sm text-muted-foreground">{item.hint}</span>
                )}
              </span>
            </>
          );
          return (
            <li key={item.label}>
              {item.done ? (
                <div className="flex min-h-11 items-center gap-3 px-2">{body}</div>
              ) : (
                <Link
                  href={item.href}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
