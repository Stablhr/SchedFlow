import type {HistoryItem, SubmissionReview} from '@/lib/api/taskApi';

export const STATUS_LABEL: Record<string, string> = {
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
    case 'status_changed': {
      const to = String(meta.to);
      const reason = meta.reason ? ` — ${meta.reason}` : '';
      return `${who} moved this to ${STATUS_LABEL[to] ?? to}${reason}`;
    }
    case 'checklist_updated':
      return `${who} ${meta.done ? 'ticked' : 'unticked'} “${meta.text}”`;
    case 'submitted':
      return `${who} submitted work`;
    case 'verified':
      return `${who} verified this work`;
    case 'sent_back':
      return `${who} sent this back${meta.note ? ` — ${meta.note}` : ''}`;
    default:
      return `${who} updated this task`;
  }
}

export const formatAt = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });

// History arrives newest first.
export function TaskHistory({history}: {history: HistoryItem[]}) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">History</h2>
      <ul className="space-y-1 text-sm">
        {history.map(h => (
          <li key={h.id}>
            {describe(h)}{' '}
            <span className="text-muted-foreground">· {formatAt(h.at)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ReviewLine({review}: {review: SubmissionReview | null}) {
  if (!review) return null;
  return (
    <p className="mt-1">
      <span className="font-medium">
        {review.decision === 'verified' ? 'Verified' : 'Sent back'}
      </span>{' '}
      by {review.reviewerName}
      <span className="text-muted-foreground">
        {' '}
        · {formatAt(review.reviewedAt)}
      </span>
      {review.note && <span className="block whitespace-pre-wrap">{review.note}</span>}
    </p>
  );
}
