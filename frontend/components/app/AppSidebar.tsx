'use client';

import Link from 'next/link';
import {useRef, useState} from 'react';
import {usePathname, useRouter} from 'next/navigation';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {joinApi} from '@/lib/api/joinApi';
import {LogOut} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {meQueryKey, useMeQuery} from '@/lib/hooks/auth/useMeQuery';
import {useLogout} from '@/lib/hooks/auth/useLogout';

const links = {
  manager: [
    {href: '/overview', label: 'Overview'},
    {href: '/team', label: 'Team'},
    {href: '/boards', label: 'Boards'},
    {href: '/reports', label: 'Reports'}
  ],
  employee: [{href: '/my-tasks', label: 'My tasks'}]
};

export type AppRole = 'manager' | 'employee';

// Shared by the desktop sidebar and the phone drawer; the parent supplies the flex-col frame.
export function SidebarContent({
  role,
  onNavigate
}: {
  role: AppRole;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const {data} = useMeQuery();
  const logout = useLogout();
  const workspace = data?.user.type === 'user' ? data.user.workspace : null;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const leaveBtn = useRef<HTMLButtonElement>(null);
  const leave = useMutation({
    mutationFn: joinApi.leave,
    onSuccess: async () => {
      queryClient.removeQueries({
        predicate: q => q.queryKey[0] !== meQueryKey[0]
      });
      await queryClient.refetchQueries({queryKey: meQueryKey});
      router.replace('/join');
    }
  });

  return (
    <>
      <div>
        <p className="text-xl font-bold">SchedFlow</p>
        <p className="text-sm text-sidebar-muted-foreground">
          A little clarity. A better flow.
        </p>
        {workspace && (
          <p className="mt-3 text-sm font-semibold">{workspace.name}</p>
        )}
      </div>

      <nav aria-label="Main" className="flex flex-col gap-1">
        {links[role].map(l => {
          const active = pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full px-4 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring ${
                active
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-muted-foreground hover:bg-white/10 hover:text-sidebar-foreground'
              }`}
            >
              {l.label}
            </Link>
          );
        })}
        <Link
          href="/account"
          onClick={onNavigate}
          aria-current={pathname.startsWith('/account') ? 'page' : undefined}
          className={`rounded-full px-4 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring ${
            pathname.startsWith('/account')
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-sidebar-muted-foreground hover:bg-white/10 hover:text-sidebar-foreground'
          }`}
        >
          Account
        </Link>
      </nav>

      <div className="mt-auto space-y-3">
        <p className="text-xs text-sidebar-muted-foreground">
          Clarity, not surveillance. Only task updates are tracked. No
          screenshots or keystrokes.
        </p>
        {role === 'employee' &&
          workspace &&
          (confirming ? (
            <div className="space-y-2 text-sm">
              <p>
                Leave {workspace.name}? Your open tasks stay with your leader.
              </p>
              {leave.isError && (
                <p role="alert">
                  {getFriendlyErrorMessage(
                    leave.error,
                    "Couldn't leave. Please try again."
                  )}
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="rounded-full"
                  onClick={() => leave.mutate()}
                  disabled={leave.isPending}
                >
                  Leave
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-white/10 hover:text-sidebar-foreground"
                  onClick={() => {
                    leave.reset();
                    setConfirming(false);
                    setTimeout(() => leaveBtn.current?.focus());
                  }}
                  disabled={leave.isPending}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <button
              ref={leaveBtn}
              type="button"
              onClick={() => setConfirming(true)}
              className="text-sm text-sidebar-muted-foreground underline outline-none hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              Leave workspace
            </button>
          ))}
        <Button
          variant="outline"
          className="w-full rounded-full border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-white/10 hover:text-sidebar-foreground"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
        >
          <LogOut size={16} />
          Sign out
        </Button>
      </div>
    </>
  );
}

export default function AppSidebar({role}: {role: AppRole}) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col gap-6 rounded-3xl bg-sidebar p-6 text-sidebar-foreground shadow-[0_8px_30px_rgb(15_23_42/0.08)] lg:flex">
      <SidebarContent role={role} />
    </aside>
  );
}
