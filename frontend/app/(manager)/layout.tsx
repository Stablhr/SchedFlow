import RoleGuard from '@/lib/auth/RoleGuard';
import AppFrame from '@/components/app/AppFrame';

export default function ManagerLayout({children}: {children: React.ReactNode}) {
  return (
    <RoleGuard allow="manager">
      <AppFrame role="manager">{children}</AppFrame>
    </RoleGuard>
  );
}
