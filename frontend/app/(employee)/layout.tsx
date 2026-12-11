import RoleGuard from '@/lib/auth/RoleGuard';
import AppFrame from '@/components/app/AppFrame';

export default function EmployeeLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="employee">
      <AppFrame role="employee">{children}</AppFrame>
    </RoleGuard>
  );
}
