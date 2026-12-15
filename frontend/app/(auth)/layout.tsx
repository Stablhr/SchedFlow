'use client';

import {Suspense, useEffect} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {useMeQuery} from '@/lib/hooks/auth/useMeQuery';
import {getHomePath, safeNextPath} from '@/lib/auth/redirects';
import Loading from '../loading';

interface AuthLayoutProps {
  children: React.ReactNode;
}

const AuthShell = ({children}: AuthLayoutProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const next = useSearchParams().get('next');
  const {data, isLoading, isFetching, isSuccess} = useMeQuery();

  useEffect(() => {
    // accept-invite is for signed-in users too (existing-account join).
    if (!isSuccess || pathname === '/accept-invite') return;
    router.replace(safeNextPath(next) ?? getHomePath(data.user));
  }, [data, isSuccess, router, pathname, next]);

  if (isLoading || isFetching) return <Loading />;

  return (
    <div className="flex h-dvh overflow-hidden">
      <div className="hidden bg-gradient-to-br from-primary to-blue-800 lg:flex lg:w-5/12">
        <div className="flex flex-col justify-between p-12 text-primary-foreground">
          <span className="text-2xl font-bold tracking-tight">SchedFlow</span>
          <div>
            <h1 className="mb-6 text-4xl font-bold">Less chasing. More clarity.</h1>
            <div className="max-w-sm rounded-xl border border-primary-foreground/25 bg-primary-foreground/10 p-5">
              <h2 className="font-semibold">Accountability without surveillance</h2>
              <p className="mt-1 text-sm opacity-90">
                SchedFlow tracks task activity, not online presence.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* The page never scrolls; pages taller than the screen (sign-up) scroll inside their card. */}
      <div className="flex h-full w-full flex-col items-center overflow-y-auto bg-background p-4 sm:p-8 lg:w-7/12">
        <div className="my-auto flex max-h-full min-h-0 w-full max-w-sm flex-col">
          <p className="mb-4 shrink-0 text-center text-xl font-bold tracking-tight text-foreground lg:hidden">
            SchedFlow
          </p>
          <div className="surface-card flex min-h-0 flex-col overflow-y-auto p-6 sm:p-8">{children}</div>
        </div>
      </div>
    </div>
  );
};

const AuthLayout = ({children}: AuthLayoutProps) => (
  <Suspense fallback={<Loading />}>
    <AuthShell>{children}</AuthShell>
  </Suspense>
);

export default AuthLayout;