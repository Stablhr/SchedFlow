export function getHomePath(user: {
  type: 'admin' | 'user';
  role?: 'manager' | 'employee';
}) {
  if (user.type === 'admin') return '/admin/dashboard';
  return user.role === 'manager' ? '/overview' : '/my-tasks';
}
