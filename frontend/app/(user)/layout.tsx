import RoleGuard from '@/lib/auth/RoleGuard';

// Account pages (e.g. /dashboard) are open to both manager and employee.
export default function UserLayout({children}: {children: React.ReactNode}) {
  return <RoleGuard allow="user">{children}</RoleGuard>;
}
