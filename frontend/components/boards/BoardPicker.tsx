'use client';

import {useState} from 'react';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {Plus, Settings} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {boardApi, type Board} from '@/lib/api/boardApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

type Props = {
  boards: Board[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

function BoardForm({
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel
}: {
  initial?: {name: string; description: string};
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (v: {name: string; description: string}) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  return (
    <form
      className="space-y-4"
      onSubmit={e => {
        e.preventDefault();
        if (pending) return;
        onSubmit({name: name.trim(), description: description.trim()});
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="board-name">Name</Label>
        <Input
          id="board-name"
          value={name}
          maxLength={60}
          onChange={e => setName(e.target.value)}
          disabled={pending}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="board-desc">Description</Label>
        <Input
          id="board-desc"
          value={description}
          maxLength={300}
          onChange={e => setDescription(e.target.value)}
          disabled={pending}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className="rounded-full" disabled={pending}>
          {pending ? 'Saving...' : submitLabel}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

export function BoardPicker({boards, selectedId, onSelect}: Props) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'none' | 'new' | 'settings'>('none');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = boards.find(b => b.id === selectedId);

  const refresh = () => queryClient.invalidateQueries({queryKey: ['boards']});
  const close = () => {
    setMode('none');
    setConfirming(false);
    setError(null);
  };
  const onError = (fallback: string) => (e: unknown) =>
    setError(getFriendlyErrorMessage(e, fallback));

  const create = useMutation({
    mutationFn: boardApi.create,
    onSuccess: async board => {
      await refresh();
      onSelect(board.id);
      close();
    },
    onError: onError('Unable to create board.')
  });
  const update = useMutation({
    mutationFn: (v: {name: string; description: string}) =>
      boardApi.update(selectedId as string, v),
    onSuccess: async () => {
      await refresh();
      close();
    },
    onError: onError('Unable to update board.')
  });
  const archive = useMutation({
    mutationFn: () => boardApi.archive(selectedId as string),
    onSuccess: async () => {
      queryClient.removeQueries({queryKey: ['tasks', selectedId]});
      await refresh();
      close();
    },
    onError: onError('Unable to archive board.')
  });

  // Empty state: no boards yet.
  if (boards.length === 0) {
    return (
      <section className="surface-card space-y-4 p-4 sm:p-6">
        <h2 className="text-xl font-semibold">Create your first board</h2>
        <BoardForm
          submitLabel="Create board"
          pending={create.isPending}
          error={error}
          onSubmit={v => {
            setError(null);
            create.mutate(v);
          }}
        />
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {boards.map(b => (
          <button
            key={b.id}
            type="button"
            onClick={() => {
              close();
              onSelect(b.id);
            }}
            aria-pressed={b.id === selectedId}
            className={`rounded-full border border-border px-4 py-1.5 text-sm ${
              b.id === selectedId ? 'bg-primary text-primary-foreground' : ''
            }`}
          >
            {b.name} ({b.taskCount})
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setError(null);
            setConfirming(false);
            setMode(mode === 'new' ? 'none' : 'new');
          }}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-4 py-1.5 text-sm"
        >
          <Plus size={14} /> New board
        </button>
        {selected && (
          <Button
            variant="outline"
            size="sm"
            className="ml-auto rounded-full"
            onClick={() => {
              setError(null);
              setConfirming(false);
              setMode(mode === 'settings' ? 'none' : 'settings');
            }}
          >
            <Settings size={14} /> Board settings
          </Button>
        )}
      </div>

      {mode === 'new' && (
        <section className="surface-card p-4 sm:p-6">
          <BoardForm
            submitLabel="Create board"
            pending={create.isPending}
            error={error}
            onSubmit={v => {
              setError(null);
              create.mutate(v);
            }}
            onCancel={close}
          />
        </section>
      )}

      {mode === 'settings' && selected && (
        <section className="surface-card space-y-4 p-4 sm:p-6">
          <BoardForm
            key={selected.id}
            initial={selected}
            submitLabel="Save"
            pending={update.isPending}
            error={error}
            onSubmit={v => {
              setError(null);
              update.mutate(v);
            }}
            onCancel={close}
          />
          {confirming ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Archive this board and its tasks?</span>
              <Button
                variant="destructive"
                size="sm"
                className="rounded-full"
                disabled={archive.isPending}
                onClick={() => {
                  setError(null);
                  archive.mutate();
                }}
              >
                Confirm
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setConfirming(true)}
            >
              Archive board
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
