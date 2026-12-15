'use client';

import {Suspense, useEffect} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {useMeQuery} from '@/lib/hooks/auth/useMeQuery';
import {getHomePath, safeNextPath} from '@/lib/auth/redirects';
import Loading from '../loading';
import ThemeToggle from '@/components/app/ThemeToggle';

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
    <div className="flex min-h-screen">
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

      <div className="flex w-full items-center justify-center bg-background p-4 sm:p-8 lg:w-7/12">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex justify-end">
            <ThemeToggle className="border-input bg-card text-foreground focus-visible:ring-ring" />
          </div>
          <p className="mb-4 text-center text-xl font-bold tracking-tight text-foreground lg:hidden">
            SchedFlow
          </p>
          <div className="surface-card p-6 sm:p-8">{children}</div>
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