export function getHomePath(user: {
  type: 'admin' | 'user';
  role?: 'manager' | 'employee';
}) {
  if (user.type === 'admin') return '/admin/dashboard';
  return user.role === 'manager' ? '/overview' : '/my-tasks';
}


// Same-origin relative paths only; the URL round-trip rejects "//x", "/\x", "/%09/x" tricks.
export function safeNextPath(
  next: string | null,
  origin: string = window.location.origin
): string | null {
  // Encoded tab/newline/backslash are never legitimate here; some clients decode them into "//host".
  if (!next || !next.startsWith('/') || /%(0[9ad]|5c)/i.test(next)) return null;
  try {
    const url = new URL(next, origin);
    if (url.origin !== origin) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}
