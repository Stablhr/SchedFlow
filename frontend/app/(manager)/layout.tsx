import RoleGuard from '@/lib/auth/RoleGuard';
import AppSidebar from '@/components/app/AppSidebar';

export default function ManagerLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="manager">
      <div className="flex min-h-screen gap-6 p-6">
        <AppSidebar role="manager" />
        <main className="flex-1">{children}</main>
      </div>
    </RoleGuard>
  );
}
