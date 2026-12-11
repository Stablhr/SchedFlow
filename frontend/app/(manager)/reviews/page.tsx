'use client';

import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {buttonVariants} from '@/components/ui/button';
import {formatDue} from '@/components/boards/TaskCard';
import {formatAt} from '@/components/tasks/TaskHistory';
import {reviewApi} from '@/lib/api/reviewApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

// First 140 characters, cut at a word boundary.
function excerpt(text: string, max = 140) {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const at = cut.lastIndexOf(' ');
  return `${(at > 0 ? cut.slice(0, at) : cut).trimEnd()}…`;
}

export default function ReviewsPage() {
  const reviews = useQuery({
    queryKey: ['reviews'],
    queryFn: reviewApi.list,
    refetchOnWindowFocus: false
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Ready to review</h1>

      {reviews.isLoading && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}
      {reviews.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getFriendlyErrorMessage(reviews.error, 'Unable to load reviews.')}
        </p>
      )}
      {reviews.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nothing to review right now.
        </p>
      )}

      <ul className="space-y-3">
        {reviews.data?.map(r => {
          const due = formatDue(r.dueDate);
          return (
            <li
              key={r.submissionId}
              className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{r.title}</h2>
                  <p className="text-muted-foreground">
                    {r.assigneeName} · {r.boardName} · Submitted{' '}
                    {formatAt(r.submittedAt)}
                    {due && ` · Due ${due}`}
                  </p>
                </div>
                <Link
                  href={`/reviews/${r.taskId}`}
                  aria-label={`Review submission: ${r.title}`}
                  className={buttonVariants({size: 'sm'})}
                >
                  Review submission
                </Link>
              </div>
              <p className="whitespace-pre-wrap">{excerpt(r.summary)}</p>
              {r.attachmentCount > 0 && (
                <p className="text-muted-foreground">
                  {r.attachmentNames.join(', ')}
                  {r.attachmentCount > r.attachmentNames.length &&
                    ` +${r.attachmentCount - r.attachmentNames.length} more`}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
