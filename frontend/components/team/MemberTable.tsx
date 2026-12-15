'use client';

import {useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {STATUS_LABEL} from '@/components/tasks/TaskHistory';
import {memberApi, type TeamMember} from '@/lib/api/memberApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {relativeTime} from '@/lib/tasks/time';

// Below md each row becomes a card: header row hidden, each cell shows its column name.
// Explicit roles keep table semantics, since display overrides drop them in Safari.
const CARD_CELL =
  'py-3 pr-4 max-md:p-0 max-md:before:block max-md:before:text-xs max-md:before:text-muted-foreground max-md:before:content-[attr(data-label)]';

const selectClass =
  'h-10 max-md:h-11 rounded-md border border-border bg-background px-3 text-sm';

export function MemberTable() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const [confirming, setConfirming] = useState<TeamMember | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState('');

  const team = useQuery({queryKey: ['team'], queryFn: memberApi.team});

  const change = useMutation({
    mutationFn: ({id, activate}: {id: string; activate: boolean}) =>
      activate ? memberApi.reactivate(id) : memberApi.deactivate(id),
    onSuccess: (_d, v) => {
      setActionError(null);
      const name = team.data?.find(m => m.id === v.id)?.name ?? 'Member';
      setNotice(`${name} ${v.activate ? 'reactivated' : 'deactivated'}.`);
      // The row leaves the current filter, so its button will unmount.
      const leaves = v.activate ? status === 'deactivated' : status === 'active';
      const target = leaves ? headingRef.current : openerRef.current;
      return Promise.all(
        ['team', 'members', 'overview', 'tasks', 'task', 'boards', 'reviews'].map(
          key => queryClient.invalidateQueries({queryKey: [key]})
        )
      ).then(() => {
        if (!v.activate) {
          dialogRef.current?.close();
          setConfirming(null);
        }
        target?.focus();
      });
    },
    onError: error =>
      setActionError(
        getFriendlyErrorMessage(error, 'Unable to update this team member.')
      ),
    onSettled: (_d, e, v) => !v.activate && !!e && closeConfirm()
  });

  // Native modal: focus trap and Esc come from the browser.
  useEffect(() => {
    const d = dialogRef.current;
    if (confirming && d && !d.open) d.showModal();
  }, [confirming]);

  const closeConfirm = () => {
    dialogRef.current?.close();
    setConfirming(null);
    openerRef.current?.focus();
  };

  const q = search.trim().toLowerCase();
  const all = team.data ?? [];
  const rows = all.filter(
    m =>
      (status === 'all' || m.status === status) &&
      m.name.toLowerCase().includes(q)
  );

  return (
    <section className="surface-card space-y-4 p-4 sm:p-6" aria-labelledby="members-h">
      <h2
        id="members-h"
        ref={headingRef}
        tabIndex={-1}
        className="text-xl font-semibold outline-none"
      >
        Team members
      </h2>
      <p role="status" className="sr-only">
        {notice}
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex items-center gap-2 text-sm">
          Status
          <select
            className={selectClass}
            value={status}
            onChange={e => setStatus(e.target.value)}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </label>
        <div className="flex items-center gap-2">
          <Label htmlFor="member-search">Search by name</Label>
          <Input
            id="member-search"
            className="w-56"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {team.isLoading && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}
      {team.isError && (
        <div role="alert" className="space-y-3 text-sm">
          <p className="text-destructive">
            {getFriendlyErrorMessage(team.error, 'Unable to load the team.')}
          </p>
          <Button size="sm" onClick={() => team.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {team.data && all.length === 0 && (
        <p className="text-sm text-muted-foreground">No team members yet.</p>
      )}
      {team.data && all.length > 0 && rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No one matches these filters.
        </p>
      )}
      {rows.length > 0 && (
        <div className="relative">
          <table role="table" className="w-full text-left text-sm max-md:block">
            <thead role="rowgroup" className="text-muted-foreground max-md:sr-only">
              <tr role="row">
                <th role="columnheader" scope="col" className="py-2 pr-4 font-medium">Team member</th>
                <th role="columnheader" scope="col" className="py-2 pr-4 font-medium">Current task</th>
                <th role="columnheader" scope="col" className="py-2 pr-4 font-medium">Progress</th>
                <th role="columnheader" scope="col" className="py-2 pr-4 font-medium">Status</th>
                <th role="columnheader" scope="col" className="py-2 pr-4 font-medium">Last task activity</th>
                <th role="columnheader" scope="col" className="py-2 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-border max-md:block">
              {rows.map(m => {
                const t = m.currentTask;
                return (
                  <tr key={m.id} role="row" className="align-top max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-2 max-md:py-3">
                    <th role="rowheader" scope="row" className="py-3 pr-4 text-left font-normal max-md:col-span-2 max-md:p-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{m.name}</span>
                        {m.status === 'deactivated' && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                            Deactivated
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground">
                        {m.activeTaskCount}{' '}
                        {m.activeTaskCount === 1 ? 'active task' : 'active tasks'}
                      </p>
                    </th>
                    <td role="cell" data-label="Current task" className={CARD_CELL}>
                      {t ? (
                        <Link
                          href={`/tasks/${t.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {t.title}
                        </Link>
                      ) : (
                        'No open tasks'
                      )}
                    </td>
                    <td role="cell" data-label="Progress" className={CARD_CELL}>
                      {t && t.progress.total > 0
                        ? `${t.progress.done}/${t.progress.total}`
                        : '—'}
                    </td>
                    <td role="cell" data-label="Status" className={CARD_CELL}>
                      {t ? (STATUS_LABEL[t.status] ?? t.status) : '—'}
                    </td>
                    <td role="cell" data-label="Last task activity" className={CARD_CELL}>
                      {m.lastActivityAt
                        ? relativeTime(m.lastActivityAt)
                        : 'No task activity yet'}
                    </td>
                    <td role="cell" className="py-3 max-md:col-span-2 max-md:p-0">
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        disabled={change.isPending && change.variables?.id === m.id}
                        aria-label={`${m.status === 'active' ? 'Deactivate' : 'Reactivate'} ${m.name}`}
                        onClick={e => {
                          setActionError(null);
                          openerRef.current = e.currentTarget;
                          if (m.status === 'active') {
                            setConfirming(m);
                          } else {
                            change.mutate({id: m.id, activate: true});
                          }
                        }}
                      >
                        {m.status === 'active' ? 'Deactivate' : 'Reactivate'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Task activity, not online presence.
      </p>

      <dialog
        ref={dialogRef}
        aria-labelledby="deactivate-title"
        className="m-auto max-w-md rounded-2xl border border-border bg-background p-5 text-foreground backdrop:bg-foreground/40"
        onCancel={e => {
          e.preventDefault();
          if (!change.isPending) closeConfirm();
        }}
      >
        {confirming && (
          <div className="space-y-4">
            <h3 id="deactivate-title" className="text-lg font-semibold">
              Deactivate {confirming.name}?
            </h3>
            <p className="text-sm">
              They won&apos;t be able to sign in. Their open tasks stay assigned
              and are flagged for reassigning.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className="rounded-full"
                disabled={change.isPending}
                onClick={closeConfirm}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="rounded-full"
                disabled={change.isPending}
                onClick={() =>
                  change.mutate({id: confirming.id, activate: false})
                }
              >
                Deactivate
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
