import Link from 'next/link';
import {Plus} from 'lucide-react';
import RoleGuard from '@/lib/auth/RoleGuard';
import AppSidebar from '@/components/app/AppSidebar';
import {buttonVariants} from '@/components/ui/button';

export default function ManagerLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="manager">
      <div className="flex min-h-screen gap-6 p-6">
        <AppSidebar role="manager" />
        <main className="flex-1 space-y-4">
          <div className="flex justify-end">
            <Link href="/tasks/new" className={buttonVariants()}>
              <Plus /> Assign task
            </Link>
          </div>
          {children}
        </main>
      </div>
    </RoleGuard>
  );
}
