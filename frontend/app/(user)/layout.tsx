'use client';

import RoleGuard from '@/lib/auth/RoleGuard';
import AppFrame from '@/components/app/AppFrame';
import {useMeQuery} from '@/lib/hooks/auth/useMeQuery';

function Frame({children}: {children: React.ReactNode}) {
  const role = useMeQuery().data?.user.role;
  return role ? <AppFrame role={role}>{children}</AppFrame> : null;
}

// Account pages (/account) are open to both manager and employee.
export default function UserLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="user">
      <Frame>{children}</Frame>
    </RoleGuard>
  );
}
