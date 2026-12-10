'use client';

import {useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {joinApi} from '@/lib/api/joinApi';
import {isAuthError} from '@/lib/api/isAuthError';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {getHomePath} from '@/lib/auth/redirects';
import {meQueryKey, useMeQuery} from '@/lib/hooks/auth/useMeQuery';
import {useLogout} from '@/lib/hooks/auth/useLogout';
import Loading from '@/app/loading';

export default function JoinPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useLogout();
  const [code, setCode] = useState('');
  const me = useMeQuery();
  const user = me.isSuccess ? me.data.user : null;
  const isEmployee = user?.type === 'user' && user.role === 'employee';
  const hasWorkspace = user?.type === 'user' && user.workspace !== null;

  const status = useQuery({
    queryKey: ['join'],
    queryFn: joinApi.status,
    enabled: isEmployee && !hasWorkspace,
    // Poll while pending so approval is picked up without a reload.
    refetchInterval: q =>
      q.state.data?.request && !q.state.data.request.declined ? 15_000 : false
  });
  const pending = !!status.data?.request && !status.data.request.declined;
  const declined = !!status.data?.request?.declined;

  useEffect(() => {
    if (
      (me.isError && isAuthError(me.error)) ||
      (status.isError && isAuthError(status.error))
    )
      router.replace('/sign-in');
    else if (user && !isEmployee) router.replace(getHomePath(user));
    else if (hasWorkspace) router.replace('/my-tasks');
  }, [me.isError, me.error, status.isError, status.error, user, isEmployee, hasWorkspace, router]);

  // An approved status re-checks `me` (not every poll: /me is rate limited) so approval flips us to /my-tasks.
  useEffect(() => {
    if (status.data?.inWorkspace) {
      queryClient.invalidateQueries({queryKey: meQueryKey});
    }
  }, [status.data?.inWorkspace, status.dataUpdatedAt, queryClient]);

  const cancel = useMutation({
    mutationFn: joinApi.cancel,
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['join']})
  });

  const send = useMutation({
    mutationFn: joinApi.request,
    onMutate: () => cancel.reset(),
    onSuccess: () => {
      setCode('');
      return queryClient.invalidateQueries({queryKey: ['join']});
    }
  });
  const meFailed = me.isError && !isAuthError(me.error);
  if (meFailed || (status.isError && !isAuthError(status.error))) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-destructive">
          {getFriendlyErrorMessage(
            meFailed ? me.error : status.error,
            "We couldn't load your join status. Please try again."
          )}
        </p>
        <Button onClick={() => (meFailed ? me.refetch() : status.refetch())}>
          Try again
        </Button>
        <div>
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="text-sm font-semibold text-primary hover:underline"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (!isEmployee || hasWorkspace || !status.data) return <Loading />;

  const error = send.error ?? cancel.error;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Join a workspace
        </h1>
        {!pending && (
          <p className="text-muted-foreground">
            Ask your leader for the workspace code.
          </p>
        )}
      </div>

      {pending ? (
        <div className="space-y-4" aria-live="polite">
          <p>
            Request sent to {status.data.request?.workspaceName}. Waiting for
            your leader to approve.
          </p>
          <Button
            variant="outline"
            onClick={() => cancel.mutate()}
            disabled={cancel.isPending}
          >
            Cancel request
          </Button>
        </div>
      ) : (
        <form
          onSubmit={e => {
            e.preventDefault();
            send.mutate(code.trim());
          }}
          className="space-y-4"
        >
          {declined && (
            <p role="alert" className="text-sm text-destructive">
              Your request to join {status.data.request?.workspaceName} was
              declined.
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="joinCode">Workspace code</Label>
            <Input
              id="joinCode"
              placeholder="k7p-4qx"
              autoComplete="off"
              value={code}
              onChange={e => setCode(e.target.value)}
              disabled={send.isPending}
              required
            />
          </div>
          <Button type="submit" disabled={send.isPending || !code.trim()}>
            {send.isPending ? 'Sending...' : 'Request to join'}
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {getFriendlyErrorMessage(
            error,
            'Something went wrong. Please try again.'
          )}
        </p>
      )}

      <button
        type="button"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="text-sm font-semibold text-primary hover:underline"
      >
        Sign out
      </button>
    </div>
  );
}
