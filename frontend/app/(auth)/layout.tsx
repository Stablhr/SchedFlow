'use client';

import {Suspense, useEffect} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {useMeQuery} from '@/lib/hooks/auth/useMeQuery';
import {getHomePath, safeNextPath} from '@/lib/auth/redirects';
import Loading from '../loading';

function LogoMark({className}: {className?: string}) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <path d="M24 3 45 44H34L24 23 14 44H3L24 3Z" fill="currentColor" />
      <path d="M24 31 28 39H20L24 31Z" fill="#2563eb" />
    </svg>
  );
}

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
    <div className="relative flex h-dvh overflow-hidden bg-background">
      {/* The page never scrolls; a form taller than the screen scrolls only vertically, inside the form area. */}
      <div className="flex h-full w-full flex-col items-center overflow-hidden px-6 py-8 sm:px-10 lg:w-1/2">
        <div className="my-auto flex max-h-full min-h-0 w-full max-w-sm flex-col">
          <div className="mb-8 flex shrink-0 flex-col items-start gap-1">
            <LogoMark className="size-9 text-foreground" />
            <span className="text-lg font-semibold tracking-tight text-foreground">SchedFlow</span>
          </div>
          <div className="no-scrollbar flex min-h-0 flex-col overflow-x-hidden overflow-y-auto">{children}</div>
        </div>
      </div>

      <div className="hidden p-5 lg:block lg:w-1/2">
        <div className="relative flex h-full flex-col justify-end overflow-hidden rounded-[2.5rem] bg-[#0b0d12] p-12 text-white ring-1 ring-white/10">
          {/* Decorative: oversized mark and light streaks. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <LogoMark className="absolute left-1/2 top-[8%] size-72 -translate-x-1/2 text-white/[0.08]" />
            <div className="absolute -right-10 top-0 h-[140%] w-3 origin-top rotate-[40deg] bg-gradient-to-b from-transparent via-white/25 to-transparent" />
            <div className="absolute -right-2 top-10 h-[120%] w-1 origin-top rotate-[40deg] bg-gradient-to-b from-transparent via-primary/60 to-transparent" />
          </div>

          <div className="relative max-w-md">
            <p className="text-sm font-medium text-white/70">SchedFlow</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight">Welcome to SchedFlow</h1>
            <p className="mt-4 text-sm leading-relaxed text-white/70">
              Assign work, see progress and review submissions in one calm place, without watching
              anyone&apos;s screen.
            </p>
          </div>

          <div className="relative mt-10 max-w-lg rounded-[2rem] bg-white/10 p-8 backdrop-blur-sm">
            {/* Notch in the top-right corner, filled with the panel colour. */}
            <div aria-hidden="true" className="absolute -right-px -top-px h-16 w-24 rounded-bl-[2rem] bg-[#0b0d12]" />
            <h2 className="max-w-[16rem] text-2xl font-semibold leading-snug">
              Accountability without surveillance
            </h2>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/75">
              Only task updates are tracked. No screenshots, keystrokes or online status.
            </p>
          </div>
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