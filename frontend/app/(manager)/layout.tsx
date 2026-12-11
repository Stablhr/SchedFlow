import RoleGuard from '@/lib/auth/RoleGuard';
import AppFrame from '@/components/app/AppFrame';
import AssignTaskButton from '@/components/tasks/AssignTaskButton';

export default function ManagerLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="manager">
      <AppFrame role="manager">
        <div className="flex justify-end">
          <AssignTaskButton />
        </div>
        {children}
      </AppFrame>
    </RoleGuard>
  );
}
