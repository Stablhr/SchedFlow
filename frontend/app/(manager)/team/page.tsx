'use client';

import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Copy, UserPlus} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {MemberTable} from '@/components/team/MemberTable';
import {inviteApi} from '@/lib/api/inviteApi';
import {workspaceApi} from '@/lib/api/workspaceApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import PageHeader from '@/components/app/PageHeader';
import AssignTaskButton from '@/components/tasks/AssignTaskButton';

export default function TeamPage() {
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const pending = useQuery({
    queryKey: ['invites', 'pending'],
    queryFn: inviteApi.listPending,
    refetchOnWindowFocus: false
  });

  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const joinCode = useQuery({
    queryKey: ['join-code'],
    queryFn: workspaceApi.getJoinCode,
    refetchOnWindowFocus: false
  });
  const requests = useQuery({
    queryKey: ['join-requests'],
    queryFn: workspaceApi.listJoinRequests,
    refetchInterval: 30_000
  });

  const reset = useMutation({
    mutationFn: workspaceApi.resetJoinCode,
    onSuccess: code => {
      queryClient.setQueryData(['join-code'], code);
      setCodeError(null);
      setConfirmReset(false);
      setCopied(false);
    },
    onError: error =>
      setCodeError(getFriendlyErrorMessage(error, 'Unable to reset the code.'))
  });

  const decide = useMutation({
    mutationFn: ({userId, approve}: {userId: string; approve: boolean}) =>
      approve ? workspaceApi.approve(userId) : workspaceApi.decline(userId),
    onSuccess: () => setRequestError(null),
    onError: error =>
      setRequestError(
        (error as {code?: string}).code === 'NOT_FOUND'
          ? 'That request is no longer pending.'
          : getFriendlyErrorMessage(error, 'Unable to update this request.')
      ),
    // Refetch on both outcomes so a raced (404) request disappears.
    onSettled: (_data, _error, {approve}) => {
      queryClient.invalidateQueries({queryKey: ['join-requests']});
      // An approval adds a member: refresh the list, setup steps and counters.
      if (approve) {
        for (const key of ['members', 'team', 'overview']) queryClient.invalidateQueries({queryKey: [key]});
      }
    }
  });

  const dashed = joinCode.data
    ? `${joinCode.data.slice(0, 3)}-${joinCode.data.slice(3)}`
    : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(dashed);
      setCopied(true);
    } catch {
      setCopied(false); // the code stays visible and selectable
    }
  };

  const refresh = () =>
    queryClient.invalidateQueries({queryKey: ['invites', 'pending']});

  const create = useMutation({
    mutationFn: inviteApi.create,
    onSuccess: () => {
      setFormError(null);
      setListError(null);
      setFirstName('');
      setLastName('');
      setEmail('');
      return refresh();
    },
    onError: error =>
      setFormError(getFriendlyErrorMessage(error, 'Unable to send invite.'))
  });

  const revoke = useMutation({
    mutationFn: inviteApi.revoke,
    onSuccess: () => {
      setListError(null);
      setConfirmId(null);
      return refresh();
    },
    onError: error =>
      setListError(getFriendlyErrorMessage(error, 'Unable to revoke invite.'))
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (create.isPending) return;
    setFormError(null);
    create.mutate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase()
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Team" subtitle="A team view, not a check-in." action={<AssignTaskButton />} />

      <section className="surface-card space-y-5 p-4 sm:p-6" aria-labelledby="add-people-h">
        <h2 id="add-people-h" className="text-xl font-semibold">
          Add people
        </h2>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-0 md:divide-x">
          <div className="space-y-4 md:pr-8" role="group" aria-labelledby="invite-h">
            <h3 id="invite-h" className="font-semibold">Invite by email</h3>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="invite-first">First name</Label>
                  <Input
                    id="invite-first"
                    value={firstName}
                    onChange={e => {
                      setFirstName(e.target.value);
                      setFormError(null);
                    }}
                    disabled={create.isPending}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-last">Last name</Label>
                  <Input
                    id="invite-last"
                    value={lastName}
                    onChange={e => {
                      setLastName(e.target.value);
                      setFormError(null);
                    }}
                    disabled={create.isPending}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value);
                    setFormError(null);
                  }}
                  disabled={create.isPending}
                  required
                />
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={create.isPending}
              >
                <UserPlus size={18} />
                {create.isPending ? 'Sending...' : 'Send invite'}
              </Button>
              {formError && (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/30 px-3 py-2 text-sm text-destructive"
                >
                  {formError}
                </div>
              )}
            </form>
          </div>
          <div className="space-y-4 max-md:border-t max-md:pt-6 md:pl-8" role="group" aria-labelledby="code-h">
            <div>
              <h3 id="code-h" className="font-semibold">Share your join code</h3>
              <p className="text-sm text-muted-foreground">People enter it on the Join page, then you approve them below.</p>
            </div>
            {joinCode.isLoading && (
              <p className="text-sm text-muted-foreground">Loading...</p>
            )}
            {joinCode.isError && (
              <p role="alert" className="text-sm text-destructive">
                {getFriendlyErrorMessage(joinCode.error, 'Unable to load the join code.')}
              </p>
            )}
            {joinCode.data && (
              <div className="flex flex-wrap items-center gap-3">
                <p className="select-all font-mono text-3xl font-bold tracking-widest">
                  {dashed}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copy}
                >
                  <Copy size={16} />
                  Copy
                </Button>
                <span aria-live="polite" className="text-sm text-muted-foreground">
                  {copied ? 'Copied' : ''}
                </span>
              </div>
            )}
            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm">
                  Anyone with the old code can no longer use it.
                </span>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={reset.isPending}
                  onClick={() => reset.mutate()}
                >
                  Confirm
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={reset.isPending}
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled={!joinCode.data}
                onClick={() => {
                  setCodeError(null);
                  setConfirmReset(true);
                }}
              >
                Reset code
              </Button>
            )}
            {codeError && (
              <p role="alert" className="text-sm text-destructive">
                {codeError}
              </p>
            )}
          </div>
        </div>
      </section>

      <MemberTable />

      <section className="surface-card space-y-4 p-4 sm:p-6" aria-labelledby="pending-h">
        <h2 id="pending-h" className="text-xl font-semibold">
          Pending invites
        </h2>
        {pending.isLoading && (
          <p className="text-sm text-muted-foreground">Loading...</p>
        )}
        {pending.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getFriendlyErrorMessage(pending.error, 'Unable to load invites.')}
          </p>
        )}
        {pending.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">No pending invites.</p>
        )}
        <ul className="divide-y">
          {pending.data?.map(invite => (
            <li
              key={invite.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-medium">
                  {invite.firstName} {invite.lastName}
                </p>
                <p className="text-sm text-muted-foreground">{invite.email}</p>
                <p className="text-xs text-muted-foreground">
                  Expires {new Date(invite.expiresAt).toLocaleDateString()}
                </p>
              </div>
              {confirmId === invite.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm">Revoke this invite?</span>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={revoke.isPending}
                    onClick={() => {
                      setListError(null);
                      revoke.mutate(invite.id);
                    }}
                  >
                    Confirm
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setConfirmId(null);
                      setListError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmId(invite.id)}
                >
                  Revoke
                </Button>
              )}
            </li>
          ))}
        </ul>
        {listError && (
          <p role="alert" className="text-sm text-destructive">
            {listError}
          </p>
        )}
      </section>

      <section className="surface-card space-y-4 p-4 sm:p-6" aria-labelledby="requests-h">
        <h2 id="requests-h" className="text-xl font-semibold">
          Join requests
        </h2>
        {requests.isLoading && (
          <p className="text-sm text-muted-foreground">Loading...</p>
        )}
        {requests.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getFriendlyErrorMessage(requests.error, 'Unable to load join requests.')}
          </p>
        )}
        {requests.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">No requests right now.</p>
        )}
        <ul className="divide-y">
          {requests.data?.map(r => (
            <li
              key={r.userId}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-medium">
                  {r.firstName} {r.lastName}
                </p>
                <p className="text-sm text-muted-foreground">{r.email}</p>
                <p className="text-xs text-muted-foreground">
                  Requested {new Date(r.requestedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={decide.isPending && decide.variables?.userId === r.userId}
                  onClick={() => decide.mutate({userId: r.userId, approve: true})}
                >
                  Approve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={decide.isPending && decide.variables?.userId === r.userId}
                  onClick={() => decide.mutate({userId: r.userId, approve: false})}
                >
                  Decline
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {requestError && (
          <p role="alert" className="text-sm text-destructive">
            {requestError}
          </p>
        )}
      </section>
    </div>
  );
}
