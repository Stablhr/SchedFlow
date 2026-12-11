'use client';

import {useEffect, useRef, useState, type RefObject} from 'react';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {fieldClass} from '@/components/tasks/TaskForm';
import {formatDue} from '@/components/boards/TaskCard';
import {myTaskApi} from '@/lib/api/myTaskApi';
import {UploadError, uploadFile} from '@/lib/api/uploadFile';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import type {TaskDetail} from '@/lib/api/taskApi';
import {ACCEPT, MAX_BYTES, MAX_FILES, validateFiles} from '@/lib/tasks/fileRules';

export {ACCEPT, MAX_BYTES, MAX_FILES};

export function SubmitWorkSheet({
  task,
  returnFocusRef,
  onClose
}: {
  task: TaskDetail;
  returnFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const [summary, setSummary] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);

  // Native modal: focus trap, inert background and Esc come from the browser.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
    summaryRef.current?.focus();
    return () => {
      d?.close();
      // The button we return to is still mounted when the sheet unmounts, so reading .current here is intended.
      (returnFocusRef?.current ?? opener)?.focus();
    };
  }, [returnFocusRef]);

  const submit = useMutation({
    mutationFn: async () => {
      const uploaded: Awaited<ReturnType<typeof uploadFile>>[] = [];
      if (files.length > 0) {
        // One signature covers every file of this submission.
        const signed = await myTaskApi.signUpload(task.id);
        for (const f of files) uploaded.push(await uploadFile(f, signed));
      }
      return myTaskApi.submit(task.id, {
        summary: summary.trim(),
        attachments: uploaded
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({queryKey: ['my-tasks']}),
        queryClient.invalidateQueries({queryKey: ['my-task', task.id]})
      ]);
      onClose();
    },
    onError: e =>
      setError(
        e instanceof UploadError
          ? e.message
          : getFriendlyErrorMessage(e, 'Unable to submit your work.')
      )
  });

  const due = formatDue(task.dueDate);
  const pending = submit.isPending;
  const needsFile = task.attachmentRequired && files.length === 0;
  const canSubmit = summary.trim().length > 0 && !needsFile && !pending;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="submit-title"
      className="m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-background p-5 text-foreground backdrop:bg-foreground/40 sm:m-auto sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-2xl sm:border sm:border-border"
      onClose={() => {
        // Native close (e.g. a second Esc in Chrome) must reach the parent; skip when we closed it ourselves in cleanup.
        // Also skip when reopened: StrictMode's queued close event fires after the remount's showModal().
        const d = dialogRef.current;
        if (d?.isConnected && !d.open) onClose();
      }}
      onCancel={e => {
        e.preventDefault();
        if (!pending) onClose();
      }}
    >
      <div className="flex flex-col gap-4">
        <div className="space-y-1">
          <h2 id="submit-title" className="text-xl font-semibold">
            {task.title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {task.progress.done}/{task.progress.total} checklist items
            {due && ` · Due ${due}`}
          </p>
        </div>

        <label className="space-y-1 text-sm font-medium">
          Work summary
          <textarea
            ref={summaryRef}
            className={`${fieldClass} min-h-28 font-normal`}
            maxLength={2000}
            value={summary}
            disabled={pending}
            onChange={e => setSummary(e.target.value)}
          />
        </label>

        <div className="space-y-2 text-sm">
          <label className="space-y-1 font-medium">
            <span className="block">
              Attachments{task.attachmentRequired && ' (required)'}
            </span>
            <input
              type="file"
              multiple
              accept={ACCEPT}
              disabled={pending}
              className="block font-normal"
              onChange={e => {
                const added = Array.from(e.target.files ?? []);
                e.target.value = '';
                const problem = validateFiles(files, added);
                setError(problem);
                if (!problem) setFiles([...files, ...added]);
              }}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            PDF, PNG, JPG, DOCX or XLSX · up to {MAX_FILES} files · 10 MB each
          </p>
          {needsFile && (
            <p className="text-xs text-destructive">
              An attachment is required to submit.
            </p>
          )}
          {files.length > 0 && (
            <ul className="space-y-1">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2">
                  <span className="truncate">{f.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!canSubmit}
            onClick={() => {
              setError(null);
              submit.mutate();
            }}
          >
            {pending ? 'Submitting...' : 'Submit for review'}
          </Button>
          <Button variant="ghost" disabled={pending} onClick={onClose}>
            Keep working
          </Button>
        </div>
      </div>
    </dialog>
  );
}
