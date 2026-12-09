'use client';

import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {UserPlus} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {inviteApi} from '@/lib/api/inviteApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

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
      <h1 className="text-3xl font-bold tracking-tight">
        A team view, not a check-in.
      </h1>

      <section className="surface-card space-y-4 p-6" aria-labelledby="invite-h">
        <h2 id="invite-h" className="text-xl font-semibold">
          Invite member
        </h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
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
            className="rounded-full bg-black"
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
      </section>

      <section className="surface-card space-y-4 p-6" aria-labelledby="pending-h">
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
                    className="rounded-full"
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
                    className="rounded-full"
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
                  className="rounded-full"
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
    </div>
  );
}
