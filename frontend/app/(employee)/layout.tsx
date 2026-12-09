import RoleGuard from '@/lib/auth/RoleGuard';
import AppSidebar from '@/components/app/AppSidebar';

export default function EmployeeLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="employee">
      <div className="flex min-h-screen gap-6 p-6">
        <AppSidebar role="employee" />
        <main className="flex-1">{children}</main>
      </div>
    </RoleGuard>
  );
}
