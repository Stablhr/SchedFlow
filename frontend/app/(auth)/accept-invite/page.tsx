'use client';

import {Suspense, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useRouter, useSearchParams} from 'next/navigation';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {inviteApi} from '@/lib/api/inviteApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {meQueryKey, useMeQuery} from '@/lib/hooks/auth/useMeQuery';
import {useLogout} from '@/lib/hooks/auth/useLogout';

// Mirrors the backend password rules and the kit's friendly messages.
function getPasswordRuleError(p: string) {
  if (p.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(p)) return 'Password must contain at least one uppercase letter.';
  if (!/[a-z]/.test(p)) return 'Password must contain at least one lowercase letter.';
  if (!/\d/.test(p)) return 'Password must contain at least one digit.';
  if (!/[^A-Za-z0-9]/.test(p)) return 'Password must contain at least one special character.';
  return null;
}

function AcceptInvite() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMeQuery();
  const logout = useLogout();
  const token = (useSearchParams().get('token') ?? '').trim();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lookup = useQuery({
    queryKey: ['invites', 'lookup', token],
    queryFn: () => inviteApi.lookup(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false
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

  const join = useMutation({
    mutationFn: inviteApi.join,
    onSuccess: async () => {
      queryClient.removeQueries({
        // keep ['invites', ...] so the active lookup doesn't flash INVITE_INVALID
        predicate: q =>
          q.queryKey[0] !== meQueryKey[0] && q.queryKey[0] !== 'invites'
      });
      await queryClient.refetchQueries({queryKey: meQueryKey});
      router.replace('/my-tasks');
    },
    onError: error =>
      setErrorMessage(
        getFriendlyErrorMessage(error, 'Unable to join. Please try again.')
      )
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (accept.isPending) return;
    const ruleError = getPasswordRuleError(password);
    if (ruleError) {
      setErrorMessage(ruleError);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please try again.');
      return;
    }
    setErrorMessage(null);
    accept.mutate({token, password});
  };

  const lookupCode = (lookup.error as {code?: string} | null)?.code;
  const invalid =
    !token || lookupCode === 'INVITE_INVALID' || lookupCode === 'INVITE_EXPIRED';

  if (invalid) {
    return (
      <div className="space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">
          This invite is no longer valid
        </h2>
        <p role="alert" className="text-muted-foreground">
          {token
            ? getFriendlyErrorMessage(lookup.error, 'This invite is no longer valid.')
            : 'This invite link is incomplete.'}
        </p>
        <p className="text-muted-foreground">
          Ask your manager to send a new invite.
        </p>
      </div>
    );
  }

  if (lookup.isError) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-muted-foreground">
          {getFriendlyErrorMessage(lookup.error, 'Unable to load this invite.')}
        </p>
        <Button
          className="rounded-full"
          disabled={lookup.isFetching}
          onClick={() => lookup.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (!lookup.data) return <p className="text-muted-foreground">Loading...</p>;

  if (lookup.data.hasAccount) {
    if (me.isLoading) return <p className="text-muted-foreground">Loading...</p>;
    const myEmail = me.data?.user.type === 'user' ? me.data.user.email : null;
    const signedIn = me.data !== undefined;
    const sameAccount =
      myEmail !== null && myEmail.toLowerCase() === lookup.data.email.toLowerCase();
    const next = encodeURIComponent(
      `/accept-invite?token=${encodeURIComponent(token)}`
    );
    const signInHref = `/sign-in?email=${encodeURIComponent(lookup.data.email)}&next=${next}`;
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-3xl font-bold tracking-tight">
            Join {lookup.data.workspaceName} on SchedFlow
          </h2>
          <p className="text-muted-foreground">
            {sameAccount
              ? `You're signed in as ${lookup.data.email}.`
              : `This invite is for ${lookup.data.email}, which already has an account.`}
          </p>
        </div>
        {sameAccount ? (
          <Button
            size="lg"
            className="w-full rounded-full"
            disabled={join.isPending}
            onClick={() => {
              setErrorMessage(null);
              join.mutate(token);
            }}
          >
            {join.isPending ? 'Joining...' : `Join ${lookup.data.workspaceName}`}
          </Button>
        ) : signedIn ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive">
              {getFriendlyErrorMessage(
                {code: 'INVITE_WRONG_ACCOUNT', message: ''},
                'This invite is for a different account.'
              )}
            </p>
            <Button
              variant="outline"
              size="lg"
              className="w-full rounded-full"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              {logout.isPending ? 'Signing out...' : 'Sign out'}
            </Button>
          </div>
        ) : (
          <Button
            size="lg"
            className="w-full rounded-full"
            onClick={() => router.push(signInHref)}
          >
            Sign in to join
          </Button>
        )}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 px-3 py-2 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        )}
      </div>
    );
  }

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
          className="w-full rounded-full"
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
