'use client';

import {Suspense, useState} from 'react';
import {useMutation, useQuery} from '@tanstack/react-query';
import {useRouter, useSearchParams} from 'next/navigation';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {inviteApi} from '@/lib/api/inviteApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

function AcceptInvite() {
  const router = useRouter();
  const token = (useSearchParams().get('token') ?? '').trim();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lookup = useQuery({
    queryKey: ['invites', 'lookup', token],
    queryFn: () => inviteApi.lookup(token),
    enabled: token.length > 0,
    retry: false
  });

  const accept = useMutation({
    mutationFn: inviteApi.accept,
    onSuccess: ({email}) =>
      router.push(`/sign-in?email=${encodeURIComponent(email)}`),
    onError: error =>
      setErrorMessage(
        getFriendlyErrorMessage(error, 'Unable to accept invite. Please try again.')
      )
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (accept.isPending) return;
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please try again.');
      return;
    }
    setErrorMessage(null);
    accept.mutate({token, password});
  };

  if (!token || lookup.isError) {
    return (
      <div className="space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">
          This invite is no longer valid
        </h2>
        <p role="alert" className="text-muted-foreground">
          {token
            ? getFriendlyErrorMessage(lookup.error, 'Unable to load this invite.')
            : 'This invite link is incomplete.'}
        </p>
        <p className="text-muted-foreground">
          Ask your manager to send a new invite.
        </p>
      </div>
    );
  }

  if (!lookup.data) return <p className="text-muted-foreground">Loading...</p>;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">
          Join {lookup.data.workspaceName} on SchedFlow
        </h2>
        <p className="text-muted-foreground">
          Welcome, {lookup.data.firstName}. Set a password to finish.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={lookup.data.email} readOnly />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            disabled={accept.isPending}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm Password</Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            disabled={accept.isPending}
            required
          />
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full rounded-full bg-black"
          disabled={accept.isPending}
        >
          {accept.isPending ? 'Joining...' : 'Join workspace'}
        </Button>
        {errorMessage && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 px-3 py-2 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        )}
      </form>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={null}>
      <AcceptInvite />
    </Suspense>
  );
}
