import RoleGuard from '@/lib/auth/RoleGuard';
import AppSidebar from '@/components/app/AppSidebar';
import AssignTaskButton from '@/components/tasks/AssignTaskButton';

export default function ManagerLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="manager">
      <div className="flex min-h-screen gap-6 p-6">
        <AppSidebar role="manager" />
        <main className="flex-1 space-y-4">
          <div className="flex justify-end">
            <AssignTaskButton />
          </div>
          {children}
        </main>
      </div>
    </RoleGuard>
  );
}
