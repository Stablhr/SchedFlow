// Full-page loader: route changes, and the session check in RoleGuard / auth / join.
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background p-6">
      <div className="relative grid size-20 place-items-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-ping rounded-full bg-primary/15 motion-reduce:animate-none"
        />
        <span aria-hidden="true" className="absolute inset-2 rounded-full bg-primary/10" />
        <svg viewBox="0 0 48 48" aria-hidden="true" className="relative size-10 text-foreground">
          <path d="M24 3 45 44H34L24 23 14 44H3L24 3Z" fill="currentColor" />
          <path d="M24 31 28 39H20L24 31Z" fill="#2563eb" />
        </svg>
      </div>
      <div className="space-y-1 text-center">
        <p className="text-lg font-bold tracking-tight">SchedFlow</p>
        <p className="text-sm text-muted-foreground">Getting things ready…</p>
      </div>
    </div>
  );
}
