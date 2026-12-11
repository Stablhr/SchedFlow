'use client';

import {useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMeQuery} from '@/lib/hooks/auth/useMeQuery';
import {useLogout} from '@/lib/hooks/auth/useLogout';
import {getHomePath} from '@/lib/auth/redirects';
import {isAuthError} from '@/lib/api/isAuthError';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import Loading from '@/app/loading';

// 'user' = either role (shared account pages).
type Allow = 'manager' | 'employee' | 'user';

export default function RoleGuard({
  allow,
  children
}: {
  allow: Allow;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const {mutate: signOut} = useLogout();
  const {data, isLoading, isFetching, isError, isSuccess, error} = useMeQuery();
  const [noWorkspace, setNoWorkspace] = useState(false);
  const signedOutOnce = useRef(false);

  const user = isSuccess ? data.user : null;
  const isSignedOut = isError && isAuthError(error);
  const noWs = user?.type === 'user' && user.workspace === null;
  const isBlocked = noWs && user.role === 'manager';
  // Account pages (allow="user") stay open to a workspace-less employee.
  const needsJoin = noWs && user.role === 'employee' && allow !== 'user';
  const isAllowed =
    user?.type === 'user' && (allow === 'user' || user.role === allow);

  useEffect(() => {
    if (isBlocked && !signedOutOnce.current) {
      signedOutOnce.current = true;
      signOut(undefined, {onSettled: () => setNoWorkspace(true)});
    }
    if (needsJoin) {
      router.replace('/join');
      return;
    }
    if (signedOutOnce.current) return; // keep the NO_WORKSPACE message, no redirect
    if (isSignedOut) router.replace('/sign-in');
    else if (user && !isAllowed) router.replace(getHomePath(user));
  }, [isBlocked, needsJoin, isSignedOut, user, isAllowed, router, signOut]);

  if (noWorkspace) {
    return (
      <div className="mx-auto max-w-md space-y-4 p-12 text-center">
        <p role="alert">
          {getFriendlyErrorMessage(
            {code: 'NO_WORKSPACE', message: 'NO_WORKSPACE'},
            ''
          )}
        </p>
        <Link href="/sign-in" className="font-semibold hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  if (isLoading || isFetching || isError || !isAllowed || isBlocked || needsJoin) return <Loading />;

  return <>{children}</>;
}
