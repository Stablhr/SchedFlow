'use client';

import {useState} from 'react';
import {Plus, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import type {Board} from '@/lib/api/boardApi';
import type {Member} from '@/lib/api/memberApi';
import type {TaskPriority} from '@/lib/api/taskApi';

export type TaskFormValues = {
  title: string;
  description: string;
  boardId: string;
  assigneeId: string;
  dueDate: string;
  priority: TaskPriority;
  checklist: {text: string; done: boolean}[];
  attachmentRequired: boolean;
};

type Props = {
  initial?: Partial<TaskFormValues>;
  boards: Board[];
  members: Member[];
  mode: 'create' | 'edit';
  submitting: boolean;
  error: string | null;
  onSubmit: (values: TaskFormValues) => void;
};

export const fieldClass =
  'w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50';

// Local YYYY-MM-DD from date parts; toISOString() is UTC and can be off by a day.
function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function TaskForm({
  initial,
  boards,
  members,
  mode,
  submitting,
  error,
  onSubmit
}: Props) {
  const [v, setV] = useState<TaskFormValues>({
    title: '',
    description: '',
    boardId: boards[0]?.id ?? '',
    assigneeId: '',
    dueDate: '',
    priority: 'medium',
    checklist: [],
    attachmentRequired: false,
    ...initial
  });
  const set = <K extends keyof TaskFormValues>(k: K, val: TaskFormValues[K]) =>
    setV(prev => ({...prev, [k]: val}));
  const create = mode === 'create';

  return (
    <form
      className="grid gap-6 lg:grid-cols-[1fr_280px]"
      onSubmit={e => {
        e.preventDefault();
        onSubmit({
          ...v,
          checklist: v.checklist
            .map(c => ({...c, text: c.text.trim()}))
            .filter(c => c.text)
        });
      }}
    >
      <div className="space-y-4">
        <label className="block space-y-1 text-sm">
          Title*
          <Input
            required
            maxLength={120}
            value={v.title}
            onChange={e => set('title', e.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm">
          Description
          <textarea
            className={fieldClass}
            rows={4}
            maxLength={2000}
            value={v.description}
            onChange={e => set('description', e.target.value)}
          />
        </label>
        {create && (
          <>
            <label className="block space-y-1 text-sm">
              Board*
              <select
                required
                className={fieldClass}
                value={v.boardId}
                onChange={e => set('boardId', e.target.value)}
              >
                {boards.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              Assign to*
              <select
                required
                className={fieldClass}
                value={v.assigneeId}
                onChange={e => set('assigneeId', e.target.value)}
              >
                <option value="">Select a member</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-1 text-sm">
            Due date*
            <Input
              type="date"
              required
              min={create ? localToday() : undefined}
              value={v.dueDate}
              onChange={e => set('dueDate', e.target.value)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            Priority
            <select
              className={fieldClass}
              value={v.priority}
              onChange={e => set('priority', e.target.value as TaskPriority)}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
        </div>
        <div className="space-y-2 text-sm">
          <p>Checklist</p>
          {v.checklist.map((c, i) => (
            <div key={i} className="flex gap-2">
              <Input
                aria-label={`Checklist item ${i + 1}`}
                maxLength={200}
                value={c.text}
                onChange={e =>
                  set(
                    'checklist',
                    v.checklist.map((x, j) =>
                      j === i ? {...x, text: e.target.value} : x
                    )
                  )
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove item"
                onClick={() =>
                  set(
                    'checklist',
                    v.checklist.filter((_, j) => j !== i)
                  )
                }
              >
                <X />
              </Button>
            </div>
          ))}
          {v.checklist.length < 20 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                set('checklist', [...v.checklist, {text: '', done: false}])
              }
            >
              <Plus /> Add item
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : create ? 'Assign task' : 'Save changes'}
        </Button>
      </div>

      <aside className="h-fit space-y-3 rounded-2xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold">Make done clear</h2>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={v.attachmentRequired}
            onChange={e => set('attachmentRequired', e.target.checked)}
          />
          Require an attachment when submitting
        </label>
        <p className="text-muted-foreground">
          Tasks with no update for 3 days are flagged as stalled.
        </p>
      </aside>
    </form>
  );
}
