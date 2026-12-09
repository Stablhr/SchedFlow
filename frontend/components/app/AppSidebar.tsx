'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {LogOut} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useMeQuery} from '@/lib/hooks/auth/useMeQuery';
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

export default function AppSidebar({role}: {role: 'manager' | 'employee'}) {
  const pathname = usePathname();
  const {data} = useMeQuery();
  const logout = useLogout();
  const workspace = data?.user.type === 'user' ? data.user.workspace : null;

  return (
    <aside className="surface-card flex w-64 shrink-0 flex-col gap-6 p-6">
      <div>
        <p className="text-xl font-bold">SchedFlow</p>
        <p className="text-sm text-muted-foreground">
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
              aria-current={active ? 'page' : undefined}
              className={`rounded-full px-4 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'hover:bg-muted'
              }`}
            >
              {l.label}
            </Link>
          );
        })}
        <Link
          href="/dashboard"
          className="rounded-full px-4 py-2 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          Account
        </Link>
      </nav>

      <div className="mt-auto space-y-3">
        <p className="text-xs text-muted-foreground">
          Clarity, not surveillance. Only task updates are tracked. No
          screenshots or keystrokes.
        </p>
        <Button
          variant="outline"
          className="w-full rounded-full"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
        >
          <LogOut size={16} />
          Sign out
        </Button>
      </div>
    </aside>
  );
}
